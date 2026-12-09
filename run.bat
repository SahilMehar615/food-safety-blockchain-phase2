@echo off
echo ============================================================
echo   Food Safety Tracking and Fast Recall System (Blockchain)
echo ============================================================
echo.
if not exist "node_modules" (
  echo [1/2] Installing required dependencies...
  call npm install
) else (
  echo [1/2] Dependencies already installed.
)
echo [2/2] Starting local blockchain and web application...
echo Open http://localhost:3000 in your browser once started.
echo.
call npm start
pause
