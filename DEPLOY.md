# 🚀 Деплой Kilo Messenger на Render

## 📋 Подготовка

### 1. Создайте репозиторий на GitHub

```bash
# В папке проекта (если ещё не инициализирован git)
git init
git add .
git commit -m "Initial commit"
```

### 2. Добавьте `.gitignore`

Файл `.gitignore` уже создан — он исключит чувствительные данные.

---

## 🔧 Настройка на Render

### Шаг 1: Регистрация
1. Перейдите на https://render.com
2. Зарегистрируйтесь через GitHub

### Шаг 2: Создание сервиса
1. Нажмите **New +** → **Web Service**
2. Подключите ваш GitHub репозиторий с `KiloCode`
3. Заполните настройки:

| Поле | Значение |
|------|----------|
| **Name** | `kilo-messenger` (или своё) |
| **Region** | Frankfurt (ближе к России) |
| **Branch** | `main` / `master` |
| **Root Directory** | (оставьте пустым) |
| **Runtime** | `Node` |
| **Build Command** | `npm install` |
| **Start Command** | `npm run server` |
| **Instance Type** | **Free** |

### Шаг 3: Переменные окружения
Добавьте в разделе **Environment**:

```
NODE_ENV=production
PORT=3001
```

### Шаг 4: Хранилище (Persistent Disk)
Для сохранения данных (пользователи, сообщения, файлы):

1. В разделе **Disks** нажмите **Add Disk**
2. Создайте два диска:

**Диск 1 (база данных):**
- Name: `messenger-data`
- Mount Path: `/opt/render/project/src/database`
- Size: `1 GB`

**Диск 2 (файлы):**
- Name: `messenger-uploads`
- Mount Path: `/opt/render/project/src/uploads`
- Size: `1 GB`

### Шаг 5: Деплой
1. Нажмите **Create Web Service**
2. Ожидайте ~2-5 минут (деплой + установка зависимостей)
3. После успеха получите URL вида: `https://kilo-messenger-xxxx.onrender.com`

---

## ⚠️ Важно знать

### Проблемы бесплатного тарифа
| Проблема | Решение |
|----------|---------|
| **Засыпает через 15 мин** без активности | При следующем запросе "проснётся" за 30-50 сек |
| **Холодный старт** | Первый запрос после простоя долгий |
| **Ограничение 750 часов/мес** | Хватает на 1 сервис 24/7 |

### Как "разбудить" сервис
1. Откройте URL в браузере
2. Подождите 30-50 секунд
3. Мессенджер готов к работе

### HTTPS
Render автоматически выдаёт HTTPS сертификат — WebRTC звонки будут работать!

---

## 🔐 Настройка 2FA (email)

Для работы email-уведомлений добавьте переменные:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=Kilo Messenger <noreply@kilocode.com>
```

---

## 📊 Мониторинг

1. **Logs** — логи сервера в реальном времени
2. **Metrics** — использование CPU/RAM
3. **Events** — история деплоев

---

## 🔄 Обновление проекта

После изменений в коде:

```bash
git add .
git commit -m "Описание изменений"
git push
```

Render автоматически redeploy'ит проект (~2-3 минуты).

---

## 🆘 Troubleshooting

### Ошибка "Port 3001 already in use"
Render сам назначает порт. Измените `server.js`:

```javascript
const PORT = process.env.PORT || 3001;
```

### Не сохраняются данные
Проверьте, что подключены Persistent Disks с правильными путями.

### WebSocket не подключается
Убедитесь, что в `server.js` настроен CORS:

```javascript
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});
```

### WebRTC звонки не работают
- Требуется HTTPS (на Render есть автоматически)
- Проверьте браузерную консоль на ошибки

---

## 📱 Мобильное приложение

Для работы мобильного приложения:
1. В `renderer.js` замените `localhost:3001` на URL вашего Render сервиса
2. Пересоберите APK:

```bash
npm run build:apk
```

---

## 💡 Советы

1. **Uptime Robot** — настройте ping каждые 5 мин для предотвращения "засыпания"
2. **GitHub Actions** — автоматический деплой при push
3. **Environment variables** — храните секреты в Render, не в коде

---

**Готово!** Ваш мессенджер доступен онлайн 🎉
