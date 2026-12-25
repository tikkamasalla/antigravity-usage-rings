# Started when Antigravity closes. If an update replaces the app within 3 minutes, this puts the rings back, then it ends.
param([Parameter(Mandatory = $true)][string]$Exe)
$tool = Join-Path $PSScriptRoot 'tool.js'
$asar = Join-Path (Split-Path $Exe) 'resources\app.asar'
$env:ELECTRON_RUN_AS_NODE = '1'
$seen = ''; $handled = ''
$end = (Get-Date).AddMinutes(3)
while ((Get-Date) -lt $end -and (Test-Path $tool)) {
    Start-Sleep -Seconds 2
    $f = Get-Item -LiteralPath $asar -ErrorAction SilentlyContinue
    if (-not $f -or -not (Test-Path -LiteralPath $Exe)) { continue }
    $now = "$($f.Length) $($f.LastWriteTimeUtc.Ticks)"
    if ($now -ne $seen) { $seen = $now; continue }   # still being written
    if ($now -eq $handled) { continue }
    & $Exe $tool patch | Out-Null
    if ($LASTEXITCODE -eq 3) {
        $p = Get-CimInstance Win32_Process -Filter "Name='Antigravity.exe'" | Where-Object { $_.ExecutablePath -eq $Exe -and $_.CommandLine -notmatch '--type=|--import=|tool\.js' } | Select-Object -First 1
        if ($p) { Start-Sleep -Seconds 4; & $Exe $tool live $p.ProcessId | Out-Null; if ($LASTEXITCODE -eq 0) { break } }
    } else {
        $f = Get-Item -LiteralPath $asar -ErrorAction SilentlyContinue
        $handled = "$($f.Length) $($f.LastWriteTimeUtc.Ticks)"; $seen = $handled
    }
}
