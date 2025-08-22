import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import cors from 'cors';

// Load environment variables
// config();

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

// Middleware
app.use(cors());
app.use(express.json());

// Store connected clients
const clients = new Map<string, WebSocket>();
const clientNames = new Map<string, string>();

// Message types
interface ChatMessage {
  type: 'message' | 'join' | 'leave' | 'typing' | 'stop-typing';
  id: string;
  sender: string;
  content?: string;
  timestamp: Date;
  room?: string;
}

interface SystemMessage {
  type: 'system';
  content: string;
  timestamp: Date;
}

// WebSocket connection handling
wss.on('connection', (ws: WebSocket, request) => {
  const clientId = generateClientId();
  const clientName = `User_${Math.floor(Math.random() * 1000)}`;
  
  console.log(`New client connected: ${clientId} (${clientName})`);
  
  // Store client information
  clients.set(clientId, ws);
  clientNames.set(clientId, clientName);
  
  // Send welcome message
  const welcomeMessage: SystemMessage = {
    type: 'system',
    content: `Welcome ${clientName}! You are now connected to the chat.`,
    timestamp: new Date()
  };
  
  ws.send(JSON.stringify(welcomeMessage));
  
  // Broadcast new user joined
  broadcastToAll({
    type: 'join',
    id: clientId,
    sender: clientName,
    timestamp: new Date()
  }, clientId);
  
  // Handle incoming messages
  ws.on('message', (data: Buffer) => {
    try {
      const message: ChatMessage = JSON.parse(data.toString());
      console.log(`Received message from ${clientName}:`, message);
      
      // Process different message types
      switch (message.type) {
        case 'message':
          if (message.content && message.content.trim()) {
            const chatMessage: ChatMessage = {
              type: 'message',
              id: generateMessageId(),
              sender: clientNames.get(clientId) || 'Unknown',
              content: message.content.trim(),
              timestamp: new Date(),
              room: message.room || 'general'
            };
            
            // Broadcast message to all clients
            broadcastToAll(chatMessage);
            
            // Log message
            console.log(`[${chatMessage.room}] ${chatMessage.sender}: ${chatMessage.content}`);
          }
          break;
          
        case 'typing':
          broadcastToOthers({
            type: 'typing',
            id: clientId,
            sender: clientNames.get(clientId) || 'Unknown',
            timestamp: new Date()
          }, clientId);
          break;
          
        case 'stop-typing':
          broadcastToOthers({
            type: 'stop-typing',
            id: clientId,
            sender: clientNames.get(clientId) || 'Unknown',
            timestamp: new Date()
          }, clientId);
          break;
      }
    } catch (error) {
      console.error('Error processing message:', error);
      ws.send(JSON.stringify({
        type: 'system',
        content: 'Error processing your message. Please try again.',
        timestamp: new Date()
      }));
    }
  });
  
  // Handle client disconnection
  ws.on('close', () => {
    console.log(`Client disconnected: ${clientId} (${clientName})`);
    
    // Remove client from storage
    clients.delete(clientId);
    clientNames.delete(clientId);
    
    // Broadcast user left
    broadcastToAll({
      type: 'leave',
      id: clientId,
      sender: clientName,
      timestamp: new Date()
    });
  });
  
  // Handle errors
  ws.on('error', (error) => {
    console.error(`WebSocket error for client ${clientId}:`, error);
  });
});

// Broadcast message to all connected clients
function broadcastToAll(message: ChatMessage | SystemMessage, excludeClientId?: string) {
  const messageStr = JSON.stringify(message);
  
  clients.forEach((client, clientId) => {
    if (clientId !== excludeClientId && client.readyState === WebSocket.OPEN) {
      client.send(messageStr);
    }
  });
}

// Broadcast message to all clients except the sender
function broadcastToOthers(message: ChatMessage | SystemMessage, excludeClientId: string) {
  broadcastToAll(message, excludeClientId);
}

// Utility functions
function generateClientId(): string {
  return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

function generateMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// REST API endpoints
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    connectedClients: clients.size,
    totalClients: Array.from(clientNames.values())
  });
});

app.get('/api/clients', (req, res) => {
  res.json({
    count: clients.size,
    clients: Array.from(clientNames.values())
  });
});

app.post('/api/broadcast', (req, res) => {
  const { message } = req.body;
  
  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'Message is required and must be a string' });
  }
  
  const systemMessage: SystemMessage = {
    type: 'system',
    content: message,
    timestamp: new Date()
  };
  
  broadcastToAll(systemMessage);
  
  res.json({
    success: true,
    message: 'Broadcast sent successfully',
    timestamp: systemMessage.timestamp
  });
});

// Error handling middleware
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Server error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: err.message
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not found',
    message: 'The requested endpoint does not exist'
  });
});

// Start server
const PORT =  3001;
const WS_PORT =  3002;

server.listen(PORT, () => {
  console.log(`🚀 HTTP Server running on port ${PORT}`);
  console.log(`🔌 WebSocket Server running on port ${WS_PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/api/health`);
  console.log(`👥 Connected clients: ${clients.size}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down server...');
  
  // Close all WebSocket connections
  wss.clients.forEach((client) => {
    client.close();
  });
  
  // Close HTTP server
  server.close(() => {
    console.log('✅ Server closed successfully');
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Received SIGTERM, shutting down gracefully...');
  
  wss.clients.forEach((client) => {
    client.close();
  });
  
  server.close(() => {
    console.log('✅ Server closed successfully');
    process.exit(0);
  });
});


