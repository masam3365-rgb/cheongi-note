# Preview E2E 안전 실행기 — 비밀번호 원문 화면/파일/히스토리 미기록
# 사용:
#   1) Preview ADMIN 비밀번호 값만 클립보드에 복사
#      (ADMIN_PASSWORD=... 형태여도 값만 추출됨. Production 비밀번호 금지)
#   2) powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\run-preview-e2e.ps1
#
# 대안: -PasswordSource secure

[CmdletBinding()]
param(
  [ValidateSet("clipboard", "secure")]
  [string] $PasswordSource = "clipboard"
)

$ErrorActionPreference = "Stop"
try { Set-PSReadLineOption -HistorySaveStyle SaveNothing -ErrorAction SilentlyContinue } catch { }
Set-Location (Resolve-Path (Join-Path $PSScriptRoot "..")).Path

$Target = "https://dalbit-sajugwan-i97zeymww-masam3365-3236.vercel.app"

function Clear-DiagClipboard {
  try { Set-Clipboard -Value "" -ErrorAction Stop } catch {
    try { cmd /c "echo off | clip" | Out-Null } catch { }
  }
}

function Get-ClipboardRawText {
  $clip = $null
  try { $clip = Get-Clipboard -Raw -ErrorAction Stop } catch {
    try { $clip = Get-Clipboard -ErrorAction Stop } catch { $clip = $null }
  }
  if ($null -eq $clip) { return "" }
  if ($clip -is [array]) { return ($clip -join "`n") }
  return [string]$clip
}

# node extract-admin-password.mjs --emit : KEY=value/따옴표/BOM/양끝 개행만 정리, 중간 문자 보존
function Extract-AdminPasswordFromText([string] $Raw) {
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = "node"
  $psi.Arguments = ".\scripts\extract-admin-password.mjs --emit"
  $psi.WorkingDirectory = (Get-Location).Path
  $psi.RedirectStandardInput = $true
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $p = New-Object System.Diagnostics.Process
  $p.StartInfo = $psi
  [void]$p.Start()
  $p.StandardInput.Write($Raw)
  $p.StandardInput.Close()
  $stdout = $p.StandardOutput.ReadToEnd()
  $stderr = $p.StandardError.ReadToEnd()
  $p.WaitForExit()
  $meta = $null
  try { $meta = $stderr | ConvertFrom-Json } catch { $meta = $null }
  return [pscustomobject]@{
    ExitCode = $p.ExitCode
    Password = $stdout
    Meta = $meta
  }
}

function Read-PasswordFromClipboard {
  Write-Host "Preview ADMIN 비밀번호를 클립보드에 복사한 뒤 Enter." -ForegroundColor Yellow
  Write-Host "값만 복사해도 되고, ADMIN_PASSWORD=... / PREVIEW_ADMIN_PASSWORD=... 줄이어도 값만 추출합니다." -ForegroundColor DarkGray
  Write-Host "Production 비밀번호·채팅 붙여넣기 금지. 원문은 표시·저장하지 않습니다." -ForegroundColor DarkGray
  [void](Read-Host "준비되면 Enter")

  $raw = Get-ClipboardRawText
  Clear-DiagClipboard

  $extracted = Extract-AdminPasswordFromText $raw
  $raw = $null
  if ($extracted.Meta) {
    Write-Host ("clipboard_meta ok={0} reason={1} length={2} lookedLikeEnv={3} hadQuotes={4}" -f `
      $extracted.Meta.ok, $extracted.Meta.reason, $extracted.Meta.meta.length, `
      $extracted.Meta.meta.lookedLikeEnvAssignment, $extracted.Meta.meta.hadWrappingQuotes) -ForegroundColor DarkGray
  }
  if ($extracted.ExitCode -ne 0 -or [string]::IsNullOrEmpty($extracted.Password)) {
    return $null
  }
  return $extracted.Password
}

function Read-PasswordSecure {
  Write-Host "SecureString 숨김 입력 (붙여넣기 불안정 시)." -ForegroundColor Yellow
  $secure = Read-Host -AsSecureString "PREVIEW_ADMIN_PASSWORD"
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try {
    $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) | Out-Null
    if ($secure) { $secure.Dispose() }
  }
  $extracted = Extract-AdminPasswordFromText $plain
  $plain = $null
  if ($extracted.ExitCode -ne 0 -or [string]::IsNullOrEmpty($extracted.Password)) {
    return $null
  }
  return $extracted.Password
}

Write-Host ""
Write-Host "Target Preview (CAS Ready): $Target" -ForegroundColor Cyan
Write-Host "Production / master / 기존 고객 데이터 변경 없음. PasswordSource=$PasswordSource" -ForegroundColor DarkGray
Write-Host ""

Remove-Item Env:\PREVIEW_ADMIN_PASSWORD -ErrorAction SilentlyContinue
Remove-Item Env:\ADMIN_PASSWORD -ErrorAction SilentlyContinue

$pw = $null
if ($PasswordSource -eq "clipboard") {
  $pw = Read-PasswordFromClipboard
} else {
  $pw = Read-PasswordSecure
}

if (-not $pw -or $pw.Length -lt 4 -or $pw -eq "[SENSITIVE]") {
  Write-Host "비밀번호 추출 실패(비어 있음/placeholder/너무 짧음). 값만 다시 복사해 주세요." -ForegroundColor Red
  Clear-DiagClipboard
  exit 2
}

Write-Host ("password_ready length={0} (value not shown)" -f $pw.Length) -ForegroundColor DarkGray

$env:PREVIEW_ADMIN_PASSWORD = $pw
$pw = $null
$code = 2
try {
  node .\scripts\e2e-preview-orders-reviews.mjs
  $code = $LASTEXITCODE
} finally {
  Remove-Item Env:\PREVIEW_ADMIN_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:\ADMIN_PASSWORD -ErrorAction SilentlyContinue
  Clear-DiagClipboard
  Write-Host "Cleared PREVIEW_ADMIN_PASSWORD and clipboard from this session." -ForegroundColor DarkGray
}

exit $code
