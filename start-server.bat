@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0timeline-server.ps1" -Action Start
if errorlevel 1 pause
