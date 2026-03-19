@echo off
echo ========================================
echo   Kilo Messenger - APK Build Script
echo ========================================
echo.

REM Проверка Node.js
node --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js не установлен!
    echo Установите Node.js с https://nodejs.org/
    pause
    exit /b 1
)

echo [1/6] Установка зависимостей...
npm install

echo.
echo [2/6] Установка Capacitor...
npm install @capacitor/core @capacitor/cli @capacitor/android --save-dev

echo.
echo [3/6] Инициализация Capacitor...
npx cap init "Kilo Messenger" com.kilocode.messenger --web-dir=.

echo.
echo [4/6] Добавление Android платформы...
npx cap add android

echo.
echo [5/6] Синхронизация проекта...
npx cap sync android

echo.
echo [6/6] Открытие Android Studio...
echo.
echo ========================================
echo   Для сборки APK:
echo   1. Откроется Android Studio
echo   2. Build > Build Bundle(s) / APK(s) > Build APK(s)
echo   3. APK будет в: android/app/build/outputs/apk/
echo ========================================
echo.

npx cap open android

echo.
echo Готово!
pause
