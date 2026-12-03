@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  py -3 "%~dp0tools\validate-local.py" %*
  goto finish
)
where python >nul 2>nul
if errorlevel 1 (
  echo Missing Python 3.10+. Install it locally first.
  exit /b 3
)
python "%~dp0tools\validate-local.py" %*
:finish
set "RESULT=%errorlevel%"
exit /b %RESULT%
