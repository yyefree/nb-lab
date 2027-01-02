#!/usr/bin/env python
# hdc-ui.py — 鸿蒙模拟器 UI 自动化小工具（2027-01-02，上架截图用）
# 用法：
#   python tools/hdc-ui.py dump                 # 打印当前界面所有带文字的节点与 bounds
#   python tools/hdc-ui.py click <文字>          # 按文字点真实 bounds 中心
#   python tools/hdc-ui.py tap <x> <y>
#   python tools/hdc-ui.py shot <文件名.jpeg>    # 截图并拉回 shots/
# 说明：顶点坐标来自 uitest dumpLayout，不靠截图目测（顶栏按钮文字只有 13px 高）。
import json
import subprocess
import sys
import time
from pathlib import Path

HDC = r"C:\Program Files\Huawei\DevEco Studio\sdk\default\openharmony\toolchains\hdc.exe"
TARGET = "127.0.0.1:5557"
ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "shots"


def hdc(*args, timeout=120):
    p = subprocess.run([HDC, "-t", TARGET, *args], capture_output=True, text=True,
                       encoding="utf-8", errors="replace", timeout=timeout)
    return (p.stdout or "") + (p.stderr or "")


def dump():
    hdc("shell", "uitest dumpLayout -p /data/local/tmp/ui.json")
    hdc("file", "recv", "/data/local/tmp/ui.json", str(ROOT / "shots" / "_ui.json"))
    return json.loads((ROOT / "shots" / "_ui.json").read_text(encoding="utf-8", errors="replace"))


def walk(node, out):
    if isinstance(node, dict):
        txt = node.get("attributes", {}).get("text") or node.get("text")
        if txt:
            out.append((txt, node.get("attributes", {}).get("bounds") or node.get("bounds")))
        for v in node.values():
            walk(v, out)
    elif isinstance(node, list):
        for v in node:
            walk(v, out)


def center(bounds):
    if isinstance(bounds, str):
        parts = bounds.replace("][", ",").strip("[]").split(",")
        nums = [int(float(x)) for x in parts if x.strip()]
    else:
        nums = list(bounds)
    x1, y1, x2, y2 = nums[:4]
    return (x1 + x2) // 2, (y1 + y2) // 2


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "dump"
    if cmd == "dump":
        nodes = []
        walk(dump(), nodes)
        for t, b in nodes:
            print(f"{t[:28]!r:34s} {b}")
    elif cmd == "click":
        want = sys.argv[2]
        nodes = []
        walk(dump(), nodes)
        hits = [(t, b) for t, b in nodes if t.strip() == want.strip()]
        if not hits:
            hits = [(t, b) for t, b in nodes if want in t]
        if not hits:
            print("未找到：" + want)
            return 1
        x, y = center(hits[0][1])
        print(f"click {hits[0][0]!r} @ {x},{y}")
        hdc("shell", f"uitest uiInput click {x} {y}")
        time.sleep(1.2)
        return 0
    elif cmd == "tap":
        x, y = sys.argv[2], sys.argv[3]
        print(hdc("shell", f"uitest uiInput click {x} {y}"))
        time.sleep(1.2)
    elif cmd == "shot":
        name = sys.argv[2] if len(sys.argv) > 2 else "shot.jpeg"
        SHOTS.mkdir(exist_ok=True)
        hdc("shell", f"snapshot_display -f /data/local/tmp/{name}")
        print(hdc("file", "recv", f"/data/local/tmp/{name}", str(SHOTS / name)))
    else:
        print("未知命令：" + cmd)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
