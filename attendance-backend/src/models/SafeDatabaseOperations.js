const QueryBuilder = require('../utils/QueryBuilder');

/**
 * Database operations with QueryBuilder
 * Provides safe, parameterized database operations using QueryBuilder
 */
class SafeDatabaseOperations {
  constructor(db) {
    this.db = db;
  }

  /**
   * Get students by class with safe query building
   */
  async getStudentsByClass(schoolId, className) {
    const query = new QueryBuilder()
      .select('students_local s', ['s.*', 'c.class_name'])
      .join('classes_local c', {'s.class_token': 'c.class_token'})
      .where({
        's.school_id': schoolId,
        's.class_token': className,
        's.status': 'active'
      })
      .orderBy('s.full_name')
      .build();

    return await this.db.all(query.sql, query.params);
  }

  /**
   * Get attendance records with safe query building
   */
  async getAttendanceRecords(filters) {
    const query = new QueryBuilder()
      .select('attendance_local a')
      .join('students_local s', {
        'a.school_id': 's.school_id',
        'a.student_token': 's.student_token'
      })
      .where(filters)
      .orderBy(['a.att_date DESC', 's.full_name'])
      .build();

    return await this.db.all(query.sql, query.params);
  }

  /**
   * Insert student with safe query building
   */
  async insertStudent(studentData) {
    const query = new QueryBuilder()
      .insert('students_local', studentData)
      .build();

    return await this.db.run(query.sql, query.params);
  }

  /**
   * Update student with safe query building
   */
  async updateStudent(schoolId, studentToken, updates) {
    const query = new QueryBuilder()
      .update('students_local', updates)
      .where({
        'school_id': schoolId,
        'student_token': studentToken
      })
      .build();

    return await this.db.run(query.sql, query.params);
  }

  /**
   * Search students with safe query building
   */
  async searchStudents(searchTerm, filters = {}, page = 1, limit = 20) {
    const offset = (page - 1) * limit;
    
    const query = new QueryBuilder()
      .select('students_local s', [
        's.*',
        'c.class_name',
        '(SELECT COUNT(*) FROM attendance_local a WHERE a.student_token = s.student_token) as attendance_count'
      ])
      .join('classes_local c', {'s.class_token': 'c.class_token'})
      .where({
        ...filters,
        's.full_name': { 
          operator: 'LIKE', 
          value: `%${QueryBuilder.escapeLikePattern(searchTerm)}%`
        }
      })
      .orderBy('s.full_name')
      .limit(limit)
      .offset(offset)
      .build();

    const countQuery = new QueryBuilder()
      .select('students_local s', ['COUNT(*) as total'])
      .join('classes_local c', {'s.class_token': 'c.class_token'})
      .where({
        ...filters,
        's.full_name': { 
          operator: 'LIKE', 
          value: `%${QueryBuilder.escapeLikePattern(searchTerm)}%`
        }
      })
      .build();

    const [rows, [{ total }]] = await Promise.all([
      this.db.all(query.sql, query.params),
      this.db.all(countQuery.sql, countQuery.params)
    ]);

    return {
      rows,
      total: parseInt(total),
      page,
      pageSize: limit,
      totalPages: Math.ceil(total / limit)
    };
  }

  /**
   * Get aggregate statistics with safe query building
   */
  async getAggregateStats(schoolId, fromDate, toDate) {
    const query = new QueryBuilder()
      .select('attendance_local', [
        'status',
        'COUNT(*) as count',
        "strftime('%Y-%m', att_date) as month"
      ])
      .where({
        'school_id': schoolId,
        'att_date': {
          operator: 'BETWEEN',
          value: [fromDate, toDate]
        }
      })
      .orderBy(['month', 'status'])
      .build();

    return await this.db.all(query.sql, query.params);
  }

  /**
   * Check for duplicate records with safe query building
   */
  async checkDuplicates(schoolId, studentToken, date, period) {
    const query = new QueryBuilder()
      .select('attendance_local', ['COUNT(*) as count'])
      .where({
        'school_id': schoolId,
        'student_token': studentToken,
        'att_date': date,
        'period': period
      })
      .build();

    const result = await this.db.get(query.sql, query.params);
    return result.count > 0;
  }

  /**
   * Delete expired records with safe query building
   */
  async deleteExpiredRecords(expiryDate) {
    const query = new QueryBuilder()
      .delete('attendance_local')
      .where({
        'att_date': {
          operator: '<',
          value: expiryDate
        }
      })
      .build();

    return await this.db.run(query.sql, query.params);
  }
}

module.exports = SafeDatabaseOperations;