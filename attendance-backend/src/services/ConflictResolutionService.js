const crypto = require('crypto');

/**
 * Service to handle versioning and conflict resolution for concurrent updates
 * Implements optimistic concurrency control with three-way merge strategy
 */
class ConflictResolutionService {
  constructor(db) {
    this.db = db;
    this.auditLog = db.auditLog;
  }

  /**
   * Generate a new version hash for an entity
   * @param {Object} entity - The entity to generate a version for
   * @returns {string} The version hash
   */
  generateVersion(entity) {
    const content = JSON.stringify(entity);
    return crypto.createHash('sha256').update(content).digest('hex');
  }

  /**
   * Check if there's a conflict between versions
   * @param {string} tableName - The name of the table
   * @param {number} id - The entity ID
   * @param {string} baseVersion - The base version hash
   * @returns {Promise<boolean>} True if there's a conflict
   */
  async hasConflict(tableName, id, baseVersion) {
    const currentEntity = await this.db.get(
      `SELECT * FROM ${tableName} WHERE id = ?`,
      [id]
    );
    
    if (!currentEntity) {
      return false; // New entity, no conflict
    }

    const currentVersion = this.generateVersion(currentEntity);
    return currentVersion !== baseVersion;
  }

  /**
   * Attempt to merge changes when there's a conflict
   * @param {Object} baseEntity - The original entity
   * @param {Object} incomingChanges - The new changes
   * @param {Object} currentEntity - The current entity in DB
   * @returns {Object} Merged entity
   */
  mergeChanges(baseEntity, incomingChanges, currentEntity) {
    const merged = { ...currentEntity };
    
    // Compare each field to detect and resolve conflicts
    for (const [key, value] of Object.entries(incomingChanges)) {
      if (key === 'id' || key === 'version') continue;

      if (JSON.stringify(baseEntity[key]) === JSON.stringify(currentEntity[key])) {
        // Field unchanged in current version, safe to apply incoming change
        merged[key] = value;
      } else if (JSON.stringify(value) === JSON.stringify(baseEntity[key])) {
        // Field unchanged in incoming version, keep current value
        merged[key] = currentEntity[key];
      } else {
        // Conflict - implement custom merge strategy based on field type
        merged[key] = this.resolveFieldConflict(
          key,
          baseEntity[key],
          value,
          currentEntity[key]
        );
      }
    }

    return merged;
  }

  /**
   * Resolve conflict for a specific field based on field type and business rules
   */
  resolveFieldConflict(fieldName, baseValue, incomingValue, currentValue) {
    // Handle arrays (e.g., attendance records) by merging unique entries
    if (Array.isArray(currentValue)) {
      return [...new Set([...currentValue, ...incomingValue])];
    }

    // Handle numbers by taking the larger value
    if (typeof currentValue === 'number') {
      return Math.max(currentValue, incomingValue);
    }

    // Handle dates by taking the most recent
    if (currentValue instanceof Date) {
      return new Date(Math.max(currentValue.getTime(), new Date(incomingValue).getTime()));
    }

    // For other types, prefer the current value
    return currentValue;
  }

  /**
   * Update an entity with conflict detection and resolution
   * @param {string} tableName - The name of the table
   * @param {number} id - The entity ID
   * @param {Object} changes - The changes to apply
   * @param {string} baseVersion - The base version hash
   * @returns {Promise<Object>} Updated entity
   */
  async updateWithConflictResolution(tableName, id, changes, baseVersion) {
    const hasConflict = await this.hasConflict(tableName, id, baseVersion);
    
    if (!hasConflict) {
      // No conflict, apply changes directly
      const updatedEntity = { ...changes };
      const columns = Object.keys(changes).join(', ');
      const placeholders = Object.keys(changes).map(() => '?').join(', ');
      const values = Object.values(changes);

      await this.db.run(
        `UPDATE ${tableName} SET ${columns} = ${placeholders} WHERE id = ?`,
        [...values, id]
      );

      return updatedEntity;
    }

    // Handle conflict
    const currentEntity = await this.db.get(
      `SELECT * FROM ${tableName} WHERE id = ?`,
      [id]
    );
    
    const baseEntity = await this.db.get(
      `SELECT * FROM ${tableName}_history WHERE id = ? AND version = ?`,
      [id, baseVersion]
    );

    if (!baseEntity) {
      throw new Error('Base version not found in history');
    }

    // Merge changes
    const mergedEntity = this.mergeChanges(baseEntity, changes, currentEntity);
    
    // Update with merged changes
    const columns = Object.keys(mergedEntity).join(', ');
    const placeholders = Object.keys(mergedEntity).map(() => '?').join(', ');
    const values = Object.values(mergedEntity);

    await this.db.run(
      `UPDATE ${tableName} SET ${columns} = ${placeholders} WHERE id = ?`,
      [...values, id]
    );

    // Store the previous version in history
    await this.db.run(
      `INSERT INTO ${tableName}_history (id, version, data) VALUES (?, ?, ?)`,
      [id, this.generateVersion(currentEntity), JSON.stringify(currentEntity)]
    );

    return mergedEntity;
  }
}

module.exports = ConflictResolutionService;