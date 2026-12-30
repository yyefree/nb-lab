# 物化实验室 · 应用图标生成（一次性工具）
# 用法： powershell -ExecutionPolicy Bypass -File tools\make-icons.ps1
# 依赖： pwsh 7 + System.Drawing.Common（Windows 自带）
# 输入： %TEMP%\nbicon\icon_src.png（1024+ 主图标，含深蓝渐变底）
# 输出： app\android\res\mipmap-*\ic_launcher(.round).png、ic_launcher_foreground.png
#       app\android\res\mipmap-anydpi-v26\ic_launcher(.round).xml、res\drawable\ic_launcher_bg.xml
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing.Common
$drawDir = Split-Path ([System.Drawing.Bitmap].Assembly.Location)
$refs = @([System.Drawing.Bitmap].Assembly.Location, [System.Drawing.Rectangle].Assembly.Location)
# pwsh 7 的 GDI+ 实现被拆到独立程序集，编译内联 C# 时必须一并引用
$refs += (Get-ChildItem $drawDir -Filter 'System.Private.Windows*.dll' -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })
$refs += (Get-ChildItem $drawDir -Filter 'System.Drawing.Primitives.dll' -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })

$code = @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;

public static class IconTool {
  static void Save(Bitmap b, string p) { b.Save(p, ImageFormat.Png); }

  public static void CutBg(string srcPath, string dstPath) {
    using (var src = new Bitmap(srcPath)) {
      int w = src.Width, h = src.Height;
      using (var dst = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
        var r = new Rectangle(0, 0, w, h);
        var d = src.LockBits(r, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        var o = dst.LockBits(r, ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
        int len = d.Stride * h;
        byte[] buf = new byte[len];
        Marshal.Copy(d.Scan0, buf, 0, len);
        for (int i = 0; i < len; i += 4) {
          int b = buf[i], g = buf[i+1], rr = buf[i+2];
          // 深蓝渐变底统一判为背景（蓝压过红/绿，或暗部蓝调）；白线、青绿液体不满足
          int dom = b - Math.Max(rr, g);
          bool bg = (dom > 12) || (b < 90 && rr < 60);
          buf[i+3] = (byte)(bg ? 0 : 255);
        }
        Marshal.Copy(buf, 0, o.Scan0, len);
        src.UnlockBits(d); dst.UnlockBits(o);
        Save(dst, dstPath);
      }
    }
  }

  public static void Resize(string srcPath, string dstPath, int size) {
    using (var src = new Bitmap(srcPath))
    using (var dst = new Bitmap(size, size, PixelFormat.Format32bppArgb)) {
      using (var g = Graphics.FromImage(dst)) {
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.Clear(Color.Transparent);
        g.DrawImage(src, new Rectangle(0, 0, size, size));
      }
      Save(dst, dstPath);
    }
  }

  public static void PadForeground(string srcPath, string dstPath, int size, double ratio) {
    using (var src = new Bitmap(srcPath))
    using (var dst = new Bitmap(size, size, PixelFormat.Format32bppArgb)) {
      using (var g = Graphics.FromImage(dst)) {
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.Clear(Color.Transparent);
        int inner = (int)(size * ratio), off = (size - inner) / 2;
        g.DrawImage(src, new Rectangle(off, off, inner, inner));
      }
      Save(dst, dstPath);
    }
  }

  public static void RoundRect(string srcPath, string dstPath, double radiusRatio) {
    using (var src = new Bitmap(srcPath))
    using (var dst = new Bitmap(src.Width, src.Height, PixelFormat.Format32bppArgb)) {
      int w = src.Width, h = src.Height, d2 = (int)(w * radiusRatio) * 2;
      using (var path = new GraphicsPath()) {
        path.AddArc(0, 0, d2, d2, 180, 90);
        path.AddArc(w - d2, 0, d2, d2, 270, 90);
        path.AddArc(w - d2, h - d2, d2, d2, 0, 90);
        path.AddArc(0, h - d2, d2, d2, 90, 90);
        path.CloseFigure();
        using (var g = Graphics.FromImage(dst)) {
          g.SmoothingMode = SmoothingMode.AntiAlias;
          g.InterpolationMode = InterpolationMode.HighQualityBicubic;
          g.Clear(Color.Transparent);
          g.SetClip(path);
          g.DrawImage(src, new Rectangle(0, 0, w, h));
        }
      }
      Save(dst, dstPath);
    }
  }

  public static void Circle(string srcPath, string dstPath) {
    using (var src = new Bitmap(srcPath))
    using (var dst = new Bitmap(src.Width, src.Height, PixelFormat.Format32bppArgb)) {
      int w = src.Width, h = src.Height;
      using (var path = new GraphicsPath()) {
        path.AddEllipse(0, 0, w, h);
        using (var g = Graphics.FromImage(dst)) {
          g.SmoothingMode = SmoothingMode.AntiAlias;
          g.InterpolationMode = InterpolationMode.HighQualityBicubic;
          g.Clear(Color.Transparent);
          g.SetClip(path);
          g.DrawImage(src, new Rectangle(0, 0, w, h));
        }
      }
      Save(dst, dstPath);
    }
  }
  public static void ComposePreview(string fgPath, string dstPath, int size, string c1, string c2) {
    using (var fg = new Bitmap(fgPath))
    using (var dst = new Bitmap(size, size, PixelFormat.Format32bppArgb))
    using (var g = Graphics.FromImage(dst)) {
      var col1 = ColorTranslator.FromHtml(c1);
      var col2 = ColorTranslator.FromHtml(c2);
      using (var br = new LinearGradientBrush(new Rectangle(0, 0, size, size), col1, col2, 45f)) {
        g.FillRectangle(br, 0, 0, size, size);
      }
      g.InterpolationMode = InterpolationMode.HighQualityBicubic;
      g.SmoothingMode = SmoothingMode.AntiAlias;
      g.DrawImage(fg, new Rectangle(0, 0, size, size));
      Save(dst, dstPath);
    }
  }
}
'@
Add-Type -TypeDefinition $code -ReferencedAssemblies $refs

$root = Resolve-Path (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) '..')
$res = Join-Path $root 'app\android\res'
$tmp = Join-Path $env:TEMP 'nbicon'
if (-not (Test-Path $tmp)) { New-Item -ItemType Directory -Force -Path $tmp | Out-Null }
$srcRepo = Join-Path $root 'app\android\icon\ic_launcher_source.png'   # 工程内源图（随仓库入库）
$src = if (Test-Path $srcRepo) { $srcRepo } else { Join-Path $tmp 'icon_src.png' }
$fgRaw = Join-Path $tmp 'fg_raw.png'
if (-not (Test-Path $src)) { throw "缺少源图：$src（1024 以上方形，含背景）" }

[IconTool]::CutBg($src, $fgRaw)

$legacy = [ordered]@{ 'mipmap-mdpi' = 48; 'mipmap-hdpi' = 72; 'mipmap-xhdpi' = 96; 'mipmap-xxhdpi' = 144; 'mipmap-xxxhdpi' = 192 }
$fgDpi = [ordered]@{ 'mipmap-mdpi' = 108; 'mipmap-hdpi' = 162; 'mipmap-xhdpi' = 216; 'mipmap-xxhdpi' = 324; 'mipmap-xxxhdpi' = 432 }

foreach ($k in $legacy.Keys) {
  $dir = Join-Path $res $k
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $size = $legacy[$k]
  $big = Join-Path $tmp "$k-full.png"
  $r4 = Join-Path $tmp "$k-round4x.png"
  $c4 = Join-Path $tmp "$k-circle4x.png"
  [IconTool]::Resize($src, $big, $size * 4)          # 先放大再切角，边缘更干净，最后缩回目标尺寸
  [IconTool]::RoundRect($big, $r4, 0.22)
  [IconTool]::Resize($r4, (Join-Path $dir 'ic_launcher.png'), $size)
  [IconTool]::Circle($big, $c4)
  [IconTool]::Resize($c4, (Join-Path $dir 'ic_launcher_round.png'), $size)
  Remove-Item $big, $r4, $c4 -Force

  $fgSize = $fgDpi[$k]
  [IconTool]::PadForeground($fgRaw, (Join-Path $dir 'ic_launcher_foreground.png'), $fgSize, 0.62)
}

# 自适应图标（Android 8+）：渐变底 + 透明前景
$v26 = Join-Path $res 'mipmap-anydpi-v26'
New-Item -ItemType Directory -Force -Path $v26 | Out-Null
$drawable = Join-Path $res 'drawable'
New-Item -ItemType Directory -Force -Path $drawable | Out-Null

$bgXml = @'
<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <gradient android:type="linear" android:angle="315"
        android:startColor="#0B1A2B" android:endColor="#1E63E8" />
</shape>
'@
Set-Content -LiteralPath (Join-Path $drawable 'ic_launcher_bg.xml') -Value $bgXml -Encoding UTF8

$adaptive = @'
<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_bg" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
'@
Set-Content -LiteralPath (Join-Path $v26 'ic_launcher.xml') -Value $adaptive -Encoding UTF8
Set-Content -LiteralPath (Join-Path $v26 'ic_launcher_round.xml') -Value $adaptive -Encoding UTF8

Get-ChildItem $res -Recurse -Include *.png,*.xml | Where-Object { $_.FullName -match 'mipmap|drawable' } |
  Select-Object @{n='file';e={$_.FullName.Substring($res.Length + 1)}}, Length | Format-Table -AutoSize

# 自适应图标预览（渐变底 + 62% 前景），方便肉眼确认合成效果
$prev = Join-Path $tmp 'preview_adaptive.png'
[IconTool]::ComposePreview((Join-Path $res 'mipmap-xxxhdpi\ic_launcher_foreground.png'), $prev, 1024, '#0B1A2B', '#1E63E8')
"预览： $prev"
