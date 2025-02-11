import { useEffect, useState, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "@/hooks/use-toast";
import { createWebSocket } from "@/lib/websocket";
import { Message } from "@shared/schema";
import { ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";

export default function AllMessages() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const target = event.target as HTMLDivElement;
    const isScrolledUp = target.scrollTop < target.scrollHeight - target.clientHeight - 100;
    setShowScrollButton(isScrolledUp);
  };

  useEffect(() => {
    const ws = createWebSocket();
    wsRef.current = ws;

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      switch (data.type) {
        case "message":
          setMessages((prev) => [...prev, data.message]);
          scrollToBottom();
          break;
        case "history":
          setMessages(data.messages);
          scrollToBottom();
          break;
        case "error":
          toast({ title: "Error", description: data.message, variant: "destructive" });
          break;
      }
    };

    return () => ws.close();
  }, []);

  const sortedMessages = [...messages].sort((a, b) => Number(b.timestamp) - Number(a.timestamp));

  return (
    <div className="container mx-auto max-w-2xl p-4">
      <div className="fixed top-0 left-0 right-0 bg-background z-10">
        <div className="container mx-auto max-w-2xl p-4">
          <h1 className="text-2xl font-bold mb-4">All Messages</h1>
        </div>
      </div>

      <div className="mt-[100px]">
        <Card className="min-h-[75vh] flex flex-col relative">
          <CardContent className="flex-1 p-4">
            <ScrollArea
              ref={scrollAreaRef}
              className="h-full pr-4"
              onScroll={handleScroll}
            >
              <div className="space-y-4 py-2">
                {sortedMessages.map((msg) => (
                  <div key={msg.id} className="rounded-lg bg-muted p-3">
                    <p className="text-sm md:text-base">{msg.content}</p>
                    {msg.imageUrl && (
                      <div className="mt-2">
                        <img
                          src={msg.imageUrl}
                          alt="Message attachment"
                          className="rounded-md max-h-60 object-contain"
                        />
                      </div>
                    )}
                    <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                      <span>
                        {formatDistanceToNow(Number(msg.timestamp), { addSuffix: true })}
                      </span>
                      <span>•</span>
                      <span>
                        {Number(msg.latitude).toFixed(4)}, {Number(msg.longitude).toFixed(4)}
                      </span>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>
            {showScrollButton && (
              <Button
                variant="outline"
                size="icon"
                className="fixed bottom-6 right-6 rounded-full shadow-lg"
                onClick={scrollToBottom}
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
