const CryptoHelpers = require('../src/utils/cryptoHelpers');
const fs = require('fs');

/**
 * Test suite for cryptographic utilities
 * Verifies token determinism, security properties, and edge cases
 */
describe('CryptoHelpers', () => {
  let cryptoHelpers;
  
  beforeEach(() => {
    cryptoHelpers = new CryptoHelpers('./tests/data/test_salt.txt');
  });

  describe('Salt Management', () => {
    test('should generate salt on first run', async () => {
      const salt = await cryptoHelpers.getSalt();
      
      expect(salt).toBeInstanceOf(Buffer);
      expect(salt.length).toBe(32); // 256 bits
      expect(fs.existsSync('./tests/data/test_salt.txt')).toBe(true);
    });

    test('should reuse existing salt', async () => {
      const salt1 = await cryptoHelpers.getSalt();
      const salt2 = await cryptoHelpers.getSalt();
      
      expect(salt1.equals(salt2)).toBe(true);
    });

    test('should handle corrupted salt file', async () => {
      // Write invalid salt
      fs.writeFileSync('./tests/data/test_salt.txt', 'invalid-salt');
      
      await expect(cryptoHelpers.getSalt()).rejects.toThrow();
    });
  });

  describe('Token Generation', () => {
    test('should generate deterministic student tokens', async () => {
      const token1 = await cryptoHelpers.generateStudentToken('student123');
      const token2 = await cryptoHelpers.generateStudentToken('student123');
      
      expect(token1).toBe(token2);
      expect(token1).toHaveLength(64); // SHA256 hex
      expect(cryptoHelpers.isValidToken(token1)).toBe(true);
    });

    test('should generate different tokens for different inputs', async () => {
      const token1 = await cryptoHelpers.generateStudentToken('student123');
      const token2 = await cryptoHelpers.generateStudentToken('student456');
      
      expect(token1).not.toBe(token2);
    });

    test('should generate deterministic class tokens', async () => {
      const token1 = await cryptoHelpers.generateClassToken('Class A');
      const token2 = await cryptoHelpers.generateClassToken('Class A');
      
      expect(token1).toBe(token2);
      expect(cryptoHelpers.isValidToken(token1)).toBe(true);
    });

    test('should handle empty or invalid inputs', async () => {
      await expect(cryptoHelpers.generateStudentToken('')).rejects.toThrow();
      await expect(cryptoHelpers.generateStudentToken(null)).rejects.toThrow();
      await expect(cryptoHelpers.generateStudentToken(123)).rejects.toThrow();
    });
  });

  describe('Attributes Hash', () => {
    test('should generate consistent hash for same attributes', async () => {
      const attributes = {
        name: 'John Doe',
        class: 'Grade 5',
        status: 'active'
      };
      
      const hash1 = await cryptoHelpers.generateAttributesHash(attributes);
      const hash2 = await cryptoHelpers.generateAttributesHash(attributes);
      
      expect(hash1).toBe(hash2);
      expect(cryptoHelpers.isValidToken(hash1)).toBe(true);
    });

    test('should detect changes in attributes', async () => {
      const attributes1 = { name: 'John Doe', class: 'Grade 5' };
      const attributes2 = { name: 'Jane Doe', class: 'Grade 5' };
      
      const hash1 = await cryptoHelpers.generateAttributesHash(attributes1);
      const hash2 = await cryptoHelpers.generateAttributesHash(attributes2);
      
      expect(hash1).not.toBe(hash2);
    });

    test('should be order-independent', async () => {
      const attributes1 = { name: 'John', class: 'A', status: 'active' };
      const attributes2 = { status: 'active', name: 'John', class: 'A' };
      
      const hash1 = await cryptoHelpers.generateAttributesHash(attributes1);
      const hash2 = await cryptoHelpers.generateAttributesHash(attributes2);
      
      expect(hash1).toBe(hash2);
    });
  });

  describe('Token Validation', () => {
    test('should validate correct token format', () => {
      const validToken = 'a'.repeat(64); // 64 hex chars
      const invalidTokens = [
        'abc123', // too short
        'a'.repeat(65), // too long
        'g'.repeat(64), // invalid hex
        null,
        undefined,
        123
      ];
      
      expect(cryptoHelpers.isValidToken(validToken)).toBe(true);
      
      invalidTokens.forEach(token => {
        expect(cryptoHelpers.isValidToken(token)).toBe(false);
      });
    });
  });

  describe('Security Properties', () => {
    test('should use secure comparison', () => {
      const str1 = 'hello';
      const str2 = 'hello';
      const str3 = 'world';
      
      expect(cryptoHelpers.secureCompare(str1, str2)).toBe(true);
      expect(cryptoHelpers.secureCompare(str1, str3)).toBe(false);
      expect(cryptoHelpers.secureCompare(str1, null)).toBe(false);
    });

    test('should handle salt rotation', async () => {
      const originalToken = await cryptoHelpers.generateStudentToken('student123');
      
      await cryptoHelpers.rotateSalt();
      
      const newToken = await cryptoHelpers.generateStudentToken('student123');
      expect(newToken).not.toBe(originalToken);
      
      // Verify backup was created
      const backupFiles = fs.readdirSync('./tests/data')
        .filter(f => f.startsWith('test_salt.txt.backup'));
      expect(backupFiles.length).toBeGreaterThan(0);
    });
  });

  describe('Performance', () => {
    test('should generate tokens efficiently', async () => {
      const start = Date.now();
      
      // Generate 100 tokens
      const promises = [];
      for (let i = 0; i < 100; i++) {
        promises.push(cryptoHelpers.generateStudentToken(`student${i}`));
      }
      
      await Promise.all(promises);
      
      const duration = Date.now() - start;
      expect(duration).toBeLessThan(1000); // Should complete in under 1 second
    });
  });
});
