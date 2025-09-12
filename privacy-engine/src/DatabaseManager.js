const { DataSource } = require('typeorm');
const path = require('path');
const fs = require('fs-extra');
const { encrypt, decrypt } = require('./crypto');

class DatabaseManager {
    constructor(dataDir = './data') {
        this.dataDir = dataDir;
        this.dbPath = path.join(dataDir, 'local.db');
        this.encryptedDbPath = path.join(dataDir, 'local.db.encrypted');
        this.isLocked = true;
        this.dataSource = null;
    }

    async initialize() {
        await fs.ensureDir(this.dataDir);
        
        try {
            await fs.chmod(this.dataDir, 0o700);
        } catch (err) {
            // Ignore on Windows
        }

        const unencryptedDbExists = await fs.pathExists(this.dbPath);
        const encryptedDbExists = await fs.pathExists(this.encryptedDbPath);

        if (!unencryptedDbExists && !encryptedDbExists) {
            this.isLocked = true;
        } else if (unencryptedDbExists && !encryptedDbExists) {
            this.isLocked = true;
        } else {
            this.isLocked = true;
        }
    }

    async createConnection() {
        const config = require('./database.config');
        this.dataSource = new DataSource(config);
        await this.dataSource.initialize();
        return this.dataSource;
    }

    async lock(password) {
        if (!this.dataSource || !this.dataSource.isInitialized) {
            throw new Error('Database not initialized. Cannot lock.');
        }

        // Get the database file content
        const dbContent = await fs.readFile(this.dbPath);
        
        // Encrypt the content
        const encryptedData = await encrypt(dbContent, password);
        
        // Write encrypted file atomically
        const tempPath = this.encryptedDbPath + '.tmp';
        await fs.writeFile(tempPath, encryptedData);
        await fs.rename(tempPath, this.encryptedDbPath);
        
        // Close connection and remove unencrypted file
        await this.dataSource.destroy();
        if (await fs.pathExists(this.dbPath)) {
            await fs.remove(this.dbPath);
        }
        
        this.isLocked = true;
    }

    async unlock(password) {
        if (!this.isLocked) {
            return;
        }

        if (!await fs.pathExists(this.encryptedDbPath)) {
            throw new Error('Encrypted database not found.');
        }

        const encryptedData = await fs.readFile(this.encryptedDbPath);
        try {
            const dbContent = await decrypt(encryptedData, password);
            await fs.writeFile(this.dbPath, dbContent);
            await this.createConnection();
            this.isLocked = false;
        } catch (error) {
            console.error("Decryption failed:", error);
            throw new Error('Invalid password or corrupted data.');
        }
    }

    async close() {
        if (this.dataSource && this.dataSource.isInitialized) {
            await this.dataSource.destroy();
        }
    }
}

module.exports = DatabaseManager;