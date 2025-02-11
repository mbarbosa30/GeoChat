import { Message } from "@shared/schema";

type WebSocketMessage =
  | { type: "message"; message: Message }
  | { type: "history"; messages: Message[] }
  | { type: "error"; message: string };

export function createWebSocket() {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const wsUrl = `${protocol}//${window.location.host}/ws`;
  return new WebSocket(wsUrl);
}
