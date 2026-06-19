$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'
$python = Join-Path $backend '.venv\Scripts\python.exe'

if (-not (Test-Path -LiteralPath $python)) {
    python -m venv (Join-Path $backend '.venv')
}
& $python -m pip install -q -r (Join-Path $backend 'requirements.txt')

if (-not (Test-Path -LiteralPath (Join-Path $frontend 'node_modules'))) {
    Push-Location $frontend
    try { npm ci } finally { Pop-Location }
}

Start-Process -FilePath $python -ArgumentList 'app.py' -WorkingDirectory $backend -WindowStyle Hidden
Start-Process -FilePath 'npm.cmd' -ArgumentList 'run','dev','--','--host','127.0.0.1' -WorkingDirectory $frontend -WindowStyle Hidden

for ($i = 0; $i -lt 30; $i++) {
    try {
        $health = Invoke-RestMethod -Uri 'http://127.0.0.1:5000/api/health' -TimeoutSec 1
        if ($health.status -eq 'ok') { break }
    } catch { Start-Sleep -Milliseconds 500 }
}
Start-Process 'http://127.0.0.1:5173'
