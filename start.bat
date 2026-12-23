@echo off
setlocal
cd /d "%~dp0"
title WhatsApp chat download

echo ================================================================
echo   WhatsApp chat download - avocadopublishing customer chats
echo ================================================================
echo.

rem ------------------------------------------------------------------
echo STEP 1 of 4: Check Node.js
rem ------------------------------------------------------------------
rem A portable copy in the "node" folder is used first, if it exists.
if exist "%~dp0node\node.exe" set "PATH=%~dp0node;%PATH%"

call :check_node
if not errorlevel 1 goto node_ok

echo   Node.js 18 or newer is not installed on this computer.
echo   The program now downloads a portable copy from nodejs.org.
echo   It goes into the "node" folder here. No admin rights are needed.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\install-node.ps1"
if errorlevel 1 goto failed
set "PATH=%~dp0node;%PATH%"
call :check_node
if errorlevel 1 (
  echo   ERROR: Node.js still does not start after the download.
  goto failed
)

:node_ok
for /f "delims=" %%v in ('node -v') do echo   OK: Node.js %%v found.
echo.

rem ------------------------------------------------------------------
echo STEP 2 of 4: Prepare the program
rem The program uses the installed Chrome or Edge, so Puppeteer must not download its own Chrome.
set "PUPPETEER_SKIP_DOWNLOAD=true"
rem ------------------------------------------------------------------
if exist "node_modules\whatsapp-web.js\package.json" (
  echo   OK: Already prepared.
  goto deps_ok
)
echo   Downloading the program parts. This takes 2 to 5 minutes, one time only...
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo   ERROR: "npm install" failed. Check the internet connection and run start.bat again.
  goto failed
)
echo   OK: Program prepared.

:deps_ok
echo.

rem Steps 3 and 4 - connect to WhatsApp and export - are shown by the program.
node export-chats.js %*
if errorlevel 1 goto failed
goto done

:check_node
rem Sets errorlevel 0 when node 18+ is available, 1 otherwise.
where node >nul 2>nul
if errorlevel 1 exit /b 1
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 18 ? 0 : 1)" >nul 2>nul
exit /b %errorlevel%

:failed
echo.
echo ================================================================
echo   The export did not finish. Read the messages above.
echo ================================================================
echo.
pause
exit /b 1

:done
echo.
pause
exit /b 0
