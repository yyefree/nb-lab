# 物化实验室 · 架构说明（v5.96）

> 这份文档描述 `src/` 的分层、依赖方向与「为什么这么切」。改动前先看一眼第 2 节的允许表，
> 它和 `tools/audit613.mjs` 里的 `LAYERS / ALLOW` 是同一份规则，体检脚本会用它在 CI 式检查中判红。

## 1. 一句话

单文件打包的离线网页，源码按 **10 层** 切开：**core → domain → ui → 学科层（chem/phy/mech/opt）→ exp → phy3d → app → main**，
依赖只允许**向下**。跨层反向调用一律走端口表或数据回调，不允许「上面 import 下面、下面又 import 上面」。

## 2. 分层与允许的依赖

| 层 | 目录 | 职责 | 可以依赖 |
|---|---|---|---|
| core | `src/core/` | 通用工具：`util`（DOM/数字/提示）、`ports`（界面端口表）、`svg`（坐标反算） | 只 core |
| domain | `src/domain/` | 纯知识与算式，不碰 DOM：`chemdata`（SP/PROD/RULES）、`solub`（溶解性）、`conc`（浓度/饱和/质量分数 ω）、`massfrac`、`gear`（齿轮） | core, domain |
| ui | `src/ui/` | 跨学科通用界面件：`labkit`（读数卡/参数滑杆/数据表）、`ref`（实验资料面板）、`dragsheet`（手机抽屉）、`actionmore`（更多菜单） | core, domain, ui |
| chem / phy / mech / opt | `src/chem/`、`src/phy/`、`src/mech/`、`src/opt/` | 各学科实验台：状态机、画布渲染、交互 | core, domain, ui, 自己 |
| exp | `src/exp/` | 教材实验库、分步引擎、习题/闯关/报告/班级、控制台与天平 | core, domain, ui, chem, phy, mech, opt, exp |
| phy3d | `src/phy3d/` | 3D 演示场景 | core, domain, ui, phy3d, phy |
| app | `src/app/` | 应用编排：撤销/重做（天生同时摸化学与物理） | 除 main 外任意层 |
| main | `src/main.js` | 入口：装配视图、挂 `NB` 全局与 `NB.api` | 不受限 |

## 3. 三条关键机制

### 3.1 端口表 `core/ports.js` —— 拆掉「引擎 ↔ 界面」环

化学引擎（`chem/engine.js`）要写日志、重绘画布、刷新属性卡、改状态栏，这些都属于界面。
早期它直接 `import { logIt, renderChem, renderInspector, setStatus } from './view.js'`，
于是形成 `engine → view → engine`、`engine → view → library → engine`、`view → library → view` 三个环。

现在改成：

```js
// core/ports.js
export const PORT = { logIt(){}, renderChem(){}, renderInspector(){}, setStatus(){}, refreshPickUI(){} };
export function bindPorts(patch) { /* 只覆盖函数型键 */ }

// chem/engine.js：只认端口
import { PORT } from '../core/ports.js';
PORT.logIt('obs', '……');

// chem/view.js：在模块体末尾注册真实实现
bindPorts({ logIt, renderChem, renderInspector, setStatus, refreshPickUI });
```

要点三个：
- **调用点写 `PORT.xxx(...)`，不写本地别名**。单文件打包时模块是拼在一起的，若在 engine 里
  再声明一个 `const logIt = …`，就会和 `view.js` 的顶层 `logIt` 重名，`tools/build.mjs` 的
  「顶层声明重名」护栏会直接中止打包（这条护栏是故意留的，别绕过）。
- 端口只在**运行期**被调用，所以模块顺序（engine 打包在 view 之前）不影响正确性。
- 新增界面动作时：端口表加空实现 → 调用方用 `PORT.x` → 实现方在 `view.js` 的 `bindPorts` 里登记。

### 3.2 domain 层 —— 把「学科知识」从「学科界面」里剥出来

`solub`（溶解度）、`conc`（饱和度/质量分数）、`massfrac`、`gear`、`chemdata`（物质库/生成物/反应规则）
原来散在 `chem/`、`phy/` 里，导致 `ui/ref.js`、`exp/catalog.js` 这些跨学科模块只能反向 import 学科包。
迁到 `domain/` 后：学科层和界面层都依赖它，它谁都不依赖（除 core）。

带副作用的注意点：`domain/chemdata.js` 里 `SP / PROD / RULES` 是纯数据表，**不要**往里塞 DOM 逻辑，
否则 domain 会反向咬住 ui。

### 3.3 `ui/labkit.js` —— 力学台与光热台的共用件

`mech/ui.js` 与 `opt/ui.js` 的「读数卡 / 参数滑杆 / 数据记录表」曾经是逐字重复的两份（只差 id 前缀
`mch-v-` / `opt-v-`、参数来源 `MECH[M.model].params` / `OPT[O.model].params`、取值对象 `M.p` / `O.p`、
setter `mechParam` / `optParam`）。现在统一调 `renderReads / renderParams / renderTable`，
各学科文件只保留「我的 spec、我的 store、我的 setter」。

### 3.4 `exp/catalog/` —— 实验目录按学科分文件（v5.95）

`exp/catalog.js` 原来是 2469 行单文件：头部 5 个共享件 + 一个 `const EXPS = { chem, phy, mech, opt }`。
四科条目互不相干，却挤在一处——改化学条目要滚过 1500 行物理/力学/光学条目，对比行号也易冲突。现拆为：

| 文件 | 行数 | 内容 |
|---|---|---|
| `exp/catalog/shared.js` | 30 | 运行状态 `EXP`（当前实验/第几步/得分）+ 判定小工具 `anyV / everHad / ordOf / rmOf` |
| `exp/catalog/chem.js` | 1572 | 化学 77 个教材实验（原样搬移） |
| `exp/catalog/phy.js` | 546 | 物理电学 25 个 |
| `exp/catalog/mech.js` | 255 | 力学 25 个（11 个模型） |
| `exp/catalog/opt.js` | 314 | 光与热 17 个（13 个模型：光学 9 + 热学 4） |
| `exp/catalog/index.js` | 20 | 拼装四科 → `EXPS`，对外仍只导出 `{ EXP, EXPS }` |

要点：**数据与判定逻辑一字未改**（条目里每条 `check()` 原封不动），只是搬了位置；
子目录深一层，文件内相对路径要从 `../` 改成 `../../`；四科文件各取自己真正用到的 import
（脚本按标识符扫描生成，避免 17 条 import 全抄四遍）。新增实验进对应学科文件即可，不再碰其它科。

## 4. 打包与自检

- `node tools/build.mjs`：按 import 后序做 DFS 拓扑排序，把 45 个模块拼成 `dist/物化实验室.html`；
  含**顶层声明重名**护栏（同名 const/function 在单文件模式会互相覆盖，宁可报错）。
- `node tools/audit613.mjs`：架构体检 —— 依赖图、环检测、分层越界、孤儿模块、未使用导出、
  扇入扇出、>900 行大文件、近似重复函数体。**问题数 > 0 退出码 1**。
- **`node tools/runall.mjs`（v5.95 新增）**：一条命令跑全套自检（v5.97 起 **21 项**），并行 3 路、失败即停、
  末尾打汇总表。实测墙钟 **98 秒**（此前手敲串行约 20 分钟）。视口敏感的项（`probe608/609`、
  `audit602/604/612`）会单独串行跑——Chrome 只渲染当前可见标签，多标签并行时非活动页的
  `innerWidth / clientHeight` 会失真（曾导致「器材库 53px」这类假失败）。
- **`tools/lib/cdp.mjs` + `tools/lib/assert.mjs`（v5.95 新增）**：`openPage({url,w,h,mobile})` 返回
  `{ ev, waitFor, shot, close, errors }`，统一 `PUT /json/new`、`Runtime.enable`、15s 超时、截图落盘、关标签；
  `createChecks()` 统一 PASS/FAIL 打印、计数与退出码。此前 26 个脚本各抄一遍 CDP 连接样板。
  新探针请直接用这两个 lib，不要再复制粘贴 20 行 WebSocket；写完登记进 `runall.mjs` 的 `SUITE`（视口/计时敏感项标 `serial: true`）。
- 运行时回归：`probe594`（架构/四台视图/端口链路）、`probe603`～`probe613`、`audit598`（教材实验全量）、
  `audit602/604`（多视口布局）、`audit610/611/612`（静态卫生与点击巡检）、`probe597`（光与热 13 模型 / 17 实验）。
- **光热台（`opt/`）结构**：`core.js` 里 `OPT` 表定义 13 个模型（每个含 `params` / `ops`），`optCalc()` 按 model
  分支算量，`optReadout()` 出读数卡、`optRowText()` 出记录文本、`optSVG()` 分发到 13 个场景函数；`ui.js` 只负责
  装配（模型按钮自动来自 `Object.keys(OPT)`，新增模型不必改界面）。加一个新模型 = OPT 加一条 + `optCalc/optReadout/
  optRowText` 各加一个分支 + 一个场景函数 + `optSVG` 分发一行，最后在 `exp/catalog/opt.js` 补实验条目。

## 5. 当前状态（v5.95 体检快照）

- 模块 45 个、依赖边 161 条；**循环依赖 0 条、分层越界 0 条、孤儿模块 0 个**、近似重复函数 0 组。
- 提示项 6 条：只剩 6 个大文件建议（未使用导出已在 v5.96 清零）
  （`phy/core.js` 2249、`chem/view.js` 2036、`phy/ui.js` 2011、`phy3d/scene3d.js` 1627、
  `exp/catalog/chem.js` 1572＝77 条实验数据、`chem/engine.js` 1138）。
- 未使用导出已在 v5.94 收敛一轮（24 个文件、约 60 个名字去掉 export 关键字，函数本体保留）。
- 自检脚本 33 个共约 3900 行，全套由 `tools/runall.mjs` 一次跑完。

## 6. 改动纪律

1. 新文件先想清楚放哪层；不确定就看第 2 节表格，跑一次 `audit613` 让它告诉你越界没。
2. 学科层禁止 import 另一个学科层（要共享就去 domain 或 ui）。`app/` 是唯一允许「跨学科编排」的地方。
3. 任何跨层反向调用，走端口表（界面）或**传函数参数**（数据），不要写 import。
4. 改完跑 `node tools/runall.mjs` 一条命令即可（含 audit613 → build 前的一切静态检查与全部运行时探针）；
   出包前单独再跑一次 `probe594 dist` 与 `probe613 <dist 网址>`（注意 probe613 只认完整网址，不认 `dist` 关键字）。
