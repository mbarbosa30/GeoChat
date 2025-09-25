# Overview

This is a location-based real-time chat application that allows users to send and receive messages with geographic coordinates. The application displays messages on an interactive map and filters them by proximity using a configurable radius. Users can share their location, send text messages with optional images, and view messages from other users in their vicinity. The application includes features like real-time WebSocket communication, geolocation integration, image sharing, and a modern UI built with shadcn/ui components.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React with TypeScript using Vite as the build tool
- **UI Library**: shadcn/ui components built on top of Radix UI primitives
- **Styling**: Tailwind CSS with custom theming support via JSON configuration
- **State Management**: React hooks for local state, TanStack Query for server state management
- **Routing**: Wouter for lightweight client-side routing
- **Real-time Communication**: WebSocket connection for live message updates

## Backend Architecture
- **Framework**: Express.js with TypeScript
- **API Design**: RESTful endpoints with WebSocket support for real-time features
- **WebSocket Integration**: Native WebSocket server for broadcasting messages
- **Error Handling**: Centralized error middleware with proper status codes
- **Development Setup**: Vite middleware integration for hot reloading

## Data Storage
- **Database**: PostgreSQL using Neon serverless infrastructure
- **ORM**: Drizzle ORM with type-safe schema definitions
- **Schema**: Single messages table with geolocation coordinates, content, timestamps, and optional image URLs
- **Migrations**: Drizzle Kit for database schema management

## Geolocation Features
- **Location Services**: Browser Geolocation API for user positioning
- **Distance Calculations**: Haversine formula for calculating distances between coordinates
- **Proximity Filtering**: Configurable radius slider for message filtering (default 100km)
- **Mock Location Context**: Placeholder integration for nearby places and location context

## Real-time Communication
- **WebSocket Protocol**: Custom message types for chat messages, history, and errors
- **Connection Management**: Automatic reconnection logic with 5-second intervals
- **Message Broadcasting**: Server-side message distribution to all connected clients
- **Client-side Updates**: Live message feed updates without page refresh

## Image Handling
- **Upload Interface**: File input with image preview functionality
- **Format Support**: Base64 encoding for image storage and transmission
- **UI Integration**: Image attachment button with preview and removal options

## External Dependencies

- **Database Provider**: Neon serverless PostgreSQL for cloud database hosting
- **UI Components**: Radix UI primitives for accessible component foundation
- **Maps Integration**: Prepared structure for map display (implementation pending)
- **Date Handling**: date-fns library for timestamp formatting and relative time display
- **Development Tools**: Replit-specific Vite plugins for theme management and error overlay