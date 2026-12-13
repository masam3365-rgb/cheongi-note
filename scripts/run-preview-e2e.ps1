# Preview E2E 안전 실행기 — 비밀번호 원문 화면/파일/히스토리 미기록
#
# 권장 (클립보드 추출 실패 시):
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\run-preview-e2e.ps1 -PasswordSource secure
#
# 클립보드:
#   1) Preview ADMIN 비밀번호 값만 클립보드에 복사 (Production 비밀번호 금지)
#   2) powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\run-preview-e2e.ps1
#
# Commit/Push/재배포/Production/master 변경 없음. 이 스크립트만 로컬 실행용.

[CmdletBinding()]
param(
  [ValidateSet("clipboard", "secure")]
  [string] $PasswordSource = "clipboard"
)

$ErrorActionPreference = "Stop"
try { Set-PSReadLineOption -HistorySaveStyle SaveNothing -ErrorAction SilentlyContinue } catch { }
Set-Location (Resolve-Path (Join-Path $PSScriptRoot "..")).Path

$Target = if ($env:PREVIEW_E2E_DEPLOY) { $env:PREVIEW_E2E_DEPLOY } else { "https://dalbit-sajugwan-fu186htm3-masam3365-3236.vercel.app" }

function Clear-DiagClipboard {
  try { Set-Clipboard -Value "" -ErrorAction Stop } catch {
    try { cmd /c "echo off | clip" | Out-Null } catch { }
  }
}

function Clear-PasswordLocals {
  # 호출부에서 넘긴 변수명은 호출측에서 $null 처리. 여기선 env만 제거.
  Remove-Item Env:\PREVIEW_ADMIN_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:\ADMIN_PASSWORD -ErrorAction SilentlyContinue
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

# 양끝 BOM/개행/공백만 제거. 원문 로그·파일 저장 없음.
function Normalize-PasswordEdges([string] $Raw) {
  if ($null -eq $Raw) { return "" }
  $s = [string]$Raw
  if ($s.Length -gt 0 -and [int][char]$s[0] -eq 0xFEFF) {
    $s = $s.Substring(1)
  }
  return $s.Trim("`r", "`n", "`t", " ")
}

# node extract-admin-password.mjs --emit (있을 때만). 실패 시 null.
function Extract-AdminPasswordFromText([string] $Raw) {
  $extractor = Join-Path (Get-Location).Path "scripts\extract-admin-password.mjs"
  if (-not (Test-Path -LiteralPath $extractor)) {
    return [pscustomobject]@{
      ExitCode = 2
      Password = $null
      Meta = [pscustomobject]@{ ok = $false; reason = "extractor_missing" }
    }
  }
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

function Test-PasswordCandidate([string] $Candidate) {
  if ([string]::IsNullOrEmpty($Candidate)) { return $false }
  if ($Candidate -eq "[SENSITIVE]") { return $false }
  if ($Candidate.Length -lt 4) { return $false }
  return $true
}

function Read-PasswordFromClipboard {
  Write-Host "Preview ADMIN 비밀번호를 클립보드에 복사한 뒤 Enter." -ForegroundColor Yellow
  Write-Host "값만 복사해도 되고, ADMIN_PASSWORD=... / PREVIEW_ADMIN_PASSWORD=... 줄이어도 값만 추출합니다." -ForegroundColor DarkGray
  Write-Host "Production 비밀번호·채팅 붙여넣기 금지. 원문은 표시·저장하지 않습니다." -ForegroundColor DarkGray
  [void](Read-Host "준비되면 Enter")

  $raw = Get-ClipboardRawText
  Clear-DiagClipboard
  $edgeOnly = Normalize-PasswordEdges $raw

  $extracted = Extract-AdminPasswordFromText $raw
  $raw = $null
  if ($extracted.Meta) {
    $reason = $null
    try { $reason = [string]$extracted.Meta.reason } catch { $reason = "" }
    $len = $null
    try { $len = $extracted.Meta.meta.length } catch { $len = $null }
    Write-Host ("clipboard_meta ok={0} reason={1} length={2}" -f `
      $extracted.Meta.ok, $reason, $len) -ForegroundColor DarkGray
  }
  $candidate = $null
  if ($extracted.ExitCode -eq 0 -and -not [string]::IsNullOrEmpty($extracted.Password)) {
    $candidate = [string]$extracted.Password
  } elseif (Test-PasswordCandidate $edgeOnly) {
    Write-Host "clipboard_extract_unavailable_or_failed; using edge-normalize only" -ForegroundColor DarkGray
    $candidate = $edgeOnly
  }
  $edgeOnly = $null
  $extracted = $null
  if (-not (Test-PasswordCandidate $candidate)) {
    return $null
  }
  return $candidate
}

function Read-PasswordSecure {
  Write-Host "Preview 관리자 비밀번호를 직접 입력합니다 (화면·로그에 표시되지 않음)." -ForegroundColor Yellow
  Write-Host "Production 비밀번호 사용 금지. 입력 후 Enter." -ForegroundColor DarkGray
  $secure = $null
  $bstr = [IntPtr]::Zero
  $plain = $null
  try {
    $secure = Read-Host -AsSecureString "PREVIEW_ADMIN_PASSWORD"
    if ($null -eq $secure -or $secure.Length -lt 1) {
      return $null
    }
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  } finally {
    if ($bstr -ne [IntPtr]::Zero) {
      [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) | Out-Null
    }
    if ($null -ne $secure) {
      try { $secure.Dispose() } catch { }
    }
    $secure = $null
  }

  # SecureString 경로는 node extractor 미사용 — 양끝만 정리, KEY=value 파싱 없음
  $candidate = Normalize-PasswordEdges $plain
  $plain = $null
  if (-not (Test-PasswordCandidate $candidate)) {
    $candidate = $null
    return $null
  }
  return $candidate
}

Write-Host ""
Write-Host "Target Preview (CAS Ready): $Target" -ForegroundColor Cyan
Write-Host "Production / master / 기존 고객 데이터 변경 없음. PasswordSource=$PasswordSource" -ForegroundColor DarkGray
Write-Host ""

Clear-PasswordLocals

$pw = $null
try {
  if ($PasswordSource -eq "clipboard") {
    $pw = Read-PasswordFromClipboard
    if (-not (Test-PasswordCandidate $pw)) {
      Write-Host "클립보드 비밀번호 추출 실패. SecureString 직접 입력으로 전환합니다." -ForegroundColor Yellow
      $pw = $null
      $pw = Read-PasswordSecure
    }
  } else {
    $pw = Read-PasswordSecure
  }

  if (-not (Test-PasswordCandidate $pw)) {
    Write-Host "비밀번호 확보 실패(비어 있음/placeholder/너무 짧음). -PasswordSource secure 로 다시 실행하세요." -ForegroundColor Red
    Clear-DiagClipboard
    Clear-PasswordLocals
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
    Clear-PasswordLocals
    $pw = $null
    Clear-DiagClipboard
    Write-Host "Cleared PREVIEW_ADMIN_PASSWORD and clipboard from this session." -ForegroundColor DarkGray
  }

  exit $code
} finally {
  $pw = $null
  Clear-PasswordLocals
}
