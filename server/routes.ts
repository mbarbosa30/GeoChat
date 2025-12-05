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

const sampleMessages = [
  {
    content: "Beautiful sunrise over the lake today! 🌅",
    latitude: "41.8781",
    longitude: "-87.6298",
    timestamp: Date.now().toString(),
    imageUrl: null
  },
  {
    content: "Street art in Miami is incredible!",
    latitude: "25.7617",
    longitude: "-80.1918",
    timestamp: (Date.now() - 1800000).toString(),
    imageUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
  },
  {
    content: "Amazing view from Empire State Building",
    latitude: "40.7484",
    longitude: "-73.9857", 
    timestamp: (Date.now() - 3600000).toString(),
    imageUrl: null
  }
];

export function registerRoutes(app: Express): Server {
  const httpServer = createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  // Only add sample messages if database is empty
  storage.getMessages().then(existingMessages => {
    if (existingMessages.length === 0) {
      Promise.all(sampleMessages.map(msg => storage.createMessage(msg)))
        .then(() => log("Sample messages added successfully"))
        .catch(error => log(`Error adding sample messages: ${error}`));
    } else {
      log(`Database already has ${existingMessages.length} messages, skipping sample data`);
    }
  }).catch(error => log(`Error checking existing messages: ${error}`));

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