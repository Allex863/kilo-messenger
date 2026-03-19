@echo off
echo ========================================
echo   Kilo Messenger - Quick APK Build
echo ========================================
echo.

REM Проверка установлен ли Android Studio
set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
set "GRADLE_HOME=%USERPROFILE%\.gradle"

if not exist "%ANDROID_HOME%" (
    echo [ERROR] Android SDK не найден!
    echo.
    echo Установите Android Studio:
    echo https://developer.android.com/studio
    echo.
    pause
    exit /b 1
)

echo [INFO] Android SDK найден: %ANDROID_HOME%
echo.

echo [1/4] Установка зависимостей...
call npm install

echo.
echo [2/4] Установка Capacitor...
call npm install @capacitor/core @capacitor/cli @capacitor/android --save-dev

echo.
echo [3/4] Синхронизация...
call npx cap sync android

echo.
echo [4/4] Сборка APK через Gradle...
cd android
call gradlew.bat assembleDebug
cd ..

echo.
echo ========================================
echo   APK создан!
echo   Путь: android\app\build\outputs\apk\debug\app-debug.apk
echo ========================================
echo.

REM Копируем APK в корень проекта
if exist "android\app\build\outputs\apk\debug\app-debug.apk" (
    copy "android\app\build\outputs\apk\debug\app-debug.apk" "KiloMessenger.apk"
    echo [OK] APK скопирован в: KiloMessenger.apk
)

pause
