# Preview Blob ETag 진단 실행기
# - Store ID: 기존 환경변수 우선 → 일반 문자열 입력
# - Token: 클립보드에서 안전하게 추출 (KEY=value / export / 따옴표 / 개행 허용)
# - 형식·Store 일치 검증 실패 시 API 호출 전 중단
# - 토큰 원문: 화면·로그·히스토리·파일 금지. 종료 시 클립보드·env 정리
#
# 실행:
#   $env:PREVIEW_BLOB_STORE_ID = 'store_xxxxxxxx'
#   # Storage > Preview 스토어 > Read-Write Token 값만 복사 후:
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\run-preview-etag-diag.ps1

[CmdletBinding()]
param(
  [ValidateSet("clipboard", "secure")]
  [string] $TokenSource = "clipboard"
)

$ErrorActionPreference = "Stop"
try { Set-PSReadLineOption -HistorySaveStyle SaveNothing -ErrorAction SilentlyContinue } catch { }

Set-Location (Resolve-Path (Join-Path $PSScriptRoot "..")).Path

function ConvertFrom-SecureStringPlain([Security.SecureString] $Secure) {
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Secure)
  try {
    return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  }
  finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}

function Normalize-StoreId([string] $Raw) {
  if ($null -eq $Raw) { return "" }
  $s = $Raw.Trim()
  while ($s.Length -ge 2) {
    $q = $s[0]
    if (($q -eq '"' -or $q -eq "'" -or $q -eq '`') -and $s[$s.Length - 1] -eq $q) {
      $s = $s.Substring(1, $s.Length - 2).Trim()
      continue
    }
    break
  }
  return $s
}

function Strip-WrappingQuotes([string] $Raw) {
  if ($null -eq $Raw) { return "" }
  $s = $Raw.Trim()
  while ($s.Length -ge 2) {
    $q = $s[0]
    if (($q -eq '"' -or $q -eq "'" -or $q -eq '`') -and $s[$s.Length - 1] -eq $q) {
      $s = $s.Substring(1, $s.Length - 2).Trim()
      continue
    }
    break
  }
  return $s
}

# 클립보드/환경변수 덩어리에서 vercel_blob_rw_ 토큰만 추출 (원문 미출력)
function Extract-PreviewBlobToken([string] $Raw) {
  if ([string]::IsNullOrWhiteSpace($Raw)) { return $null }
  $text = ($Raw -replace "^\uFEFF", "")

  # 1) 본문에 vercel_blob_rw_... 가 있으면 그걸 우선 (env 줄 전체 복사 대응)
  $m = [regex]::Match($text, 'vercel_blob_rw_[A-Za-z0-9_]+')
  if ($m.Success) {
    return $m.Value
  }

  # 2) KEY=value / export KEY=value 줄
  foreach ($line in ($text -split "`r?`n")) {
    $line = $line.Trim()
    if (-not $line -or $line.StartsWith("#")) { continue }
    if ($line -match '(?i)^(?:export\s+)?(?:PREVIEW_BLOB_READ_WRITE_TOKEN|BLOB_READ_WRITE_TOKEN)\s*=\s*(.+)$') {
      $val = Strip-WrappingQuotes $Matches[1]
      $val = ($val -replace "[\r\n\t]+", "").Trim()
      $embedded = [regex]::Match($val, 'vercel_blob_rw_[A-Za-z0-9_]+')
      if ($embedded.Success) { return $embedded.Value }
      if ($val -and $val -ne "[SENSITIVE]") { return $val }
    }
  }

  # 3) 단일 값으로 보임
  $single = Strip-WrappingQuotes (($text -replace "[\r\n\t]+", "").Trim())
  if ($single -eq "[SENSITIVE]") { return $null }
  return $single
}

function Test-StoreIdFormat([string] $StoreId) {
  return [bool]($StoreId -match '^store_[A-Za-z0-9]+$')
}

function Get-StoreIdFromRwToken([string] $Token) {
  if ([string]::IsNullOrWhiteSpace($Token)) { return $null }
  if ($Token -notmatch '^vercel_blob_rw_[A-Za-z0-9_]+$') { return $null }
  $parts = $Token.Split("_")
  # vercel_blob_rw_<storeIdWithoutPrefix>_<secret...>
  if ($parts.Length -lt 5) { return $null }
  if ($parts[0] -ne "vercel" -or $parts[1] -ne "blob" -or $parts[2] -ne "rw") { return $null }
  $id = $parts[3]
  if (-not $id -or $id -eq "store") { return $null }
  return "store_$id"
}

function Get-TokenDiagnostics([string] $Token) {
  # 원문 없이 형태만
  $hasPrefix = $Token.StartsWith("vercel_blob_rw_")
  $isPlaceholder = ($Token -eq "[SENSITIVE]")
  $looksLikeEnvLine = ($Token -match '(?i)PREVIEW_BLOB_READ_WRITE_TOKEN\s*=') -or ($Token -match '(?i)^BLOB_READ_WRITE_TOKEN\s*=')
  $hasWhitespace = ($Token -match '\s')
  return [pscustomobject]@{
    length = $Token.Length
    hasVercelBlobRwPrefix = $hasPrefix
    isPlaceholder = $isPlaceholder
    looksLikeEnvAssignment = $looksLikeEnvLine
    hasWhitespace = $hasWhitespace
  }
}

function Assert-TokenReady([string] $Token, [string] $StoreId) {
  if ([string]::IsNullOrWhiteSpace($Token)) {
    return @{ ok = $false; reason = "token_empty" }
  }
  $diag = Get-TokenDiagnostics $Token
  if ($diag.isPlaceholder) {
    return @{ ok = $false; reason = "token_placeholder_sensitive"; diag = $diag }
  }
  if ($diag.looksLikeEnvAssignment) {
    return @{ ok = $false; reason = "token_still_looks_like_env_line"; diag = $diag }
  }
  if (-not $diag.hasVercelBlobRwPrefix) {
    return @{ ok = $false; reason = "token_missing_vercel_blob_rw_prefix"; diag = $diag }
  }
  if ($Token.Length -lt 40) {
    return @{ ok = $false; reason = "token_too_short"; diag = $diag }
  }
  $tokenStore = Get-StoreIdFromRwToken $Token
  if (-not $tokenStore) {
    return @{ ok = $false; reason = "token_store_id_unparseable"; diag = $diag }
  }
  if ($tokenStore -ne $StoreId) {
    return @{
      ok = $false
      reason = "token_store_mismatch"
      diag = $diag
      storeIdPrefix = $StoreId.Substring(0, [Math]::Min(12, $StoreId.Length))
      tokenStorePrefix = $tokenStore.Substring(0, [Math]::Min(12, $tokenStore.Length))
    }
  }
  return @{ ok = $true; reason = "ready"; diag = $diag; tokenStore = $tokenStore }
}

function Clear-DiagClipboard {
  try {
    Set-Clipboard -Value "" -ErrorAction Stop
  } catch {
    try { cmd /c "echo off | clip" | Out-Null } catch { }
  }
}

function Clear-DiagSecrets {
  foreach ($key in @(
      "PREVIEW_BLOB_READ_WRITE_TOKEN",
      "BLOB_READ_WRITE_TOKEN",
      "BLOB_STORE_ID"
    )) {
    if (Test-Path "Env:$key") {
      Remove-Item "Env:$key" -ErrorAction SilentlyContinue
    }
  }
}

function Write-TokenGuide {
  Write-Host ""
  Write-Host "Preview 전용 토큰 준비 (단계):" -ForegroundColor Cyan
  Write-Host "  1) Vercel Dashboard > 프로젝트 dalbit-sajugwan > Storage" -ForegroundColor DarkGray
  Write-Host "  2) Preview 전용 스토어(dalbit-preview-store 연결 스토어) 선택 — Production(dalbit-store) 아님" -ForegroundColor DarkGray
  Write-Host "  3) .env.local 탭 또는 Token 메뉴에서 Read-Write Token 의 값만 복사" -ForegroundColor DarkGray
  Write-Host "     - 올바른 예: vercel_blob_rw_... 로 시작하는 한 줄" -ForegroundColor DarkGray
  Write-Host "     - 잘못된 예: PREVIEW_BLOB_READ_WRITE_TOKEN=... 전체 줄, [SENSITIVE], Production 토큰" -ForegroundColor DarkGray
  Write-Host "  4) Store ID 는 PREVIEW_BLOB_STORE_ID(store_...) 와 같은 스토어여야 함" -ForegroundColor DarkGray
  Write-Host "  5) 이 스크립트를 다시 실행한 뒤 Enter (클립보드는 종료 시 비움)" -ForegroundColor DarkGray
  Write-Host ""
  Write-Host "참고: vercel env pull / env run 은 Preview Secret 을 [SENSITIVE] 로만 주므로" -ForegroundColor DarkGray
  Write-Host "      로컬 자동 주입은 불가합니다. Storage UI 클립보드 방식이 안전합니다." -ForegroundColor DarkGray
}

function Read-TokenFromClipboard {
  Write-Host "Preview RW 토큰을 클립보드에 복사한 뒤 Enter." -ForegroundColor Yellow
  Write-Host "환경변수 전체 줄을 복사해도 vercel_blob_rw_ 값만 추출합니다. 원문은 표시하지 않습니다." -ForegroundColor DarkGray
  [void](Read-Host "준비되면 Enter")

  $clip = $null
  try {
    $clip = Get-Clipboard -Raw -ErrorAction Stop
  } catch {
    try { $clip = Get-Clipboard -ErrorAction Stop } catch { $clip = $null }
  }
  if ($clip -is [array]) { $clip = ($clip -join "`n") }

  $token = Extract-PreviewBlobToken ([string]$clip)
  $clip = $null
  Clear-DiagClipboard
  return $token
}

function Read-TokenSecureFallback {
  Write-Host "SecureString 입력 (붙여넣기 불안정). 가능하면 clipboard 를 쓰세요." -ForegroundColor Yellow
  $secure = Read-Host -AsSecureString
  try {
    return Extract-PreviewBlobToken (ConvertFrom-SecureStringPlain $secure)
  }
  finally {
    if ($secure) { $secure.Dispose() }
  }
}

Write-Host ""
Write-Host "Preview Blob ETag 진단 (토큰 원문 미출력)." -ForegroundColor Cyan
Write-Host "orders/reviews/Production 저장소는 수정하지 않습니다." -ForegroundColor DarkGray
Write-Host ("TokenSource={0}" -f $TokenSource) -ForegroundColor DarkGray
Write-Host ""

# --- Store ID ---
$storeId = $null
$storeSource = $null

$fromEnv = Normalize-StoreId ([string]$env:PREVIEW_BLOB_STORE_ID)
if (Test-StoreIdFormat $fromEnv) {
  $storeId = $fromEnv
  $storeSource = "env:PREVIEW_BLOB_STORE_ID"
}

if (-not $storeId) {
  try {
    $raw = & npx --yes vercel env run --environment preview -- node -e "process.stdout.write('STORE='+String(process.env.PREVIEW_BLOB_STORE_ID||''))" 2>$null
    $joined = ($raw | Out-String)
    if ($joined -match 'STORE=(store_[A-Za-z0-9]+)') {
      $candidate = Normalize-StoreId $Matches[1]
      if (Test-StoreIdFormat $candidate) {
        $storeId = $candidate
        $storeSource = "vercel-preview-config"
      }
    }
  } catch { }
}

if (-not $storeId) {
  Write-Host "PREVIEW_BLOB_STORE_ID 가 없습니다. store_... 를 입력하세요." -ForegroundColor Yellow
  $storeId = Normalize-StoreId (Read-Host "PREVIEW_BLOB_STORE_ID")
  $storeSource = "prompt"
}

if (-not (Test-StoreIdFormat $storeId)) {
  Write-Host "Store ID 형식 오류. API 호출 없이 중단합니다." -ForegroundColor Red
  Clear-DiagClipboard
  Clear-DiagSecrets
  exit 1
}

Write-Host ("Store ID 준비됨 (source={0}, prefix={1}...)." -f $storeSource, $storeId.Substring(0, [Math]::Min(12, $storeId.Length))) -ForegroundColor DarkGray

# --- Token ---
$tokenPlain = $null
if ($TokenSource -eq "clipboard") {
  $tokenPlain = Read-TokenFromClipboard
} else {
  $tokenPlain = Read-TokenSecureFallback
}

$ready = Assert-TokenReady -Token $tokenPlain -StoreId $storeId
if (-not $ready.ok) {
  Write-Host "토큰 검증 실패 — Blob API 호출 전에 중단합니다." -ForegroundColor Red
  Write-Host ("reason={0}" -f $ready.reason) -ForegroundColor Red
  if ($ready.diag) {
    Write-Host ("tokenMeta length={0} hasPrefix={1} placeholder={2} looksLikeEnv={3}" -f `
      $ready.diag.length, $ready.diag.hasVercelBlobRwPrefix, $ready.diag.isPlaceholder, $ready.diag.looksLikeEnvAssignment) -ForegroundColor DarkGray
  }
  if ($ready.reason -eq "token_store_mismatch") {
    Write-Host ("storeIdPrefix={0}... tokenStorePrefix={1}... (Preview 쌍인지 확인)" -f $ready.storeIdPrefix, $ready.tokenStorePrefix) -ForegroundColor DarkGray
  }
  $tokenPlain = $null
  Clear-DiagClipboard
  Clear-DiagSecrets
  Write-TokenGuide
  exit 1
}

Write-Host ("토큰 검증 OK (length={0}, store matched). 원문 미표시." -f $ready.diag.length) -ForegroundColor DarkGray

# --- inject & run ---
Clear-DiagSecrets
$env:VERCEL_ENV = "preview"
$env:PREVIEW_BLOB_STORE_ID = $storeId
$env:PREVIEW_BLOB_READ_WRITE_TOKEN = $tokenPlain
$tokenPlain = $null

Write-Host ""
Write-Host "진단 실행 중..." -ForegroundColor Cyan
$exitCode = 0
try {
  node .\scripts\diag-preview-etag-roundtrip.mjs
  $exitCode = $LASTEXITCODE
}
finally {
  Clear-DiagSecrets
  Clear-DiagClipboard
  Remove-Item Env:VERCEL_ENV -ErrorAction SilentlyContinue
  Remove-Item Env:PREVIEW_BLOB_READ_WRITE_TOKEN -ErrorAction SilentlyContinue
  if ($storeSource -ne "env:PREVIEW_BLOB_STORE_ID") {
    Remove-Item Env:PREVIEW_BLOB_STORE_ID -ErrorAction SilentlyContinue
  }
  Write-Host ""
  Write-Host "프로세스 토큰 환경변수와 클립보드를 정리했습니다." -ForegroundColor DarkGray
}

if ($exitCode -eq 0) {
  Write-Host "진단 성공 (exit 0)." -ForegroundColor Green
} else {
  Write-Host "진단 실패 또는 불완전 (exit $exitCode)." -ForegroundColor Red
  Write-TokenGuide
}

exit $exitCode
