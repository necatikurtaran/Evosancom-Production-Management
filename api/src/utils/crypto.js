/**
 * EVOSANCOM - Cryptography Layer
 * Şifre hashleme ve doğrulama
 */
const bcrypt = require("bcrypt");

const SALT_ROUNDS = 10;

async function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
}

async function verifyPassword(plainPassword, hashedPassword) {
  return bcrypt.compare(plainPassword, hashedPassword);
}

module.exports = { hashPassword, verifyPassword };


