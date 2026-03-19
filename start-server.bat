@echo off
echo ========================================
echo   Kilo Messenger - Запуск сервера
echo ========================================
echo.

REM Проверка и освобождение порта 3001
echo Проверка порта 3001...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3001 ^| findstr LISTENING') do (
    echo Порт 3001 занят процессом %%a. Завершаем...
    taskkill /F /PID %%a >nul 2>&1
    timeout /t 2 /nobreak >nul
)

echo.
echo ========================================
echo   Сервер запущен!
echo   Откройте http://localhost:3001
echo   Нажмите Ctrl+C для остановки
echo ========================================
echo.

node server.js
pause
