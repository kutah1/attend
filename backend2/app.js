import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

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

// Middleware imports
import supabaseMiddleware from './middleware/supabaseMiddleware.js';

const app = express();

// Standard middleware
app.use(express.json());
app.use(cors());
app.use(helmet());
app.use(morgan('dev'));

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