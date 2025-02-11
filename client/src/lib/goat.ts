// Mock implementation of GOAT SDK functionality
// This provides similar functionality to what was shown in the GitHub example

interface Place {
  name: string;
  distance: number;
  type: string;
  latitude: number;
  longitude: number;
}

interface Feature {
  properties: {
    name?: string;
    distance?: number;
    amenity?: string;
    type?: string;
    street?: string;
    city?: string;
  };
  geometry: {
    coordinates: [number, number];
  };
}

interface FeatureCollection {
  features: Feature[];
}

async function getNearbyPlaces(
  latitude: number,
  longitude: number,
  radius: number = 1000 // Default radius in meters
): Promise<Place[]> {
  try {
    // Simulate fetching nearby places
    // In a real implementation, this would call an actual geocoding API
    const mockPlaces: Place[] = [
      {
        name: "Central Park",
        distance: Math.random() * radius,
        type: "park",
        latitude: latitude + (Math.random() - 0.5) * 0.01,
        longitude: longitude + (Math.random() - 0.5) * 0.01,
      },
      {
        name: "City Library",
        distance: Math.random() * radius,
        type: "library",
        latitude: latitude + (Math.random() - 0.5) * 0.01,
        longitude: longitude + (Math.random() - 0.5) * 0.01,
      },
      {
        name: "Local Café",
        distance: Math.random() * radius,
        type: "cafe",
        latitude: latitude + (Math.random() - 0.5) * 0.01,
        longitude: longitude + (Math.random() - 0.5) * 0.01,
      },
    ];

    return mockPlaces.sort((a, b) => a.distance - b.distance);
  } catch (error) {
    console.error('Error fetching nearby places:', error);
    return [];
  }
}

async function getLocationContext(latitude: number, longitude: number): Promise<string> {
  // Simulate reverse geocoding
  // In a real implementation, this would call an actual reverse geocoding API
  const mockLocations = [
    "Downtown District",
    "Harbor View Area",
    "University District",
    "Historic Center",
    "Business Quarter"
  ];

  // Use the coordinates to deterministically select a location
  const index = Math.floor(Math.abs(Math.sin(latitude + longitude) * mockLocations.length));
  return mockLocations[index];
}

export type { Place };
export { getNearbyPlaces, getLocationContext };