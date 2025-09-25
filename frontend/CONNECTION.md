# Frontend-Backend Connection Guide

## Connection Configuration

The frontend app is configured to connect to the backend server running on port 5000. This configuration is set in two places:

1. **API Client Configuration**:
   - The apiClient.js file is set to use `http://localhost:5000` by default
   - This can be overridden with the `VITE_API_BASE_URL` environment variable

2. **Environment Variables**:
   - The frontend's `.env` file contains `VITE_API_BASE_URL=http://localhost:5000`
   - In production, this would be updated to point to your production API endpoint

## Testing Backend Connectivity

There are multiple ways to verify that the frontend is properly connected to the backend:

### Development Connection Tester

When running in development mode, the app includes a built-in connection tester that appears in the bottom-right corner of the screen. This tool:
- Shows the current connection status
- Displays the backend API version and health information
- Provides a refresh button to test connectivity

### Manual API Testing

You can manually test the API connection by:

1. Opening your browser's developer tools (F12)
2. Entering the following in the console:
   ```javascript
   fetch('http://localhost:5000/health')
     .then(response => response.json())
     .then(data => console.log('API Health:', data))
     .catch(error => console.error('API Error:', error));
   ```

### Health Indicators

The application includes several visual indicators of backend connectivity:
- The SyncStatusIndicator component shows cloud connection status
- The OfflineBanner appears when you're offline
- Toast notifications inform you about connection changes

## Troubleshooting Connection Issues

If you're experiencing connection problems between the frontend and backend:

1. **Verify Backend is Running**:
   - Check that the backend server is running on port 5000
   - Look for the "Attendance backend listening on port 5000" message in the terminal

2. **Check for Port Conflicts**:
   - Make sure no other service is using port 5000
   - You can change the port in both backend's server.js and frontend's .env file if needed

3. **CORS Issues**:
   - The backend is configured with CORS to allow requests from the frontend
   - If you see CORS errors, check that the frontend origin is allowed in the backend CORS configuration

4. **Network Issues**:
   - If running in different environments, ensure the network allows the connection
   - For Docker or containerized setups, make sure proper port forwarding is configured

5. **Environment Variables**:
   - Verify that environment variables are correctly loaded
   - Check for any overrides in .env.local or other environment files

## API Health Endpoint

The backend provides a health endpoint at `/health` that returns:
- The current status of the backend API
- The availability of cloud synchronization (Supabase)
- The API version and timestamp

This endpoint is used by the frontend to verify connectivity and display accurate status information to users.