const { getRepository, Like, Between } = require('typeorm');
const Student = require('../entities/Student');
const Attendance = require('../entities/Attendance');
const { SystemError } = require('../utils/errors');

/**
 * Provides a data access layer for performing safe, parameterized database operations
 * using TypeORM's repository pattern and QueryBuilder.
 */
class SafeDatabaseOperations {
  /**
   * Get students by class using TypeORM's repository.
   * @param {string} schoolId - The UUID of the school.
   * @param {string} classToken - The token of the class.
   * @returns {Promise<Student[]>}
   */
  async getStudentsByClass(schoolId, classToken) {
    try {
      const studentRepo = getRepository(Student);
      return await studentRepo.find({
        where: {
          school_id: schoolId,
          class_token: classToken,
          status: 'active',
        },
        relations: ['class'],
        order: { full_name: 'ASC' },
      });
    } catch (error) {
      throw new SystemError(`Failed to get students for class ${classToken}: ${error.message}`, 'DB_QUERY_FAILED', { originalError: error });
    }
  }

  /**
   * Get attendance records with filtering using TypeORM's QueryBuilder for flexibility.
   * @param {object} filters - An object containing filter criteria.
   * @returns {Promise<Attendance[]>}
   */
  async getAttendanceRecords(filters) {
    try {
      const attendanceRepo = getRepository(Attendance);
      const query = attendanceRepo.createQueryBuilder('attendance')
        .leftJoinAndSelect('attendance.student', 'student')
        .where(filters)
        .orderBy('attendance.att_date', 'DESC')
        .addOrderBy('student.full_name', 'ASC');
      
      return await query.getMany();
    } catch (error) {
      throw new SystemError(`Failed to get attendance records: ${error.message}`, 'DB_QUERY_FAILED', { originalError: error });
    }
  }

  /**
   * Insert a new student record.
   * @param {object} studentData - The data for the new student.
   * @returns {Promise<Student>}
   */
  async insertStudent(studentData) {
    try {
      const studentRepo = getRepository(Student);
      const newStudent = studentRepo.create(studentData);
      return await studentRepo.save(newStudent);
    } catch (error) {
      throw new SystemError(`Failed to insert student: ${error.message}`, 'DB_INSERT_FAILED', { originalError: error });
    }
  }

  /**
   * Update an existing student record.
   * @param {string} schoolId - The school's UUID.
   * @param {string} studentToken - The student's token.
   * @param {object} updates - The fields to update.
   * @returns {Promise<import('typeorm').UpdateResult>}
   */
  async updateStudent(schoolId, studentToken, updates) {
    try {
      const studentRepo = getRepository(Student);
      return await studentRepo.update({ school_id: schoolId, student_token: studentToken }, updates);
    } catch (error) {
      throw new SystemError(`Failed to update student ${studentToken}: ${error.message}`, 'DB_UPDATE_FAILED', { originalError: error });
    }
  }

  /**
   * Search for students with pagination.
   * @param {string} searchTerm - The term to search for in student names.
   * @param {object} filters - Additional filtering criteria.
   * @param {number} page - The page number for pagination.
   * @param {number} limit - The number of results per page.
   * @returns {Promise<{data: Student[], total: number}>}
   */
  async searchStudents(searchTerm, filters = {}, page = 1, limit = 20) {
    try {
      const studentRepo = getRepository(Student);
      const [data, total] = await studentRepo.findAndCount({
        where: {
          ...filters,
          full_name: Like(`%${searchTerm}%`),
        },
        relations: ['class'],
        order: { full_name: 'ASC' },
        skip: (page - 1) * limit,
        take: limit,
      });
      return { data, total };
    } catch (error) {
      throw new SystemError(`Failed to search students: ${error.message}`, 'DB_QUERY_FAILED', { originalError: error });
    }
  }

  /**
   * Get aggregate attendance statistics.
   * @param {string} schoolId - The school's UUID.
   * @param {string} fromDate - The start date for the statistics.
   * @param {string} toDate - The end date for the statistics.
   * @returns {Promise<any[]>}
   */
  async getAggregateStats(schoolId, fromDate, toDate) {
    try {
      const attendanceRepo = getRepository(Attendance);
      return await attendanceRepo.createQueryBuilder('attendance')
        .select("strftime('%Y-%m', attendance.att_date)", "month")
        .addSelect('attendance.status', 'status')
        .addSelect('COUNT(*)', 'count')
        .where({
          school_id: schoolId,
          att_date: Between(fromDate, toDate),
        })
        .groupBy('month, attendance.status')
        .orderBy('month, attendance.status')
        .getRawMany();
    } catch (error) {
      throw new SystemError(`Failed to get aggregate stats: ${error.message}`, 'DB_AGGREGATE_FAILED', { originalError: error });
    }
  }

  /**
   * Delete records older than a given expiry date.
   * @param {string} entityName - The name of the entity (e.g., 'Attendance').
   * @param {string} dateColumn - The name of the date column to check.
   * @param {string} expiryDate - The expiry date.
   * @returns {Promise<import('typeorm').DeleteResult>}
   */
  async deleteExpiredRecords(entityName, dateColumn, expiryDate) {
    try {
      const repository = getRepository(entityName);
      return await repository.createQueryBuilder()
        .delete()
        .where(`${dateColumn} < :expiryDate`, { expiryDate })
        .execute();
    } catch (error) {
      throw new SystemError(`Failed to delete expired records from ${entityName}: ${error.message}`, 'DB_DELETE_FAILED', { originalError: error });
    }
  }
}

module.exports = SafeDatabaseOperations;