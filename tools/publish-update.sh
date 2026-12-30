#!/usr/bin/env bash
# 物化实验室 —— 在云主机上发布 OTA 清单并双推（GitHub 主库 + AtomGit 镜像）
# 用法：
#   1) 把新 APK 放到 apk/NB-Lab.apk（可从 release/NB-Lab.apk 拷过来）
#   2) ./tools/publish-update.sh "本次更新说明"
# 清单 update.json 始终指向 AtomGit 主源，urlFallback 指向 GitHub raw。
set -euo pipefail
cd "$(dirname "$0")/.."

APK=apk/NB-Lab.apk
[ -f "$APK" ] || { echo "缺少 $APK，先把 APK 放到该路径"; exit 1; }
VC=$(tr -d '[:space:]' < app/android/versionCode.txt)
VN=$(tr -d '[:space:]' < app/android/versionName.txt)
SIZE=$(stat -c%s "$APK")
NOTE="${1:-物化实验室 v$VN（versionCode $VC）}"

python3 - "$VC" "$VN" "$SIZE" "$NOTE" <<'PY'
import json, sys, datetime
vc, vn, size, note = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
base = "https://atomgit.com/api/v5/repos/oYiFei123456/nb-lab/raw"
obj = {
    "versionCode": int(vc),
    "versionName": vn,
    "url": f"{base}/apk/NB-Lab.apk?ref=main",
    "urlFallback": "https://raw.githubusercontent.com/yyefree/nb-lab/main/apk/NB-Lab.apk",
    "size": size,
    "note": note,
    "channel": "atomgit",
    "published": datetime.datetime.now().strftime("%Y-%m-%d %H:%M"),
}
with open("update.json", "w", encoding="utf-8") as f:
    json.dump(obj, f, ensure_ascii=False, indent=2)
print(json.dumps(obj, ensure_ascii=False, indent=2))
PY

git add apk/NB-Lab.apk update.json
git -c user.name=yyefree -c user.email=yyefree@users.noreply.github.com \
    commit -m "OTA: v$VN (vc$VC) 发布 apk/ 与 update.json" || echo "（无新改动）"
BRANCH="${BRANCH:-main}"
git push origin "$BRANCH"
git push atom "$BRANCH" || echo "! AtomGit 推送失败（检查 ssh 密钥）"
echo "--- 两侧 HEAD ---"
git ls-remote --heads origin "$BRANCH" | awk '{print "github  "$1}'
git ls-remote --heads atom "$BRANCH" | awk '{print "atomgit "$1}'
