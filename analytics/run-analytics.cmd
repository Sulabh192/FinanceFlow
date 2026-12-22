@echo off
setlocal
cd /d "%~dp0"
py -m financeflow_analytics %*
exit /b %ERRORLEVEL%
