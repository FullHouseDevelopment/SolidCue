$root = Split-Path $PSScriptRoot -Parent
$assets = Join-Path $root "android\app\src\main\assets"
if (Test-Path $assets) {
  Remove-Item $assets -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $assets | Out-Null
Copy-Item (Join-Path $root "index.html") $assets -Force
Copy-Item (Join-Path $root "sw.js") $assets -Force
Copy-Item (Join-Path $root "manifest.webmanifest") $assets -Force
Copy-Item (Join-Path $root "css") (Join-Path $assets "css") -Recurse -Force
Copy-Item (Join-Path $root "js") (Join-Path $assets "js") -Recurse -Force
$iconSrc = Join-Path $root "store\icons"
$iconWeb = Join-Path $root "icons"
New-Item -ItemType Directory -Force -Path $iconWeb | Out-Null
Copy-Item (Join-Path $iconSrc "*") $iconWeb -Recurse -Force
$iconAssets = Join-Path $assets "icons"
New-Item -ItemType Directory -Force -Path $iconAssets | Out-Null
Copy-Item (Join-Path $iconSrc "*") $iconAssets -Recurse -Force
Copy-Item (Join-Path $root "fonts") (Join-Path $assets "fonts") -Recurse -Force
Write-Output "Android assets updated"
