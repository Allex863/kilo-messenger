# 🔒 Руководство по безопасности Kilo Messenger

## Реализованные меры защиты

### 1. Шифрование данных (AES-256-CBC)
- ✅ Все данные базы данных шифруются перед сохранением
- ✅ Используется мастер-ключ для шифрования
- ✅ Каждый файл БД имеет свою подпись целостности (HMAC-SHA256)
- ✅ Вектор инициализации (IV) генерируется случайно для каждой записи

**Файлы которые шифруются:**
- `database/users.json` - данные пользователей
- `database/chats.json` - информация о чатах
- `database/messages.json` - все сообщения
- `database/blocked.json` - списки заблокированных

### 2. Безопасное хеширование паролей
- ✅ PBKDF2 с 100,000 итераций
- ✅ Уникальная соль (32 байта) для каждого пароля
- ✅ Хеш SHA-512
- ✅ Проверка за постоянное время (timing-safe)

### 3. Защита от XSS атак
- ✅ Экранирование HTML в сообщениях
- ✅ Санитизация имён файлов
- ✅ Защита от внедрения скриптов

### 4. Защита от брутфорса (Rate Limiting)
- ✅ Максимум 5 попыток входа за 15 минут
- ✅ Блокировка на 30 минут при превышении
- ✅ Отслеживание по IP адресу
- ✅ Rate limiting для API (100 запросов за 15 минут)

### 5. Целостность данных
- ✅ HMAC подпись для каждого сообщения
- ✅ Проверка целостности при загрузке БД
- ✅ Временные метки для отслеживания изменений

## ⚠️ Важные рекомендации для продакшена

### 1. Смените мастер-ключ
В `encryption.js` замените:
```javascript
const MASTER_KEY = process.env.ENCRYPTION_KEY || 'kilo_messenger_master_key_2024_change_in_production';
```

На случайный ключ:
```bash
# Сгенерируйте новый ключ
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Затем установите переменную окружения:
```bash
set ENCRYPTION_KEY=ваш_ключ_здесь
```

### 2. Включите HTTPS
Для продакшена обязательно используйте HTTPS:
```javascript
const https = require('https');
const fs = require('fs');

const options = {
  key: fs.readFileSync('ssl/private.key'),
  cert: fs.readFileSync('ssl/certificate.crt')
};

const server = https.createServer(options, app);
```

### 3. Настройте CORS
Ограничьте доступ только для вашего домена:
```javascript
const io = socketIo(server, {
  cors: {
    origin: "https://yourdomain.com",
    methods: ["GET", "POST"]
  }
});
```

### 4. Используйте базу данных
Для продакшена рекомендуется использовать:
- MongoDB с шифрованием на уровне поля
- PostgreSQL с pgcrypto
- Redis для сессий

### 5. Включите логирование
Настройте безопасное логирование:
```javascript
const winston = require('winston');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json({ replacer: encryption.sanitizeLog }),
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' })
  ]
});
```

### 6. Регулярные обновления
- Обновляйте зависимости: `npm audit fix`
- Проверяйте уязвимости: `npm audit`
- Обновляйте Node.js до последней LTS версии

### 7. Бэкапы
Регулярно делайте резервные копии:
```bash
# Скрипт для бэкапа (backup.sh)
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
tar -czf backup_$DATE.tar.gz database/
# Зашифруйте бэкап
openssl enc -aes-256-cbc -salt -in backup_$DATE.tar.gz -out backup_$DATE.enc
```

### 8. Мониторинг
Настройте мониторинг подозрительной активности:
- Множественные неудачные попытки входа
- Необычные паттерны трафика
- Попытки доступа к несуществующим ресурсам

## 📊 Уровень безопасности

| Категория | Текущий уровень | Рекомендация |
|-----------|----------------|--------------|
| Шифрование БД | ⭐⭐⭐⭐ | Отлично |
| Хеширование паролей | ⭐⭐⭐⭐⭐ | Отлично |
| Защита от XSS | ⭐⭐⭐⭐ | Хорошо |
| Rate Limiting | ⭐⭐⭐⭐ | Хорошо |
| HTTPS | ⭐ | Требуется |
| Мониторинг | ⭐ | Требуется |
| Бэкапы | ⭐ | Требуется |

## 🚀 Быстрый старт с безопасностью

```bash
# 1. Сгенерируйте мастер-ключ
node -e "console.log('ENCRYPTION_KEY=' + require('crypto').randomBytes(32).toString('hex'))" > .env

# 2. Установите все зависимости
npm install

# 3. Проверьте уязвимости
npm audit fix

# 4. Запустите сервер
npm run server
```

## 📞 Экстренная помощь

При обнаружении уязвимости:
1. Немедленно смените мастер-ключ
2. Перегенерируйте все сессии
3. Уведомите пользователей
4. Задокументируйте инцидент

---
**Помните:** Безопасность - это процесс, а не результат!
