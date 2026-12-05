@echo off
setlocal
pushd "%~dp0"
powershell -NoProfile -Command "$ErrorActionPreference='Stop'; $url='http://127.0.0.1:8934'; function Ready { try { (Invoke-RestMethod ($url+'/health') -TimeoutSec 1).chapter -eq 'jieting-camp-lab' } catch { $false } }; if (-not (Ready)) { $proc=Start-Process node -ArgumentList 'server.mjs' -WorkingDirectory (Get-Location).Path -WindowStyle Hidden -PassThru; for ($i=0;$i -lt 30 -and -not (Ready);$i++) { if ($proc.HasExited) { throw 'Could not start the chapter server on port 8934.' }; Start-Sleep -Milliseconds 300 } }; if (-not (Ready)) { throw 'Chapter server did not start.' }; Start-Process $url"
if errorlevel 1 pause
popd
