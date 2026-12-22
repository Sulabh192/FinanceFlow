@echo off
setlocal
cd /d "%~dp0"
set "JAVA_HOME=C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot"
set "PATH=%JAVA_HOME%\bin;%PATH%"
set "DB_URL=jdbc:postgresql://localhost:5432/financeflow"
set "DB_USER=postgres"
set "SPRING_DATASOURCE_USERNAME=postgres"
powershell.exe -NoProfile -Command "$p = Read-Host 'Enter PostgreSQL password' -AsSecureString; $env:DB_PASSWORD = [System.Net.NetworkCredential]::new('', $p).Password; .\mvnw.cmd spring-boot:run"
