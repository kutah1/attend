const crypto = require('crypto');
const { promisify } = require('util');
const fs = require('fs');
const stream = require('stream');

const scrypt = promisify(crypto.scrypt);
const pipeline = promisify(stream.pipeline);

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // Recommended for GCM
const SALT_LENGTH = 16;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;
const SCRYPT_OPTIONS = {
    N: 32768,
    r: 8,
    p: 1,
};

/**
 * Derives a cryptographic key from a password using scrypt.
 * @param {string} password - The user's password.
 * @param {Buffer} salt - A random salt.
 * @returns {Promise<Buffer>} The derived key.
 */
async function getKeyFromPassword(password, salt) {
  return scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS);
}

/**
 * Encrypts a source file stream and writes it to a destination file stream.
 * @param {stream.Readable} sourceStream - The readable stream of the file to encrypt.
 * @param {stream.Writable} destinationStream - The writable stream for the encrypted file.
 * @param {string} password - The password to use for encryption.
 * @returns {Promise<void>}
 */
async function encryptStream(sourceStream, destinationStream, password) {
  const salt = crypto.randomBytes(SALT_LENGTH);
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = await getKeyFromPassword(password, salt);

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  // Write header (salt, iv) to the destination
  destinationStream.write(salt);
  destinationStream.write(iv);

  const endOfStream = new Promise((resolve, reject) => {
    destinationStream.on('finish', resolve);
    destinationStream.on('error', reject);
  });

  await pipeline(sourceStream, cipher, destinationStream);

  const tag = cipher.getAuthTag();
  // Manually append the auth tag at the very end
  const finalDestination = fs.createWriteStream('', { fd: destinationStream.fd, start: destinationStream.bytesWritten });
  finalDestination.end(tag);

  return endOfStream;
}

/**
 * Decrypts a source file stream and writes it to a destination file stream.
 * @param {string} sourcePath - The path to the encrypted file.
 * @param {stream.Writable} destinationStream - The writable stream for the decrypted file.
 * @param {string} password - The password to use for decryption.
 * @returns {Promise<void>}
 */
async function decryptFile(sourcePath, destinationStream, password) {
    const fd = fs.openSync(sourcePath, 'r');
    
    try {
        const fileSize = fs.statSync(sourcePath).size;
        if (fileSize < SALT_LENGTH + IV_LENGTH + TAG_LENGTH) {
            throw new Error("Encrypted file is too small to be valid.");
        }

        const salt = Buffer.alloc(SALT_LENGTH);
        const iv = Buffer.alloc(IV_LENGTH);
        const tag = Buffer.alloc(TAG_LENGTH);

        // Read header and footer
        fs.readSync(fd, salt, 0, SALT_LENGTH, 0);
        fs.readSync(fd, iv, 0, IV_LENGTH, SALT_LENGTH);
        fs.readSync(fd, tag, 0, TAG_LENGTH, fileSize - TAG_LENGTH);

        const key = await getKeyFromPassword(password, salt);
        const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
        decipher.setAuthTag(tag);

        const encryptedStream = fs.createReadStream(sourcePath, {
            fd,
            start: SALT_LENGTH + IV_LENGTH,
            end: fileSize - TAG_LENGTH - 1,
            autoClose: true,
        });

        await pipeline(encryptedStream, decipher, destinationStream);
    } finally {
        if (fd) fs.closeSync(fd);
    }
}

/**
 * Encrypts a file from a source path to a destination path.
 * @param {string} sourcePath - The path to the file to encrypt.
 * @param {string} destinationPath - The path to write the encrypted file to.
 * @param {string} password - The password for encryption.
 */
async function encryptFile(sourcePath, destinationPath, password) {
    const source = fs.createReadStream(sourcePath);
    const destination = fs.createWriteStream(destinationPath);
    await encryptStream(source, destination, password);
}


module.exports = {
  encryptFile,
  decryptFile,
  encryptStream,
  getKeyFromPassword,
};
