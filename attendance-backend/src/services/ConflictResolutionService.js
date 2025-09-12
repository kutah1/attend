const crypto = require('crypto');
const debug = require('debug')('attendance:conflict-resolution');
const canonicalJson = require('json-stable-stringify');

class ConflictResolutionError extends Error {
    constructor(message, details = {}) {
        super(message);
        this.name = 'ConflictResolutionError';
        this.details = details;
    }
}

/**
 * Service to handle versioning and conflict resolution for concurrent updates.
 * Implements optimistic concurrency control with a three-way merge strategy.
 */
class ConflictResolutionService {
    constructor(db, auditLogService) {
        this.db = db;
        this.auditLog = auditLogService;
        this.allowedTables = new Set(['students', 'attendance', 'roster']); // Whitelist of tables that support conflict resolution
    }

    /**
     * Validates that the table name is whitelisted for conflict resolution.
     * @param {string} tableName 
     */
    validateTableName(tableName) {
        if (!this.allowedTables.has(tableName)) {
            throw new ConflictResolutionError(`Conflict resolution is not enabled for table: ${tableName}`);
        }
    }

    /**
     * Generate a new version hash for an entity using a canonical representation.
     * @param {Object} entity - The entity to generate a version for.
     * @returns {string} The version hash.
     */
    generateVersion(entity) {
        // Ensure we don't hash the version field itself
        const { version, ...rest } = entity;
        const content = canonicalJson(rest);
        return crypto.createHash('sha256').update(content).digest('hex');
    }

    /**
     * Check if there's a conflict between the client's version and the database's version.
     * @param {string} tableName - The name of the table.
     * @param {number} id - The entity ID.
     * @param {string} clientVersion - The version hash from the client.
     * @returns {Promise<{conflict: boolean, currentEntity: Object|null}>}
     */
    async checkConflict(tableName, id, clientVersion) {
        this.validateTableName(tableName);
        const currentEntity = await this.db.get(`SELECT * FROM ${tableName} WHERE id = ?`, [id]);

        if (!currentEntity) {
            debug(`Entity ${tableName}:${id} not found in DB. Treating as new.`);
            return { conflict: false, currentEntity: null };
        }

        const serverVersion = currentEntity.version;
        const conflict = serverVersion !== clientVersion;
        
        if (conflict) {
            debug(`Conflict detected for ${tableName}:${id}. Client version: ${clientVersion}, DB version: ${serverVersion}`);
        }

        return { conflict, currentEntity };
    }

    /**
     * Attempt to merge changes when there's a conflict using a three-way merge.
     * @param {Object} baseEntity - The original entity state from history (common ancestor).
     * @param {Object} incomingChanges - The new changes from the client.
     * @param {Object} currentEntity - The current entity in the DB.
     * @returns {{merged: Object, conflicts: Array}}
     */
    mergeChanges(baseEntity, incomingChanges, currentEntity) {
        const merged = { ...currentEntity };
        const conflicts = [];

        // Use a set of all keys from all three versions to ensure we cover all changes.
        const allKeys = new Set([...Object.keys(baseEntity), ...Object.keys(incomingChanges), ...Object.keys(currentEntity)]);

        for (const key of allKeys) {
            if (key === 'id' || key === 'version') continue;

            const baseValue = canonicalJson(baseEntity[key]);
            const incomingValue = canonicalJson(incomingChanges[key]);
            const currentValue = canonicalJson(currentEntity[key]);

            if (baseValue === currentValue) {
                // The field hasn't changed on the server, so we can safely apply the client's change.
                merged[key] = incomingChanges[key];
            } else if (incomingValue !== currentValue) {
                // Both client and server have changed the value differently from the base. This is a conflict.
                const resolution = this.resolveFieldConflict(key, baseEntity[key], incomingChanges[key], currentEntity[key]);
                merged[key] = resolution.resolvedValue;
                
                if (resolution.isConflict) {
                    debug(`Field conflict for '${key}'. Resolution: ${resolution.strategy}.`);
                    conflicts.push({
                        field: key,
                        clientValue: incomingChanges[key],
                        serverValue: currentEntity[key],
                        resolution: resolution.strategy,
                    });
                }
            }
            // If baseValue !== currentValue && incomingValue === currentValue, no action needed, server already has the change.
        }

        return { merged, conflicts };
    }

    /**
     * Resolve a conflict for a specific field based on predefined rules.
     * This can be extended with more sophisticated, domain-specific logic.
     */
    resolveFieldConflict(fieldName, baseValue, incomingValue, currentValue) {
        // Default strategy: server's version wins to preserve data integrity.
        let resolvedValue = currentValue;
        let strategy = 'server_wins';

        // Example custom rule: for a timestamp, take the latest one.
        if (fieldName.endsWith('_at') || fieldName.endsWith('Date')) {
            try {
                const incomingDate = new Date(incomingValue).getTime();
                const currentDate = new Date(currentValue).getTime();
                if (!isNaN(incomingDate) && !isNaN(currentDate) && incomingDate > currentDate) {
                    resolvedValue = incomingValue;
                    strategy = 'latest_timestamp';
                }
            } catch (e) {
                debug(`Could not parse dates for field ${fieldName}. Defaulting to server_wins.`);
            }
        }

        // Example for a numeric counter: add the deltas from the base.
        if (typeof currentValue === 'number' && typeof incomingValue === 'number' && typeof baseValue === 'number') {
            const delta = incomingValue - baseValue;
            resolvedValue = currentValue + delta;
            strategy = 'numeric_delta_merge';
        }

        return { resolvedValue, strategy, isConflict: true };
    }

    /**
     * Update an entity, applying conflict detection and resolution logic.
     * @param {string} tableName - The name of the table.
     * @param {number} id - The entity ID.
     * @param {Object} changes - The changes to apply.
     * @param {string} clientVersion - The client's base version hash.
     * @param {Object} actorContext - Information about the user performing the action.
     * @returns {Promise<Object>} The updated (or merged) entity.
     */
    async updateWithConflictResolution(tableName, id, changes, clientVersion, actorContext) {
        this.validateTableName(tableName);
        const { conflict, currentEntity } = await this.checkConflict(tableName, id, clientVersion);

        if (!conflict) {
            return this._handleDirectUpdate(tableName, id, changes, currentEntity);
        }

        debug(`Conflict detected for ${tableName}:${id}. Initiating 3-way merge.`);
        const baseEntity = await this.db.get(`SELECT * FROM ${tableName}_history WHERE entity_id = ? AND version = ?`, [id, clientVersion]);

        if (!baseEntity) {
            throw new ConflictResolutionError('Base version for merge not found in history.', { id, clientVersion });
        }

        return this._handleMergeUpdate(tableName, id, changes, JSON.parse(baseEntity.data), currentEntity, clientVersion, actorContext);
    }

    /**
     * Handles the update when no conflict is detected.
     * @private
     */
    async _handleDirectUpdate(tableName, id, changes, currentEntity) {
        debug(`No conflict for ${tableName}:${id}. Applying changes directly.`);
        const newEntity = { ...(currentEntity || {}), ...changes, id };
        const newVersion = this.generateVersion(newEntity);
        
        const updatePayload = { ...changes, version: newVersion };
        const columns = Object.keys(updatePayload).map(c => `${c} = ?`).join(', ');
        const values = [...Object.values(updatePayload), id];
        
        await this.db.run(`UPDATE ${tableName} SET ${columns} WHERE id = ?`, values);
        
        return this.db.get(`SELECT * FROM ${tableName} WHERE id = ?`, [id]);
    }

    /**
     * Handles the update when a conflict is detected and a merge is required.
     * @private
     */
    async _handleMergeUpdate(tableName, id, changes, baseEntity, currentEntity, clientVersion, actorContext) {
        const { merged, conflicts } = this.mergeChanges(baseEntity, changes, currentEntity);
        const newVersion = this.generateVersion(merged);
        merged.version = newVersion;

        const columns = Object.keys(merged).map(c => `${c} = ?`).join(', ');
        const values = [...Object.values(merged), id];

        await this.db.run(`UPDATE ${tableName} SET ${columns} WHERE id = ?`, values);

        if (this.auditLog && conflicts.length > 0) {
            await this.auditLog.log({
                action: 'CONFLICT_MERGE',
                actorId: actorContext.id,
                actorType: actorContext.type,
                resourceType: tableName,
                resourceId: id,
                newValue: merged,
                metadata: { conflicts, clientVersion, baseVersion: baseEntity.version },
                severity: 'warning',
            });
        }

        debug(`Merge successful for ${tableName}:${id}. New version: ${newVersion}. Conflicts resolved: ${conflicts.length}`);
        return merged;
    }
}

module.exports = ConflictResolutionService;