# tools/mumu-portrait.ps1 — 把 MuMu 切到竖屏（或横屏）再跑 nb-lab APK，用来做真机方向实测
#
# 为什么需要它：APP 本身是 android:screenOrientation="unspecified"（跟随设备），
# 但 MuMu 的「虚拟显示」是自己在设置里定死的（resolution_width.custom / resolution_height.custom），
# 手机设置里的 user_rotation 对模拟器无效 —— 之前在 MuMu 里怎么做都只能测横屏，就是这个原因。
#
# 用法：
#   pwsh -File tools/mumu-portrait.ps1                 # 切竖屏 1000x1600，装包、启动、截图
#   pwsh -File tools/mumu-portrait.ps1 -Landscape      # 切回横屏 1600x1000
#   pwsh -File tools/mumu-portrait.ps1 -NoInstall      # 只切方向 + 启动 + 截图（不重装）
#   pwsh -File tools/mumu-portrait.ps1 -W 1080 -H 1920 # 自定义竖屏尺寸
#
# 产出：shots/mumu-<portrait|landscape>.png
param(
  [switch]$Landscape,
  [switch]$NoInstall,
  [int]$W = 1000,
  [int]$H = 1600,
  [string]$MuMuRoot = 'G:\MuMu\shell',
  [string]$Device = '127.0.0.1:16384'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent $PSCommandPath)
$mm = Join-Path $MuMuRoot 'MuMuManager.exe'
$adb = Join-Path $MuMuRoot 'adb.exe'
foreach ($p in @($mm, $adb)) { if (-not (Test-Path $p)) { throw "找不到 $p（用 -MuMuRoot 指定 MuMu\shell 目录）" } }

if ($Landscape) { $W, $H = $H, $W }
$tag = if ($W -lt $H) { 'portrait' } else { 'landscape' }
Write-Host "目标：$tag ${W}x${H}"

# ① 看现在的虚拟显示尺寸，和目标一致就不重启（少等 40 秒）
$cur = & $mm setting -v 0 -k resolution_width.custom -k resolution_height.custom | Out-String
$needRestart = -not (($cur -match [regex]::Escape("`"resolution_width.custom`": `"$W") ) -and ($cur -match [regex]::Escape("`"resolution_height.custom`": `"$H")))
if ($needRestart) {
  Write-Host '设置 MuMu 虚拟显示尺寸…'
  & $mm setting -v 0 -k resolution_width.custom -val $W -k resolution_height.custom -val $H | Out-Null
  Write-Host '重启模拟器…'
  & $mm control -v 0 restart | Out-Null
  Start-Sleep -Seconds 20
} else {
  Write-Host '尺寸已经是目标值，跳过重启'
}

# ② 等 adb 与系统启动完成
& $adb connect $Device 2>&1 | Out-Null
for ($i = 0; $i -lt 36; $i++) {
  $b = (& $adb -s $Device shell getprop sys.boot_completed 2>$null)
  if ("$b".Trim() -eq '1') { break }
  Start-Sleep -Seconds 5
}
if ("$b".Trim() -ne '1') { throw '模拟器 3 分钟内没起来，手动看一眼 MuMu 窗口' }

# ③ 校验真的落到目标方向（MuMu 重启后偶尔还沿用旧显示）
$size = (& $adb -s $Device shell wm size) -join ''
$rotLine = (& $adb -s $Device shell dumpsys window | Select-String -Pattern 'mRotation=' | Select-Object -First 1)
$rot = '?'
if ($rotLine) { $rot = [regex]::Match($rotLine.Line, 'mRotation=ROTATION_(\d+)').Groups[0].Value }
Write-Host "$size / $rot"
$isPortrait = $rot -match 'ROTATION_(0|180)$'
if (($tag -eq 'portrait') -ne $isPortrait) {
  throw "方向没生效（期望 $tag，实际 $rot）。请手动在 MuMu 设置里把分辨率改成 ${W}x${H} 后重跑"
}

# ④ 装包 → 启动 → 截图
if (-not $NoInstall) {
  & $adb -s $Device install -r (Join-Path $root 'apk\NB-Lab.apk') | Select-Object -Last 1
}
& $adb -s $Device shell am force-stop com.nblab.lab | Out-Null
& $adb -s $Device shell am start -n com.nblab.lab/.MainActivity | Out-Null
Start-Sleep -Seconds 8
$shotDir = Join-Path $root 'shots'
New-Item -ItemType Directory -Force -Path $shotDir | Out-Null
$out = Join-Path $shotDir "mumu-$tag.png"
& $adb -s $Device shell screencap -p /sdcard/mumu-$tag.png | Out-Null
& $adb -s $Device pull /sdcard/mumu-$tag.png $out | Select-Object -Last 1
Write-Host "截图：$out"
