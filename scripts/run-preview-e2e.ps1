# Preview E2E 안전 실행기 — 비밀번호를 화면에 메아리치지 않음
# 사용: powershell -ExecutionPolicy Bypass -File scripts/run-preview-e2e.ps1
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)

Write-Host "Target Preview: https://dalbit-sajugwan-ma6us3ns2-masam3365-3236.vercel.app"
Write-Host "Enter Preview ADMIN password (input hidden). Production ADMIN_PASSWORD is NOT used."
$secure = Read-Host -AsSecureString "PREVIEW_ADMIN_PASSWORD"
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $env:PREVIEW_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) | Out-Null
}

if (-not $env:PREVIEW_ADMIN_PASSWORD) {
  Write-Host "Password empty. Abort."
  exit 2
}

try {
  node scripts/e2e-preview-orders-reviews.mjs
  $code = $LASTEXITCODE
} finally {
  Remove-Item Env:\PREVIEW_ADMIN_PASSWORD -ErrorAction SilentlyContinue
  Write-Host "Cleared PREVIEW_ADMIN_PASSWORD from this session."
}

exit $code
