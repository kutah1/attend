import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import { pipeline } from 'stream';

const pipelineAsync = promisify(pipeline);
const mkdirAsync = promisify(fs.mkdir);

/**
 * Ensures a directory exists, creating it if necessary
 * @param {string} dirPath - Absolute path to directory
 */
export const ensureDirectoryExists = async (dirPath) => {
    try {
        await mkdirAsync(dirPath, { recursive: true });
    } catch (error) {
        if (error.code !== 'EEXIST') {
            throw error;
        }
    }
};

/**
 * Get the uploads directory path and ensure it exists
 * @param {string} type - Type of upload (e.g., 'documents', 'exports', 'imports')
 * @param {string} schoolId - School ID for organization
 */
export const getUploadPath = async (type, schoolId) => {
    const baseDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
    const uploadPath = path.join(baseDir, type, schoolId);
    await ensureDirectoryExists(uploadPath);
    return uploadPath;
};

/**
 * Stream a file to the specified location
 * @param {ReadableStream} source - Source stream
 * @param {string} destination - Destination file path
 */
export const streamFile = async (source, destination) => {
    const writeStream = fs.createWriteStream(destination);
    await pipelineAsync(source, writeStream);
};

/**
 * Delete a file if it exists
 * @param {string} filePath - Path to file
 */
export const safeDeleteFile = async (filePath) => {
    try {
        await promisify(fs.unlink)(filePath);
    } catch (error) {
        if (error.code !== 'ENOENT') {
            throw error;
        }
    }
};

/**
 * Create a readable stream for a file
 * @param {string} filePath - Path to file
 */
export const createReadStream = (filePath) => fs.createReadStream(filePath);

/**
 * Create a writable stream for a file
 * @param {string} filePath - Path to file
 */
export const createWriteStream = (filePath) => fs.createWriteStream(filePath);

/**
 * Check if a file exists
 * @param {string} filePath - Path to file
 */
export const fileExists = async (filePath) => {
    try {
        await promisify(fs.access)(filePath);
        return true;
    } catch {
        return false;
    }
};