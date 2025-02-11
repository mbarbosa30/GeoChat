import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { insertMessageSchema } from "@shared/schema";
import { z } from "zod";

const clientMessageSchema = z.object({
  type: z.literal("message"),
  content: z.string().min(1),
  latitude: z.number(),
  longitude: z.number(),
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
    storage.getMessages().then((messages) => {
      ws.send(JSON.stringify({ type: "history", messages }));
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
        });

        broadcastMessage({ type: "message", message });
      } catch (error) {
        ws.send(JSON.stringify({ type: "error", message: "Invalid message format" }));
      }
    });
  });

  return httpServer;
}