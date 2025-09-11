const crypto = require('crypto');
const { promisify } = require('util');
const fs = require('fs');
const stream = require('stream');

const scrypt = promisify(crypto.scrypt);
const pipeline = promisify(stream.pipeline);

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const SALT_LENGTH = 64;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;

/**
 * Derives a cryptographic key from a password using scrypt.
 * @param {string} password - The user's password.
 * @param {Buffer} salt - A random salt.
 * @returns {Promise<Buffer>} The derived key.
 */
async function getKeyFromPassword(password, salt) {
  return scrypt(password, salt, KEY_LENGTH);
}

/**
 * Encrypts a source file and writes it to a destination file.
 * @param {string} sourcePath - The path to the file to encrypt.
 * @param {string} destinationPath - The path to write the encrypted file to.
 * @param {string} password - The password to use for encryption.
 */
async function encryptFile(sourcePath, destinationPath, password) {
  const salt = crypto.randomBytes(SALT_LENGTH);
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = await getKeyFromPassword(password, salt);

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const source = fs.createReadStream(sourcePath);
  const destination = fs.createWriteStream(destinationPath);

  // Write salt and IV to the beginning of the file
  destination.write(salt);
  destination.write(iv);

  await pipeline(source, cipher, destination);

  const tag = cipher.getAuthTag();
  fs.appendFileSync(destinationPath, tag);
}

/**
 * Decrypts a source file and writes it to a destination file.
 * @param {string} sourcePath - The path to the encrypted file.
 * @param {string} destinationPath - The path to write the decrypted file to.
 * @param {string} password - The password to use for decryption.
 */
async function decryptFile(sourcePath, destinationPath, password) {
  const source = fs.createReadStream(sourcePath);
  const destination = fs.createWriteStream(destinationPath);

  const salt = Buffer.alloc(SALT_LENGTH);
  const iv = Buffer.alloc(IV_LENGTH);
  const tag = Buffer.alloc(TAG_LENGTH);

  const fd = fs.openSync(sourcePath, 'r');
  
  // Read salt, IV, and auth tag from the encrypted file
  fs.readSync(fd, salt, 0, SALT_LENGTH, 0);
  fs.readSync(fd, iv, 0, IV_LENGTH, SALT_LENGTH);
  const fileSize = fs.statSync(sourcePath).size;
  fs.readSync(fd, tag, 0, TAG_LENGTH, fileSize - TAG_LENGTH);
  fs.closeSync(fd);

  const key = await getKeyFromPassword(password, salt);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  const encryptedStream = fs.createReadStream(sourcePath, {
    start: SALT_LENGTH + IV_LENGTH,
    end: fileSize - TAG_LENGTH - 1,
  });

  await pipeline(encryptedStream, decipher, destination);
}

module.exports = {
  encryptFile,
  decryptFile,
};
