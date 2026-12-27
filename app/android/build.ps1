# 物化实验室 —— Android APK 一键构建（免 Gradle，直接用 build-tools）
# 用法： powershell -ExecutionPolicy Bypass -File app\android\build.ps1
# 依赖目录（可用环境变量覆盖）：
#   $env:NB_TOOLS = 工具链根目录，默认 ..\..\.build
#   其中需要 jdk\  (JDK 17)  bt\ (build-tools 34.0.0)  plat\ (android-35，含 android.jar)

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Resolve-Path (Join-Path $here '..\..')
$tools = if ($env:NB_TOOLS) { $env:NB_TOOLS } else { Join-Path (Resolve-Path (Join-Path $root '..')) '.build' }

$jdk  = Join-Path $tools 'jdk'
$bt   = Join-Path $tools 'bt'
$plat = Join-Path $tools 'plat'

foreach ($p in @($jdk, $bt, $plat)) { if (-not (Test-Path $p)) { throw "缺少工具链目录：$p" } }

$env:JAVA_HOME = $jdk
$env:PATH = (Join-Path $jdk 'bin') + ';' + $env:PATH
$androidJar = Join-Path $plat 'android.jar'
$out = Join-Path $here 'out'
$pub = Join-Path $root 'release'
New-Item -ItemType Directory -Force -Path $out, $pub | Out-Null
Get-ChildItem $out -Recurse -Force -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force

# ---- 0. 版本号：跟随 package.json，Android 版本号用「日期型」保证跨批次单调递增 ----
# versionCode = YYYYMMDD * 100 + 当日序号（同一天多次出包序号 +1，最多 99），
#   好处：永远比历史上的小整数 versionCode 大，不会再出现「已存在更高版本，无法打开」；
# versionName = 主版本.次版本，每次出包自动次版本 +1（4.4 → 4.5 …）。
$pkg = [IO.File]::ReadAllText((Join-Path $root 'package.json'), [Text.Encoding]::UTF8) | ConvertFrom-Json
$webVer = $pkg.version                       # 2026.1227.074959
$stamp = Join-Path $here 'versionStamp.txt'  # 记录 "yyyyMMdd:seq"
$today = Get-Date -Format 'yyyyMMdd'
$seq = 0
if (Test-Path $stamp) {
  $parts = ((Get-Content $stamp -Raw).Trim() -split ':')
  if ($parts.Count -eq 2 -and $parts[0] -eq $today) { $seq = [int]$parts[1] }
}
$seq += 1
if ($seq -gt 99) { throw "当天构建次数超过 99，请清理 $stamp 或改用更大进制" }
"$today`:$seq" | Set-Content $stamp -NoNewline
$verCode = [int64]$today * 100 + $seq
# 兼容旧脚本：把当前值同步写回 versionCode.txt 作为参考（不再作为自增来源）
$verCode | Set-Content (Join-Path $here 'versionCode.txt') -NoNewline
$verNameFile = Join-Path $here 'versionName.txt'
$verName = if (Test-Path $verNameFile) { (Get-Content $verNameFile -Raw).Trim() } else { '1.0' }
$vp = $verName -split '\.'
$newMinor = if ($vp.Count -ge 2) { [int]$vp[1] + 1 } else { 1 }
$verName = "$($vp[0]).$newMinor"
$verName | Set-Content $verNameFile -NoNewline

# ---- 1. 同步网页本体到 assets ----
$assets = Join-Path $here 'assets\www'
New-Item -ItemType Directory -Force -Path $assets | Out-Null
$distHtml = (Get-ChildItem (Join-Path $root 'dist') -Filter *.html |
             Sort-Object LastWriteTime -Descending | Select-Object -First 1)
if (-not $distHtml) { throw "dist 目录里没有 html，请先跑 node tools/build.mjs" }
Copy-Item $distHtml.FullName (Join-Path $assets 'index.html') -Force
$env:NB_DIST_HTML = $distHtml.FullName

# harmony rawfile sync
$rawDir = Join-Path $root 'app\harmony\entry\src\main\resources\rawfile'
New-Item -ItemType Directory -Force -Path $rawDir | Out-Null
Copy-Item $distHtml.FullName (Join-Path $rawDir 'nblab.html') -Force

# ---- 2. 编译 Java（走 @argfile，绕开 PowerShell 5.1 的原生参数传递坑） ----
$classes = Join-Path $out 'classes'
New-Item -ItemType Directory -Force -Path $classes | Out-Null
$srcs = Get-ChildItem (Join-Path $here 'src') -Recurse -Filter *.java | ForEach-Object { $_.FullName }
$argFile = Join-Path $out 'javac.args'
$fw = { param($p) '"' + ($p -replace '\\', '/') + '"' }
$lines = @('-encoding', 'UTF-8', '-nowarn', '-source', '11', '-target', '11',
           '-classpath', (& $fw $androidJar), '-d', (& $fw $classes))
$srcs | ForEach-Object { $lines += (& $fw $_) }
[IO.File]::WriteAllLines($argFile, $lines, (New-Object Text.UTF8Encoding $false))
& javac ("@" + $argFile)
if ($LASTEXITCODE -ne 0) { throw 'javac 失败' }

# ---- 3. dex ----
$dexDir = Join-Path $out 'dex'
New-Item -ItemType Directory -Force -Path $dexDir | Out-Null
$cls = Get-ChildItem $classes -Recurse -Filter *.class | ForEach-Object { $_.FullName }
$dexArg = Join-Path $out 'd8.args'
# PowerShell 5.1 把数组元素按 ':' 拆开传给原生程序，这里统一走 cmd /c 拼单行命令行
$q = { param($p) '"' + $p + '"' }
$d8cmd = (& $q (Join-Path $bt 'd8.bat')) + ' --release --lib ' + (& $q $androidJar) +
         ' --min-api 24 --output ' + (& $q $dexDir) + ' ' + (($cls | ForEach-Object { & $q $_ }) -join ' ')
& cmd.exe /c $d8cmd
if ($LASTEXITCODE -ne 0) { throw 'd8 失败' }

# ---- 4. 编译资源 + aapt2 链接（资源只有启动图标，网页本体走 assets） ----
$resZip = Join-Path $out 'res.zip'
& cmd.exe /c ((& $q (Join-Path $bt 'aapt2.exe')) + ' compile --dir ' + (& $q (Join-Path $here 'res')) + ' -o ' + (& $q $resZip))
if ($LASTEXITCODE -ne 0) { throw 'aapt2 compile 失败' }

$base = Join-Path $out 'base.apk'
$a2cmd = (& $q (Join-Path $bt 'aapt2.exe')) + ' link -o ' + (& $q $base) + ' -I ' + (& $q $androidJar) +
    ' --manifest ' + (& $q (Join-Path $here 'AndroidManifest.xml')) +
    ' --min-sdk-version 24 --target-sdk-version 35 --version-code ' + $verCode +
    ' --version-name ' + (& $q $verName) + ' --auto-add-overlay ' + (& $q $resZip)
& cmd.exe /c $a2cmd
if ($LASTEXITCODE -ne 0) { throw 'aapt2 link 失败' }

# ---- 5. 手工塞 assets + classes.dex ----
# 注意：aapt2 的 -A 在 Windows 上会把条目写成 assets\www\index.html（反斜杠），
# 安卓按 '/' 查找资源，会直接报「网页无法打开」。所以 assets 由我们自己写全正斜杠。
Add-Type -AssemblyName System.IO.Compression.FileSystem
$dex = Join-Path $dexDir 'classes.dex'
$assetsRoot = Join-Path $here 'assets'
$zip = [System.IO.Compression.ZipFile]::Open($base, 'Update')
try {
  $old = $zip.GetEntry('classes.dex'); if ($old) { $old.Delete() }
  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $dex, 'classes.dex', 'Optimal') | Out-Null
  Get-ChildItem $assetsRoot -Recurse -File | ForEach-Object {
    $rel = $_.FullName.Substring($assetsRoot.Length + 1) -replace '\\', '/'
    $name = 'assets/' + $rel
    $e = $zip.GetEntry($name); if ($e) { $e.Delete() }
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $name, 'Optimal') | Out-Null
  }
} finally { $zip.Dispose() }

# 自检：任何反斜杠条目都是致命的
$chk = [System.IO.Compression.ZipFile]::OpenRead($base)
$bad = $chk.Entries | Where-Object { $_.FullName -like '*\*' } | ForEach-Object { $_.FullName }
$hasHtml = $chk.Entries | Where-Object { $_.FullName -eq 'assets/www/index.html' }
$chk.Dispose()
if ($bad) { throw ("APK 内存在反斜杠条目: " + ($bad -join ', ')) }
if (-not $hasHtml) { throw 'APK 内缺少 assets/www/index.html' }

# ---- 6. 对齐 + 签名（调试证书，本地安装即可） ----
$aligned = Join-Path $out 'aligned.apk'
& cmd.exe /c ((& $q (Join-Path $bt 'zipalign.exe')) + ' -f -p 4 ' + (& $q $base) + ' ' + (& $q $aligned))
if ($LASTEXITCODE -ne 0) { throw 'zipalign 失败' }

$ks = Join-Path $here 'nb-debug.keystore'
if (-not (Test-Path $ks)) {
  & cmd.exe /c ((& $q (Join-Path $jdk 'bin\keytool.exe')) + ' -genkeypair -keystore ' + (& $q $ks) +
      ' -storepass android -keypass android -alias nblab -keyalg RSA -keysize 2048 -validity 10950' +
      ' -dname "CN=NB Lab, O=NB, C=CN"') | Out-Null
}

# 签名走临时 .cmd 批处理：PowerShell 5.1 直接往 cmd /c 传拼接串会丢引号
$apkAscii = Join-Path $out 'NB-Lab.apk'
$bat = Join-Path $out 'sign.cmd'
$batLines = @(
  '@echo off',
  ((& $q (Join-Path $bt 'apksigner.bat')) + ' sign --ks ' + (& $q $ks) +
    ' --ks-pass pass:android --key-pass pass:android --min-sdk-version 24' +
    ' --v1-signing-enabled true --v2-signing-enabled true --out ' + (& $q $apkAscii) + ' ' + (& $q $aligned)),
  'exit /b %ERRORLEVEL%'
)
[IO.File]::WriteAllLines($bat, $batLines, [Text.Encoding]::Default)
& cmd.exe /c $bat
if ($LASTEXITCODE -ne 0) { throw 'apksigner 失败' }
& cmd.exe /c ((& $q (Join-Path $bt 'apksigner.bat')) + ' verify --print-certs ' + (& $q $apkAscii)) | Select-Object -First 3

$apk = Join-Path $pub 'NB-Lab.apk'
Copy-Item $apkAscii $apk -Force

$size = [math]::Round((Get-Item $apk).Length / 1MB, 2)
Write-Host ""
Write-Host "APK 已生成： $apk" -ForegroundColor Green
Write-Host ("  版本 versionCode={0}  versionName={1}  大小 {2} MB" -f $verCode, $verName, $size)
