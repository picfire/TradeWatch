# Windows version of dev.sh: starts all three services and stops them together.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

foreach ($command in 'uv', 'dotnet', 'node') {
    if (-not (Get-Command $command -CommandType Application -ErrorAction SilentlyContinue)) {
        Write-Host "Required command not found: $command"
        exit 1
    }
}

foreach ($port in 8000, 5080, 5173) {
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
        Write-Host "Port $port is already in use. Stop the existing service before running this script."
        exit 1
    }
}

# Relative paths keep this working when the repository folder has spaces in its name.
$vite = 'web_app/node_modules/vite/bin/vite.js'
if (-not (Test-Path $vite)) {
    Write-Host 'Frontend dependencies are missing. Run npm ci in web_app first.'
    exit 1
}

dotnet build service_tier --nologo '-p:UseAppHost=false'
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$services = @()

function Start-DevService([string]$Name, [string]$File, [string[]]$Arguments) {
    $process = Start-Process -FilePath $File -ArgumentList $Arguments -NoNewWindow -PassThru
    $null = $process.Handle  # Windows PowerShell 5.1 only reports ExitCode if the handle was read.
    $script:services += [pscustomobject]@{ Name = $Name; Process = $process }
}

function Assert-Running {
    foreach ($service in $services) {
        if ($service.Process.HasExited) {
            throw "$($service.Name) stopped (exit $($service.Process.ExitCode)); shutting down the dev stack."
        }
    }
}

function Wait-ForHttp([string]$Url) {
    $deadline = (Get-Date).AddSeconds(45)
    while ($true) {
        Assert-Running
        try {
            $null = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 1
            return
        } catch {
            if ((Get-Date) -ge $deadline) { throw "Timed out waiting for $Url." }
            Start-Sleep -Milliseconds 250
        }
    }
}

$oldEnvironment = $env:ASPNETCORE_ENVIRONMENT
$oldBaseUrl = $env:DataService__BaseUrl
$exitCode = 0
try {
    Start-DevService 'Python' 'uv' @(
        'run', '--no-project', '--python', '3.13', '--with-requirements', 'data_service/requirements.txt',
        'python', '-m', 'uvicorn', 'data_service.main:app', '--host', '127.0.0.1', '--port', '8000')
    Wait-ForHttp 'http://127.0.0.1:8000/health'

    # Development mode loads .NET User Secrets, where the optional AI settings live.
    $env:ASPNETCORE_ENVIRONMENT = 'Development'
    $env:DataService__BaseUrl = 'http://127.0.0.1:8000'
    Start-DevService 'C#' 'dotnet' @(
        'service_tier/bin/Debug/net10.0/TradeWatch.Service.dll', '--urls', 'http://127.0.0.1:5080')
    Wait-ForHttp 'http://127.0.0.1:5080/health'

    Start-DevService 'Vite' 'node' @($vite, 'web_app', '--host', '127.0.0.1', '--port', '5173')
    Wait-ForHttp 'http://127.0.0.1:5173/api/health'

    Write-Host "`nTradeWatch is ready at http://localhost:5173 (Ctrl+C stops all three services)."
    while ($true) {
        Start-Sleep -Seconds 1
        Assert-Running
    }
} catch {
    Write-Host $_.Exception.Message
    $exitCode = 1
} finally {
    # Runs on Ctrl+C too. /T also stops child processes, such as the Python that uv starts.
    $ErrorActionPreference = 'Continue'
    foreach ($service in $services) {
        if (-not $service.Process.HasExited) {
            taskkill /PID $service.Process.Id /T /F 2>&1 | Out-Null
        }
    }
    $env:ASPNETCORE_ENVIRONMENT = $oldEnvironment
    $env:DataService__BaseUrl = $oldBaseUrl
}
exit $exitCode
