#!/usr/bin/env bash
# 双推脚本：GitHub(origin) + AtomGit 镜像(atom)
#
# 用法（在 Linux/云主机上跑，本机 Windows 没装 git）：
#   ATOMGIT_URL=https://atomgit.com/<账号>/nb-lab.git ./tools/push-mirror.sh
#   ATOMGIT_URL=... ATOMGIT_TOKEN=<访问令牌> ./tools/push-mirror.sh   # 令牌方式认证
#
# 说明：
#   - origin 不动，仍是 https://github.com/yyefree/nb-lab.git
#   - atom 只推当前分支（默认 main），不推 tag
#   - ATOMGIT_TOKEN 只用于本次推送的临时 URL，不写进 .git/config，不落盘
#   - 未设置 ATOMGIT_URL 时只推 origin（幂等，可反复跑）

set -euo pipefail

cd "$(dirname "$0")/.."

BRANCH="${BRANCH:-main}"
ATOMGIT_URL="${ATOMGIT_URL:-}"

echo "== 本地状态 =="
git log --oneline -1
echo

echo "== 推 GitHub(origin) $BRANCH =="
git push origin "$BRANCH"
echo

if [ -z "$ATOMGIT_URL" ]; then
  echo "== 跳过 AtomGit：未设置 ATOMGIT_URL =="
  exit 0
fi

echo "== 推 AtomGit(atom) $BRANCH =="
if [ -n "${ATOMGIT_TOKEN:-}" ]; then
  # https://user:token@host/path —— 只在本次命令里用，不进配置
  PUSH_URL="$(printf '%s' "$ATOMGIT_URL" | sed -E "s#https://#https://oauth2:${ATOMGIT_TOKEN}@#")"
  git push "$PUSH_URL" "$BRANCH"
else
  # 已配好 SSH key 或 credential helper 时走普通 URL
  git remote get-url atom >/dev/null 2>&1 || git remote add atom "$ATOMGIT_URL"
  git remote set-url atom "$ATOMGIT_URL"
  git push atom "$BRANCH"
fi

echo
echo "== 双推完成 =="
git ls-remote --heads origin "$BRANCH" | sed 's/^/origin  /'
git ls-remote --heads "${ATOMGIT_URL}" "$BRANCH" 2>/dev/null | sed 's/^/atomgit /' || true
