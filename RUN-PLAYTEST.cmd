@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 goto python
py -3 "tools\playtest\playtest.py" %*
exit /b %errorlevel%
:python
python "tools\playtest\playtest.py" %*
exit /b %errorlevel%
