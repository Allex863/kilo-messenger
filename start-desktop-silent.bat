@echo off
start /B "" "C:\Program Files\nodejs\node.exe" server.js
timeout /t 2 /nobreak > nul
start "" "kilo-messenger.exe" .
exit
