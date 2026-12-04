<#
.SYNOPSIS
    Unified launcher for OpenLend (MySQL80 + Git Bash Anvil + AI Scoring + Backend + Frontend).

.EXAMPLE
    .\start-openlend.ps1          # Start all services
    .\start-openlend.ps1 -Seed    # Start all services and reset/seed the database
    .\start-openlend.ps1 -Stop    # Stop running OpenLend app processes (Anvil, AI, Backend, Frontend)
#>
param(
    [switch]$Seed,
    [switch]$Stop
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$LogDir = Join-Path $RootDir ".logs"
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

$StartedPids = [System.Collections.Generic.List[int]]::new()

function Write-Step([string]$Step, [string]$Message) {
    Write-Host "[$Step] " -ForegroundColor Cyan -NoNewline
    Write-Host $Message -ForegroundColor White
}

function Write-Ok([string]$Message) {
    Write-Host "  [OK] " -ForegroundColor Green -NoNewline
    Write-Host $Message -ForegroundColor Gray
}

function Write-Warn([string]$Message) {
    Write-Host "  [!]  " -ForegroundColor Yellow -NoNewline
    Write-Host $Message -ForegroundColor Yellow
}

function Test-TcpPort([string]$HostName, [int]$Port) {
    $hostsToTry = if ($HostName -eq "127.0.0.1" -or $HostName -eq "localhost") {
        @("127.0.0.1", "::1")
    } else {
        @($HostName)
    }

    foreach ($h in $hostsToTry) {
        $client = $null
        try {
            $ip = [System.Net.IPAddress]::Parse($h)
            $client = [System.Net.Sockets.TcpClient]::new($ip.AddressFamily)
            $async = $client.BeginConnect($ip, $Port, $null, $null)
            if ($async.AsyncWaitHandle.WaitOne(300, $false)) {
                $client.EndConnect($async)
                return $true
            }
        } catch {
        } finally {
            if ($client) { $client.Dispose() }
        }
    }
    return $false
}

function Wait-TcpPort([string]$Name, [string]$HostName, [int]$Port, [int]$TimeoutSeconds = 30) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        if (Test-TcpPort -HostName $HostName -Port $Port) {
            return $true
        }
        Start-Sleep -Milliseconds 400
    }
    throw "$Name did not start listening on ${HostName}:${Port} within ${TimeoutSeconds}s."
}

function Stop-ProcessTree([int]$ProcessId) {
    if ($ProcessId -le 0) { return }
    & cmd.exe /c "taskkill /PID $ProcessId /T /F >nul 2>&1" | Out-Null
}

function Stop-MySQL80 {
    $svc = Get-Service -Name "MySQL80" -ErrorAction SilentlyContinue
    if (-not $svc -or $svc.Status -eq "Stopped") {
        return
    }
    Write-Host "  Stopping MySQL80 service..." -ForegroundColor Gray
    try {
        Stop-Service -Name "MySQL80" -Force -ErrorAction Stop
    } catch {
        Write-Warn "Elevation required to stop MySQL80. Requesting UAC prompt..."
        try {
            Start-Process powershell.exe -Verb RunAs -Wait -ArgumentList "-NoProfile -Command Stop-Service -Name MySQL80 -Force"
        } catch {
            Write-Warn "Could not stop MySQL80 automatically: $($_.Exception.Message)"
            return
        }
    }
    $svc = Get-Service -Name "MySQL80" -ErrorAction SilentlyContinue
    if ($svc -and $svc.Status -eq "Stopped") {
        Write-Ok "MySQL80 service stopped"
    }
}

function Stop-OpenLendPorts {
    Write-Step "STOP" "Stopping OpenLend processes on ports 5173, 3001, 8000, 8545..."
    foreach ($port in @(5173, 3001, 8000, 8545)) {
        $conns = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
        foreach ($c in $conns) {
            if ($c.OwningProcess -gt 4) {
                Stop-ProcessTree -ProcessId $c.OwningProcess
                Write-Ok "Stopped process PID $($c.OwningProcess) on port $port"
            }
        }
    }
    Stop-MySQL80
}

if ($Stop) {
    Stop-OpenLendPorts
    exit 0
}

function Find-GitBash {
    $candidates = @(
        "C:\Program Files\Git\bin\bash.exe",
        "C:\Program Files (x86)\Git\bin\bash.exe",
        "$env:LOCALAPPDATA\Programs\Git\bin\bash.exe"
    )
    foreach ($path in $candidates) {
        if (Test-Path $path) { return $path }
    }
    $cmd = Get-Command bash.exe -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    return $null
}

function Ensure-MySQL80 {
    Write-Step "1/5" "Checking MySQL80 Windows service..."
    $svc = Get-Service -Name "MySQL80" -ErrorAction SilentlyContinue
    if (-not $svc) {
        Write-Warn "Windows service 'MySQL80' not found. Checking port 3306 directly..."
        if (Test-TcpPort -HostName "127.0.0.1" -Port 3306) {
            Write-Ok "MySQL is already listening on 127.0.0.1:3306"
            return
        }
        throw "MySQL80 service not found and nothing is listening on port 3306."
    }

    if ($svc.Status -ne "Running") {
        Write-Host "  Starting MySQL80 service..." -ForegroundColor Gray
        try {
            Start-Service -Name "MySQL80" -ErrorAction Stop
        } catch {
            Write-Warn "Elevation required to start MySQL80. Requesting UAC prompt..."
            Start-Process powershell.exe -Verb RunAs -Wait -ArgumentList "-NoProfile -Command Start-Service -Name MySQL80"
        }
    }
    Wait-TcpPort -Name "MySQL80" -HostName "127.0.0.1" -Port 3306 -TimeoutSeconds 30 | Out-Null
    Write-Ok "MySQL80 running on 127.0.0.1:3306"
}

function Ensure-Anvil {
    Write-Step "2/5" "Starting Anvil local EVM node via Git Bash..."
    if (Test-TcpPort -HostName "127.0.0.1" -Port 8545) {
        Write-Ok "Anvil already listening on 127.0.0.1:8545"
        return
    }

    $bashExe = Find-GitBash
    $anvilOut = Join-Path $LogDir "anvil.out.log"
    $anvilErr = Join-Path $LogDir "anvil.err.log"

    if ($bashExe) {
        $anvilSh = Join-Path $LogDir "run-anvil.sh"
        $anvilShContent = @'
#!/usr/bin/env bash
export PATH="$HOME/.foundry/bin:$PATH"
exec anvil --host 127.0.0.1 --port 8545
'@
        [System.IO.File]::WriteAllText($anvilSh, $anvilShContent.Replace("`r`n", "`n"))
        $anvilShUnix = $anvilSh -replace '\\', '/'
        $proc = Start-Process -FilePath $bashExe `
            -ArgumentList @("-l", "`"$anvilShUnix`"") `
            -WorkingDirectory (Join-Path $RootDir "contracts") `
            -RedirectStandardOutput $anvilOut `
            -RedirectStandardError $anvilErr `
            -NoNewWindow -PassThru
    } else {
        $anvilExe = Join-Path $env:USERPROFILE ".foundry\bin\anvil.exe"
        if (-not (Test-Path $anvilExe)) {
            throw "Neither Git Bash nor $anvilExe was found."
        }
        $proc = Start-Process -FilePath $anvilExe `
            -ArgumentList @("--host", "127.0.0.1", "--port", "8545") `
            -WorkingDirectory (Join-Path $RootDir "contracts") `
            -RedirectStandardOutput $anvilOut `
            -RedirectStandardError $anvilErr `
            -NoNewWindow -PassThru
    }

    $StartedPids.Add($proc.Id)
    Wait-TcpPort -Name "Anvil" -HostName "127.0.0.1" -Port 8545 -TimeoutSeconds 25 | Out-Null
    Write-Ok "Anvil running on http://127.0.0.1:8545 (PID $($proc.Id))"
}

function Prepare-Database {
    Write-Step "4/5" "Applying Prisma migrations..."
    $backendDir = Join-Path $RootDir "backend"
    $prismaCmd = Join-Path $backendDir "node_modules\.bin\prisma.cmd"
    Push-Location $backendDir
    try {
        if (Test-Path $prismaCmd) {
            & $prismaCmd migrate deploy | Out-Host
        } else {
            & cmd.exe /c "npx prisma migrate deploy" | Out-Host
        }
        if ($LASTEXITCODE -ne 0) {
            throw "prisma migrate deploy failed with exit code $LASTEXITCODE"
        }
        Write-Ok "Database schema up to date"

        if ($Seed) {
            Write-Host "  Seeding database with demo data & live LightGBM AI scores..." -ForegroundColor Gray
            & node prisma/seed.js | Out-Host
            if ($LASTEXITCODE -ne 0) {
                throw "Database seeding failed with exit code $LASTEXITCODE"
            }
            Write-Ok "Database seeded"
        }
    } finally {
        Pop-Location
    }
}

function Ensure-AiService {
    Write-Step "3/5" "Starting AI Credit Scoring Service (LightGBM + TreeSHAP)..."
    if (Test-TcpPort -HostName "127.0.0.1" -Port 8000) {
        Write-Ok "AI service already listening on 127.0.0.1:8000"
        return
    }

    $aiDir = Join-Path $RootDir "ai-service"
    $aiOut = Join-Path $LogDir "ai-service.out.log"
    $aiErr = Join-Path $LogDir "ai-service.err.log"

    $proc = Start-Process -FilePath "python" `
        -ArgumentList @("app.py") `
        -WorkingDirectory $aiDir `
        -RedirectStandardOutput $aiOut `
        -RedirectStandardError $aiErr `
        -NoNewWindow -PassThru

    $StartedPids.Add($proc.Id)
    Wait-TcpPort -Name "AI Service" -HostName "127.0.0.1" -Port 8000 -TimeoutSeconds 30 | Out-Null
    $aiDeadline = (Get-Date).AddSeconds(20)
    while ((Get-Date) -lt $aiDeadline) {
        try {
            $health = Invoke-RestMethod -Uri "http://127.0.0.1:8000/health" -TimeoutSec 2
            if ($health.modelLoaded) { break }
        } catch {}
        Start-Sleep -Milliseconds 400
    }
    Write-Ok "AI Credit Scoring service running on http://127.0.0.1:8000 (PID $($proc.Id))"
}

function Ensure-Backend {
    Write-Step "5/5" "Starting Backend API & Frontend Vite dev server..."
    $backendDir = Join-Path $RootDir "backend"
    if (-not (Test-TcpPort -HostName "127.0.0.1" -Port 3001)) {
        $beOut = Join-Path $LogDir "backend.out.log"
        $beErr = Join-Path $LogDir "backend.err.log"
        $beProc = Start-Process -FilePath "cmd.exe" `
            -ArgumentList @("/c", "npm run dev") `
            -WorkingDirectory $backendDir `
            -RedirectStandardOutput $beOut `
            -RedirectStandardError $beErr `
            -NoNewWindow -PassThru
        $StartedPids.Add($beProc.Id)
        Wait-TcpPort -Name "Backend API" -HostName "127.0.0.1" -Port 3001 -TimeoutSeconds 30 | Out-Null
        Write-Ok "Backend running on http://localhost:3001 (PID $($beProc.Id))"
    } else {
        Write-Ok "Backend already listening on 127.0.0.1:3001"
    }

    $frontendDir = Join-Path $RootDir "frontend"
    if (-not (Test-TcpPort -HostName "127.0.0.1" -Port 5173)) {
        $feOut = Join-Path $LogDir "frontend.out.log"
        $feErr = Join-Path $LogDir "frontend.err.log"
        $feProc = Start-Process -FilePath "cmd.exe" `
            -ArgumentList @("/c", "npm run dev") `
            -WorkingDirectory $frontendDir `
            -RedirectStandardOutput $feOut `
            -RedirectStandardError $feErr `
            -NoNewWindow -PassThru
        $StartedPids.Add($feProc.Id)
        Wait-TcpPort -Name "Frontend" -HostName "127.0.0.1" -Port 5173 -TimeoutSeconds 30 | Out-Null
        Write-Ok "Frontend running on http://localhost:5173 (PID $($feProc.Id))"
    } else {
        Write-Ok "Frontend already listening on 127.0.0.1:5173"
    }
}

$ShouldStopMySQL = $false

try {
    Write-Host ""
    Write-Host "=====================================================" -ForegroundColor Cyan
    Write-Host "  OpenLend Full-Stack Launcher" -ForegroundColor White
    Write-Host "=====================================================" -ForegroundColor Cyan

    Ensure-MySQL80
    $ShouldStopMySQL = $true
    Ensure-Anvil
    Ensure-AiService
    Prepare-Database
    Ensure-Backend

    Write-Host ""
    Write-Host "All services are live:" -ForegroundColor Green
    Write-Host "  Frontend UI      -> http://localhost:5173" -ForegroundColor White
    Write-Host "  Backend API      -> http://localhost:3001" -ForegroundColor White
    Write-Host "  AI Credit Model  -> http://127.0.0.1:8000" -ForegroundColor White
    Write-Host "  Anvil EVM Node   -> http://127.0.0.1:8545" -ForegroundColor White
    Write-Host "  MySQL80 Service  -> localhost:3306" -ForegroundColor White
    Write-Host "  Logs Directory   -> $LogDir" -ForegroundColor DarkGray
    Write-Host ""
    Write-Host "Press Ctrl+C to stop all services (including MySQL80)." -ForegroundColor Yellow

    if ($StartedPids.Count -eq 0) {
        Write-Host "All app services were already running externally. Stopping MySQL80 will be skipped." -ForegroundColor Gray
        $ShouldStopMySQL = $false
        exit 0
    }

    # Keep launcher alive while monitoring started child processes
    while ($true) {
        Start-Sleep -Seconds 2
        foreach ($procId in $StartedPids) {
            if (-not (Get-Process -Id $procId -ErrorAction SilentlyContinue)) {
                Write-Warn "Process PID $procId exited unexpectedly. Check logs in $LogDir"
                break
            }
        }
    }
} finally {
    if ($StartedPids.Count -gt 0 -or $ShouldStopMySQL) {
        Write-Host ""
        Write-Host "Shutting down OpenLend services..." -ForegroundColor Yellow
        foreach ($procId in $StartedPids) {
            Stop-ProcessTree -ProcessId $procId
        }
        if ($ShouldStopMySQL) {
            Stop-MySQL80
        }
        Write-Ok "All OpenLend services shut down."
    }
}
