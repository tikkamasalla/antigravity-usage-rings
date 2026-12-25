# Removes the Gemini usage rings from Antigravity.
& {
    $dir = if ($env:ANTIGRAVITY_DIR) { $env:ANTIGRAVITY_DIR } else { Join-Path $env:LOCALAPPDATA 'Programs\antigravity' }
    $exe = Join-Path $dir 'Antigravity.exe'
    $to = Join-Path $env:LOCALAPPDATA 'antigravity-usage-rings'
    $tool = Join-Path $to 'tool.js'
    if (-not (Test-Path -LiteralPath $tool)) { Write-Host 'The rings are not installed.'; return }
    Remove-Item -LiteralPath (Join-Path $to 'watch.ps1') -Force -ErrorAction SilentlyContinue   # so nothing adds them back
    $old = $env:ELECTRON_RUN_AS_NODE; $env:ELECTRON_RUN_AS_NODE = '1'
    try {
        $told = $false; $end = (Get-Date).AddMinutes(5)
        do {
            $said = & $exe $tool undo | Out-String
            if ($LASTEXITCODE -ne 3) { break }
            if (-not $told) { Write-Host 'Quit Antigravity, including its tray icon. Waiting...'; $told = $true }
            Start-Sleep -Seconds 2
        } while ((Get-Date) -lt $end)
        if ($LASTEXITCODE -ne 0) { Write-Host "Not removed: $($said.Trim())" -ForegroundColor Yellow; return }
    } finally { $env:ELECTRON_RUN_AS_NODE = $old }
    Remove-Item -LiteralPath $to -Recurse -Force
    Write-Host 'Removed.' -ForegroundColor Green
}
