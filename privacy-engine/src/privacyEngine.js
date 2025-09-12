const crypto = require('crypto');
const path = require('path');
const fs = require('fs-extra');
const { createConnection, getConnection, getManager } = require('typeorm');
const DatabaseManager = require('./DatabaseManager');
const Student = require('./entities/Student');
const Class = require('./entities/Class');
const Attendance = require('./entities/Attendance');
const Outbox = require('./entities/Outbox');
const validate = require('validate.js');

/**
 * Privacy Engine - Core tokenization and local storage system
 * Handles per-school salt generation, deterministic tokenization,
 * and local SQLite database management with TypeORM for PII protection
 * 
 * Uses TypeORM for data access and management with support for 
 * database encryption and secure operations.
 */uire('crypto');
const path = require('path');
const fs = require('fs-extra');
const { createConnection, getConnection, Connection } = require('typeorm');
const DatabaseManager = require('./DatabaseManager');
const Student = require('./entities/Student');
const Class = require('./entities/Class');
const Attendance = require('./entities/Attendance');
const Outbox = require('./entities/Outbox');

/**
 * Privacy Engine - Core tokenization and local storage system
 * Handles per-school salt generation, deterministic tokenization,
 * and local SQLite database management with TypeORM for PII protection
 * 
 * Uses TypeORM for data access and management with support for 
 * database encryption and secure operations.
 */
class PrivacyEngine {
  constructor(dataDir = './data') {
    this.fs = fs; // Expose fs for manager
    this.dataDir = dataDir;
    this.saltPath = path.join(dataDir, 'salt.txt');
    this.dbPath = path.join(dataDir, 'local.db');
    this.encryptedDbPath = path.join(dataDir, 'local.db.encrypted');
    this.salt = null;
    this.db = null; // Will hold TypeORM connection
    this.isLocked = true;

    // TypeORM repository references
    this.studentRepository = null;
    this.classRepository = null;
    this.attendanceRepository = null;
    this.outboxRepository = null;
  }

  /**
   * Initialize the privacy engine
   */
  async initialize() {
    // Ensure data directory exists
    await fs.ensureDir(this.dataDir);
    
    // Set restrictive permissions on data directory
    try {
      await fs.chmod(this.dataDir, 0o700);
    } catch (err) {
      // Ignore on Windows where chmod doesn't work the same way
    }
    
    // Load or generate salt
    await this.ensureSalt();

    // Check if the database exists in any form
    const unencryptedDbExists = await fs.pathExists(this.dbPath);
    const encryptedDbExists = await fs.pathExists(this.encryptedDbPath);

    if (!unencryptedDbExists && !encryptedDbExists) {
        // This is a true first run. The database needs to be created and encrypted.
        this.isLocked = true; // Will be handled by NEEDS_INITIAL_SETUP state in manager
    } else if (unencryptedDbExists && !encryptedDbExists) {
        // Legacy unencrypted database exists. It must be migrated.
        this.isLocked = true; // Will be handled by NEEDS_MIGRATION state in manager
    } else {
        // Encrypted database exists. This is the normal state.
        this.isLocked = true;
    }

    // If database is not locked, initialize repositories
    if (!this.isLocked && this.db) {
      this.studentRepository = this.db.getRepository(Student);
      this.classRepository = this.db.getRepository(Class);
      this.attendanceRepository = this.db.getRepository(Attendance);
      this.outboxRepository = this.db.getRepository(Outbox);
    }
  }

  /**
   * Migrates an existing unencrypted database to an encrypted one.
   * @param {string} password - The password to encrypt the database with.
   */
  async migrateToEncrypted(password) {
    const unencryptedDbExists = await fs.pathExists(this.dbPath);
    if (!unencryptedDbExists) {
        throw new Error('Unencrypted database not found for migration.');
    }

    // 1. Initialize the engine with the existing unencrypted database
    await this.initializeDatabase();

    // 2. Lock it, which serializes, encrypts, and saves it to disk
    await this.lock(password);

    // 3. The unencrypted file is removed by the lock() function.
    this.isLocked = true;
  }

  /**
   * Creates the very first database, and immediately encrypts it.
   * This should only be called on a completely new setup.
   * @param {string} password - The initial password for the database.
   */
  async initializeAndEncryptFirstDatabase(password) {
    const unencryptedDbExists = await fs.pathExists(this.dbPath);
    const encryptedDbExists = await fs.pathExists(this.encryptedDbPath);

    if (unencryptedDbExists || encryptedDbExists) {
        throw new Error('Database already exists. This function is for initial setup only.');
    }

    // 1. Create a temporary in-memory database
    await this.initializeDatabase();
    
    // 2. Immediately lock it, which serializes, encrypts, and saves it to disk
    await this.lock(password);

    // 3. The engine is now in a clean, locked state.
    this.isLocked = true;
  }

  /**
   * Reset the privacy engine (delete salt and database)
   */
  async reset() {
    if (this.db) {
      await this.closeDatabase();
    }
    
    if (await fs.pathExists(this.saltPath)) {
      await fs.remove(this.saltPath);
    }
    
    if (await fs.pathExists(this.dbPath)) {
      await fs.remove(this.dbPath);
    }
    if (await fs.pathExists(this.encryptedDbPath)) {
        await fs.remove(this.encryptedDbPath);
    }
    
    this.salt = null;
  }

  /**
   * Ensure salt file exists and is loaded
   */
  async ensureSalt() {
    if (await fs.pathExists(this.saltPath)) {
      // Load existing salt
      this.salt = await fs.readFile(this.saltPath, 'utf8');
    } else {
      // Generate new salt
      this.salt = crypto.randomBytes(32).toString('base64');
      await fs.writeFile(this.saltPath, this.salt, 'utf8');
      
      // Set restrictive permissions on salt file
      try {
        await fs.chmod(this.saltPath, 0o600);
      } catch (err) {
        // Ignore on Windows
      }
    }
  }

  /**
   * Initialize TypeORM database connection and schema
   */
  async initializeDatabase(dbBuffer = null) {
    try {
      // Close any existing connections
      await this.cleanup();

      const dbPath = dbBuffer ? ':memory:' : this.dbPath;

      // TypeORM connection configuration
      const connectionOptions = {
        type: 'better-sqlite3',
        database: dbPath,
        entities: [Student, Class, Attendance, Outbox],
        synchronize: true, // Auto-create schema in development
        logging: ['error', 'warn'],
        // Custom options for encryption support
        extra: {
          deserialize: dbBuffer ? true : false,
          encrypted: true
        }
      };

      // Create and store the connection
      this.db = await createConnection(connectionOptions);

      // Create transaction for initialization
      const queryRunner = this.db.createQueryRunner();
      await queryRunner.connect();
      await queryRunner.startTransaction();

      try {
        if (dbBuffer) {
          // Deserialize the encrypted database buffer if provided
          await queryRunner.query('VACUUM INTO ?', [dbBuffer]);
        }

        // Initialize metadata table for privacy engine state
        await queryRunner.query(`
          CREATE TABLE IF NOT EXISTS metadata (
            key TEXT PRIMARY KEY,
            value TEXT,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        // Add trigger for metadata updates
        await queryRunner.query(`
          CREATE TRIGGER IF NOT EXISTS update_metadata_timestamp 
          AFTER UPDATE ON metadata
          FOR EACH ROW 
          BEGIN
            UPDATE metadata SET updated_at = CURRENT_TIMESTAMP WHERE key = NEW.key;
          END
        `);

        // Initialize repositories
        this.studentRepository = queryRunner.manager.getRepository(Student);
        this.classRepository = queryRunner.manager.getRepository(Class);
        this.attendanceRepository = queryRunner.manager.getRepository(Attendance);
        this.outboxRepository = queryRunner.manager.getRepository(Outbox);

        await queryRunner.commitTransaction();
      } catch (error) {
        await queryRunner.rollbackTransaction();
        throw error;
      } finally {
        await queryRunner.release();
      }

      return this.db;

    } catch (error) {
      console.error('Database initialization failed:', error);
      await this.cleanup();
      throw new Error(`Failed to initialize database: ${error.message}`);
    }
  }

  /**
   * Close database connection
   */
  async closeDatabase() {
    try {
      if (this.db && this.db.isConnected) {
        await this.db.close();
        this.db = null;
      }
    } catch (error) {
      console.error('Error closing database connection:', error);
      throw error;
    }
  }

  /**
   * Encrypts the database and locks the engine.
   * Uses TypeORM serialization and custom encryption.
   * @param {string} password - The password to encrypt the database with.
   */
  async lock(password) {
    if (!this.isConnected()) {
      throw new Error('Database not initialized or not connected. Cannot lock.');
    }

    const queryRunner = this.db.createQueryRunner();
    await queryRunner.connect();

    try {
      // Start transaction for final operations
      await queryRunner.startTransaction();

      try {
        // Export database to buffer
        const dbBuffer = await queryRunner.query('VACUUM INTO ?', [':memory:']);

        // Encrypt the buffer
        const encryptedData = await encrypt(dbBuffer, password);

        // Commit any pending changes
        await queryRunner.commitTransaction();

        // Atomically write the encrypted file
        const tempPath = this.encryptedDbPath + '.tmp';
        await fs.writeFile(tempPath, encryptedData);
        await fs.rename(tempPath, this.encryptedDbPath);

        // Close database connection and clean up
        await this.cleanup();

        this.isLocked = true;

        // Securely remove the unencrypted database if it exists
        if (await fs.pathExists(this.dbPath)) {
          await fs.remove(this.dbPath);
        }

      } catch (error) {
        await queryRunner.rollbackTransaction();
        throw error;
      }

    } catch (error) {
      console.error('Failed to lock database:', error);
      throw new Error(`Failed to lock database: ${error.message}`);
    } finally {
      await queryRunner.release();
    }
  }

    /**
   * Decrypts the database and unlocks the engine.
   * @param {string} password - The password to decrypt the database with.
   */
  /**
   * Decrypts the database and unlocks the engine.
   * @param {string} password - The password to decrypt the database with.
   */
  async unlock(password) {
    if (!this.isLocked) {
      return; // Already unlocked
    }

    if (!await fs.pathExists(this.encryptedDbPath)) {
      throw new Error('Encrypted database not found.');
    }

    try {
      // Read and decrypt database
      const encryptedData = await fs.readFile(this.encryptedDbPath);
      const dbBuffer = await decrypt(encryptedData, password);
      
      // Initialize database with decrypted buffer
      await this.initializeDatabase(dbBuffer);
      
      // Verify database integrity with a transaction
      const queryRunner = this.db.createQueryRunner();
      await queryRunner.connect();
      
      try {
        await queryRunner.startTransaction();
        
        // Verify we can read from all tables
        await queryRunner.query('SELECT count(*) FROM students');
        await queryRunner.query('SELECT count(*) FROM classes');
        await queryRunner.query('SELECT count(*) FROM attendance');
        await queryRunner.query('SELECT count(*) FROM outbox');
        
        // Initialize repositories
        this.studentRepository = this.db.getRepository(Student);
        this.classRepository = this.db.getRepository(Class);
        this.attendanceRepository = this.db.getRepository(Attendance);
        this.outboxRepository = this.db.getRepository(Outbox);
        
        await queryRunner.commitTransaction();
        this.isLocked = false;
        
      } catch (error) {
        await queryRunner.rollbackTransaction();
        throw new Error('Database integrity check failed: ' + error.message);
      } finally {
        await queryRunner.release();
      }
    } catch (error) {
      console.error("Database unlock failed:", error);
      await this.cleanup();
      throw new Error('Invalid password or corrupted data: ' + error.message);
    }
  }

  /**
   * Promisified version of db.all
   */
  getAllStudentsRaw() {
    return new Promise((resolve, reject) => {
      this.db.all('SELECT local_id, status FROM students_local', (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  /**
   * Deactivate a list of students by their local_id using TypeORM
   */
  async deactivateStudents(localIds) {
    if (!this.studentRepository) {
      throw new Error('Student repository not initialized');
    }

    if (!localIds || localIds.length === 0) {
      return { changes: 0 };
    }

    // Use QueryBuilder to update multiple students
    const result = await this.studentRepository
      .createQueryBuilder()
      .update()
      .set({ 
        status: 'inactive',
        updated_at: () => 'CURRENT_TIMESTAMP'
      })
      .where('local_id IN (:...localIds)', { localIds })
      .execute();

    return { changes: result.affected || 0 };
  }

  /**
   * Generate deterministic student token
   */
  async generateStudentToken(localId) {
    if (!this.salt) {
      throw new Error('Salt not initialized');
    }
    
    const input = `${localId}:${this.salt}`;
    return crypto.createHash('sha256').update(input).digest('hex');
  }

  /**
   * Generate deterministic class token
   */
  async generateClassToken(className) {
    if (!this.salt) {
      throw new Error('Salt not initialized');
    }
    
    const input = `${className}:${this.salt}`;
    return crypto.createHash('sha256').update(input).digest('hex');
  }

  /**
   * Compute attributes hash for change detection
   */
  computeAttributesHash(record) {
    const attributes = {
      local_id: record.local_id,
      full_name: record.full_name,
      class_name: record.class_name,
      status: record.status,
      effective_from: record.effective_from,
      effective_to: record.effective_to
    };
    
    const sorted = Object.keys(attributes)
      .sort()
      .map(key => `${key}:${attributes[key] || ''}`)
      .join('|');
    
    return crypto.createHash('md5').update(sorted).digest('hex');
  }

  /**
   * Upsert student record using TypeORM
   */
  async upsertStudent(studentData) {
    if (!this.studentRepository) {
      throw new Error('Student repository not initialized');
    }

    const studentToken = await this.generateStudentToken(studentData.local_id);
    const classToken = await this.generateClassToken(studentData.class_name);
    const attributesHash = this.computeAttributesHash(studentData);

    // Find existing student
    const existing = await this.studentRepository.findOne({
      where: { local_id: studentData.local_id }
    });

    // Prepare student entity
    const student = existing || new Student();
    student.student_token = studentToken;
    student.local_id = studentData.local_id;
    student.full_name = studentData.full_name;
    student.class_token = classToken;
    student.status = studentData.status || 'active';
    student.effective_from = studentData.effective_from;
    student.effective_to = studentData.effective_to;
    student.attributes_hash = attributesHash;

    // Save using repository
    const result = await this.studentRepository.save(student);

    return {
      studentToken,
      changes: 1, // For compatibility
      isNew: !existing
    };
  }

  /**
   * Upsert class record using TypeORM
   */
  async upsertClass(classData) {
    if (!this.classRepository) {
      throw new Error('Class repository not initialized');
    }

    const classToken = await this.generateClassToken(classData.class_name);

    // Try to find existing class
    const existing = await this.classRepository.findOne({
      where: { class_token: classToken }
    });

    if (!existing) {
      // Create new class entity
      const classEntity = new Class();
      classEntity.class_token = classToken;
      classEntity.class_name = classData.class_name;
      classEntity.year_group = classData.year_group;

      // Save using repository
      await this.classRepository.save(classEntity);
      return { classToken, changes: 1 };
    }

    return { classToken, changes: 0 };
  }

  /**
   * Get statistics using TypeORM
   */
  async getStats() {
    if (!this.studentRepository || !this.classRepository || !this.attendanceRepository || !this.outboxRepository) {
      throw new Error('Repositories not initialized');
    }

    // Use Promise.all to execute all queries in parallel
    const [
      students,
      classes,
      attendance,
      activeStudents,
      pendingSync
    ] = await Promise.all([
      this.studentRepository.count(),
      this.classRepository.count(),
      this.attendanceRepository.count(),
      this.studentRepository.count({
        where: { status: 'active' }
      }),
      this.outboxRepository.count({
        where: { synced_at: null }
      })
    ]);

    return {
      students,
      classes,
      attendance,
      activeStudents,
      pendingSync
    };
  }

  /**
   * Check if connection is active and repositories are available
   */
  isConnected() {
    return this.db?.isConnected;
  }

  /**
   * Verify all repositories are initialized
   */
  checkRepositories() {
    return !!(
      this.studentRepository &&
      this.classRepository &&
      this.attendanceRepository &&
      this.outboxRepository
    );
  }

  /**
   * Clean up resources and reset state
   */
  async cleanup() {
    try {
      await this.closeDatabase();
      this.studentRepository = null;
      this.classRepository = null;
      this.attendanceRepository = null;
      this.outboxRepository = null;
    } catch (error) {
      console.error('Error during cleanup:', error);
      throw error;
    }
  }

  /**
   * Health check using TypeORM
   */
  async healthCheck() {
    const health = {
      status: 'healthy',
      saltExists: await fs.pathExists(this.saltPath),
      dbExists: await fs.pathExists(this.dbPath) || await fs.pathExists(this.encryptedDbPath),
      dbConnected: this.isConnected()
    };

    // Check if repositories are initialized
    health.reposInitialized = this.checkRepositories();

    // Test database query if connected
    if (health.dbConnected) {
      try {
        await this.studentRepository.count();
      } catch (error) {
        health.status = 'unhealthy';
        health.queryError = error.message;
      }
    }

    if (!health.saltExists || !health.dbExists || !health.dbConnected || !health.reposInitialized) {
      health.status = 'unhealthy';
    }

    return health;
  }

  /**
   * Get all students by class using TypeORM
   */
  async getStudentsByClass(className) {
    if (!this.studentRepository || !this.classRepository) {
      throw new Error('Repositories not initialized');
    }

    const classToken = await this.generateClassToken(className);

    // Use QueryBuilder to join with classes
    return this.studentRepository
      .createQueryBuilder('student')
      .leftJoinAndSelect('class', 'class', 'student.class_token = class.class_token')
      .where('student.class_token = :classToken', { classToken })
      .andWhere('student.status = :status', { status: 'active' })
      .orderBy('student.full_name', 'ASC')
      .getMany();
  }

  /**
   * Record attendance using TypeORM
   */
  async recordAttendance(attendanceData) {
    if (!this.attendanceRepository) {
      throw new Error('Attendance repository not initialized');
    }

    // Create attendance entity
    const attendance = new Attendance();
    attendance.student_token = attendanceData.student_token;
    attendance.att_date = attendanceData.att_date;
    attendance.period = attendanceData.period;
    attendance.status = attendanceData.status;
    attendance.reason_code = attendanceData.reason_code;
    attendance.marked_by = attendanceData.marked_by;

    // Save using repository
    const result = await this.attendanceRepository.save(attendance);

    return { 
      id: result.id,
      changes: 1
    };
  }

  /**
   * Get attendance records by date using TypeORM
   */
  async getAttendanceByDate(date) {
    if (!this.attendanceRepository) {
      throw new Error('Attendance repository not initialized');
    }

    // Use QueryBuilder to join with students
    const records = await this.attendanceRepository
      .createQueryBuilder('attendance')
      .leftJoinAndSelect('student', 'student', 'attendance.student_token = student.student_token')
      .select([
        'student.local_id as student_id',
        'student.full_name as student_name',
        'attendance.status as status',
        'attendance.att_date as date',
        'attendance.period as period',
        'attendance.reason_code as reason_code'
      ])
      .where('attendance.att_date = :date', { date })
      .orderBy('student.full_name', 'ASC')
      .addOrderBy('attendance.period', 'ASC')
      .getRawMany();

    return records;
  }

  /**
   * Add item to outbox for sync using TypeORM
   */
  async addToOutbox(type, payload) {
    if (!this.outboxRepository) {
      throw new Error('Outbox repository not initialized');
    }

    // Create outbox entity
    const outbox = new Outbox();
    outbox.type = type;
    outbox.payload = JSON.stringify(payload);
    outbox.attempts = 0;

    // Save using repository
    const result = await this.outboxRepository.save(outbox);

    return { id: result.id };
  }
}

module.exports = PrivacyEngine;
