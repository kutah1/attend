const fs = require('fs');
const path = require('path');

/**
 * Jest test setup
 * Configures test environment and cleanup
 */

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.LOCAL_DB_PATH = './tests/data/test.db';
process.env.SALT_FILE_PATH = './tests/data/test_salt.txt';

// Mock console.log in tests to reduce noise
global.console = {
  ...console,
  log: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  // Keep error for debugging
  error: console.error
};

// Test utilities
global.testUtils = {
  cleanupTestFiles: () => {
    const testFiles = [
      './tests/data/test.db',
      './tests/data/test_salt.txt'
    ];
    
    testFiles.forEach(file => {
      if (fs.existsSync(file)) {
        fs.unlinkSync(file);
      }
    });
  },
  
  createTestDir: () => {
    const testDir = './tests/data';
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }
  },
  
  generateTestCSV: (records) => {
    const header = 'local_id,full_name,class_name,status,effective_from';
    const rows = records.map(r => 
      `${r.local_id},${r.full_name},${r.class_name},${r.status || 'active'},${r.effective_from || '2024-01-01'}`
    );
    return [header, ...rows].join('\n');
  }
};

// Setup test directory
beforeAll(() => {
  global.testUtils.createTestDir();
});

// Cleanup after each test
afterEach(() => {
  global.testUtils.cleanupTestFiles();
});

// Global cleanup
afterAll(() => {
  global.testUtils.cleanupTestFiles();
});
