import { useEffect, useState, useRef, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { toast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { createWebSocket } from "@/lib/websocket";
import { getCurrentPosition } from "@/lib/geolocation";
import { calculateDistance, convertImageToBase64 } from "@/lib/utils";
import { getNearbyPlaces, getLocationContext, type Place } from "@/lib/goat";
import { Message } from "@shared/schema";
import { AlertCircle, Send, MapPin, Image as ImageIcon, X, ArrowDown, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export default function Chat() {
  // State variables
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [radius, setRadius] = useState([100]); // Default to 100km
  const [position, setPosition] = useState<GeolocationPosition | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isConnecting, setIsConnecting] = useState(true);

  // State variables for location context
  const [nearbyPlaces, setNearbyPlaces] = useState<Place[]>([]);
  const [locationContext, setLocationContext] = useState<string>('');

  // Existing refs
  const wsRef = useRef<WebSocket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  // Function to update nearby places
  const updateNearbyPlaces = async () => {
    if (!position) return;
    const places = await getNearbyPlaces(
      position.coords.latitude,
      position.coords.longitude,
      radius[0] * 1000 // Convert km to meters
    );
    setNearbyPlaces(places);
  };

  // Update location context when position changes
  useEffect(() => {
    if (position) {
      getLocationContext(position.coords.latitude, position.coords.longitude)
        .then(setLocationContext);
      updateNearbyPlaces();
    }
  }, [position]);

  // Update nearby places when radius changes
  useEffect(() => {
    updateNearbyPlaces();
  }, [radius]);

  const setupWebSocketHandlers = useCallback((ws: WebSocket) => {
    ws.onopen = () => {
      setIsConnecting(false);
    };

    ws.onerror = () => {
      setIsLoading(false);
      setError("Connection error. Please refresh the page.");
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      switch (data.type) {
        case "message":
          setMessages(prev => [...prev, data.message]);
          scrollToBottom();
          break;
        case "history":
          setMessages(data.messages);
          setIsLoading(false);
          scrollToBottom();
          break;
        case "error":
          toast({ title: "Error", description: data.message, variant: "destructive" });
          break;
      }
    };
  }, []);

  const handleReconnect = useCallback((newWs: WebSocket) => {
    wsRef.current = newWs;
    setupWebSocketHandlers(newWs);
    setIsConnecting(true);
  }, [setupWebSocketHandlers]);

  useEffect(() => {
    getCurrentPosition()
      .then(pos => {
        setPosition(pos);
      })
      .catch(() => setError("Please enable location access to use the chat"));

    const ws = createWebSocket(handleReconnect);
    wsRef.current = ws;
    setupWebSocketHandlers(ws);

    // Connection timeout - if we don't receive history in 15 seconds, show error
    const connectionTimeout = setTimeout(() => {
      if (isLoading && !error) {
        setIsLoading(false);
        setError("Connection timed out. Please refresh the page.");
      }
    }, 15000);

    return () => {
      clearTimeout(connectionTimeout);
      ws.close();
    };
  }, [handleReconnect, setupWebSocketHandlers]);

  // Function to find the minimum radius needed to show at least one message
  const findMinimumRadius = () => {
    if (!position || messages.length === 0) return 100; // Default to 100km if no position or messages

    const distances = messages.map(msg =>
      calculateDistance(
        position.coords.latitude,
        position.coords.longitude,
        Number(msg.latitude),
        Number(msg.longitude)
      )
    );

    const minDistance = Math.min(...distances);
    return Math.max(100, Math.ceil(minDistance)); // Return at least 100km or the distance to nearest message
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const target = event.target as HTMLDivElement;
    const isScrolledUp = target.scrollTop < target.scrollHeight - target.clientHeight - 100;
    setShowScrollButton(isScrolledUp);
  };

  // Scroll to bottom when radius changes
  useEffect(() => {
    scrollToBottom();
  }, [radius]);

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        toast({
          title: "Error",
          description: "Image size should be less than 5MB",
          variant: "destructive"
        });
        return;
      }
      setSelectedImage(file);
      const preview = URL.createObjectURL(file);
      setImagePreview(preview);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!position || !input.trim() || !wsRef.current) return;

    let imageUrl = undefined;
    if (selectedImage) {
      try {
        imageUrl = await convertImageToBase64(selectedImage);
      } catch (err) {
        toast({
          title: "Error",
          description: "Failed to process image",
          variant: "destructive"
        });
        return;
      }
    }

    wsRef.current.send(
      JSON.stringify({
        type: "message",
        content: input.trim(),
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        ...(imageUrl ? { imageUrl } : {}),
      })
    );

    setInput("");
    setSelectedImage(null);
    setImagePreview(null);
  };

  const filteredMessages = messages
    .filter((msg) => {
      if (!position) return false;
      const distance = calculateDistance(
        position.coords.latitude,
        position.coords.longitude,
        Number(msg.latitude),
        Number(msg.longitude)
      );
      return distance <= radius[0];
    })
    .sort((a, b) => Number(a.timestamp) - Number(b.timestamp)); // Sort by timestamp, oldest first (for display)

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4" data-testid="error-container">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              <p data-testid="text-error-message">{error}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading || !position) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4" data-testid="loading-container">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <div className="text-center space-y-2">
                <p className="font-medium" data-testid="text-loading-title">
                  {!position ? "Getting your location..." : "Loading messages..."}
                </p>
                <p className="text-sm text-muted-foreground" data-testid="text-loading-description">
                  {!position 
                    ? "Please allow location access when prompted" 
                    : "Connecting to chat..."}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-2xl p-4" data-testid="chat-container">
      <div className="fixed top-0 left-0 right-0 bg-background z-10">
        <div className="container mx-auto max-w-2xl p-4 space-y-4">
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium" data-testid="text-radius-label">Radius: {radius[0]}km</label>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground" data-testid="text-location-status">
                      {locationContext || (position ? "Location active" : "Detecting location...")}
                    </span>
                    {isConnecting && (
                      <Loader2 className="h-3 w-3 animate-spin" data-testid="icon-connecting" />
                    )}
                  </div>
                </div>
                <Slider
                  value={radius}
                  onValueChange={setRadius}
                  max={10000}
                  min={1}
                  step={1}
                  data-testid="slider-radius"
                />
                {nearbyPlaces.length > 0 && (
                  <div className="mt-4">
                    <h3 className="text-sm font-medium mb-2">Nearby Places:</h3>
                    <div className="flex gap-2 overflow-x-auto pb-2">
                      {nearbyPlaces.map((place, index) => (
                        <Button
                          key={index}
                          variant="outline"
                          size="sm"
                          className="whitespace-nowrap"
                          data-testid={`button-place-${index}`}
                          onClick={() => {
                            setInput(prev =>
                              prev + (prev ? ' ' : '') + `Near ${place.name}`
                            );
                          }}
                        >
                          {place.name} ({(place.distance / 1000).toFixed(1)}km)
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="mt-[200px]">
        <Card className="min-h-[75vh] flex flex-col relative pb-32">
          <CardContent className="flex-1 p-4">
            <ScrollArea
              ref={scrollAreaRef}
              className="h-full pr-4"
              onScroll={handleScroll}
            >
              <div className="space-y-4 py-2">
                {filteredMessages.map((msg) => {
                  const distance = position
                    ? calculateDistance(
                        position.coords.latitude,
                        position.coords.longitude,
                        Number(msg.latitude),
                        Number(msg.longitude)
                      ).toFixed(1)
                    : null;

                  return (
                    <div key={msg.id} className="rounded-lg bg-muted p-3" data-testid={`card-message-${msg.id}`}>
                      <p className="text-sm md:text-base" data-testid={`text-message-content-${msg.id}`}>{msg.content}</p>
                      {msg.imageUrl && (
                        <div className="mt-2">
                          <img
                            src={msg.imageUrl}
                            alt="Message attachment"
                            className="rounded-md max-h-60 object-contain"
                            data-testid={`img-message-${msg.id}`}
                          />
                        </div>
                      )}
                      <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                        <span data-testid={`text-message-time-${msg.id}`}>{formatDistanceToNow(Number(msg.timestamp), { addSuffix: true })}</span>
                        {distance && (
                          <>
                            <span>•</span>
                            <span data-testid={`text-message-distance-${msg.id}`}>{distance}km away</span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>
            {showScrollButton && (
              <Button
                variant="outline"
                size="icon"
                className="fixed bottom-36 right-6 rounded-full shadow-lg"
                onClick={scrollToBottom}
                data-testid="button-scroll-bottom"
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
            )}
          </CardContent>
          <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t space-y-2 max-w-2xl mx-auto">
            {imagePreview && (
              <div className="relative w-20 h-20" data-testid="container-image-preview">
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="w-full h-full object-cover rounded-md"
                  data-testid="img-preview"
                />
                <button
                  onClick={() => {
                    setSelectedImage(null);
                    setImagePreview(null);
                  }}
                  className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1"
                  data-testid="button-remove-image"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            <form onSubmit={handleSubmit} className="flex gap-2" data-testid="form-message">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                ref={fileInputRef}
                onChange={handleImageSelect}
                data-testid="input-file"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => fileInputRef.current?.click()}
                disabled={!position}
                data-testid="button-attach-image"
              >
                <ImageIcon className="h-4 w-4" />
              </Button>
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type a message..."
                className="flex-1"
                data-testid="input-message"
              />
              <Button type="submit" disabled={!position} data-testid="button-send">
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </Card>
      </div>
    </div>
  );
}