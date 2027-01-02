#!/usr/bin/env python
# make-store-assets.py — 生成华为应用市场（AppGallery）上架素材包
# 规范来源（2026-12 版 AGC 文档）：
#   图标     216×216 或 1024×1024，PNG ≤3MB，正方形
#   手机截图  竖屏 1080×1920（9:16），3–10 张，PNG/JPG ≤5MB
#   平板截图  横屏 1920×1280（3:2），3–10 张，PNG/JPG ≤5MB
# 说明：源图是模拟器实拍（手机 1280×2832、平板 2880×1920），这里只做尺寸规范化，
#       不裁掉内容主体，手机图纵向按「去掉状态栏、保留顶栏」对齐。
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "shots"
OUT = ROOT / "release" / "上架素材"

PHONE = [
    ("pstore-11.jpeg", "01-化学实验室-试管与药品库"),
    ("pstore-p1.jpeg", "02-物理电学-串联电路与仪表读数"),
    ("pstore-o1.jpeg", "03-光热实验-光的反射"),
    ("pstore-04.jpeg", "04-实验资料-相对原子质量"),
]
TABLET = [
    ("harmony-phy.png", "01-物理电学-串联电路与电表读数"),
    ("harmony-opt.png", "02-光热实验-光的反射"),
    ("harmony-pad2-09-vessel.jpeg", "03-化学实验室-器材库"),
    ("harmony-console3.png", "04-文件控制台-精品实验资源"),
]
ICON_SRC = ROOT / "app" / "harmony" / "AppScope" / "resources" / "base" / "media" / "app_icon.png"


def fit(im, tw, th, top_bias=0.0):
    """等比缩放到铺满目标框后居中裁切；top_bias>0 时裁切窗口上移（保留顶部内容）。"""
    sw, sh = im.size
    scale = max(tw / sw, th / sh)
    nw, nh = round(sw * scale), round(sh * scale)
    im = im.resize((nw, nh), Image.LANCZOS)
    dx = (nw - tw) // 2
    dy = int((nh - th) * (0.5 - top_bias))
    dy = max(0, min(nh - th, dy))
    return im.crop((dx, dy, dx + tw, dy + th))


def main():
    (OUT / "图标").mkdir(parents=True, exist_ok=True)
    (OUT / "手机截图").mkdir(parents=True, exist_ok=True)
    (OUT / "平板截图").mkdir(parents=True, exist_ok=True)

    icon = Image.open(ICON_SRC).convert("RGB")
    w, h = icon.size
    side = min(w, h)
    icon = icon.crop(((w - side) // 2, (h - side) // 2, (w - side) // 2 + side, (h - side) // 2 + side))
    icon.resize((216, 216), Image.LANCZOS).save(OUT / "图标" / "app_icon_216.png", optimize=True)
    icon.resize((1024, 1024), Image.LANCZOS).save(OUT / "图标" / "app_icon_1024.png", optimize=True)
    print(f"图标源 {w}x{h} → app_icon_216.png / app_icon_1024.png")

    for name, label in PHONE:
        p = SHOTS / name
        if not p.exists():
            print("  ! 缺图 " + name)
            continue
        im = Image.open(p).convert("RGB")
        out = fit(im, 1080, 1920, top_bias=0.18)
        f = OUT / "手机截图" / f"{label}.jpg"
        out.save(f, quality=92, optimize=True)
        print(f"手机 {name} {im.size} → {out.size} {f.stat().st_size // 1024}KB")

    for name, label in TABLET:
        p = SHOTS / name
        if not p.exists():
            print("  ! 缺图 " + name)
            continue
        im = Image.open(p).convert("RGB")
        out = fit(im, 1920, 1280)
        f = OUT / "平板截图" / f"{label}.jpg"
        out.save(f, quality=92, optimize=True)
        print(f"平板 {name} {im.size} → {out.size} {f.stat().st_size // 1024}KB")

    total = sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file())
    print(f"\n素材包：{OUT}（合计 {total / 1024:.0f} KB）")


if __name__ == "__main__":
    main()
