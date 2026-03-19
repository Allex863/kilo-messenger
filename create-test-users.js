// Скрипт для создания тестовых аккаунтов
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');

const USERS_FILE = path.join(__dirname, 'database', 'users.json');

// Простое хеширование как в encryption.js
function hashPassword(password) {
  const salt = 'kilo_salt_2024_secure';
  return salt + ':' + crypto.createHash('sha256').update(password + salt).digest('hex');
}

// Тестовые пользователи
const testUsers = [
  {
    username: 'admin',
    password: 'admin123',
    displayName: 'Администратор'
  },
  {
    username: 'test',
    password: 'test123',
    displayName: 'Тестовый пользователь'
  },
  {
    username: 'user',
    password: 'user123',
    displayName: 'Пользователь'
  },
  {
    username: 'alex',
    password: 'alex123',
    displayName: 'Alex'
  },
  {
    username: 'maria',
    password: 'maria123',
    displayName: 'Maria'
  }
];

// Загружаем существующих пользователей
let usersDB = {};
if (fs.existsSync(USERS_FILE)) {
  try {
    const content = fs.readFileSync(USERS_FILE, 'utf8');
    const data = JSON.parse(content);
    
    // Если данные зашифрованы
    if (data._encrypted && data._data) {
      console.log('⚠️  Файл зашифрован, создаём новых пользователей...');
    } else {
      usersDB = data;
    }
  } catch (e) {
    console.log('Файл пустой или повреждён');
  }
}

console.log('\n========================================');
console.log('  Создание тестовых аккаунтов');
console.log('========================================\n');

let created = 0;
let skipped = 0;

testUsers.forEach(user => {
  if (usersDB[user.username]) {
    console.log(`⚠️  Пользователь ${user.username} уже существует - пропущен`);
    skipped++;
    return;
  }

  const userId = Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  
  usersDB[user.username] = {
    id: userId,
    username: user.username,
    password: hashPassword(user.password),
    displayName: user.displayName,
    avatar: null,
    bio: '',
    phoneNumber: '',
    isBot: false,
    settings: {
      darkTheme: false,
      notifications: true,
      showOnline: true,
      lastSeen: true
    },
    createdAt: new Date().toISOString(),
    lastSeen: null
  };
  
  console.log(`✅ Создан: ${user.username} / ${user.password}`);
  created++;
});

// Сохраняем
fs.writeFileSync(USERS_FILE, JSON.stringify(usersDB, null, 2));

console.log('\n========================================');
console.log(`  Создано: ${created} | Пропущено: ${skipped}`);
console.log('========================================\n');

console.log('📝 Тестовые аккаунты:');
console.log('┌─────────────┬──────────────┬─────────────────────┐');
console.log('│ Username    │ Password     │ Display Name        │');
console.log('├─────────────┼──────────────┼─────────────────────┤');
testUsers.forEach(user => {
  const u = user.username.padEnd(11);
  const p = user.password.padEnd(12);
  const d = user.displayName.padEnd(19);
  console.log(`│ ${u} │ ${p} │ ${d} │`);
});
console.log('└─────────────┴──────────────┴─────────────────────┘\n');

console.log('Теперь запустите сервер: start-server.bat\n');
