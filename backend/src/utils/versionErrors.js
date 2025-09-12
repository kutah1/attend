/**
 * Custom error class for version conflicts
 */
class VersionConflictError extends Error {
  constructor(message, providedVersion, currentVersion, resolution = null) {
    super(message);
    this.name = 'VersionConflictError';
    this.providedVersion = providedVersion;
    this.currentVersion = currentVersion;
    this.resolution = resolution;
  }
}

/**
 * Custom error class for invalid versions
 */
class InvalidVersionError extends Error {
  constructor(message) {
    super(message);
    this.name = 'InvalidVersionError';
  }
}

/**
 * Custom error class for missing version information
 */
class MissingVersionError extends Error {
  constructor(message) {
    super(message);
    this.name = 'MissingVersionError';
  }
}

module.exports = {
  VersionConflictError,
  InvalidVersionError,
  MissingVersionError
};