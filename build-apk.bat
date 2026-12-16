@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"

where javac >nul 2>&1
if not errorlevel 1 goto :jdk_ok

rem JAVA_HOME often points at a JRE (no javac) — try known JDK locations
if exist "C:\Program Files\Android\Android Studio\jbr\bin\javac.exe" (
  set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
  set "PATH=%JAVA_HOME%\bin;%PATH%"
  goto :found_jdk
)
for /d %%J in ("%LOCALAPPDATA%\Programs\Eclipse Adoptium\jdk-*") do (
  if exist "%%J\bin\javac.exe" set "JAVA_HOME=%%J" & set "PATH=%%J\bin;%PATH%" & goto :found_jdk
)
for /d %%J in ("C:\Program Files\Eclipse Adoptium\jdk-*") do (
  if exist "%%J\bin\javac.exe" set "JAVA_HOME=%%J" & set "PATH=%%J\bin;%PATH%" & goto :found_jdk
)
for /d %%J in ("C:\Program Files\Microsoft\jdk-*") do (
  if exist "%%J\bin\javac.exe" set "JAVA_HOME=%%J" & set "PATH=%%J\bin;%PATH%" & goto :found_jdk
)
for /d %%J in ("C:\Program Files\Java\jdk-*") do (
  if exist "%%J\bin\javac.exe" set "JAVA_HOME=%%J" & set "PATH=%%J\bin;%PATH%" & goto :found_jdk
)

echo Es wird ein JDK mit javac gebraucht, nicht nur ein JRE.
echo Aktuell JAVA_HOME=%JAVA_HOME%
echo.
echo Option A: Temurin JDK 21 installieren, dann Script neu starten:
echo   winget install EclipseAdoptium.Temurin.21.JDK
echo Option B: JAVA_HOME manuell auf ein JDK setzen ^(Ordner mit bin\javac.exe^).
pause
exit /b 1

:found_jdk
echo JDK: %JAVA_HOME%
where javac >nul 2>&1
if errorlevel 1 (
  echo javac weiterhin nicht gefunden.
  pause
  exit /b 1
)

:jdk_ok

powershell -NoProfile -File "%~dp0scripts\sync-android-assets.ps1"
if errorlevel 1 exit /b 1

cd /d "%~dp0android"
call gradlew.bat assembleDebug
if errorlevel 1 (
  echo Build fehlgeschlagen.
  pause
  exit /b 1
)

set "APK=%~dp0android\app\build\outputs\apk\debug\app-debug.apk"
if not exist "%APK%" (
  echo APK nicht gefunden: %APK%
  pause
  exit /b 1
)

copy /Y "%APK%" "%~dp0SolidCue.apk" >nul
copy /Y "%APK%" "%~dp0Stageplay.apk" >nul
echo.
echo Fertig: %~dp0SolidCue.apk ^(und Stageplay.apk Alias^)
pause
