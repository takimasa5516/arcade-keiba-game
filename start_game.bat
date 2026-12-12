@echo off
cd /d "%~dp0"
echo Starting GRAND TURF DERBY...
call npm.cmd run dev -- --open --port 5173
if errorlevel 1 (
  echo.
  echo Failed to start server.
  pause
)
