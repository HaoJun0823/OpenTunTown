@echo off
setlocal
cd /d "%~dp0"
call "%~dp0RUN-VALIDATION.cmd" --only coordinator-tests --only typecheck --only vite-build --only vitest --only core-tests --only architecture --only registry-tests --only native-registry --only phase16 --only interlude-148 --only interlude-149 --only checkpoint-189 --only finale-sustained-party %*
exit /b %errorlevel%
