# 物化实验室 —— 生成 OTA 更新产物：apk\NB-Lab.apk + update.json
# 用法： pwsh -File tools\make-update.ps1 [-Note "本次更新说明"]
# 先跑 app\android\build.ps1 出 APK；本脚本只搬运与写清单，不改版本号。
# 清单默认指向 AtomGit（国内主源），urlFallback 指向 GitHub raw（海外/备用）。

param([string]$Note = '')

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Resolve-Path (Join-Path $here '..')

$apkSrc = Join-Path $root 'release\NB-Lab.apk'
if (-not (Test-Path $apkSrc)) { throw "找不到 $apkSrc，请先跑 app\android\build.ps1" }

$vcFile = Join-Path $root 'app\android\versionCode.txt'
$vnFile = Join-Path $root 'app\android\versionName.txt'
$vc = (Get-Content $vcFile -Raw).Trim()
$vn = (Get-Content $vnFile -Raw).Trim()

$dir = Join-Path $root 'apk'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$dst = Join-Path $dir 'NB-Lab.apk'
Copy-Item -LiteralPath $apkSrc -Destination $dst -Force
$size = (Get-Item -LiteralPath $dst).Length
$sha = (Get-FileHash -LiteralPath $dst -Algorithm SHA256).Hash.ToLowerInvariant()

$base = 'https://atomgit.com/api/v5/repos/oYiFei123456/nb-lab/raw'
$note = if ($Note) { $Note } else { "物化实验室 v$vn（versionCode $vc）：化学/物理电学/力学/光热四科实验台，修 bug 与小优化。" }

$obj = [ordered]@{
    versionCode = [int64]$vc
    versionName = $vn
    url         = "$base/apk/NB-Lab.apk?ref=main"
    urlFallback = 'https://raw.githubusercontent.com/yyefree/nb-lab/main/apk/NB-Lab.apk'
    size        = [int64]$size
    sha256      = $sha
    note        = $note
    channel     = 'atomgit'
    published   = (Get-Date -Format 'yyyy-MM-dd HH:mm')
}
$json = ($obj | ConvertTo-Json -Depth 3)
$out = Join-Path $root 'update.json'
[IO.File]::WriteAllText($out, $json, (New-Object System.Text.UTF8Encoding($false)))

Write-Host "APK   : $dst ($size bytes)"
Write-Host "清单  : $out"
Write-Host $json
