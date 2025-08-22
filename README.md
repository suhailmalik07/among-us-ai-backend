# WebSocket Chat Server

A real-time chat server built with Express.js and WebSocket for the Among Us AI project.

## Features

- **Real-time messaging** via WebSocket
- **User management** with automatic naming
- **Typing indicators** for better UX
- **Room support** for different chat channels
- **REST API endpoints** for server management
- **Health monitoring** and client statistics
- **Graceful shutdown** handling

## Setup

1. **Install dependencies:**
   ```bash
   cd server
   npm install
   ```

2. **Create environment file:**
   ```bash
   # Create .env file with:
   PORT=3001
   WS_PORT=3002
   NODE_ENV=development
   ```

3. **Run the server:**
   ```bash
   # Development mode
   npm run dev
   
   # Production mode
   npm run build
   npm start
   ```

## API Endpoints

- `GET /api/health` - Server health and client count
- `GET /api/clients` - List connected clients
- `POST /api/broadcast` - Send system message to all clients

## WebSocket Message Types

### Client to Server:
- `message` - Send chat message
- `typing` - Start typing indicator
- `stop-typing` - Stop typing indicator

### Server to Client:
- `message` - Chat message from other users
- `join` - User joined notification
- `leave` - User left notification
- `typing` - User typing indicator
- `stop-typing` - User stopped typing
- `system` - System messages

## Message Format

```typescript
interface ChatMessage {
  type: 'message' | 'join' | 'leave' | 'typing' | 'stop-typing';
  id: string;
  sender: string;
  content?: string;
  timestamp: Date;
  room?: string;
}
```

## Client Connection

Connect to the WebSocket server at:
```
ws://localhost:3002
```

## Development

The server runs on:
- **HTTP**: Port 3001
- **WebSocket**: Port 3002

## Dependencies

- Express.js - HTTP server framework
- ws - WebSocket implementation
- CORS - Cross-origin resource sharing
- dotenv - Environment variable management
