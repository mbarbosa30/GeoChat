import { useEffect, useState, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { toast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { createWebSocket } from "@/lib/websocket";
import { getCurrentPosition } from "@/lib/geolocation";
import { calculateDistance, convertImageToBase64 } from "@/lib/utils";
import { getNearbyPlaces, getLocationContext, type Place } from "@/lib/goat";
import { Message } from "@shared/schema";
import { AlertCircle, Send, MapPin, Image as ImageIcon, X, ArrowDown } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export default function Chat() {
  // Existing state variables
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [radius, setRadius] = useState([100]); // Default to 100km
  const [position, setPosition] = useState<GeolocationPosition | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);

  // New state variables for GOAT integration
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

  useEffect(() => {
    getCurrentPosition()
      .then(pos => {
        setPosition(pos);
        // After getting position, if we have messages, adjust radius if needed
        if (messages.length > 0) {
          const minRadius = findMinimumRadius();
          setRadius([minRadius]);
        }
      })
      .catch((err) => setError("Please enable location access to use the chat"));

    const ws = createWebSocket();
    wsRef.current = ws;

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      switch (data.type) {
        case "message":
          setMessages(prev => {
            const newMessages = [...prev, data.message];
            // Adjust radius if this is the first message or if it's closer than current radius
            if (position && (prev.length === 0 || radius[0] < findMinimumRadius())) {
              const minRadius = findMinimumRadius();
              setRadius([minRadius]);
            }
            return newMessages;
          });
          scrollToBottom();
          break;
        case "history":
          setMessages(data.messages);
          // After receiving message history, adjust radius if needed
          if (position) {
            const minRadius = findMinimumRadius();
            setRadius([minRadius]);
          }
          scrollToBottom();
          break;
        case "error":
          toast({ title: "Error", description: data.message, variant: "destructive" });
          break;
      }
    };

    return () => ws.close();
  }, []);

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
    .sort((a, b) => Number(b.timestamp) - Number(a.timestamp)); // Sort by timestamp, newest first

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              <p>{error}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-2xl p-4">
      <div className="fixed top-0 left-0 right-0 bg-background z-10">
        <div className="container mx-auto max-w-2xl p-4 space-y-4">
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Radius: {radius[0]}km</label>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">
                      {locationContext || (position ? "Location active" : "Detecting location...")}
                    </span>
                  </div>
                </div>
                <Slider
                  value={radius}
                  onValueChange={setRadius}
                  max={10000}
                  min={1}
                  step={1}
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
                {[...filteredMessages].reverse().map((msg) => {
                  const distance = position
                    ? calculateDistance(
                        position.coords.latitude,
                        position.coords.longitude,
                        Number(msg.latitude),
                        Number(msg.longitude)
                      ).toFixed(1)
                    : null;

                  return (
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
                        <span>{formatDistanceToNow(Number(msg.timestamp), { addSuffix: true })}</span>
                        {distance && (
                          <>
                            <span>•</span>
                            <span>{distance}km away</span>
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
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
            )}
          </CardContent>
          <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t space-y-2 max-w-2xl mx-auto">
            {imagePreview && (
              <div className="relative w-20 h-20">
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="w-full h-full object-cover rounded-md"
                />
                <button
                  onClick={() => {
                    setSelectedImage(null);
                    setImagePreview(null);
                  }}
                  className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            <form onSubmit={handleSubmit} className="flex gap-2">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                ref={fileInputRef}
                onChange={handleImageSelect}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => fileInputRef.current?.click()}
                disabled={!position}
              >
                <ImageIcon className="h-4 w-4" />
              </Button>
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type a message..."
                className="flex-1"
              />
              <Button type="submit" disabled={!position}>
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </Card>
      </div>
    </div>
  );
}