const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const encryption = require('./encryption');
const rateLimit = require('express-rate-limit');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  },
  maxHttpBufferSize: 2e8 // 200MB для файлов
});

// Порт для сервера
const PORT = process.env.PORT || 3001;

// ===== ЗАЩИТА ОТ БРУТФОРСА (Rate Limiting) =====
const loginAttempts = new Map();
const MAX_LOGIN_ATTEMPTS = 3; // 3 попытки
const LOGIN_WINDOW_MS = 5 * 60 * 1000; // 5 минут блокировка

function checkLoginAttempts(ip) {
  const now = Date.now();
  const attempts = loginAttempts.get(ip) || [];
  
  // Очищаем старые попытки
  const recentAttempts = attempts.filter(time => now - time < LOGIN_WINDOW_MS);
  
  if (recentAttempts.length >= MAX_LOGIN_ATTEMPTS) {
    return false; // Заблокирован
  }
  
  loginAttempts.set(ip, recentAttempts);
  return true;
}

function addLoginAttempt(ip) {
  const now = Date.now();
  const attempts = loginAttempts.get(ip) || [];
  attempts.push(now);
  loginAttempts.set(ip, attempts);
}

function resetLoginAttempts(ip) {
  loginAttempts.delete(ip);
}

// Rate limiting для API
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 минут
  max: 100, // максимум 100 запросов
  message: { error: 'Слишком много запросов, попробуйте позже' }
});

app.use(apiLimiter);

// ===== БАЗА ДАННЫХ =====
const DB_DIR = path.join(__dirname, 'database');
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

// Файлы базы данных
const USERS_FILE = path.join(DB_DIR, 'users.json');
const CHATS_FILE = path.join(DB_DIR, 'chats.json');
const MESSAGES_FILE = path.join(DB_DIR, 'messages.json');
const BLOCKED_FILE = path.join(DB_DIR, 'blocked.json');

// Загрузка данных с расшифровкой
function loadDB(file, defaultData) {
  try {
    if (fs.existsSync(file)) {
      const content = fs.readFileSync(file, 'utf8');
      const data = JSON.parse(content);
      
      // Если данные зашифрованы (есть метка)
      if (data._encrypted && data._data) {
        const decrypted = encryption.decrypt(data._data);
        return JSON.parse(decrypted);
      }
      
      return data;
    }
  } catch (e) {
    console.error('Error loading DB:', e);
  }
  return defaultData;
}

// Сохранение данных с шифрованием
function saveDB(file, data, encrypt = true) {
  try {
    let dataToSave = data;
    
    if (encrypt) {
      // Шифруем данные перед сохранением
      const jsonString = JSON.stringify(data);
      const encrypted = encryption.encrypt(jsonString);
      dataToSave = {
        _encrypted: true,
        _timestamp: new Date().toISOString(),
        _hash: encryption.hashData(data),
        _data: encrypted
      };
    }
    
    fs.writeFileSync(file, JSON.stringify(dataToSave, null, 2));
  } catch (e) {
    console.error('Error saving DB:', e);
  }
}

// Инициализация БД
let usersDB = loadDB(USERS_FILE, {}); // username -> userData
let chatsDB = loadDB(CHATS_FILE, {}); // chatId -> chatData
let messagesDB = loadDB(MESSAGES_FILE, []); // Все сообщения
let blockedDB = loadDB(BLOCKED_FILE, {}); // username -> [blockedUsernames]

// Сохранение при изменении
function persistDB() {
  saveDB(USERS_FILE, usersDB, true); // Шифруем пользователи
  saveDB(CHATS_FILE, chatsDB, true); // Шифруем чаты
  saveDB(MESSAGES_FILE, messagesDB, true); // Шифруем сообщения
  saveDB(BLOCKED_FILE, blockedDB, true); // Шифруем заблокированных
}

// Автосохранение каждые 30 секунд
setInterval(persistDB, 30000);

// ===== ОНЛАЙН ПОЛЬЗОВАТЕЛИ =====
const onlineUsers = {}; // socketId -> userData
const activeCalls = {}; // callId -> callData
const userSessions = new Map(); // username -> { token, deviceId, createdAt, lastSeen, ip }
const userDevices = new Map(); // username -> [ { deviceId, name, ip, createdAt, lastSeen } ]

// Генерация токена сессии
function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

// Генерация ID устройства
function generateDeviceId() {
  return crypto.randomBytes(16).toString('hex');
}

// ===== ПАПКА ДЛЯ ФАЙЛОВ =====
const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// ===== УТИЛИТЫ =====
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

function hashPassword(password) {
  return crypto.createHash('sha256').update(password + 'kilo_salt_2024').digest('hex');
}

function encryptMessage(text, key) {
  // Простое XOR шифрование для демонстрации
  const xor = text.split('').map((c, i) => 
    String.fromCharCode(c.charCodeAt(0) ^ key.charCodeAt(i % key.length))
  ).join('');
  return Buffer.from(xor).toString('base64');
}

function decryptMessage(encrypted, key) {
  const xor = Buffer.from(encrypted, 'base64').toString('binary').split('').map((c, i) =>
    String.fromCharCode(c.charCodeAt(0) ^ key.charCodeAt(i % key.length))
  ).join('');
  return xor;
}

function getFileExtension(mimeType) {
  const extensions = {
    'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif', 'image/webp': '.webp',
    'audio/mpeg': '.mp3', 'audio/ogg': '.ogg', 'audio/webm': '.webm',
    'video/mp4': '.mp4', 'video/webm': '.webm',
    'application/pdf': '.pdf', 'text/plain': '.txt',
    'application/zip': '.zip', 'application/x-rar': '.rar'
  };
  return extensions[mimeType] || '.bin';
}

// Завершение входа
function completeLogin(socket, user, rememberMe = false, existingDeviceId = null) {
  const ip = socket.handshake.address;
  const deviceId = existingDeviceId || generateDeviceId();
  const sessionToken = generateSessionToken();
  const isNewDevice = !userDevices.has(user.username) || 
    !userDevices.get(user.username).some(d => d.deviceId === deviceId);

  // Сохраняем онлайн
  onlineUsers[socket.id] = {
    ...user,
    socketId: socket.id,
    status: 'online',
    lastSeen: new Date().toISOString(),
    deviceId: deviceId
  };

  // Сохраняем сессию
  userSessions.set(socket.id, {
    username: user.username,
    token: sessionToken,
    deviceId: deviceId,
    createdAt: new Date().toISOString(),
    lastSeen: new Date().toISOString(),
    ip: ip,
    rememberMe: rememberMe
  });

  // Добавляем устройство в список устройств пользователя
  if (!userDevices.has(user.username)) {
    userDevices.set(user.username, []);
  }

  const devices = userDevices.get(user.username);
  let device = devices.find(d => d.deviceId === deviceId);

  if (!device) {
    device = {
      deviceId: deviceId,
      name: 'Новое устройство',
      ip: ip,
      createdAt: new Date().toISOString(),
      lastSeen: new Date().toISOString(),
      isOwner: devices.length === 0 // Первое устройство - владелец
    };
    devices.push(device);
  } else {
    device.lastSeen = new Date().toISOString();
    device.ip = ip;
  }

  userDevices.set(user.username, devices);

  // Присоединяем к комнате пользователя
  socket.join(`user:${user.username}`);

  socket.emit('loginSuccess', {
    id: socket.id,
    username: user.username,
    displayName: user.displayName,
    avatar: user.avatar,
    bio: user.bio,
    settings: user.settings,
    sessionToken: sessionToken,
    deviceId: deviceId
  });

  console.log(`Пользователь вошёл: ${user.username} (socket: ${socket.id}, device: ${deviceId.substring(0, 8)})`);

  // Оповещаем о входе
  socket.broadcast.emit('userStatusChanged', {
    username: user.username,
    status: 'online'
  });
}

// ===== ОБРАБОТКА ПОДКЛЮЧЕНИЙ =====
io.on('connection', (socket) => {
  console.log('Новый пользователь подключен:', socket.id);

  // ===== РЕГИСТРАЦИЯ =====
  socket.on('register', (data) => {
    const { username, password, displayName, email } = data;
    const cleanUsername = username.replace('@', '').toLowerCase().trim();

    if (cleanUsername.length < 3) {
      socket.emit('registrationError', 'Username должен быть не менее 3 символов');
      return;
    }

    if (usersDB[cleanUsername]) {
      socket.emit('registrationError', 'Этот username уже занят');
      return;
    }

    const userId = generateId();
    usersDB[cleanUsername] = {
      id: userId,
      username: cleanUsername,
      password: encryption.hashPassword(password), // Безопасное хеширование
      displayName: displayName || cleanUsername,
      avatar: null,
      bio: '',
      email: email || '',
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

    persistDB();

    socket.emit('registrationSuccess', {
      message: 'Регистрация успешна',
      username: cleanUsername
    });

    console.log(`Пользователь зарегистрирован: ${encryption.sanitizeLog({ username: cleanUsername })}`);
  });

  // ===== ВХОД =====
  socket.on('login', (data) => {
    const { username, password, rememberMe } = data;
    const cleanUsername = username.replace('@', '').toLowerCase().trim();
    const ip = socket.handshake.address;

    console.log(`Попытка входа: ${encryption.sanitizeLog({ username: cleanUsername, ip })}`);

    // Проверка на блокировку после множественных неудачных попыток
    if (!checkLoginAttempts(ip)) {
      socket.emit('loginError', 'Слишком много неудачных попыток. Попробуйте через 5 минут');
      console.warn(`Блокировка входа для IP: ${ip}`);
      return;
    }

    const user = usersDB[cleanUsername];
    if (!user) {
      console.log(`Пользователь не найден: ${cleanUsername}`);
      addLoginAttempt(ip);
      socket.emit('loginError', 'Пользователь не найден');
      return;
    }

    // Безопасная проверка пароля
    if (!encryption.verifyPassword(password, user.password)) {
      addLoginAttempt(ip);
      socket.emit('loginError', 'Неверный пароль');
      console.log(`Неверный пароль для: ${cleanUsername}`);
      return;
    }

    // Успешный вход - сбрасываем попытки
    resetLoginAttempts(ip);

    // Завершаем вход
    completeLogin(socket, user, rememberMe || false);
  });

  // ===== ПРОВЕРКА USERNAME =====
  socket.on('checkUsername', (username) => {
    const cleanUsername = username.replace('@', '').toLowerCase().trim();
    const isTaken = !!usersDB[cleanUsername];
    socket.emit('usernameCheckResult', { username: cleanUsername, isTaken });
  });

  // ===== ОБНОВЛЕНИЕ ПРОФИЛЯ =====
  socket.on('updateProfile', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    const { displayName, avatar, bio } = data;
    
    usersDB[user.username].displayName = displayName || user.displayName;
    if (avatar !== undefined) usersDB[user.username].avatar = avatar;
    if (bio !== undefined) usersDB[user.username].bio = bio;
    
    onlineUsers[socket.id].displayName = usersDB[user.username].displayName;
    onlineUsers[socket.id].avatar = usersDB[user.username].avatar;
    onlineUsers[socket.id].bio = usersDB[user.username].bio;
    
    persistDB();
    
    io.emit('profileUpdated', {
      username: user.username,
      displayName: onlineUsers[socket.id].displayName,
      avatar: onlineUsers[socket.id].avatar,
      bio: onlineUsers[socket.id].bio
    });
  });

  // ===== НАСТРОЙКИ =====
  socket.on('updateSettings', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;

    usersDB[user.username].settings = {
      ...usersDB[user.username].settings,
      ...data
    };

    persistDB();
    socket.emit('settingsUpdated', usersDB[user.username].settings);
  });

  // ===== ВОССТАНОВЛЕНИЕ СЕССИИ =====
  socket.on('restoreSession', (data) => {
    const { username, token } = data;
    const cleanUsername = username.replace('@', '').toLowerCase().trim();

    const user = usersDB[cleanUsername];
    if (!user) {
      socket.emit('sessionRestoreError', 'Пользователь не найден');
      return;
    }

    // Проверяем сессию
    let validSession = false;
    for (const [socketId, session] of userSessions.entries()) {
      if (session.username === cleanUsername && session.token === token) {
        validSession = true;
        break;
      }
    }

    if (!validSession) {
      socket.emit('sessionRestoreError', 'Сессия истекла или не найдена');
      return;
    }

    // Восстанавливаем сессию
    completeLogin(socket, user, true);
    socket.emit('sessionRestored', user);
  });

  // ===== ВЫХОД =====
  socket.on('logout', () => {
    const user = onlineUsers[socket.id];
    if (user) {
      // Удаляем сессию
      userSessions.delete(socket.id);
      console.log(`Пользователь вышел: ${user.username}`);
    }
  });

  // ===== СОЗДАНИЕ ЧАТА (ЛИЧНОГО ИЛИ ГРУППОВОГО) =====
  socket.on('createChat', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;

    const { type, name, participants, avatar, description } = data;

    const chatId = generateId();
    
    // Для каналов - только создатель может писать
    const canWrite = type === 'channel' ? [user.username] : null;
    
    // Генерируем пригласительную ссылку для каналов
    const inviteCode = type === 'channel' ? generateId() : null;
    
    chatsDB[chatId] = {
      id: chatId,
      type: type || 'private', // private, group, channel
      name: name || null,
      avatar: avatar || null,
      description: description || '',
      creator: user.username,
      participants: type === 'private' ? [user.username, participants[0]] : [user.username, ...(participants || [])],
      admins: type === 'private' ? [] : [user.username],
      canWrite: canWrite, // null = все могут писать, массив = только указанные пользователи
      inviteCode: inviteCode, // Пригласительный код для канала
      createdAt: new Date().toISOString(),
      lastMessage: null,
      pinnedMessages: [],
      settings: {
        notifications: true,
        muted: false
      }
    };

    persistDB();

    // Оповещаем участников (кроме создателя)
    chatsDB[chatId].participants.forEach(pUsername => {
      if (pUsername === user.username) return; // Не отправляем создателю, он получит ниже
      const pSocket = Object.values(onlineUsers).find(u => u.username === pUsername);
      if (pSocket) {
        io.to(`user:${pUsername}`).emit('chatCreated', chatsDB[chatId]);
      }
    });

    // Отправляем создателю
    socket.emit('chatCreated', chatsDB[chatId]);
  });
  
  // ===== ПРОВЕРКА ПРИГЛАСИТЕЛЬНОЙ ССЫЛКИ =====
  socket.on('joinByInvite', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;

    const { inviteCode } = data;
    
    // Ищем канал с таким кодом
    const chat = Object.values(chatsDB).find(c => c.inviteCode === inviteCode && c.type === 'channel');
    if (!chat) {
      socket.emit('error', 'Неверная пригласительная ссылка');
      return;
    }
    
    // Добавляем пользователя в канал
    if (!chat.participants.includes(user.username)) {
      chat.participants.push(user.username);
      persistDB();
    }
    
    // Отправляем информацию о канале
    socket.emit('chatJoined', chat);
  });
  
  // ===== ДОБАВЛЕНИЕ УЧАСТНИКА В КАНАЛ (для администраторов) =====
  socket.on('addToChannel', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;

    const { chatId, participant } = data;
    const chat = chatsDB[chatId];

    if (!chat || chat.type !== 'channel') return;
    if (!chat.admins?.includes(user.username)) return;

    if (!chat.participants.includes(participant)) {
      chat.participants.push(participant);
      persistDB();
      
      const pSocket = Object.values(onlineUsers).find(u => u.username === participant);
      if (pSocket) {
        io.to(`user:${participant}`).emit('addedToChat', chat);
      }
      
      io.emit('chatUpdated', chat);
    }
  });
  
  // ===== РАЗРЕШЕНИЕ/ЗАПРЕТ ПИСАТЬ В КАНАЛЕ =====
  socket.on('setChannelWritePermissions', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;

    const { chatId, canWrite } = data; // canWrite: null (все) или массив username
    const chat = chatsDB[chatId];

    if (!chat || chat.type !== 'channel') return;
    if (!chat.admins?.includes(user.username)) return;

    chat.canWrite = canWrite;
    persistDB();

    io.emit('chatUpdated', chat);
  });

  // ===== ДОБАВЛЕНИЕ УЧАСТНИКОВ В ГРУППУ =====
  socket.on('addParticipants', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    const { chatId, participants } = data;
    const chat = chatsDB[chatId];
    
    if (!chat || chat.type === 'private') return;
    if (!chat.admins.includes(user.username)) return;
    
    participants.forEach(p => {
      if (!chat.participants.includes(p)) {
        chat.participants.push(p);
      }
    });
    
    persistDB();
    
    // Оповещаем новых участников
    participants.forEach(pUsername => {
      const pSocket = Object.values(onlineUsers).find(u => u.username === pUsername);
      if (pSocket) {
        io.to(`user:${pUsername}`).emit('addedToChat', chat);
      }
    });
    
    io.emit('chatUpdated', chat);

    // Системное сообщение
    const systemMessage = {
      id: generateId(),
      chatId,
      type: 'system',
      text: `${user.displayName} добавил(а) участников`,
      timestamp: new Date().toISOString(),
      from: user.username
    };
    messagesDB.push(systemMessage);
  });

  // ===== ОБНОВЛЕНИЕ ЧАТА (АВАТАР, НАЗВАНИЕ) =====
  socket.on('updateChat', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;

    const { chatId, avatar, name, description } = data;
    const chat = chatsDB[chatId];

    if (!chat) return;
    if (!chat.admins.includes(user.username)) return;

    if (avatar !== undefined) chat.avatar = avatar;
    if (name !== undefined) chat.name = name;
    if (description !== undefined) chat.description = description;

    persistDB();
    io.emit('chatUpdated', chat);
  });

  // ===== УДАЛЕНИЕ ИЗ ГРУППЫ =====
  socket.on('removeParticipant', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    const { chatId, participant } = data;
    const chat = chatsDB[chatId];
    
    if (!chat || chat.type === 'private') return;
    if (!chat.admins.includes(user.username)) return;
    
    chat.participants = chat.participants.filter(p => p !== participant);
    persistDB();
    
    const pSocket = Object.values(onlineUsers).find(u => u.username === participant);
    if (pSocket) {
      io.to(`user:${participant}`).emit('removedFromChat', { chatId });
    }
    
    io.emit('chatUpdated', chat);
  });

  // ===== ПОИСК ПОЛЬЗОВАТЕЛЕЙ =====
  socket.on('searchUsers', (query) => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    const results = Object.values(usersDB)
      .filter(u => 
        u.username !== user.username &&
        (u.username.includes(query.toLowerCase()) ||
         u.displayName.toLowerCase().includes(query.toLowerCase()))
      )
      .slice(0, 20)
      .map(u => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        avatar: u.avatar,
        bio: u.bio,
        status: onlineUsers[Object.keys(onlineUsers).find(k => onlineUsers[k].username === u.username)] ? 'online' : 'offline',
        lastSeen: u.lastSeen
      }));

    socket.emit('searchResults', results);
  });

  // ===== ПОЛУЧЕНИЕ СПИСКА УСТРОЙСТВ =====
  socket.on('getDevices', () => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    const devices = userDevices.get(user.username) || [];
    const currentDeviceId = user.deviceId;
    
    socket.emit('devicesList', {
      devices: devices.map(d => ({
        deviceId: d.deviceId,
        name: d.name,
        ip: d.ip,
        createdAt: d.createdAt,
        lastSeen: d.lastSeen,
        isOwner: d.isOwner
      })),
      currentDeviceId
    });
  });

  // ===== ЗАВЕРШЕНИЕ УСТРОЙСТВА =====
  socket.on('terminateDevice', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    const { deviceId } = data;
    const devices = userDevices.get(user.username) || [];
    
    // Находим устройство
    const deviceIndex = devices.findIndex(d => d.deviceId === deviceId);
    if (deviceIndex === -1) {
      socket.emit('deviceTerminated', { success: false, error: 'Устройство не найдено' });
      return;
    }
    
    const device = devices[deviceIndex];
    
    // Нельзя завершить текущее устройство
    if (device.deviceId === user.deviceId) {
      socket.emit('deviceTerminated', { success: false, error: 'Нельзя завершить текущее устройство' });
      return;
    }
    
    // Защита владельца - нельзя кикнуть устройство владельца если оно добавлено менее 2-5 дней назад
    if (device.isOwner) {
      const createdAt = new Date(device.createdAt);
      const now = new Date();
      const diffDays = (now - createdAt) / (1000 * 60 * 60 * 24);
      
      // Минимум 3 дня (можно изменить от 2 до 5)
      const MIN_DAYS = 3;
      
      if (diffDays < MIN_DAYS) {
        socket.emit('deviceKickBlocked', { 
          reason: `Устройство владельца защищено. Осталось ${Math.ceil(MIN_DAYS - diffDays)} дн.` 
        });
        return;
      }
    }
    
    // Находим сессию этого устройства и удаляем
    for (const [sid, session] of userSessions.entries()) {
      if (session.deviceId === deviceId) {
        const targetSocket = io.sockets.sockets.get(sid);
        if (targetSocket) {
          targetSocket.emit('sessionTerminated', { reason: 'Сессия завершена с другого устройства' });
          targetSocket.disconnect(true);
        }
        userSessions.delete(sid);
        delete onlineUsers[sid];
        break;
      }
    }
    
    // Удаляем устройство из списка
    devices.splice(deviceIndex, 1);
    userDevices.set(user.username, devices);
    
    socket.emit('deviceTerminated', { success: true });
  });

  // ===== ПОЛУЧЕНИЕ СПИСКА ЧАТОВ =====
  socket.on('getChats', () => {
    const user = onlineUsers[socket.id];
    if (!user) return;

    const userChats = Object.values(chatsDB)
      .filter(chat => chat.participants.includes(user.username))
      .map(chat => {
        const lastMessage = messagesDB
          .filter(m => m.chatId === chat.id)
          .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];

        return {
          ...chat,
          lastMessage
        };
      })
      .sort((a, b) => {
        const aTime = a.lastMessage ? new Date(a.lastMessage.timestamp) : new Date(a.createdAt);
        const bTime = b.lastMessage ? new Date(b.lastMessage.timestamp) : new Date(b.createdAt);
        return bTime - aTime;
      });

    socket.emit('chatsList', userChats);
  });

  // ===== ПОЛУЧЕНИЕ ВСЕХ ПОЛЬЗОВАТЕЛЕЙ =====
  socket.on('getAllUsers', () => {
    const user = onlineUsers[socket.id];
    if (!user) return;

    const allUsers = Object.values(usersDB).map(u => ({
      username: u.username,
      displayName: u.displayName,
      avatar: u.avatar,
      status: onlineUsers[Object.keys(onlineUsers).find(key => onlineUsers[key].username === u.username)]?.status || 'offline'
    }));

    socket.emit('allUsers', allUsers);
  });

  // ===== ИСТОРИЯ СООБЩЕНИЙ =====
  socket.on('getChatHistory', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    const { chatId, limit = 50, offset = 0 } = data;
    
    const chat = chatsDB[chatId];
    if (!chat || !chat.participants.includes(user.username)) return;
    
    const chatMessages = messagesDB
      .filter(m => m.chatId === chatId)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(offset, offset + limit)
      .reverse();
    
    socket.emit('chatHistory', {
      chatId,
      messages: chatMessages,
      hasMore: offset + limit < messagesDB.filter(m => m.chatId === chatId).length
    });
  });

  // ===== ОТПРАВКА СООБЩЕНИЯ =====
  socket.on('sendMessage', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;

    const { chatId, text, type = 'text', replyTo, forwardFrom, sticker, fileUrl, fileName, fileSize, duration } = data;

    const chat = chatsDB[chatId];
    if (!chat || !chat.participants.includes(user.username)) return;

    // Проверка прав на запись в канале
    if (chat.type === 'channel' && chat.canWrite) {
      if (!chat.canWrite.includes(user.username)) {
        socket.emit('error', 'У вас нет прав для отправки сообщений в этом канале');
        return;
      }
    }

    // Проверка на блокировку (только для личных чатов)
    if (chat.type === 'private') {
      const otherParticipant = chat.participants.find(p => p !== user.username);
      const isBlocked = blockedDB[otherParticipant]?.includes(user.username);
      if (isBlocked) {
        socket.emit('error', 'Вы заблокированы этим пользователем');
        return;
      }
    }

    // XSS защита - экранирование HTML в тексте
    const sanitizedText = text ? encryption.escapeHtml(text) : '';
    const sanitizedFileName = fileName ? encryption.escapeHtml(fileName) : null;

    const message = {
      id: generateId(),
      chatId,
      from: user.username,
      fromDisplayName: user.displayName,
      fromAvatar: user.avatar,
      text: sanitizedText,
      type,
      timestamp: new Date().toISOString(),
      edited: false,
      deleted: false,
      replyTo: replyTo || null,
      forwardFrom: forwardFrom || null,
      sticker: sticker || null,
      fileUrl: fileUrl || null,
      fileName: sanitizedFileName,
      fileSize: fileSize || null,
      duration: duration || null,
      views: 0,
      reactions: {},
      signature: null // Для проверки целостности
    };

    // Шифрование для секретных чатов
    if (chat.type === 'secret') {
      message.encrypted = true;
      message.text = encryption.encrypt(message.text, chatId);
    }
    
    // Добавляем подпись для проверки целостности
    message.signature = encryption.signMessage({ id: message.id, text: message.text, from: message.from });

    messagesDB.push(message);
    
    // Обновляем последнее сообщение в чате
    chat.lastMessage = message;
    persistDB();
    
    // Оповещаем участников
    chat.participants.forEach(pUsername => {
      if (pUsername !== user.username) {
        const pSocket = Object.values(onlineUsers).find(u => u.username === pUsername);
        if (pSocket) {
          io.to(`user:${pUsername}`).emit('receiveMessage', message);
        }
      }
    });
    
    // Отправляем обратно отправителю
    socket.emit('messageSent', message);
    
    // Уведомление
    chat.participants.forEach(pUsername => {
      if (pUsername !== user.username) {
        const pUser = usersDB[pUsername];
        if (pUser?.settings?.notifications) {
          io.to(`user:${pUsername}`).emit('notification', {
            type: 'message',
            from: user.displayName,
            text: type === 'text' ? text : `📎 ${type}`,
            chatId,
            timestamp: new Date().toISOString()
          });
        }
      }
    });
  });

  // ===== РЕДАКТИРОВАНИЕ СООБЩЕНИЯ =====
  socket.on('editMessage', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    const { messageId, newText } = data;
    const message = messagesDB.find(m => m.id === messageId);
    
    if (!message || message.from !== user.username) return;
    if (message.type !== 'text') return;
    
    message.text = newText;
    message.edited = true;
    message.editedAt = new Date().toISOString();
    
    persistDB();
    
    io.emit('messageEdited', {
      messageId,
      chatId: message.chatId,
      text: newText,
      editedAt: message.editedAt
    });
  });

  // ===== УДАЛЕНИЕ СООБЩЕНИЯ =====
  socket.on('deleteMessage', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    const { messageId, deleteForAll = false } = data;
    const message = messagesDB.find(m => m.id === messageId);
    
    if (!message) return;
    if (message.from !== user.username && !deleteForAll) return;
    
    if (deleteForAll) {
      message.deleted = true;
      message.text = 'Сообщение удалено';
    } else {
      message.deletedFor = message.deletedFor || [];
      message.deletedFor.push(user.username);
    }
    
    persistDB();
    
    io.emit('messageDeleted', {
      messageId,
      chatId: message.chatId,
      deletedForAll
    });
  });

  // ===== ПЕРЕСЫЛКА СООБЩЕНИЯ =====
  socket.on('forwardMessage', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    const { messageId, toChatId } = data;
    const originalMessage = messagesDB.find(m => m.id === messageId);
    
    if (!originalMessage) return;
    
    const chat = chatsDB[toChatId];
    if (!chat || !chat.participants.includes(user.username)) return;
    
    const forwardedMessage = {
      id: generateId(),
      chatId: toChatId,
      from: user.username,
      fromDisplayName: user.displayName,
      fromAvatar: user.avatar,
      text: originalMessage.text,
      type: originalMessage.type,
      timestamp: new Date().toISOString(),
      forwardFrom: {
        chatId: originalMessage.chatId,
        from: originalMessage.from,
        fromDisplayName: originalMessage.fromDisplayName
      },
      fileUrl: originalMessage.fileUrl,
      fileName: originalMessage.fileName
    };
    
    messagesDB.push(forwardedMessage);
    persistDB();
    
    chat.participants.forEach(pUsername => {
      const pSocket = Object.values(onlineUsers).find(u => u.username === pUsername);
      if (pSocket) {
        io.to(`user:${pUsername}`).emit('receiveMessage', forwardedMessage);
      }
    });
  });

  // ===== ЗАКРЕПЛЕНИЕ СООБЩЕНИЯ =====
  socket.on('pinMessage', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;

    const { chatId, messageId } = data;
    const chat = chatsDB[chatId];

    if (!chat) return;
    if (chat.type !== 'private' && !chat.admins?.includes(user.username)) return;

    if (!chat.pinnedMessages) chat.pinnedMessages = [];
    if (!chat.pinnedMessages.includes(messageId)) {
      chat.pinnedMessages.push(messageId);
    }

    persistDB();

    io.emit('messagePinned', { chatId, messageId });
  });
  
  // ===== ПЕРЕСЫЛКА СООБЩЕНИЙ =====
  socket.on('forwardMessages', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;

    const { chatId, messageIds, fromChatId } = data;
    const chat = chatsDB[chatId];
    const fromChat = chatsDB[fromChatId];

    if (!chat || !fromChat) return;
    if (!chat.participants.includes(user.username)) return;

    const forwardedMessages = messagesDB.filter(m => messageIds.includes(m.id));

    forwardedMessages.forEach(originalMsg => {
      const newMessage = {
        id: generateId(),
        chatId,
        from: user.username,
        fromDisplayName: user.displayName,
        fromAvatar: user.avatar,
        text: originalMsg.text,
        type: originalMsg.type,
        timestamp: new Date().toISOString(),
        edited: false,
        deleted: false,
        forwarded: true,
        forwardedFrom: originalMsg.fromDisplayName,
        forwardedFromChat: fromChat.name || fromChatId,
        fileUrl: originalMsg.fileUrl || null,
        fileName: originalMsg.fileName || null,
        fileSize: originalMsg.fileSize || null,
        duration: originalMsg.duration || null,
        sticker: originalMsg.sticker || null,
        views: 0,
        reactions: {}
      };

      messagesDB.push(newMessage);

      // Оповещаем участников
      chat.participants.forEach(pUsername => {
        if (pUsername !== user.username) {
          const pSocket = Object.values(onlineUsers).find(u => u.username === pUsername);
          if (pSocket) {
            io.to(`user:${pUsername}`).emit('receiveMessage', newMessage);
          }
        }
      });
    });

    // Обновляем последнее сообщение
    chat.lastMessage = forwardedMessages[forwardedMessages.length - 1];
    persistDB();
  });
  
  // ===== РЕАКЦИИ НА СООБЩЕНИЯ =====
  socket.on('addReaction', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;

    const { chatId, messageId, reaction } = data;
    const message = messagesDB.find(m => m.id === messageId);

    if (!message) return;

    if (!message.reactions) message.reactions = {};
    
    // Добавляем или обновляем реакцию
    const userReactions = message.reactions[user.username] || [];
    if (!userReactions.includes(reaction)) {
      userReactions.push(reaction);
    }
    message.reactions[user.username] = userReactions;

    persistDB();

    // Оповещаем участников
    io.to(`chat:${chatId}`).emit('reactionAdded', {
      messageId,
      userId: user.username,
      reaction
    });
  });
  
  // ===== РЕДАКТИРОВАНИЕ СООБЩЕНИЯ =====
  socket.on('editMessage', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;

    const { messageId, text } = data;
    const message = messagesDB.find(m => m.id === messageId);

    if (!message || message.from !== user.username) return;

    message.text = text;
    message.edited = true;
    message.editedAt = new Date().toISOString();

    persistDB();

    io.emit('messageEdited', {
      chatId: message.chatId,
      messageId,
      text,
      edited: true,
      editedAt: message.editedAt
    });
  });

  // ===== ОТКРЕПЛЕНИЕ СООБЩЕНИЯ =====
  socket.on('unpinMessage', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    const { chatId, messageId } = data;
    const chat = chatsDB[chatId];
    
    if (!chat) return;
    
    chat.pinnedMessages = chat.pinnedMessages.filter(id => id !== messageId);
    persistDB();
    
    io.emit('messageUnpinned', { chatId, messageId });
  });

  // ===== СТАТУС (ОНЛАЙН/ПЕЧАТАЕТ) =====
  socket.on('typing', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    const { chatId } = data;
    const chat = chatsDB[chatId];
    if (!chat) return;
    
    chat.participants.forEach(pUsername => {
      if (pUsername !== user.username) {
        const pSocket = Object.values(onlineUsers).find(u => u.username === pUsername);
        if (pSocket) {
          io.to(`user:${pUsername}`).emit('userTyping', {
            chatId,
            username: user.username,
            displayName: user.displayName
          });
        }
      }
    });
  });

  // ===== БЛОКИРОВКА ПОЛЬЗОВАТЕЛЯ =====
  socket.on('blockUser', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    const { usernameToBlock } = data;
    
    if (!blockedDB[user.username]) {
      blockedDB[user.username] = [];
    }
    
    if (!blockedDB[user.username].includes(usernameToBlock)) {
      blockedDB[user.username].push(usernameToBlock);
      persistDB();
    }
    
    socket.emit('userBlocked', { username: usernameToBlock });
  });

  // ===== РАЗБЛОКИРОВКА =====
  socket.on('unblockUser', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    const { usernameToUnblock } = data;
    
    if (blockedDB[user.username]) {
      blockedDB[user.username] = blockedDB[user.username].filter(u => u !== usernameToUnblock);
      persistDB();
    }
    
    socket.emit('userUnblocked', { username: usernameToUnblock });
  });

  // ===== ПОЛУЧИТЬ ЗАБЛОКИРОВАННЫХ =====
  socket.on('getBlockedUsers', () => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    socket.emit('blockedUsersList', blockedDB[user.username] || []);
  });

  // ===== ЗАГРУЗКА ФАЙЛА =====
  socket.on('uploadFile', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    const { fileData, fileName, fileType } = data;
    const base64Data = fileData.replace(/^data:.*;base64,/, '');
    const fileBuffer = Buffer.from(base64Data, 'base64');
    
    const fileExt = path.extname(fileName) || getFileExtension(fileType);
    const fileId = generateId();
    const filePath = path.join(UPLOADS_DIR, `${fileId}${fileExt}`);
    
    fs.writeFileSync(filePath, fileBuffer);
    
    const fileUrl = `/uploads/${fileId}${fileExt}`;
    
    socket.emit('fileUploaded', {
      fileUrl,
      fileName,
      fileSize: fileBuffer.length,
      type: fileType
    });
  });

  // ===== ЗВОНКИ =====
  socket.on('callStart', (data) => {
    const caller = onlineUsers[socket.id];
    if (!caller) return;

    const { to, type, chatId } = data;
    const callId = generateId();

    // Получаем информацию о получателе для отображения
    const recipientUser = usersDB[to];
    const toDisplayName = recipientUser?.displayName || to;
    const toAvatar = recipientUser?.avatar || null;

    const call = {
      id: callId,
      from: caller.username,
      fromDisplayName: caller.displayName,
      fromAvatar: caller.avatar,
      to,
      toDisplayName,
      toAvatar,
      type, // audio, video
      chatId,
      status: 'ringing',
      startedAt: new Date().toISOString()
    };
    
    // Сохраняем активный звонок
    activeCalls[callId] = call;

    const recipient = Object.values(onlineUsers).find(u => u.username === to);
    if (recipient) {
      io.to(recipient.socketId).emit('incomingCall', call);
    }

    // Отправляем данные звонящему с информацией о получателе
    socket.emit('callInitiated', { ...call, id: callId });
  });

  socket.on('callAccept', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    const { callId } = data;
    socket.emit('callAccepted', { callId, from: user.username });
  });

  socket.on('callReject', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;

    const { callId } = data;
    
    const call = activeCalls[callId];
    if (call) {
      // Отправляем сообщение о пропущенном звонке
      io.to(call.chatId).emit('callEnded', {
        callId,
        chatId: call.chatId,
        from: user.username,
        fromDisplayName: user.displayName,
        callType: call.type,
        duration: 0,
        isMissed: true,
        isIncoming: true
      });
      
      delete activeCalls[callId];
    }
    
    socket.broadcast.emit('callRejected', { callId });
  });

  socket.on('callEnd', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;

    const { callId } = data;
    
    // Находим звонок и отправляем сообщение о завершении
    const call = activeCalls[callId];
    if (call) {
      const duration = call.duration || 0;
      const callType = call.type || 'audio';
      
      // Отправляем обоим участникам
      io.to(call.chatId).emit('callEnded', {
        callId,
        chatId: call.chatId,
        from: user.username,
        fromDisplayName: user.displayName,
        callType,
        duration: Math.floor((Date.now() - new Date(call.startedAt).getTime()) / 1000),
        isIncoming: true
      });
      
      delete activeCalls[callId];
    }
    
    socket.broadcast.emit('callEnded', { callId });
  });

  socket.on('iceCandidate', (data) => {
    socket.broadcast.emit('iceCandidate', data);
  });

  socket.on('offer', (data) => {
    socket.broadcast.emit('offer', data);
  });

  socket.on('answer', (data) => {
    socket.broadcast.emit('answer', data);
  });

  // ===== РЕАКЦИИ =====
  socket.on('addReaction', (data) => {
    const user = onlineUsers[socket.id];
    if (!user) return;
    
    const { messageId, emoji } = data;
    const message = messagesDB.find(m => m.id === messageId);
    
    if (!message) return;
    
    if (!message.reactions) message.reactions = {};
    if (!message.reactions[emoji]) message.reactions[emoji] = [];
    
    if (!message.reactions[emoji].includes(user.username)) {
      message.reactions[emoji].push(user.username);
    }
    
    persistDB();
    
    io.emit('reactionAdded', { messageId, emoji, username: user.username });
  });

  // ===== ОТКЛЮЧЕНИЕ =====
  socket.on('disconnect', () => {
    const user = onlineUsers[socket.id];
    if (user) {
      user.status = 'offline';
      user.lastSeen = new Date().toISOString();
      
      if (usersDB[user.username]) {
        usersDB[user.username].lastSeen = user.lastSeen;
      }
      
      socket.broadcast.emit('userStatusChanged', {
        username: user.username,
        status: 'offline',
        lastSeen: user.lastSeen
      });
      
      delete onlineUsers[socket.id];
    }
    console.log('Пользователь отключен:', socket.id);
  });
});

// ===== API =====
app.get('/api/user/:username', (req, res) => {
  const user = usersDB[req.params.username.toLowerCase()];
  if (!user) {
    return res.status(404).json({ error: 'Пользователь не найден' });
  }
  res.json({
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    avatar: user.avatar,
    bio: user.bio
  });
});

// Статические файлы
app.use(express.static('.'));
app.use('/uploads', express.static(UPLOADS_DIR));

// Главная страница
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Запуск сервера
server.listen(PORT, () => {
  console.log(`\n========================================`);
  console.log(`  Kilo Messenger Server v2.0`);
  console.log(`  Порт: ${PORT}`);
  console.log(`  URL: http://localhost:${PORT}`);
  console.log(`========================================\n`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nСохранение данных...');
  persistDB();
  server.close(() => {
    console.log('Сервер остановлен');
    process.exit(0);
  });
});
