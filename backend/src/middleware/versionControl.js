/**
 * Middleware for handling versioning and conflict resolution
 */

const versionControl = () => {
  return async (req, res, next) => {
    const originalSend = res.send;

    // Wrap the response to include version information
    res.send = function(data) {
      if (typeof data === 'object' && data !== null) {
        // Only add version headers for successful responses
        if (res.statusCode >= 200 && res.statusCode < 300) {
          const version = data.version || data.data?.version;
          if (version) {
            res.setHeader('X-Entity-Version', version);
          }
        }
      }
      originalSend.apply(res, arguments);
    };

    // Check if version header is required for this request
    if (req.method === 'PUT' || req.method === 'PATCH') {
      const version = req.headers['if-match'] || req.body.version;
      if (!version) {
        return res.status(428).json({
          error: 'Version header (If-Match) or version field in body is required for updates'
        });
      }
      req.entityVersion = version;
    }

    next();
  };
};

/**
 * Middleware for handling optimistic locking failures
 */
const handleVersionConflict = (err, req, res, next) => {
  if (err.name === 'VersionConflictError') {
    return res.status(409).json({
      error: 'Version conflict detected',
      message: err.message,
      currentVersion: err.currentVersion,
      providedVersion: err.providedVersion,
      resolution: err.resolution
    });
  }
  next(err);
};

module.exports = {
  versionControl,
  handleVersionConflict
};