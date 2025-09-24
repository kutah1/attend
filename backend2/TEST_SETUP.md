# Test Setup Guide

This document provides detailed information about setting up and running tests for the Attendance Management System backend.

## Test Configuration

### Jest Configuration

The project uses Jest for testing with ES Modules support. Here's the configuration in `jest.config.json`:

```json
{
  "transform": {},
  "extensionsToTreatAsEsm": [".js"],
  "moduleNameMapper": {
    "^(\\.{1,2}/.*)\\.js$": "$1"
  },
  "testEnvironment": "node",
  "verbose": true,
  "collectCoverage": true
}
```

### Package.json Test Scripts

The following test scripts are defined in `package.json`:

```json
"scripts": {
  "test": "node --experimental-vm-modules node_modules/.bin/jest --runInBand",
  "test:watch": "node --experimental-vm-modules node_modules/.bin/jest --watch",
  "test:coverage": "node --experimental-vm-modules node_modules/.bin/jest --coverage"
}
```

## Running Tests

### Running All Tests

To run all tests:

```bash
npm test
```

### Running Specific Tests

To run tests for a specific file:

```bash
npm test -- tests/routes/health.test.js
```

### Watch Mode

To run tests in watch mode (automatically re-runs when files change):

```bash
npm run test:watch
```

### Coverage Report

To generate a test coverage report:

```bash
npm run test:coverage
```

## Test Structure

Tests are organized by endpoint categories in the `tests/routes` directory. Each test file follows a consistent pattern:

1. Import necessary modules
2. Set up test database
3. Define test cases
4. Clean up after tests

Example test structure:

```javascript
import request from 'supertest';
import app from '../../app.js';
import { initDatabase } from '../../config/db.js';

// Initialize test database before all tests
beforeAll(async () => {
  await initDatabase(':memory:');
});

describe('Health Endpoint', () => {
  it('should return 200 OK for health check', async () => {
    const response = await request(app).get('/health');
    expect(response.statusCode).toBe(200);
    expect(response.body.status).toBe('ok');
  });
});
```

## Mocking

For tests that require mocking, we use Jest's mocking capabilities:

```javascript
// Example of mocking a service
jest.mock('../../services/EmailService.js', () => ({
  sendEmail: jest.fn().mockResolvedValue({ success: true })
}));
```

## Testing Routes with Authentication

For protected routes, generate a valid JWT token in the test setup:

```javascript
import jwt from 'jsonwebtoken';

const generateAuthToken = (user) => {
  return jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET || 'test_secret',
    { expiresIn: '1h' }
  );
};

// Use in tests
const token = generateAuthToken({ id: 1, role: 'admin' });
const response = await request(app)
  .get('/protected-route')
  .set('Authorization', `Bearer ${token}`);
```

## Testing Database Operations

For database operations, we use an in-memory SQLite database:

```javascript
import { initDatabase } from '../../config/db.js';

beforeAll(async () => {
  // Use in-memory database for testing
  await initDatabase(':memory:');
});

afterAll(async () => {
  // Close database connections
  await db.close();
});
```

## Troubleshooting Common Test Issues

### ES Module Issues

If you encounter issues with ES modules in tests:

1. Ensure you're using the `--experimental-vm-modules` flag with Node.js
2. Make sure your `jest.config.json` has proper ES module configuration
3. Verify that all imports/exports use consistent syntax

### Database Connection Issues

If tests fail with database errors:

1. Check that the in-memory database is being initialized properly
2. Ensure that database connections are being closed after tests
3. Use different database instances for parallel test suites

### Authentication Issues

For authentication-related test failures:

1. Verify that the JWT secret is consistent between the code and tests
2. Check that tokens are being set correctly in request headers
3. Ensure that the token payload contains the required fields

## Test Coverage Goals

The project aims to maintain the following test coverage metrics:

- Statements: 80% or higher
- Branches: 75% or higher
- Functions: 80% or higher
- Lines: 80% or higher

## Continuous Integration

Tests are automatically run as part of the CI pipeline. The pipeline will fail if:

1. Any test fails
2. Code coverage drops below the minimum thresholds
3. Linting errors are detected

## Additional Resources

- [Jest Documentation](https://jestjs.io/docs/en/getting-started)
- [Supertest Documentation](https://github.com/visionmedia/supertest)
- [SQLite Documentation](https://www.sqlite.org/docs.html)