import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server } from 'socket.io';
import sequelize from './config/database.js';
import minioClient from './config/minioClient.js';
import './models/index.js'; 
import authRoutes from './routes/auth.routes.js';
import fileRoutes from './routes/file.routes.js';

// --- Background Job Imports ---
import { Queue } from 'bullmq';
import { redisConnection } from './config/redisConnection.js';
// Importing these files starts the worker listeners automatically
import './workers/cleanup.worker.js';
import './workers/dedup.worker.js';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const PORT = process.env.BACKEND_PORT || 8000;
const BUCKET_NAME = process.env.MINIO_BUCKET_NAME;

// --- Socket.io Setup ---
const io = new Server(httpServer, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"]
  }
});

io.on('connection', (socket) => {
  // console.log('A user connected via WebSocket:', socket.id);
  socket.on('disconnect', () => {
    // console.log('User disconnected:', socket.id);
  });
});

// --- Middleware ---
app.use(cors({
  origin: 'http://localhost:5173',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-chunk-index', 'x-chunk-checksum'],
  credentials: true
}));
app.use(express.json());

// Make 'io' accessible in our controllers
app.use((req, res, next) => {
  req.io = io;
  next();
});

// --- Routes ---
app.get('/api/health', (req, res) => {
  res.json({ message: 'Server is running!' });
});
app.use('/api/auth', authRoutes);
app.use('/api/files', fileRoutes);

// --- Start Server ---
const startServer = async () => {
  try {
    await sequelize.authenticate();
    console.log('Database connection has been established successfully.');
    
    await sequelize.sync({ alter: true });
    console.log('All models were synchronized successfully.');

    const bucketExists = await minioClient.bucketExists(BUCKET_NAME);
    if (!bucketExists) {
      console.log(`Bucket "${BUCKET_NAME}" not found. Creating...`);
      await minioClient.makeBucket(BUCKET_NAME);
    }
    console.log(`MinIO connection successful. Bucket "${BUCKET_NAME}" ready.`);

    // --- 1. Cleanup Queue Setup ---
    const cleanupQueue = new Queue('CleanupQueue', { connection: redisConnection });
    
    // Run every day at midnight ('0 0 * * *')
    await cleanupQueue.add('daily-cleanup', {}, {
      repeat: { pattern: '0 0 * * *' } 
    });

    // --- 2. Deduplication Queue Setup ---
    const dedupeQueue = new Queue('DedupeQueue', { connection: redisConnection });
    
    // Run every day at 3:00 AM ('0 3 * * *')
    await dedupeQueue.add('daily-dedupe', {}, {
      repeat: { pattern: '0 3 * * *' } 
    });
    
    // Run immediately for testing
    await dedupeQueue.add('test-run-now', {});

    console.log('🕒 Background jobs scheduled: Cleanup & Deduplication active.');

    // --- Start HTTP Server ---
    httpServer.listen(PORT, () => {
      console.log(`Backend server is running on http://localhost:${PORT}`);
      console.log(`Socket.io is ready for connections.`);
    });

  } catch (error) {
    console.error('Unable to start the server:', error);
  }
};

startServer();