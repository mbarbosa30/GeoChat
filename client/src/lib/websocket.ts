import { Message } from "@shared/schema";

type WebSocketMessage =
  | { type: "message"; message: Message }
  | { type: "history"; messages: Message[] }
  | { type: "error"; message: string };

export type { WebSocketMessage };

export function createWebSocket(onReconnect?: (ws: WebSocket) => void): WebSocket {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const wsUrl = `${protocol}//${window.location.host}/ws`;

  const ws = new WebSocket(wsUrl);

  ws.addEventListener("open", () => {
    console.log("WebSocket connection established");
  });

  ws.addEventListener("error", (error) => {
    console.error("WebSocket error:", error);
  });

  ws.addEventListener("close", (event) => {
    console.log(`WebSocket closed with code ${event.code}`);
    // Attempt to reconnect after 5 seconds
    setTimeout(() => {
      console.log("Attempting to reconnect...");
      const newWs = createWebSocket(onReconnect);
      if (onReconnect) {
        onReconnect(newWs);
      }
    }, 5000);
  });

  return ws;
}