const crypto = require('crypto');
const canonicalJson = require('json-stable-stringify');
const debug = require('debug')('attendance:request-signing');

class RequestSigningError extends Error {
    constructor(message, code) {
        super(message);
        this.name = 'RequestSigningError';
        this.code = code;
    }
}

/**
 * Request Signing Service
 * Implements HMAC request signing for secure API communication.
 */
class RequestSigning {
  /**
   * Create a canonical representation of the request for consistent signing.
   */
  createCanonicalRequest(method, path, timestamp, body = '') {
    const components = [
      method.toUpperCase(),
      path,
      timestamp
    ];

    if (body && Object.keys(body).length > 0) {
      // Use a canonical stringify to ensure consistent key order
      const bodyString = canonicalJson(body);
      const bodyHash = crypto.createHash('sha256').update(bodyString).digest('hex');
      components.push(bodyHash);
    }

    return components.join('\n');
  }

  /**
   * Sign a request using HMAC-SHA256.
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
   * Verify a request signature, protecting against replay attacks.
   */
  verify(apiSecret, method, path, timestamp, signature, body = '') {
    // Prevent replay attacks - reject requests older than 5 minutes
    const requestTime = new Date(timestamp).getTime();
    if (isNaN(requestTime)) {
        throw new RequestSigningError('Invalid timestamp format.', 'INVALID_TIMESTAMP');
    }
    
    const now = Date.now();
    const fiveMinutes = 5 * 60 * 1000;

    if (Math.abs(now - requestTime) > fiveMinutes) {
      debug(`Timestamp expired. Request time: ${timestamp}, Current time: ${new Date(now).toISOString()}`);
      throw new RequestSigningError('Request timestamp is too old or too far in the future.', 'TIMESTAMP_EXPIRED');
    }

    const canonicalRequest = this.createCanonicalRequest(method, path, timestamp, body);
    const expectedSignature = crypto
      .createHmac('sha256', apiSecret)
      .update(canonicalRequest)
      .digest('hex');

    const signatureBuffer = Buffer.from(signature);
    const expectedSignatureBuffer = Buffer.from(expectedSignature);

    if (signatureBuffer.length !== expectedSignatureBuffer.length || !crypto.timingSafeEqual(signatureBuffer, expectedSignatureBuffer)) {
        throw new RequestSigningError('Invalid request signature.', 'SIGNATURE_MISMATCH');
    }

    return true;
  }

  /**
   * Express middleware for verifying signed requests.
   */
  verifySignature(apiKeyService) {
    return async (req, res, next) => {
      try {
        const apiKey = req.headers['x-api-key'];
        const timestamp = req.headers['x-timestamp'];
        const signature = req.headers['x-signature'];

        if (!apiKey || !timestamp || !signature) {
          return res.status(401).json({
            error: 'Missing required signing headers (X-Api-Key, X-Timestamp, X-Signature).',
            code: 'MISSING_SIGNATURE_HEADERS'
          });
        }

        const keyDetails = await apiKeyService.getApiKeyDetails(apiKey);
        if (!keyDetails || !keyDetails.secret) {
          return res.status(401).json({ error: 'Invalid or inactive API key.', code: 'INVALID_API_KEY' });
        }

        // The verify method will throw an error on failure
        this.verify(
          keyDetails.secret,
          req.method,
          req.path,
          timestamp,
          signature,
          req.body
        );

        // Attach API key info to the request for downstream use
        req.apiKeyInfo = {
          id: keyDetails.id,
          schoolId: keyDetails.schoolId
        };

        next();

      } catch (error) {
        if (error instanceof RequestSigningError) {
            return res.status(401).json({ error: error.message, code: error.code });
        }
        debug('Unexpected error during signature verification:', error);
        next(error);
      }
    };
  }
}

module.exports = RequestSigning;