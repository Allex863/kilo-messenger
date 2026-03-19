// ===== МОДУЛЬ ШИФРОВАНИЯ ДАННЫХ =====
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Путь к файлу с ключом
const KEY_FILE = path.join(__dirname, '.encryption_key');

// Функция для получения или создания мастер-ключа
function getMasterKey() {
  // Сначала проверяем переменную окружения
  if (process.env.ENCRYPTION_KEY) {
    return process.env.ENCRYPTION_KEY;
  }
  
  // Проверяем файл с ключом
  try {
    if (fs.existsSync(KEY_FILE)) {
      return fs.readFileSync(KEY_FILE, 'utf8').trim();
    }
  } catch (e) {
    console.error('Error reading key file:', e);
  }
  
  // Генерируем новый ключ и сохраняем его
  const newKey = crypto.randomBytes(32).toString('hex');
  try {
    fs.writeFileSync(KEY_FILE, newKey);
    console.log('🔑 Сгенерирован новый ключ шифрования и сохранён в .encryption_key');
    console.log('⚠️  Сохраните этот ключ в безопасном месте!');
    console.log('📝 Ваш ключ:', newKey);
  } catch (e) {
    console.error('Error saving key file:', e);
  }
  
  return newKey;
}

// Мастер-ключ для шифрования
const MASTER_KEY = getMasterKey();
const IV_LENGTH = 16;
const SALT_LENGTH = 32;
const ITERATIONS = 100000;
const KEY_LENGTH = 32;
const DIGEST = 'sha512';

// Генерация случайного ключа
function generateKey() {
  return crypto.randomBytes(32).toString('hex');
}

// Derive ключ из пароля с солью
function deriveKey(password, salt) {
  return crypto.pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, DIGEST);
}

// Шифрование текста
function encrypt(text, key = MASTER_KEY) {
  if (!text) return text;
  
  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(key.substring(0, 32).padEnd(32, '0')), iv);
    
    let encrypted = cipher.update(String(text), 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    // Возвращаем IV + зашифрованные данные
    return iv.toString('hex') + ':' + encrypted;
  } catch (err) {
    console.error('Encryption error:', err);
    return text;
  }
}

// Дешифрование текста
function decrypt(encryptedText, key = MASTER_KEY) {
  if (!encryptedText || !encryptedText.includes(':')) return encryptedText;
  
  try {
    const parts = encryptedText.split(':');
    const iv = Buffer.from(parts[0], 'hex');
    const encrypted = parts[1];
    
    const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(key.substring(0, 32).padEnd(32, '0')), iv);
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (err) {
    console.error('Decryption error:', err);
    return encryptedText;
  }
}

// Хеширование пароля с солью (упрощённая версия)
function hashPassword(password) {
  // Простое хеширование с солью
  const salt = 'kilo_salt_2024_secure';
  const hash = crypto.createHash('sha256').update(password + salt).digest('hex');
  return salt + ':' + hash;
}

// Проверка пароля
function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) {
    return false;
  }

  try {
    const parts = storedHash.split(':');
    const salt = parts[0];
    const storedHashValue = parts[1];
    
    // Генерируем хеш из введённого пароля с той же солью
    const verifyHash = crypto.createHash('sha256').update(password + salt).digest('hex');
    
    return storedHashValue === verifyHash;
  } catch (err) {
    console.error('Password verification error:', err);
    return false;
  }
}

// Хеширование данных для целостности
function hashData(data) {
  return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
}

// Генерация токена сессии
function generateSessionToken() {
  return crypto.randomBytes(64).toString('hex');
}

// HMAC подпись для проверки целостности сообщений
function signMessage(data, secret = MASTER_KEY) {
  return crypto.createHmac('sha256', secret).update(JSON.stringify(data)).digest('hex');
}

// Проверка HMAC подписи
function verifyMessage(data, signature, secret = MASTER_KEY) {
  const expectedSignature = signMessage(data, secret);
  return crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expectedSignature, 'hex'));
}

// Очистка чувствительных данных из логов
function sanitizeLog(data) {
  const sensitive = ['password', 'token', 'secret', 'key', 'authorization'];
  const sanitized = { ...data };
  
  for (const key of Object.keys(sanitized)) {
    if (sensitive.some(s => key.toLowerCase().includes(s))) {
      sanitized[key] = '[REDACTED]';
    }
  }
  
  return sanitized;
}

// Защита от XSS - экранирование HTML
function escapeHtml(unsafe) {
  if (!unsafe) return '';
  return String(unsafe)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

module.exports = {
  encrypt,
  decrypt,
  hashPassword,
  verifyPassword,
  hashData,
  generateKey,
  generateSessionToken,
  signMessage,
  verifyMessage,
  sanitizeLog,
  escapeHtml
};
