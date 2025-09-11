/**
 * Versioned API client extending the base backend client
 * Handles version tracking and conflict resolution
 */
class VersionedApiClient {
  constructor(baseApi) {
    this.baseApi = baseApi;
    this.versionCache = new Map();
  }

  // Version tracking methods
  saveVersion(entityType, id, version) {
    const key = `${entityType}:${id}`;
    this.versionCache.set(key, version);
  }

  getVersion(entityType, id) {
    const key = `${entityType}:${id}`;
    return this.versionCache.get(key);
  }

  clearVersion(entityType, id) {
    const key = `${entityType}:${id}`;
    this.versionCache.delete(key);
  }

  // Attendance methods with version control
  async getAttendanceRecord(id) {
    const response = await this.baseApi.request(`/attendance/${id}`);
    if (response.success && response.data.version) {
      this.saveVersion('attendance', id, response.data.version);
    }
    return response;
  }

  async updateAttendanceRecord(id, data) {
    const version = this.getVersion('attendance', id);
    if (!version) {
      throw new Error('No version found for this record. Please fetch it first.');
    }

    try {
      const response = await this.baseApi.request(`/attendance/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ data, version }),
        headers: {
          'If-Match': version
        }
      });

      if (response.success) {
        this.saveVersion('attendance', id, response.data.version);
      }
      return response;
    } catch (error) {
      if (error.status === 409) {
        // Handle conflict by showing merge UI
        return {
          conflict: true,
          serverData: error.serverData,
          clientData: data,
          resolution: error.resolution
        };
      }
      throw error;
    }
  }

  async createAttendanceRecord(data) {
    const response = await this.baseApi.request('/attendance', {
      method: 'POST',
      body: JSON.stringify({ data })
    });

    if (response.success && response.data.version) {
      this.saveVersion('attendance', response.data.id, response.data.version);
    }
    return response;
  }

  async getAttendanceHistory(id) {
    return await this.baseApi.request(`/attendance/${id}/history`);
  }

  async batchCreateAttendance(records) {
    const response = await this.baseApi.request('/attendance/batch', {
      method: 'POST',
      body: JSON.stringify({ records })
    });

    if (response.success) {
      response.data.forEach(record => {
        this.saveVersion('attendance', record.id, record.version);
      });
    }
    return response;
  }

  async batchUpdateAttendance(records) {
    // Add versions to records
    const recordsWithVersions = records.map(record => ({
      ...record,
      version: this.getVersion('attendance', record.id)
    }));

    const response = await this.baseApi.request('/attendance/batch', {
      method: 'PUT',
      body: JSON.stringify({ records: recordsWithVersions })
    });

    if (response.success) {
      response.data.forEach(record => {
        this.saveVersion('attendance', record.id, record.version);
      });
    }
    return response;
  }

  // Error handling and conflict resolution
  async resolveConflict(entityType, id, resolution) {
    const version = this.getVersion(entityType, id);
    return await this.baseApi.request(`/${entityType}/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({
        version,
        resolution
      })
    });
  }
}

export default VersionedApiClient;