Set objShell = CreateObject("WScript.Shell")
objShell.Run "cmd /c start /B node server.js", 0, False
WScript.Sleep 2000
objShell.Run "electron .", 0, False
