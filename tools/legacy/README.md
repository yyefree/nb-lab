# tools/legacy —— 历史一次性脚本（仅备查，不参与自检）

v5.96 把 `tools/` 顶层 244 个一次性脚本挪到这里，`tools/` 顶层只留「还在用的 20 个 + 两个辅助文件」。

顶层现役脚本：

| 文件 | 用途 |
|---|---|
| `serve.mjs` | 本地静态服务（`node tools/serve.mjs 5199`） |
| `build.mjs` | 按 import 后序打包 `dist/物化实验室.html`（含顶层重名护栏） |
| `bump603.mjs` | 版本自增（`node tools/bump603.mjs vYYYYMMDD-HHMMSS`） |
| `runall.mjs` | **一条命令跑全套自检**（并行 3 路、失败即停、末尾汇总） |
| `lib/cdp.mjs` · `lib/assert.mjs` | 探针共用件（CDP 连接 / PASS-FAIL 计数） |
| `audit598` `audit602` `audit604` `audit610` `audit611` `audit612` `audit613` | 静态与运行时体检 |
| `probe594` `probe603` `probe604` `probe605` `probe606` `probe607` `probe608` `probe609` `probe612` `probe613` | 各批次功能回归 |
| `names.json` · `smoke_multifile.js` | 审计用辅助数据 / 多文件冒烟 |

这里（legacy）的脚本分三类，都已完成使命：

1. **`mkprobe*.mjs`（约 130 个）**：每到一批功能就生成一个临时探针文件，跑完即弃；
2. **`mkshot*.mjs`（约 60 个）**：某一版专用的截图脚本；
3. **`audit59x / audit60x / fix* / split / cdp*.mjs` 等**：某一轮的一次性整改或排查脚本，
   其中有用结论已经沉淀到 `audit61x`、`ARCHITECTURE.md`、`功能报告-*.md` 里。

新写探针请**不要**再复制 CDP 样板，直接用 `tools/lib/cdp.mjs` + `tools/lib/assert.mjs`，
并把脚本加到 `tools/runall.mjs` 的 `SUITE` 里（视口敏感项标 `serial: true`）。
