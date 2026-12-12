@echo off
setlocal EnableExtensions
title DormiSync launcher
cd /d "%~dp0"

rem ==================================================================
rem  DormiSync - starts the backend (Spring Boot, port 8080) and the
rem  frontend (Vite, port 5173), each in its own window, then opens
rem  the app in the browser.
rem
rem  To stop: close the two windows (or press Ctrl+C in each).
rem ==================================================================

set "MYSQL_SERVICE=MySQL84"
set "DEFAULT_JDK=C:\Program Files\Java\jdk-17"
set "APP_URL=http://localhost:5173/login"

echo.
echo  ===============================
echo    DormiSync - starting up
echo  ===============================
echo.

rem ---------- 1. Java 17 ----------
if defined JAVA_HOME goto java_ok
if exist "%DEFAULT_JDK%\bin\java.exe" (
    set "JAVA_HOME=%DEFAULT_JDK%"
    goto java_ok
)
echo  [X] Java 17 was not found.
echo      Install JDK 17 or set the JAVA_HOME environment variable.
goto fail
:java_ok
echo  [OK] Java: %JAVA_HOME%

rem ---------- 2. Node.js ----------
where npm.cmd >nul 2>nul
if not errorlevel 1 goto node_ok
rem Node installed with fnm (Fast Node Manager) is only on the PATH after "fnm env" runs.
where fnm >nul 2>nul
if errorlevel 1 goto node_missing
for /f "tokens=*" %%i in ('fnm env --shell cmd') do call %%i
where npm.cmd >nul 2>nul
if not errorlevel 1 goto node_ok
:node_missing
echo  [X] Node.js (npm) was not found. Install it from https://nodejs.org
goto fail
:node_ok
echo  [OK] Node.js found

rem ---------- 3. MySQL ----------
sc query "%MYSQL_SERVICE%" >nul 2>nul
if errorlevel 1 goto mysql_missing
sc query "%MYSQL_SERVICE%" | find "RUNNING" >nul
if not errorlevel 1 goto mysql_ok

echo  [..] MySQL is stopped. Trying to start it...
net start "%MYSQL_SERVICE%" >nul 2>nul
sc query "%MYSQL_SERVICE%" | find "RUNNING" >nul
if not errorlevel 1 goto mysql_ok
echo  [X] Could not start MySQL (starting a service needs administrator rights).
echo      Either right-click this file and choose "Run as administrator",
echo      or press Win+R, type services.msc, and start "%MYSQL_SERVICE%".
goto fail

:mysql_missing
echo  [!] The "%MYSQL_SERVICE%" service was not found. Make sure MySQL is running,
echo      otherwise the backend will fail to start.
goto mysql_done
:mysql_ok
echo  [OK] MySQL is running
:mysql_done

rem ---------- 4. Frontend packages (first run only) ----------
if exist "frontend\node_modules" goto deps_ok
echo  [..] Installing frontend packages (first run, this can take a minute)...
pushd frontend
call npm.cmd install
if errorlevel 1 (
    popd
    echo  [X] npm install failed. See the messages above.
    goto fail
)
popd
:deps_ok
echo  [OK] Frontend packages installed

rem ---------- 5. Start backend ----------
netstat -ano | find ":8080 " | find "LISTENING" >nul
if not errorlevel 1 (
    echo  [OK] Backend is already running on port 8080
    goto start_frontend
)
echo  [..] Starting backend window...
rem ".\" is needed on PCs where Windows doesn't run programs from the current folder by name.
start "DormiSync backend (port 8080)" /d "%~dp0backend" cmd /k ".\mvnw.cmd spring-boot:run"

rem ---------- 6. Start frontend ----------
:start_frontend
netstat -ano | find ":5173 " | find "LISTENING" >nul
if not errorlevel 1 (
    echo  [OK] Frontend is already running on port 5173
    goto wait_backend
)
echo  [..] Starting frontend window...
start "DormiSync frontend (port 5173)" /d "%~dp0frontend" cmd /k "npm.cmd run dev"

rem ---------- 7. Wait until both answer, then open the browser ----------
:wait_backend
echo  [..] Waiting for the backend (the first start can take up to a minute)...
set /a tries=0
:wait_backend_loop
curl -s -o nul --max-time 2 http://localhost:8080/api/rooms
if not errorlevel 1 goto backend_up
set /a tries+=1
if %tries% geq 90 goto backend_slow
timeout /t 2 /nobreak >nul
goto wait_backend_loop

:backend_slow
echo  [!] The backend has not answered after 3 minutes.
echo      Check the "DormiSync backend" window for errors.
goto wait_frontend

:backend_up
echo  [OK] Backend is ready

:wait_frontend
set /a tries=0
:wait_frontend_loop
curl -s -o nul --max-time 2 http://localhost:5173
if not errorlevel 1 goto frontend_up
set /a tries+=1
if %tries% geq 30 goto frontend_slow
timeout /t 2 /nobreak >nul
goto wait_frontend_loop

:frontend_slow
echo  [!] The frontend has not answered yet.
echo      Check the "DormiSync frontend" window for errors.
goto end

:frontend_up
echo  [OK] Frontend is ready
echo.
echo  Opening %APP_URL%
echo    Tenants sign in at  http://localhost:5173/login
echo    Staff sign in at    http://localhost:5173/admin
start "" "%APP_URL%"

:end
echo.
echo  DormiSync is running. Close the backend and frontend windows to stop it.
echo  This launcher window will close in 10 seconds.
timeout /t 10 >nul
exit /b 0

:fail
echo.
echo  Startup stopped. Fix the problem above and run this file again.
pause
exit /b 1
