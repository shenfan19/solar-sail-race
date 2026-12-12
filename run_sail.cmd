@echo off
setlocal
title Sail Race - Local Web Server
set "LM_OPEN_BROWSER=1"
node "%~dp0tools\serve.mjs"
