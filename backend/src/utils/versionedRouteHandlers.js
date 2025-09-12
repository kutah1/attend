/**
 * Common route handler utilities for version control
 */

const handleVersionedUpdate = async (db, tableName, id, data, version) => {
  try {
    if (!version) {
      throw new Error('Version is required for updates');
    }

    const result = await db.updateWithVersion(tableName, id, data, version);
    return {
      success: true,
      data: result,
      message: result.resolved ? 'Conflict detected and resolved automatically' : 'Update successful'
    };
  } catch (error) {
    console.error(`Error in versioned update for ${tableName}:`, error);
    throw new Error(`Failed to update ${tableName}`);
  }
};

const handleVersionedGet = async (db, tableName, id) => {
  try {
    const result = await db.getWithVersion(tableName, id);
    if (!result) {
      throw new Error('Record not found');
    }
    return {
      success: true,
      data: result
    };
  } catch (error) {
    console.error(`Error in versioned get for ${tableName}:`, error);
    throw new Error(`Failed to fetch ${tableName}`);
  }
};

const handleVersionHistory = async (db, tableName, id) => {
  try {
    const history = await db.getVersionHistory(tableName, id);
    return {
      success: true,
      data: history
    };
  } catch (error) {
    console.error(`Error fetching version history for ${tableName}:`, error);
    throw new Error(`Failed to fetch ${tableName} history`);
  }
};

module.exports = {
  handleVersionedUpdate,
  handleVersionedGet,
  handleVersionHistory
};