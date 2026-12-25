# Adds Gemini usage rings to Antigravity on Windows. Run again at any time to update them.
& {
    $ErrorActionPreference = 'Stop'
    $repo = 'https://raw.githubusercontent.com/tikkamasalla/antigravity-usage-rings/main/src/'
    $files = 'page.js', 'meter.js', 'tool.js', 'watch.ps1'
    $dir = if ($env:ANTIGRAVITY_DIR) { $env:ANTIGRAVITY_DIR } else { Join-Path $env:LOCALAPPDATA 'Programs\antigravity' }
    $exe = Join-Path $dir 'Antigravity.exe'
    if (-not (Test-Path -LiteralPath $exe)) {
        Write-Host "Antigravity was not found in $dir" -ForegroundColor Yellow
        Write-Host 'If it is somewhere else, set $env:ANTIGRAVITY_DIR to its folder and run this again.'
        return
    }

    $to = Join-Path $env:LOCALAPPDATA 'antigravity-usage-rings'
    New-Item -ItemType Directory -Force $to | Out-Null
    $local = if ($PSScriptRoot) { Join-Path $PSScriptRoot 'src' }
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    foreach ($f in $files) {
        if ($local -and (Test-Path (Join-Path $local $f))) { Copy-Item -LiteralPath (Join-Path $local $f) (Join-Path $to $f) -Force }
        else { Invoke-WebRequest -UseBasicParsing ($repo + $f) -OutFile (Join-Path $to $f) }
        Unblock-File -LiteralPath (Join-Path $to $f)
    }

    $old = $env:ELECTRON_RUN_AS_NODE; $env:ELECTRON_RUN_AS_NODE = '1'
    try {
        $tool = Join-Path $to 'tool.js'
        $said = & $exe $tool patch | Out-String
        if ($LASTEXITCODE -eq 3) {
            $p = Get-CimInstance Win32_Process -Filter "Name='Antigravity.exe'" | Where-Object { $_.ExecutablePath -eq $exe -and $_.CommandLine -notmatch '--type=|--import=|tool\.js' } | Select-Object -First 1
            if ($p) { $said = & $exe $tool live $p.ProcessId | Out-String }
        }
        if ($LASTEXITCODE -eq 0) { Write-Host 'Done. The rings are next to the model name in Antigravity.' -ForegroundColor Green }
        else { Write-Host "Not added: $($said.Trim())" -ForegroundColor Yellow; Write-Host 'Quit Antigravity, including its tray icon, and run this again.' }
    } finally { $env:ELECTRON_RUN_AS_NODE = $old }
}
