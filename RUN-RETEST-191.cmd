@echo off
setlocal
cd /d "%~dp0"
call "%~dp0RUN-VALIDATION.cmd" --only coordinator-tests --only typecheck --only vite-build --only vitest --only core-tests --only architecture --only registry-tests --only native-registry --only checkpoint-188 --only checkpoint-189 --only natural-189-01 --only formal-world --only mapw-contact-fixed --only phase11-stock --only action119-live-roster --only context-chna-early122 --only context-chna-early523 --only context-chna-late680 --only context-chna-late702 --only context-chna-late704 --only context-chna-late734 --only context-chna-late9881280 --only context-chna-menu-last %*
exit /b %errorlevel%
