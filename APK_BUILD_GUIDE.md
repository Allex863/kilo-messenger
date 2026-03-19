# 📱 Kilo Messenger - Сборка APK для Android

## 📋 Требования

### Обязательно:
1. **Node.js** (версия 16 или выше)
   - Скачать: https://nodejs.org/

2. **Android Studio**
   - Скачать: https://developer.android.com/studio
   - Включает Android SDK и Gradle

3. **Java JDK** (версия 11 или выше)
   - Обычно устанавливается с Android Studio

## 🚀 Быстрая сборка (Автоматически)

1. Запустите:
   ```
   build-apk-quick.bat
   ```

2. Дождитесь завершения сборки

3. APK файл будет создан:
   - `KiloMessenger.apk` (в корне проекта)
   - `android\app\build\outputs\apk\debug\app-debug.apk`

## 🔧 Ручная сборка (По шагам)

### Шаг 1: Установка зависимостей
```bash
npm install
npm install @capacitor/core @capacitor/cli @capacitor/android --save-dev
```

### Шаг 2: Инициализация Capacitor
```bash
npx cap init "Kilo Messenger" com.kilocode.messenger
```

### Шаг 3: Добавление Android
```bash
npx cap add android
```

### Шаг 4: Синхронизация
```bash
npx cap sync android
```

### Шаг 5: Сборка APK

**Вариант A - Через Android Studio (Рекомендуется):**
```bash
npx cap open android
```
Затем в Android Studio:
- Build → Build Bundle(s) / APK(s) → Build APK(s)

**Вариант B - Через командную строку:**
```bash
cd android
gradlew assembleDebug
```

### Шаг 6: Установка на устройство
```bash
adb install android/app/build/outputs/apk/debug/app-debug.apk
```

## 📲 Установка на телефон

### Через USB:
1. Включите отладку по USB на телефоне
2. Подключите телефон к компьютеру
3. Запустите:
   ```
   adb install KiloMessenger.apk
   ```

### Через файловый менеджер:
1. Скопируйте APK на телефон
2. Откройте файловый менеджер
3. Нажмите на APK файл
4. Разрешите установку из неизвестных источников
5. Установите приложение

## 🔐 Подпись APK (Для публикации)

### Создание ключа:
```bash
keytool -genkey -v -keystore kilo-messenger.keystore -alias kilo -keyalg RSA -keysize 2048 -validity 10000
```

### Сборка подписанного APK:
```bash
cd android
gradlew assembleRelease
```

Подписанный APK будет в:
`android/app/build/outputs/apk/release/app-release.apk`

## ⚙️ Настройка приложения

### Изменение имени приложения:
Откройте `android/app/src/main/res/values/strings.xml`:
```xml
<string name="app_name">Ваше название</string>
```

### Изменение иконки:
Замените файлы в:
- `android/app/src/main/res/mipmap-hdpi/ic_launcher.png`
- `android/app/src/main/res/mipmap-mdpi/ic_launcher.png`
- `android/app/src/main/res/mipmap-xhdpi/ic_launcher.png`
- `android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png`
- `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png`

### Изменение package name:
1. Откройте `android/app/build.gradle`
2. Измените `applicationId "com.kilocode.messenger"`
3. Пересоздайте проект: `npx cap add android`

## 🐛 Решение проблем

### Ошибка: "SDK not found"
```bash
set ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk
set PATH=%PATH%;%ANDROID_HOME%\platform-tools
```

### Ошибка: "Gradle build failed"
```bash
cd android
gradlew clean
gradlew build
```

### Ошибка: "Port 3001 already in use"
Измените порт в `server.js` или закройте другие приложения

### Приложение закрывается сразу
Проверьте логи:
```bash
adb logcat | findstr "kilocode"
```

## 📊 Размеры APK

- **Debug APK**: ~5-10 MB
- **Release APK**: ~3-5 MB (после сжатия)
- **С проприетарными библиотеками**: ~15-20 MB

## 🎯 Оптимизация размера

1. Включите ProGuard в `android/app/build.gradle`:
```gradle
buildTypes {
    release {
        minifyEnabled true
        proguardFiles getDefaultProguardFile('proguard-android.txt'), 'proguard-rules.pro'
    }
}
```

2. Используйте Android App Bundle (.aab) вместо APK:
```bash
gradlew bundleRelease
```

## 📱 Тестирование

### На эмуляторе:
1. Откройте Android Studio
2. Tools → AVD Manager
3. Создайте виртуальное устройство
4. Запустите приложение

### На реальном устройстве:
1. Включите режим разработчика
2. Включите отладку по USB
3. Подключите устройство
4. `adb devices` (проверка подключения)
5. Установите APK

## 🌐 Публикация в Google Play

1. Создайте аккаунт разработчика ($25)
2. Подготовьте материалы:
   - Иконка 512x512
   - Скриншоты
   - Описание
3. Соберите signed release APK или AAB
4. Загрузите в Google Play Console

## 📞 Поддержка

При возникновении проблем:
1. Проверьте логи: `adb logcat`
2. Очистите кэш: `npm cache clean --force`
3. Переустановите зависимости: `rm -rf node_modules && npm install`

---
**Удачи в разработке! 🚀**
