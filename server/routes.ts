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

// Replace the sampleMessages array with these 20 new messages
const sampleMessages = [
  {
    content: "Watching the sunrise at the Grand Canyon rim! The colors are absolutely breathtaking 🌅",
    latitude: "36.054445",
    longitude: "-112.140111",
    timestamp: (Date.now() - 3600000).toString(), // 1 hour ago
    imageUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  },
  {
    content: "Times Square is electric tonight! The billboards are creating a spectacular light show 🌆",
    latitude: "40.758896",
    longitude: "-73.985130",
    timestamp: (Date.now() - 7200000).toString(), // 2 hours ago
    imageUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  },
  {
    content: "Found a hidden gem in Pike Place Market! The best fresh seafood I've ever had 🐟",
    latitude: "47.608940",
    longitude: "-122.340141",
    timestamp: (Date.now() - 10800000).toString(), // 3 hours ago
    imageUrl: null,
  },
  {
    content: "Hiking through Yellowstone! Just saw Old Faithful erupt 🌋",
    latitude: "44.460483",
    longitude: "-110.828110",
    timestamp: (Date.now() - 14400000).toString(), // 4 hours ago
    imageUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  },
  {
    content: "Golden Gate Bridge looking majestic in the fog this morning ⛅",
    latitude: "37.819929",
    longitude: "-122.478255",
    timestamp: (Date.now() - 18000000).toString(), // 5 hours ago
    imageUrl: null,
  },
  {
    content: "Jazz music filling the streets of French Quarter, New Orleans. What a vibe! 🎷",
    latitude: "29.958443",
    longitude: "-90.064411",
    timestamp: (Date.now() - 21600000).toString(), // 6 hours ago
    imageUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  },
  {
    content: "Found the perfect spot for stargazing in Death Valley! The Milky Way is incredible tonight ✨",
    latitude: "36.505389",
    longitude: "-117.079408",
    timestamp: (Date.now() - 25200000).toString(), // 7 hours ago
    imageUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  },
  {
    content: "Surfing at Waikiki Beach! The waves are perfect today 🏄‍♂️",
    latitude: "21.276722",
    longitude: "-157.826614",
    timestamp: (Date.now() - 28800000).toString(), // 8 hours ago
    imageUrl: null,
  },
  {
    content: "Space Needle view is unreal at sunset. Seattle, you're beautiful! 🌇",
    latitude: "47.620422",
    longitude: "-122.349358",
    timestamp: (Date.now() - 32400000).toString(), // 9 hours ago
    imageUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  },
  {
    content: "Cherry blossoms in full bloom at the National Mall! DC is magical in spring 🌸",
    latitude: "38.889484",
    longitude: "-77.035278",
    timestamp: (Date.now() - 36000000).toString(), // 10 hours ago
    imageUrl: null,
  },
  {
    content: "Just spotted a family of moose in Denali National Park! Alaska is wild 🦌",
    latitude: "63.729824",
    longitude: "-148.968595",
    timestamp: (Date.now() - 39600000).toString(), // 11 hours ago
    imageUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  },
  {
    content: "The Field Museum in Chicago is amazing! Sue the T-Rex says hi 🦖",
    latitude: "41.866261",
    longitude: "-87.616982",
    timestamp: (Date.now() - 43200000).toString(), // 12 hours ago
    imageUrl: null,
  },
  {
    content: "Watching the sunset at Key West - southernmost point of continental US 🌅",
    latitude: "24.546498",
    longitude: "-81.797909",
    timestamp: (Date.now() - 46800000).toString(), // 13 hours ago
    imageUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  },
  {
    content: "Red rocks of Sedona are glowing in the afternoon sun 🏔",
    latitude: "34.871002",
    longitude: "-111.760990",
    timestamp: (Date.now() - 50400000).toString(), // 14 hours ago
    imageUrl: null,
  },
  {
    content: "Mount Rushmore is way more impressive in person! 🗿",
    latitude: "43.879102",
    longitude: "-103.459067",
    timestamp: (Date.now() - 54000000).toString(), // 15 hours ago
    imageUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  },
  {
    content: "Fall colors in the Smoky Mountains are unbelievable right now 🍁",
    latitude: "35.611763",
    longitude: "-83.489548",
    timestamp: (Date.now() - 57600000).toString(), // 16 hours ago
    imageUrl: null,
  },
  {
    content: "First time seeing the Northern Lights in Maine! Bucket list ✅",
    latitude: "45.253783",
    longitude: "-69.445469",
    timestamp: (Date.now() - 61200000).toString(), // 17 hours ago
    imageUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  },
  {
    content: "Horseshoe Bend is mind-blowing! The Colorado River carved this masterpiece 🏞",
    latitude: "36.879085",
    longitude: "-111.510166",
    timestamp: (Date.now() - 64800000).toString(), // 18 hours ago
    imageUrl: null,
  },
  {
    content: "Walking through the redwood forest in California. Feeling tiny next to these giants 🌲",
    latitude: "41.213181",
    longitude: "-124.004623",
    timestamp: (Date.now() - 68400000).toString(), // 19 hours ago
    imageUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  },
  {
    content: "Sunset at Santa Monica Pier. The Ferris wheel lights are magical! 🎡",
    latitude: "34.008921",
    longitude: "-118.498061",
    timestamp: (Date.now() - 72000000).toString(), // 20 hours ago
    imageUrl: null,
  },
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