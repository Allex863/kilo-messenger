@echo off
echo ========================================
echo   Android SDK Installer
echo ========================================
echo.

set ANDROID_HOME=C:\Android\Sdk
set ANDROID_SDK_ROOT=C:\Android\Sdk

echo [1/4] Создание директории SDK...
mkdir "%ANDROID_HOME%" 2>nul
mkdir "%ANDROID_HOME%\cmdline-tools" 2>nul
mkdir "%ANDROID_HOME%\cmdline-tools\latest" 2>nul

echo.
echo [2/4] Загрузка Android Command Line Tools...
curl -L -o "%TEMP%\commandlinetools.zip" https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip

echo.
echo [3/4] Распаковка...
powershell -Command "Expand-Archive -Path '%TEMP%\commandlinetools.zip' -DestinationPath '%TEMP%\cmdline-tools' -Force"
xcopy /E /I /Y "%TEMP%\cmdline-tools\cmdline-tools" "%ANDROID_HOME%\cmdline-tools\latest"

echo.
echo [4/4] Установка платформ и build-tools...
cd "%ANDROID_HOME%\cmdline-tools\latest\bin"

call sdkmanager --licenses --sdk_root="%ANDROID_HOME%"
call sdkmanager "platform-tools" "platforms;android-34" "build-tools;34.0.0" --sdk_root="%ANDROID_HOME%"

echo.
echo ========================================
echo   SDK установлен в: %ANDROID_HOME%
echo ========================================
echo.

REM Обновление local.properties
echo sdk.dir=%ANDROID_HOME% > "%~dp0android\local.properties"

echo [OK] local.properties обновлен!
pause
