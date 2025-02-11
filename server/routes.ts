import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { insertMessageSchema } from "@shared/schema";
import { z } from "zod";
import { log } from "./vite";

const clientMessageSchema = z.object({
  type: z.literal("message"),
  content: z.string().min(1),
  latitude: z.number(),
  longitude: z.number(),
  imageUrl: z.string().nullable().optional(),
});

// Sample messages data
const sampleMessages = [
  {
    content: "Enjoying the stunning view of Eiffel Tower! 🗼",
    latitude: "48.858370",
    longitude: "2.294481",
    timestamp: (Date.now() - 3600000).toString(), // 1 hour ago
    imageUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/4gHYSUNDX1BST0ZJTEUAAQEAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADb/2wBDABQODxIPDRQSEBIXFRQdHx0fHRsdHSIfHyEhISEhISEhIiIiIiIiIiIiKysrKysrKzMzMzMzODg4ODg4ODg4ODj/2wBDAR",
  },
  {
    content: "Majestic Grand Canyon at sunset 🌄",
    latitude: "36.054445",
    longitude: "-112.140111",
    timestamp: (Date.now() - 7200000).toString(), // 2 hours ago
    imageUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/4gHYSUNDX1BST0ZJTEUAAQEAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADb/2wBDABQODxIPDRQSEBIXFRQdHx0fHRsdHSIfHyEhISEhISEhIiIiIiIiIiIiKysrKysrKzMzMzMzODg4ODg4ODg4ODj/2wBDAR",
  },
  {
    content: "Cherry blossoms in full bloom at Shinjuku Gyoen 🌸",
    latitude: "35.685360",
    longitude: "139.710059",
    timestamp: (Date.now() - 10800000).toString(), // 3 hours ago
    imageUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/4gHYSUNDX1BST0ZJTEUAAQEAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVigAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADb/2wBDABQODxIPDRQSEBIXFRQdHx0fHRsdHSIfHyEhISEhISEhIiIiIiIiIiIiKysrKysrKzMzMzMzODg4ODg4ODg4ODj/2wBDAR",
  }
];

export function registerRoutes(app: Express): Server {
  const httpServer = createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  // Add sample messages to database
  Promise.all(sampleMessages.map(msg => storage.createMessage(msg)))
    .then(() => log("Sample messages added successfully"))
    .catch(error => log(`Error adding sample messages: ${error}`));

  function broadcastMessage(message: any) {
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(message));
      }
    });
  }

  wss.on("connection", (ws) => {
    log("WebSocket client connected");

    storage.getMessages().then((messages) => {
      ws.send(JSON.stringify({ type: "history", messages }));
    }).catch(error => {
      log(`Error fetching messages: ${error}`);
      ws.send(JSON.stringify({ type: "error", message: "Failed to load message history" }));
    });

    ws.on("message", async (data) => {
      try {
        const parsed = JSON.parse(data.toString());
        const validated = clientMessageSchema.parse(parsed);

        const message = await storage.createMessage({
          content: validated.content,
          latitude: validated.latitude.toString(),
          longitude: validated.longitude.toString(),
          timestamp: Date.now().toString(),
          imageUrl: validated.imageUrl || null,
        });

        broadcastMessage({ type: "message", message });
      } catch (error) {
        log(`Error processing message: ${error}`);
        ws.send(JSON.stringify({ type: "error", message: "Invalid message format" }));
      }
    });

    ws.on("error", (error) => {
      log(`WebSocket error: ${error}`);
    });

    ws.on("close", () => {
      log("WebSocket client disconnected");
    });
  });

  return httpServer;
}