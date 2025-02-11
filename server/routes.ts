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

export function registerRoutes(app: Express): Server {
  const httpServer = createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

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