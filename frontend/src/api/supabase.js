// supabase.js
// This file contains the Supabase client configuration and non-PII data management functions

// NOTE: This is a mock implementation for the Supabase integration
// In a real application, you would use the actual Supabase client library

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://example.supabase.co';
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'mock-key';

// Mock Supabase client
class SupabaseClient {
  constructor(url, key) {
    this.url = url;
    this.key = key;
    
    console.log(`Initializing Supabase client with URL: ${url.substring(0, 10)}...`);
    
    // Initialize tables with local storage as mock backend
    this._initStorage();
  }
  
  _initStorage() {
    // Initialize storage for mock tables if not exist
    if (!localStorage.getItem('supabase_students_core')) {
      localStorage.setItem('supabase_students_core', '[]');
    }
    if (!localStorage.getItem('supabase_attendance_records')) {
      localStorage.setItem('supabase_attendance_records', '[]');
    }
    if (!localStorage.getItem('supabase_classes')) {
      localStorage.setItem('supabase_classes', '[]');
    }
    if (!localStorage.getItem('supabase_sessions')) {
      localStorage.setItem('supabase_sessions', '[]');
    }
  }

  // Simulate Supabase's .from().select() pattern
  from(tableName) {
    return {
      select: (columns = '*') => {
        return {
          eq: (field, value) => this._query(tableName, { field, value, method: 'eq' }),
          neq: (field, value) => this._query(tableName, { field, value, method: 'neq' }),
          in: (field, values) => this._query(tableName, { field, values, method: 'in' }),
          gt: (field, value) => this._query(tableName, { field, value, method: 'gt' }),
          lt: (field, value) => this._query(tableName, { field, value, method: 'lt' }),
          gte: (field, value) => this._query(tableName, { field, value, method: 'gte' }),
          lte: (field, value) => this._query(tableName, { field, value, method: 'lte' }),
          like: (field, pattern) => this._query(tableName, { field, pattern, method: 'like' }),
          order: (column, { ascending }) => this._query(tableName, { method: 'all' }),
          limit: (n) => this._query(tableName, { method: 'all', limit: n }),
        };
      },
      insert: (data) => this._insert(tableName, data),
      update: (data) => ({
        eq: (field, value) => this._update(tableName, data, { field, value }),
        match: (criteria) => this._update(tableName, data, criteria),
      }),
      delete: () => ({
        eq: (field, value) => this._delete(tableName, { field, value }),
        match: (criteria) => this._delete(tableName, criteria),
      }),
      upsert: (data) => this._upsert(tableName, data),
    };
  }

  // Get data stored in mock tables
  _getTable(tableName) {
    const storageKey = `supabase_${tableName}`;
    try {
      return JSON.parse(localStorage.getItem(storageKey) || '[]');
    } catch (e) {
      console.error(`Error parsing ${storageKey}:`, e);
      return [];
    }
  }

  // Save data to mock tables
  _saveTable(tableName, data) {
    const storageKey = `supabase_${tableName}`;
    localStorage.setItem(storageKey, JSON.stringify(data));
  }

  // Query implementation
  async _query(tableName, { field, value, values, method, pattern, limit }) {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 100));
    
    const table = this._getTable(tableName);
    let result;

    switch (method) {
      case 'eq':
        result = table.filter(item => item[field] === value);
        break;
      case 'neq':
        result = table.filter(item => item[field] !== value);
        break;
      case 'in':
        result = table.filter(item => values.includes(item[field]));
        break;
      case 'gt':
        result = table.filter(item => item[field] > value);
        break;
      case 'lt':
        result = table.filter(item => item[field] < value);
        break;
      case 'gte':
        result = table.filter(item => item[field] >= value);
        break;
      case 'lte':
        result = table.filter(item => item[field] <= value);
        break;
      case 'like':
        const regex = new RegExp(pattern.replace(/%/g, '.*'), 'i');
        result = table.filter(item => regex.test(item[field]));
        break;
      case 'all':
      default:
        result = [...table];
        break;
    }

    if (limit && result.length > limit) {
      result = result.slice(0, limit);
    }

    return { data: result, error: null };
  }

  // Insert implementation
  async _insert(tableName, data) {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 150));
    
    const table = this._getTable(tableName);
    
    // Handle both single object and array of objects
    const dataArray = Array.isArray(data) ? data : [data];
    
    // Add timestamp for newly created records
    const timestamp = new Date().toISOString();
    const dataWithTimestamps = dataArray.map(item => ({
      ...item,
      created_at: item.created_at || timestamp,
      updated_at: timestamp
    }));
    
    // Insert new records
    table.push(...dataWithTimestamps);
    this._saveTable(tableName, table);
    
    return { 
      data: dataWithTimestamps, 
      error: null 
    };
  }

  // Update implementation
  async _update(tableName, data, criteria) {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 150));
    
    const table = this._getTable(tableName);
    const timestamp = new Date().toISOString();
    
    const updatedTable = table.map(item => {
      let shouldUpdate = false;
      
      if (criteria.field && criteria.value) {
        shouldUpdate = item[criteria.field] === criteria.value;
      } else if (criteria) {
        // Match multiple criteria
        shouldUpdate = Object.entries(criteria).every(
          ([key, value]) => item[key] === value
        );
      }
      
      if (shouldUpdate) {
        return { 
          ...item, 
          ...data, 
          updated_at: timestamp 
        };
      }
      
      return item;
    });
    
    this._saveTable(tableName, updatedTable);
    
    const updatedItems = updatedTable.filter(item => {
      if (criteria.field && criteria.value) {
        return item[criteria.field] === criteria.value;
      } else if (criteria) {
        return Object.entries(criteria).every(
          ([key, value]) => item[key] === value
        );
      }
      return false;
    });
    
    return { 
      data: updatedItems, 
      error: null 
    };
  }

  // Delete implementation
  async _delete(tableName, criteria) {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 150));
    
    const table = this._getTable(tableName);
    
    const remainingItems = table.filter(item => {
      if (criteria.field && criteria.value) {
        return item[criteria.field] !== criteria.value;
      } else if (criteria) {
        return !Object.entries(criteria).every(
          ([key, value]) => item[key] === value
        );
      }
      return true;
    });
    
    this._saveTable(tableName, remainingItems);
    
    return { 
      data: null, 
      error: null 
    };
  }

  // Upsert implementation (insert if not exists, update if exists)
  async _upsert(tableName, data) {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 200));
    
    const table = this._getTable(tableName);
    const timestamp = new Date().toISOString();
    
    // Handle both single object and array of objects
    const dataArray = Array.isArray(data) ? data : [data];
    
    // Track which items were updated vs inserted
    const updated = [];
    const inserted = [];
    
    // Process each item for upsert
    dataArray.forEach(newItem => {
      // Add timestamps
      const itemWithTimestamp = {
        ...newItem,
        updated_at: timestamp
      };
      
      // Find existing item by ID
      const existingIndex = table.findIndex(item => item.id === newItem.id);
      
      if (existingIndex >= 0) {
        // Update existing
        itemWithTimestamp.created_at = table[existingIndex].created_at;
        table[existingIndex] = itemWithTimestamp;
        updated.push(itemWithTimestamp);
      } else {
        // Insert new
        itemWithTimestamp.created_at = timestamp;
        table.push(itemWithTimestamp);
        inserted.push(itemWithTimestamp);
      }
    });
    
    this._saveTable(tableName, table);
    
    return { 
      data: [...updated, ...inserted], 
      error: null 
    };
  }
}

// Export a singleton instance of the Supabase client
export const supabase = new SupabaseClient(SUPABASE_URL, SUPABASE_KEY);

// Export helper functions for Supabase operations
export const saveStudentCore = async (studentCore) => {
  return await supabase.from('students_core').upsert(studentCore);
};

export const getStudentCores = async (filters = {}) => {
  const query = supabase.from('students_core').select();
  
  if (filters.id) {
    return await query.eq('id', filters.id);
  }
  
  if (filters.ids && filters.ids.length) {
    return await query.in('id', filters.ids);
  }
  
  if (filters.grade) {
    return await query.eq('grade', filters.grade);
  }
  
  return await query.order('id', { ascending: true });
};

export const saveAttendanceRecord = async (attendanceRecord) => {
  return await supabase.from('attendance_records').upsert(attendanceRecord);
};

export const getAttendanceRecords = async (filters = {}) => {
  const query = supabase.from('attendance_records').select();
  
  if (filters.studentId) {
    return await query.eq('studentId', filters.studentId);
  }
  
  if (filters.classId) {
    return await query.eq('classId', filters.classId);
  }
  
  if (filters.date) {
    return await query.eq('date', filters.date);
  }
  
  if (filters.fromDate && filters.toDate) {
    return await query.gte('date', filters.fromDate).lte('date', filters.toDate);
  }
  
  if (filters.session) {
    return await query.eq('session', filters.session);
  }
  
  return await query.order('date', { ascending: false });
};

export const saveClasses = async (classes) => {
  return await supabase.from('classes').upsert(classes);
};

export const getClasses = async (filters = {}) => {
  const query = supabase.from('classes').select();
  
  if (filters.id) {
    return await query.eq('id', filters.id);
  }
  
  if (filters.grade) {
    return await query.eq('grade', filters.grade);
  }
  
  if (filters.teacherId) {
    return await query.eq('teacherId', filters.teacherId);
  }
  
  return await query.order('id', { ascending: true });
};

export const saveSessions = async (sessions) => {
  return await supabase.from('sessions').upsert(sessions);
};

export const getSessions = async (filters = {}) => {
  const query = supabase.from('sessions').select();
  
  if (filters.id) {
    return await query.eq('id', filters.id);
  }
  
  if (filters.isActive !== undefined) {
    return await query.eq('isActive', filters.isActive);
  }
  
  return await query.order('startTime', { ascending: true });
};

export default supabase;
