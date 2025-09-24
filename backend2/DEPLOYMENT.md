# Deployment Guide

This document provides instructions for deploying the Attendance Management System backend to various environments.

## Table of Contents
- [Local Deployment](#local-deployment)
- [Docker Deployment](#docker-deployment)
- [Cloud Deployment](#cloud-deployment)
- [Environment Configuration](#environment-configuration)
- [Database Setup](#database-setup)
- [Security Considerations](#security-considerations)
- [Monitoring and Maintenance](#monitoring-and-maintenance)

## Local Deployment

### Prerequisites
- Node.js (v14 or higher)
- npm (v6 or higher)
- Git

### Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/attendance.git
   cd attendance/backend2
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Create environment file**
   Create a `.env` file in the root directory (see [Environment Configuration](#environment-configuration))

4. **Start the server**
   ```bash
   npm start
   ```

   The server will be available at `http://localhost:5000` (or the port specified in your `.env` file).

## Docker Deployment

### Prerequisites
- Docker
- Docker Compose (optional, for multi-container deployments)

### Steps

1. **Create a Dockerfile**
   ```dockerfile
   FROM node:18-alpine

   WORKDIR /app

   COPY package*.json ./
   
   RUN npm install
   
   COPY . .
   
   EXPOSE 5000
   
   CMD ["npm", "start"]
   ```

2. **Create a .dockerignore file**
   ```
   node_modules
   npm-debug.log
   .env
   *.db
   ```

3. **Build the Docker image**
   ```bash
   docker build -t attendance-backend .
   ```

4. **Run the Docker container**
   ```bash
   docker run -p 5000:5000 --env-file .env attendance-backend
   ```

### Docker Compose (Optional)

For a multi-container setup, create a `docker-compose.yml` file:

```yaml
version: '3'
services:
  api:
    build: .
    ports:
      - "5000:5000"
    env_file: .env
    volumes:
      - ./data:/app/data
    restart: unless-stopped
```

Run with:
```bash
docker-compose up -d
```

## Cloud Deployment

### AWS Elastic Beanstalk

1. **Install the EB CLI**
   ```bash
   pip install awsebcli
   ```

2. **Initialize EB project**
   ```bash
   eb init
   ```

3. **Create the environment**
   ```bash
   eb create attendance-backend-prod
   ```

4. **Configure environment variables**
   ```bash
   eb setenv JWT_SECRET=your_secret_key SUPABASE_URL=your_supabase_url
   ```

5. **Deploy the application**
   ```bash
   eb deploy
   ```

### Heroku

1. **Install Heroku CLI**
   ```bash
   npm install -g heroku
   ```

2. **Login to Heroku**
   ```bash
   heroku login
   ```

3. **Create Heroku app**
   ```bash
   heroku create attendance-backend
   ```

4. **Configure environment variables**
   ```bash
   heroku config:set JWT_SECRET=your_secret_key SUPABASE_URL=your_supabase_url
   ```

5. **Deploy the application**
   ```bash
   git push heroku main
   ```

### Digital Ocean App Platform

1. Create a new app on Digital Ocean App Platform
2. Connect to your GitHub repository
3. Configure environment variables in the app settings
4. Deploy the application

## Environment Configuration

Create a `.env` file with the following variables:

```
# Server Configuration
PORT=5000
NODE_ENV=production

# Security
JWT_SECRET=your_secure_jwt_secret_key
DEVICE_SALT=your_secure_device_salt

# Database Configuration
# For production, change to a persistent path
DATABASE_PATH=./attendance.db

# Supabase Configuration (for cloud sync)
SUPABASE_URL=your_supabase_url
SUPABASE_KEY=your_supabase_key

# Logging
LOG_LEVEL=info

# Rate Limiting
RATE_LIMIT_WINDOW=15
RATE_LIMIT_MAX=100
```

## Database Setup

The application uses SQLite by default, which creates a local database file.

### For production environments, consider:

1. **Set a persistent database path**
   ```
   DATABASE_PATH=/var/data/attendance.db
   ```

2. **Setup database backup**
   ```bash
   # Example cron job for daily backups
   0 0 * * * cp /var/data/attendance.db /var/backups/attendance-$(date +\%Y\%m\%d).db
   ```

3. **For larger deployments, consider migrating to PostgreSQL**
   - Update the database configuration in `config/db.js`
   - Update environment variables accordingly

## Security Considerations

1. **Set strong secrets**
   - Use a strong, unique JWT_SECRET (at least 32 characters)
   - Rotate secrets periodically

2. **Setup HTTPS**
   - In production, always use HTTPS
   - Configure SSL certificate with your hosting provider
   - Or use a reverse proxy like Nginx with Let's Encrypt

3. **Configure CORS properly**
   ```javascript
   // In app.js
   app.use(cors({
     origin: ['https://your-frontend-domain.com'],
     methods: ['GET', 'POST', 'PUT', 'DELETE'],
     allowedHeaders: ['Content-Type', 'Authorization'],
   }));
   ```

4. **Set security headers**
   ```javascript
   // In app.js
   app.use(helmet());
   ```

## Monitoring and Maintenance

### Logging

The application uses a structured logging system. Logs can be found in:

- Console output
- `logs/` directory (if file logging is enabled)

### Health Checks

Use the `/health` endpoint to monitor the application's health:

```bash
curl http://your-api-domain.com/health
```

### Performance Monitoring

For production environments, consider using:

1. **New Relic**
   ```bash
   npm install newrelic
   ```
   Then configure according to New Relic documentation.

2. **Datadog**
   ```bash
   npm install dd-trace
   ```

3. **Prometheus + Grafana**
   ```bash
   npm install prom-client
   ```

### Scaling Considerations

For high-load environments:

1. **Use a load balancer**
   - AWS ELB
   - Nginx
   - HAProxy

2. **Implement a caching layer**
   - Redis for response caching
   - In-memory caching for frequent lookups

3. **Database optimization**
   - Add indexes for frequently queried fields
   - Consider read replicas for reporting features

## Troubleshooting

### Common Issues

1. **Server won't start**
   - Check for port conflicts
   - Verify environment variables
   - Check database connection

2. **Database errors**
   - Verify file permissions for SQLite database
   - Check database path configuration
   - Ensure database migrations have run

3. **Authentication issues**
   - Verify JWT_SECRET is consistent
   - Check token expiration settings
   - Ensure proper Authorization headers

### Getting Help

For additional support:
- Check the project's GitHub Issues page
- Refer to the documentation in the `/docs` directory
- Contact the development team at support@example.com