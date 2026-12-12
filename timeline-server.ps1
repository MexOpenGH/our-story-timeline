param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('Start', 'Stop', 'Serve')]
    [string]$Action
)

$ErrorActionPreference = 'Stop'
$port = 8080
$rootPath = $PSScriptRoot
$staticRoot = Join-Path $rootPath 'dist'
$pidFile = Join-Path $rootPath '.vite-server.pid'
$scriptPath = [IO.Path]::GetFullPath($PSCommandPath)
$viteCli = [IO.Path]::GetFullPath((Join-Path $rootPath 'node_modules\vite\bin\vite.js'))

function Get-ManagedServerProcess {
    if (-not (Test-Path -LiteralPath $pidFile)) {
        return $null
    }

    $serverPid = 0
    if (-not [int]::TryParse((Get-Content -LiteralPath $pidFile -Raw).Trim(), [ref]$serverPid)) {
        throw "The server PID file is invalid: $pidFile"
    }

    $processInfo = Get-CimInstance Win32_Process -Filter "ProcessId = $serverPid"
    if ($null -eq $processInfo) {
        return $null
    }

    $isViteProcess = $processInfo.Name -eq 'node.exe' -and
        $processInfo.CommandLine -like "*$viteCli*"
    $isStaticProcess = $processInfo.Name -in @('powershell.exe', 'pwsh.exe') -and
        $processInfo.CommandLine -like "*$scriptPath*" -and
        $processInfo.CommandLine -match '-Action\s+Serve'
    if (-not ($isViteProcess -or $isStaticProcess)) {
        throw "PID $serverPid does not match this project server; refusing to stop it."
    }

    return Get-Process -Id $serverPid
}

if ($Action -eq 'Start') {
    $existingServer = Get-ManagedServerProcess
    if ($null -ne $existingServer) {
        Write-Output "Server is already running at http://127.0.0.1:$port/"
        exit 0
    }

    if (Test-Path -LiteralPath $pidFile) {
        Remove-Item -LiteralPath $pidFile
    }

    $node = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($null -ne $node -and (Test-Path -LiteralPath $viteCli -PathType Leaf)) {
        $executable = $node.Source
        $arguments = "`"$viteCli`" --host 127.0.0.1 --port $port --strictPort"
        $serverMode = 'Vite'
    }
    elseif (Test-Path -LiteralPath (Join-Path $staticRoot 'index.html') -PathType Leaf) {
        $executable = Join-Path $PSHOME 'powershell.exe'
        $arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$scriptPath`" -Action Serve"
        $serverMode = 'built site'
    }
    else {
        throw 'Node.js is not available and no production build was found. Install Node.js 18+, run npm ci and npm run build, then retry.'
    }

    $serverProcess = Start-Process -FilePath $executable -ArgumentList $arguments `
        -WorkingDirectory $rootPath -WindowStyle Hidden -PassThru
    Set-Content -LiteralPath $pidFile -Value $serverProcess.Id -NoNewline

    $ready = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        if ($null -eq (Get-Process -Id $serverProcess.Id -ErrorAction SilentlyContinue)) {
            Remove-Item -LiteralPath $pidFile -ErrorAction SilentlyContinue
            throw "$serverMode server exited before it became ready. Check port $port."
        }

        try {
            $response = Invoke-WebRequest -Uri "http://127.0.0.1:$port/" -UseBasicParsing
            if ($response.StatusCode -eq 200) {
                $ready = $true
                break
            }
        }
        catch [System.Net.WebException] {
            Start-Sleep -Milliseconds 300
        }
    }

    if (-not $ready) {
        Stop-Process -Id $serverProcess.Id
        Remove-Item -LiteralPath $pidFile -ErrorAction SilentlyContinue
        throw "The server did not respond at http://127.0.0.1:$port/."
    }

    Write-Output "$serverMode server started at http://127.0.0.1:$port/"
    exit 0
}

if ($Action -eq 'Stop') {
    $serverProcess = Get-ManagedServerProcess
    if ($null -eq $serverProcess) {
        if (Test-Path -LiteralPath $pidFile) {
            Remove-Item -LiteralPath $pidFile
        }
        Write-Output 'The managed server is not running.'
        exit 0
    }

    Stop-Process -Id $serverProcess.Id
    Remove-Item -LiteralPath $pidFile -ErrorAction SilentlyContinue
    Write-Output 'Server stopped.'
    exit 0
}

if (-not (Test-Path -LiteralPath (Join-Path $staticRoot 'index.html') -PathType Leaf)) {
    throw 'The production build is missing. Run npm run build before starting the static server.'
}

$rootFullPath = [IO.Path]::GetFullPath($staticRoot)
$rootPrefix = $rootFullPath.TrimEnd('\') + '\'
$contentTypes = @{
    '.css'   = 'text/css; charset=utf-8'
    '.gif'   = 'image/gif'
    '.html'  = 'text/html; charset=utf-8'
    '.ico'   = 'image/x-icon'
    '.jpeg'  = 'image/jpeg'
    '.jpg'   = 'image/jpeg'
    '.js'    = 'application/javascript'
    '.json'  = 'application/json; charset=utf-8'
    '.mp3'   = 'audio/mpeg'
    '.mp4'   = 'video/mp4'
    '.ogg'   = 'audio/ogg'
    '.png'   = 'image/png'
    '.svg'   = 'image/svg+xml'
    '.txt'   = 'text/plain; charset=utf-8'
    '.wasm'  = 'application/wasm'
    '.wav'   = 'audio/wav'
    '.webm'  = 'video/webm'
    '.webp'  = 'image/webp'
    '.woff'  = 'font/woff'
    '.woff2' = 'font/woff2'
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$port/")
$listener.Start()

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $relativePath = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath.TrimStart('/'))
        if ([string]::IsNullOrWhiteSpace($relativePath)) {
            $relativePath = 'index.html'
        }

        $filePath = [IO.Path]::GetFullPath((Join-Path $rootFullPath $relativePath))
        if (-not $filePath.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase)) {
            $context.Response.StatusCode = 400
            $context.Response.Close()
            continue
        }

        if (-not (Test-Path -LiteralPath $filePath -PathType Leaf)) {
            $context.Response.StatusCode = 404
            $context.Response.Close()
            continue
        }

        $extension = [IO.Path]::GetExtension($filePath).ToLowerInvariant()
        if ($contentTypes.ContainsKey($extension)) {
            $context.Response.ContentType = $contentTypes[$extension]
        }

        $bytes = [IO.File]::ReadAllBytes($filePath)
        $context.Response.ContentLength64 = $bytes.Length
        $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
        $context.Response.Close()
    }
}
finally {
    $listener.Stop()
    $listener.Close()
}
