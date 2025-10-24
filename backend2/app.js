import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';

// Core utilities
import { initializeUploadDirectories } from './utils/uploadHandler.js';
import { getDbConnection } from './config/db.js';

// Route imports
import healthRoutes from './routes/health.js';
import schoolRoutes from './routes/schools.js';
import classRoutes from './routes/classes.js';
import teacherRoutes from './routes/teachers.js';
import studentRoutes from './routes/students.js';
import attendanceRoutes from './routes/attendance.js';
import reportRoutes from './routes/reports.js';
import backupRoutes from './routes/backup.js';
import adminRoutes from './routes/admin.js';
import gamificationRoutes from './routes/gamification.js';
import syncRoutes from './routes/sync.js';
import authRoutes from './routes/auth.js';
import documentRoutes from './routes/documents.js';
import documentLinksRoutes from './routes/documentLinks.js';
import attendanceQueueRoutes from './routes/attendanceQueue.js';

// Middleware imports
import supabaseMiddleware from './middleware/supabaseMiddleware.js';

const app = express();

// Initialize core system paths
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100 // limit each IP to 100 requests per windowMs
});

// Standard middleware
app.use(compression()); // Enable compression
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cors());
app.use(helmet());
app.use(morgan('dev'));
app.use(limiter);

// Initialize upload directories
initializeUploadDirectories().catch(console.error);

// Initialize database and test connection


// Custom middleware
app.use(supabaseMiddleware);

// Routes
app.use('/health', healthRoutes);
app.use('/schools', schoolRoutes);
app.use('/classes', classRoutes);
app.use('/teachers', teacherRoutes);
app.use('/students', studentRoutes);
app.use('/attendance', attendanceRoutes);
app.use('/reports', reportRoutes);
app.use('/backup', backupRoutes);
app.use('/admin', adminRoutes);
app.use('/gamification', gamificationRoutes);
app.use('/sync', syncRoutes);
app.use('/auth', authRoutes);
app.use('/documents', documentRoutes);
app.use('/document-links', documentLinksRoutes);
app.use('/attendance-queue', attendanceQueueRoutes);
app.use('/auth', authRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

export default app;