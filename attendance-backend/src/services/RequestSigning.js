const crypto = require('crypto');

/**
 * Request Signing Service
 * Implements HMAC request signing for secure API communication
 */
class RequestSigning {
  /**
   * Create canonical request string
   */
  createCanonicalRequest(method, path, timestamp, body = '') {
    const components = [
      method.toUpperCase(),
      path,
      timestamp
    ];

    if (body) {
      const bodyHash = crypto
        .createHash('sha256')
        .update(typeof body === 'string' ? body : JSON.stringify(body))
        .digest('hex');
      components.push(bodyHash);
    }

    return components.join('\n');
  }

  /**
   * Sign request using HMAC-SHA256
   */
  sign(apiKey, apiSecret, method, path, body = '') {
    const timestamp = new Date().toISOString();
    const canonicalRequest = this.createCanonicalRequest(method, path, timestamp, body);

    const signature = crypto
      .createHmac('sha256', apiSecret)
      .update(canonicalRequest)
      .digest('hex');

    return {
      signature,
      timestamp,
      headers: {
        'X-Api-Key': apiKey,
        'X-Timestamp': timestamp,
        'X-Signature': signature
      }
    };
  }

  /**
   * Verify request signature
   */
  verify(apiSecret, method, path, timestamp, signature, body = '') {
    // Prevent replay attacks - reject requests older than 5 minutes
    const requestTime = new Date(timestamp).getTime();
    const now = Date.now();
    const fiveMinutes = 5 * 60 * 1000;

    if (Math.abs(now - requestTime) > fiveMinutes) {
      return {
        isValid: false,
        reason: 'TIMESTAMP_EXPIRED'
      };
    }

    const canonicalRequest = this.createCanonicalRequest(method, path, timestamp, body);
    const expectedSignature = crypto
      .createHmac('sha256', apiSecret)
      .update(canonicalRequest)
      .digest('hex');

    return {
      isValid: crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
      ),
      reason: 'SIGNATURE_MISMATCH'
    };
  }

  /**
   * Express middleware for verifying signed requests
   */
  verifySignature(apiKeyService) {
    return async (req, res, next) => {
      try {
        const apiKey = req.headers['x-api-key'];
        const timestamp = req.headers['x-timestamp'];
        const signature = req.headers['x-signature'];

        if (!apiKey || !timestamp || !signature) {
          return res.status(401).json({
            error: 'Missing required signing headers',
            code: 'MISSING_SIGNATURE_HEADERS'
          });
        }

        // Get API key details
        const keyValidation = await apiKeyService.validateApiKey(apiKey);
        if (!keyValidation.isValid) {
          return res.status(401).json({
            error: 'Invalid API key',
            code: keyValidation.reason
          });
        }

        // Verify signature
        const verification = this.verify(
          keyValidation.secret,
          req.method,
          req.path,
          timestamp,
          signature,
          req.body
        );

        if (!verification.isValid) {
          return res.status(401).json({
            error: 'Invalid request signature',
            code: verification.reason
          });
        }

        // Add API key info to request
        req.apiKey = {
          id: keyValidation.keyId,
          schoolId: keyValidation.schoolId
        };

        next();

      } catch (error) {
        next(error);
      }
    };
  }

  /**
   * Client helper to sign API requests
   */
  static signRequest(apiKey, apiSecret, method, path, body = null) {
    const signer = new RequestSigning();
    return signer.sign(apiKey, apiSecret, method, path, body);
  }

  /**
   * Generate example curl command with signing
   */
  static generateCurlExample(apiKey, apiSecret, method, path, body = null) {
    const { headers } = RequestSigning.signRequest(apiKey, apiSecret, method, path, body);
    
    let curl = `curl -X ${method.toUpperCase()} \\
  -H 'X-Api-Key: ${headers['X-Api-Key']}' \\
  -H 'X-Timestamp: ${headers['X-Timestamp']}' \\
  -H 'X-Signature: ${headers['X-Signature']}'`;

    if (body) {
      curl += ` \\\n  -H 'Content-Type: application/json' \\\n  -d '${JSON.stringify(body)}'`;
    }

    curl += ` \\\n  'https://api.example.com${path}'`;

    return curl;
  }
}

module.exports = RequestSigning;