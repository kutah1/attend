const express = require('express');
const router = express.Router();
const privacyEngineManager = require('../services/privacyEngineManager');

// Middleware to check system status and protect endpoints
const protectEndpoints = async (req, res, next) => {
    const status = await privacyEngineManager.getStatus();
    const allowedPaths = ['/status'];

    switch (status) {
        case 'NEEDS_INITIAL_SETUP':
            allowedPaths.push('/setup');
            break;
        case 'NEEDS_MIGRATION':
            allowedPaths.push('/migrate');
            break;
        case 'LOCKED':
            allowedPaths.push('/unlock');
            break;
        case 'UNLOCKED':
            // All other endpoints are allowed when unlocked
            return next();
        default:
            // Error or unknown state
            return res.status(500).json({ success: false, error: 'System is in an unknown state.' });
    }

    const isAllowed = allowedPaths.some(p => req.path.startsWith(p));
    if (isAllowed) {
        return next();
    }

    return res.status(423).json({
        success: false,
        error: `System is ${status}. This action is not currently allowed.`,
        code: status
    });
};

/**
 * GET /api/system/status
 * Returns the current operational status of the Privacy Engine.
 * This endpoint is always accessible.
 */
router.get('/status', async (req, res) => {
    try {
        const status = await privacyEngineManager.getStatus();
        res.json({ success: true, status });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Failed to get system status.' });
    }
});

// Apply the protection middleware to all subsequent routes
router.use(protectEndpoints);

/**
 * POST /api/system/setup
 * Creates and encrypts the initial database. Only available if status is NEEDS_INITIAL_SETUP.
 */
router.post('/setup', async (req, res) => {
    const { password } = req.body;
    if (!password) {
        return res.status(400).json({ success: false, error: 'Password is required for setup.' });
    }

    const result = await privacyEngineManager.setupInitialDatabase(password);
    if (result.success) {
        res.status(201).json(result); // 201 Created
    } else {
        res.status(409).json(result); // 409 Conflict or other error
    }
});

/**
 * POST /api/system/migrate
 * Migrates an existing unencrypted database to an encrypted one.
 */
router.post('/migrate', async (req, res) => {
    const { password } = req.body;
    if (!password) {
        return res.status(400).json({ success: false, error: 'Password is required for migration.' });
    }

    const result = await privacyEngineManager.migrateToEncrypted(password);
    if (result.success) {
        res.status(200).json(result);
    } else {
        res.status(500).json(result);
    }
});

/**
 * POST /api/system/unlock
 * Attempts to unlock the encrypted database with a password. Only available if status is LOCKED.
 */
router.post('/unlock', async (req, res) => {
    const { password } = req.body;
    if (!password) {
        return res.status(400).json({ success: false, error: 'Password is required.' });
    }

    const result = await privacyEngineManager.unlock(password);
    if (result.success) {
        res.json(result);
    } else {
        res.status(401).json(result); // 401 for incorrect password
    }
});

/**
 * POST /api/system/lock
 * Locks the database using the in-memory password. Only available if status is UNLOCKED.
 */
router.post('/lock', async (req, res) => {
    // No password needed from client, uses cached password
    const result = await privacyEngineManager.lock();
    if (result.success) {
        res.json(result);
    } else {
        res.status(500).json(result);
    }
});

// This middleware must be attached to the main app AFTER all other API routes
// that need to be protected by the database lock.
router.checkLock = (req, res, next) => {
    if (privacyEngineManager.isLocked()) {
        return res.status(423).json({
            success: false,
            error: 'Database is locked. Please unlock it to proceed.',
            code: 'DB_LOCKED'
        });
    }
    next();
};


module.exports = router;
