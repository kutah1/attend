import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';
import winston from 'winston';

// Winston Logger setup
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' }),
  ],
});

// Core utilities
import { initializeUploadDirectories } from './utils/uploadHandler.js';
import { getDbConnection } from './config/database.js';

// Route imports
import healthRoutes from './routes/health.js';
import syncRoutes from './routes/sync.js';
import authRoutes from './routes/auth.js';

const app = express();

// Initialize core system paths
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ✅ Proper CORS configuration
app.use(
  cors({
    origin: 'http://localhost:5173', // your Vite dev server
    credentials: true, // allow cookies or session tokens
  })
);

// Security and utility middlewares
app.use(helmet());
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(morgan('dev'));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
});
app.use(limiter);

// Initialize upload directories
initializeUploadDirectories().catch(error =>
  logger.error('Error initializing upload directories:', error)
);

// Routes
app.use('/health', healthRoutes);
app.use('/sync', syncRoutes);
app.use('/auth', authRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

export default app;
