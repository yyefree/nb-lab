# 物化实验室 · CSS 分层收口改造清单（v5.108 起执行）

> 目的：把「11 个互相重叠的媒体查询 + 3 个文件反复覆盖同一组件」收敛成一条能预测的层叠链。
> 原则：**零视觉变化优先、每批可单独回滚、零依赖与单文件 dist 不动。**

## 〇、执行状态：四批全部完成（2026-12-30）

| 批 | 内容 | 版本 | 提交 | 验收 |
| --- | --- | --- | --- | --- |
| 1 | 抽 `styles/tokens.css`（纯搬移） | v5.108 / `v20261230-095008` | `690c2f6` | 六视口几何量不变、md5 6/6 一致 |
| 2 | 断点 11 → 5，库位置改由方向判定 | v5.109 / `v20261230-105210` | `cb4d7f4` | 10 视口全 0、探针 52+29 全过 |
| 3 | 浮层归位去重（`.float-log`/`.dtable-wrap`/`.modal`） | v5.110 / `v20261230-110534` | `526cb17` | 几何量与批 2 逐项相同 |
| 4 | `probe109` 上锁 13 个 token + 临时块并入正式层级 | v5.111 / `v20261230-111827` | `ca3e20c` | probe109 34 项、107/108 复跑全过 |
| 收尾 | 三套 UI 探针纳入 `tools/runall.mjs` 套件 | `ca3e20c` 后 | 见仓库 | `runall --only=probe10` 3 项 PASS |

结果：断点 11 宽度档 + 2 高度档 → **5 宽度档（1660/1180/880/640/360）+ 2 高度档（520/480）**；尺寸唯一出口 `tokens.css`；浮层触摸端一处定义；自检 115 项 + 10 视口审计。


## 一、体检结果（v5.107 现状）

样式共 11 个文件、1,578 行，`index.html` 的加载顺序即层叠顺序：

```
base.css(69) → chem.css(103) → panels.css(236) → phy.css(248) → chem-fx.css(86)
→ console.css(208) → quest.css(171) → opt.css(6) → mech.css(70) → touch.css(358) → license.css(23)
```

媒体查询断点共 **11 个宽度档 + 2 个高度档**，其中 4 个档互相重叠：

| 断点 | 出现位置 | 实际作用 |
| --- | --- | --- |
| 1660 | base（`.tbtn i` 隐藏） | 宽屏 |
| 1180 | panels（侧栏 224px）、touch（隐藏滚动条） | 紧凑桌面 |
| 1000 | touch（561–1000 顶栏两行） | 与 880 重叠 |
| 900 | touch（3D 工具条、记录胶囊） | 与 880 重叠 |
| 880 | panels（**底栏 38%**）、touch（v5.107 底栏窄轨，带 `min-height:481px`） | 竖屏边界 |
| 820 | touch（**侧栏 268px**） | **与 880 直接打架** |
| 640 | panels、quest | 手机 |
| 620 | touch（actionmore 搬按钮） | 与 640 重叠 |
| 561 | touch（两行带） | 与 640/880 重叠 |
| 560 | mech、touch（竖屏） | 手机边界 |
| 360 | touch（极窄） | 保留 |
| 520 / 480（高） | chem-fx、touch（步骤卡、横屏） | 保留 |

**最典型的一处意外**：`panels.css:141 @media (max-width:880px)` 把库放到底部，`touch.css:88 @media (min-width:820px)` 又把库放回右侧 268px。因为 touch.css 后加载，**820–880px 区间实际由"谁后加载"决定布局**，不是设计意图——所以 800×1280（竖屏平板）是底栏、844×390（横屏手机）是侧栏，纯属巧合。v5.107 为了修这一处，不得不在窄轨规则上加 `and (min-height:481px)` 兜底。

跨文件重复定义（同一选择器被多文件覆盖，改一处容易漏另一处）：

| 选择器 | 定义处 |
| --- | --- |
| `.float-log` | chem.css 8 处、panels.css 1 处、touch.css 18 处 |
| `.view` | base 2、panels 3、touch 21 |
| `.modal` | panels 21、touch 15 |
| `.tbtn` / `.tab` | base 5/3、panels 2/4、touch 11/10 |
| `.dtable-wrap` | panels 1、phy 2、touch 8 |
| `.console` | console 6、touch 3 |
| `.lib-body` | panels 1、mech 1、opt 1、touch 5 |

## 二、目标结构（仍是 11 个文件，不新增目录）

```
styles/
  tokens.css       ← 新增：唯一一份尺寸变量 + 「库在底/在侧」判定
  base.css         ← 只留排版原子（字体、颜色、按钮基形）
  <域>.css         ← chem/phy/mech/opt/console/quest/license：只管本域组件长什么样
  panels.css       ← 跨域公共组件（顶栏、动作行、弹窗骨架、数据表）
  touch.css        ← 只写「触摸端差异」：尺寸放大、滚动条、按压反馈、横屏紧凑
```

三条契约（写进 `tokens.css`，其余文件只许引用变量，不许再写裸数字）：

| Token | 值 | 含义 |
| --- | --- | --- |
| `--tb-h` | 桌面 52 / 触摸竖屏 100 / 手机竖屏 96 / 矮屏 56 | 顶栏高（现状 4 个值统一命名） |
| `--lib-rail` | 54（侧）/ 52（底） | 库收起后的窄轨 |
| `--lib-w` | 桌面 268 / 窄桌面 224 / 平板 268 | 侧栏宽 |
| `--tap-min` | 40（矮屏）/ 42（竖屏）/ 44（主按钮） | 触控下限 |
| `--log-pill` | 38h / min(142px,42vw) | 记录胶囊 |
| `--lib-pos` | `bottom` \| `side` | **由方向判，不由宽度堆叠判** |

`--lib-pos` 的判定方式（替换掉 820/880 打架的那两条）：

```css
/* 竖屏（高 ≥ 宽）且宽度 ≤880 → 库在底部；其余一律侧栏 */
@media (max-aspect-ratio: 1/1) and (max-width: 880px) { :root{ --lib-pos: bottom } }
@media (min-aspect-ratio: 1/1), (min-width: 881px)     { :root{ --lib-pos: side   } }
```

按此判定，现有 6 个验收视口的归属是确定的、可解释的：375/390/768/800 竖屏 → 底栏；844×390、1280×800 → 侧栏。

## 三、断点合并表（11 → 5）

| 保留 | 语义 | 吸收掉原来的 |
| --- | --- | --- |
| 1660 | 宽屏 | 1660 |
| 1180 | 紧凑桌面（侧栏 224、滚动条隐藏） | 1180、1000、900 |
| 880 + `--lib-pos` | 触摸端边界（方向决定库位置） | 880、820、561 |
| 640 | 手机（竖屏两行顶栏、弹窗铺满） | 640、620、560 |
| 360 | 极窄 | 360 |
| 520 / 480（高） | 矮屏（步骤卡紧凑、顶栏一行、触控 40px） | 520、480 |

`max-width:560` 与 `max-width:640` 并存的问题一并解决：**手机竖屏边界统一到 640**（375/390/414 都在内），560 这个档删掉。

## 四、分四批执行（每批一个提交、一个版本号、一次双推）

### 批 1：抽 tokens（纯搬移，零视觉变化）

- 新建 `styles/tokens.css`，只放 `:root` 变量 + 上面 3 条 `--lib-pos` 规则
- 把 11 个文件里散落的 `96px/100px/52px/54px/40px/42px/38px/268px/224px` 逐个换成 `var(--…)`
- 不改任何选择器结构，不改媒体查询
- **验收**：
  - `node tools/audit602.mjs http://127.0.0.1:5199/index.html --shot shots/cssP1` 六视口：`hScroll=0`、`over=[]`、`smallTotal=0`
  - `node tools/probe107-ui.mjs` 52 项、`node tools/probe108-ui.mjs` 29 项 全过
  - 截图与 `shots/ui-after/` 同名对比，肉眼无差（像素 diff 目标 < 0.5%）
- **回滚**：单提交 revert 即可，无行为变化

### 批 2：合并断点（按上表逐条删）

- 删 `touch.css:88 min-width:820`（并入 `--lib-pos`）
- `touch.css` 的 900 档并到 880；620 并到 640；561 档整段并入 640 / 880
- `mech.css:68` 的 560 并到 640；`touch.css` 里两处 560 并到 640
- 删 v5.107 窄轨规则上的 `and (min-height:481px)` 补丁（改由 `--lib-pos` 决定）
- **验收（新增两个视口，防区间漏测）**：
  - 竖屏 720×1024（601–880 竖屏）、900×1200（>880 竖屏走侧栏）
  - 横屏 1024×600、844×390
  - 全部：0 出界、0 小目标、库位置/箭头方向与 `--lib-pos` 一致
  - 旧六视口回归全过
- **风险**：这一批可能改变 820–880 区间的实际外观（本来就是意外的侧栏），需要接受一次「有意的视觉变更」并记录

### 批 3：组件归位（去重复定义）

- `.float-log` 只由 chem.css 定义结构 + touch.css 只留触摸差异（18 处 → ≤5 处）
- `.modal` 只由 panels.css 定义（touch 的 15 处只保留"手机铺满 + 关闭键 44px"）
- `.dtable-wrap`、`.console`、`.lib-body` 各归一个主文件
- 删掉 `.view`/`.view.active` 的重复声明（side/底栏只用一处）
- **验收**：六视口 + 批 2 的四个新视口；`smallTotal=0`；`probe108` 里「文件控制台不超出视口」仍过；额外检查物理/力学/光热三库收起后画布变大

### 批 4：收尾与护栏

- 新增 `tools/probe109-tokens.mjs`：直接断言 tokens 生效（`--tb-h` 实际值、`--lib-pos` 取值、`--tap-min` 与实测最小可点元素、记录胶囊尺寸），比现在逐条测元素坐标更稳
- 把 v5.107 的临时块并进正式层级，文件顶部写「层级顺序说明」
- 写 `功能报告-v5.108.md`，版本号 `vYYYYMMDD-HHMMSS`，APK 自增，双推 GitHub + AtomGit
- **验收**：`probe109` + 旧全部探针 + 六视口 + MuMu 真机收起/展开

## 五、每批统一验收命令

```powershell
node tools/build.mjs
node tools/audit602.mjs http://127.0.0.1:5199/index.html --shot shots/cssP<N>   # 目录须先建
node tools/probe107-ui.mjs
node tools/probe108-ui.mjs
node tools/probe109-tokens.mjs                 # 批 4 起
node tools/runall.mjs --only=probe10            # 三套 UI 探针一次跑完（批 4 收尾接入）
node tools/runall.mjs                           # 全套自检（含架构体检/静态卫生/全流程）
```

硬指标（与本轮一致，不得回退）：10 视口 `hScroll=0`、`over` 为空、`smallTotal=0`；`probe107` 52 项、`probe108` 29 项、`probe109` 34 项全过。

## 六、明确不做

- 不换预处理器（Sass/PostCSS）——会破坏"源码即产物"的零依赖前提
- 不引入 CSS Modules / Shadow DOM——`dist` 单文件内联，收益为零
- 不合并成一个大 `app.css`——分域可读性比文件数重要
- 不动 `license.css`（23 行）与 `chem-fx.css`（86 行）的结构

## 七、工作量与顺序建议

| 批 | 内容 | 预估 | 风险 |
| --- | --- | --- | --- |
| 1 | 抽 tokens | 半天 | 极低（纯替换） |
| 2 | 合并断点 | 1 天 | 中（820–880 会有一次有意外观变化） |
| 3 | 组件归位 | 1 天 | 中（`.float-log` 涉及记录条/电表两处） |
| 4 | 护栏 + 出包 | 半天 | 低 |

建议**批 1 单独出一个版本先合并**，确认 dist 与真机无异常再连做 2–3，避免一次改动面过大。
