# 物化实验室 · HarmonyOS NEXT 外壳

给「纯血鸿蒙」（HarmonyOS NEXT / API 12 起）用的最小外壳工程：一个 `UIAbility` + 一个承载 ArkWeb 的页面，把已经打包好的网页单文件 `dist/物化实验室.html` 放进 `rawfile` 加载。**实验室功能一行都不在这里实现**，本工程只负责"把网页装进一个能安装的壳"。

> 注意：HarmonyOS 4.x 及以下（含 EMUI）仍兼容安卓 APK，直接装 `apk/NB-Lab.apk` 即可，**不需要**本工程。本工程只服务 NEXT。

---

## 目录结构

```
app/harmony/
├── AppScope/
│   ├── app.json5                     # 包名 com.yyefree.nblab、versionCode/versionName（由同步脚本改写）
│   └── resources/base/{element,media} # 应用名、应用图标
├── entry/
│   ├── build-profile.json5
│   ├── oh-package.json5
│   ├── hvigorfile.ts
│   └── src/main/
│       ├── module.json5              # 入口 Ability、页面清单、INTERNET 权限
│       ├── ets/entryability/EntryAbility.ets   # 加载页面 + 沉浸式布局
│       ├── ets/pages/Index.ets                 # ArkWeb 容器 + 返回键 + 加载失败重试
│       └── resources/
│           ├── base/{element,profile,media}
│           └── rawfile/www/index.html          # ← 网页包，由脚本同步，不入库
├── build-profile.json5               # 工程级：compatibleSdkVersion 26.0.0 / targetSdkVersion 26.0.1
├── hvigor/hvigor-config.json5        # hvigor 配置（modelVersion 必须与所用 SDK 对齐）
├── hvigorfile.ts / oh-package.json5
├── versionCode.txt / versionName.txt  # 鸿蒙侧版本号（整数 code，独立于安卓）
└── README.md
```

---

## 构建步骤

1. **装 DevEco Studio**（5.0 及以上，带 HarmonyOS NEXT SDK / API 12+），登录华为开发者账号。
   > **本工程当前按 DevEco Studio 26.0.1 + SDK API 26（`HarmonyOS 26.0.1`）配置**：`hvigor/hvigor-config.json5` 与 `oh-package.json5` 的 `modelVersion` 为 `26.0.1`，`build-profile.json5` 为 `compatibleSdkVersion 26.0.0` / `targetSdkVersion 26.0.1`。
   > 这三处必须**与本机实际安装的 SDK 版本一致**：`modelVersion` 写老版本（如 `5.0.0`）时，DevEco 会直接判定"不是 HarmonyOS 项目"并拒绝打开；SDK 版本写成本机没装的那一档时，打开工程即报"工程同步失败"。
   > 代价：按 26 配置出的包只能装在 HarmonyOS 26 及以上设备。若要兼容 HarmonyOS 5.x 设备，需在本机补装对应 API 12/5.0 的 SDK，再把这四处一起下调。
2. **同步网页包**（在仓库根目录）：
   ```powershell
   node tools/build.mjs                  # 先产出 dist
   node tools/sync-harmony-www.mjs       # 再同步进 rawfile/www/index.html
   ```
   发新版时加 `--bump`，会把 `versionCode` +1 再同步。
3. **打开工程**：DevEco → `File → Open` → 选这个 `app/harmony` 目录（不是仓库根）。
   首次打开会跑 ohpm 安装依赖、生成 `.hvigor`，都在 `.gitignore` 里。
   `local.properties`（指向本机 `hwsdk.dir`）也由 IDE 生成，**不要入库**。
4. **签名**（**2027-01-02 已实测完成**）：`File → Project Structure → 签名配置` → 勾 `自动生成签名文件` → 团队选自己的开发者账号 → `应用` → `确定`。前要先**连上设备**（模拟器算），否则会报"缺少设备导致无法新建 profile 文件"。
   - DevEco 26 不再把签名写进 `build-profile.json5`（那里 `signingConfigs` 仍可保持空数组），而是单独落 `app/harmony/.sign/sign-config.json5`：keystore / cert / profile 的绝对路径 + 加密后的密码。
   - 密钥材料在 `%USERPROFILE%\.ohos\config\`：`default_harmony_*.p12`、`.cer`、`.csr`、`.p7b`。
   - **`.sign/` 与 `%USERPROFILE%\.ohos\config` 都不入库**（已加进 `.gitignore`：里面是本机绝对路径和加密密码，公开库尤其不能进）。
   - 生成的是 debug 证书，链为 `Huawei CBG Root CA G2 → Huawei CBG Developer Relations CA G2 → 开发者证书`，profile 绑定已连设备的 UDID——**换设备或加真机要重做一次**。
   > 没有账号时**无法用 SDK 自带证书顶替**：SDK 的 `toolchains/lib/` 里只有 OpenHarmony 开源测试证书（`OpenHarmony.p12` 等），华为模拟器与华为设备都不认这条证书链，本地自签装不上。
5. **出包**：`Build → Build Hap(s)/APP(s) → Build Hap(s)`，或下面命令行 `assembleHap`。配好签名后两个产物都会出：
   `entry-default-unsigned.hap`（1.68 MB）和 `entry-default-signed.hap`（1.71 MB）。hvigor 日志里出现 `Finished :entry:default@SignHap` 就说明真的签了。
6. **装到设备**：
   - 签名包：`hdc install entry-default-signed.hap` → `install bundle successfully`（实测）。
   - **签名包与未签名包互相覆盖会失败**：设备上原有未签名版时再装签名版报 `code:9568332 install sign info inconsistent`，必须先 `hdc uninstall com.yyefree.nblab` 再装（实测）。
   - 校验：`java -jar sdk\default\openharmony\toolchains\lib\hap-sign-tool.jar verify-app -inFile entry-default-signed.hap -outCertChain c.cer -outProfile p.p7b` → `verify-app success`。
   - 设备侧确认：`hdc shell bm dump -n com.yyefree.nblab` 里能看到 `appProvisionType: debug` 与 `appIdentifier`（华为分配的 App ID）。

   用 DevEco 自带模拟器验收时还有两道前置：先在 Device Manager 里**同意两份协议**（`tools/emulator/agreement/` 下的 HarmonyOS SDK 协议与软件服务协议，落地在 `%LOCALAPPDATA%\Huawei\Emulator26.0\.emu_config`），再**下载对应机型的系统镜像**（GB 级，需登录账号）。本机（ASUS）2027-01-02 已建好 4 个实例（Mate 90 Pro / Mate X8 / MatePad Pro 13 / MateBook Pro），镜像落在 `%LOCALAPPDATA%\Huawei\Sdk\system-image\HarmonyOS-7.0.1\`。

### 命令行出包（已实测，无需打开 IDE）

DevEco 26.0 自带全部工具链（`hvigorw` / `node` / `jbr` / `hdc`），可直接命令行编：

```powershell
$ds = "C:\Program Files\Huawei\DevEco Studio"
$env:DEVECO_SDK_HOME = "$ds\sdk"
$env:NODE_HOME       = "$ds\tools\node"
$env:JAVA_HOME       = "$ds\jbr"                 # 必须设，否则 PackageHap 阶段报 spawn java ENOENT
$env:Path            = "$ds\jbr\bin;$ds\tools\node;$env:Path"
cd app\harmony
& "$ds\tools\hvigor\bin\hvigorw.bat" --mode module -p product=default -p buildMode=debug assembleHap --no-daemon
```

配好 `.sign/` 后同一条命令会连签名一起做（日志末尾 `SignHap` + `BUILD SUCCESSFUL`）。

产物：`entry/build/default/outputs/default/` 下 `entry-default-unsigned.hap` 与 `entry-default-signed.hap`（签名配置齐全时才有后者）。

---

## 双端实测矩阵（2027-01-02，手机 + 平板，签名包真跑）

编译：DevEco Studio 26.0.1（SDK API 26，`HarmonyOS 26.0.1`）命令行 `assembleHap --no-daemon` → `BUILD SUCCESSFUL`，`CompileArkTS` 零错误零警告，`Finished :entry:default@SignHap`，产物 `entry-default-signed.hap` 1.72 MB。
签名：`.sign/sign-config.json5`（DevEco「自动生成签名文件」）→ 密钥材料在 `%USERPROFILE%\.ohos\config\`；`hap-sign-tool verify-app` 返回 `Digest verify result: true`。

| # | 验收项 | 手机 Mate 90 Pro（1280×2832，竖屏，DPR 3.5） | 平板 MatePad Pro 13（2880×1920，横屏，DPR 2） |
| --- | --- | --- | --- |
| 1 | 装包 / 启动 | 通过。`hdc uninstall` 后 `install` 成功（未卸载换签名包会报 `9568332 install sign info inconsistent`）；`power-shell wakeup` 后 `aa start` 正常 | 通过。同上；机型软件版本 `SP7DEVC00E16R1P1` |
| 2 | 首屏渲染 | 通过。版本串「v20270102-125026」，顶栏两行完整、器材库 3 列 | 通过。顶栏一行 + 右侧器材库 2 列 + 画布居中 |
| 3 | 顶栏安全区 | **本批修复**。原来被状态栏压住（「物12化学实验室」叠字）；现注入 `--nb-safe-top`=39px，顶栏整体下移 | 无需处理（注入值为 0，横屏沉浸式不显示状态栏） |
| 4 | 顶栏第二行 / 页签 | **本批修复**。4 个页签单行横滑、`#doc-title` 隐藏，实验库/重置/清空/资料/更多 全部可点 | 通过（宽屏一行排布，演示 / 浓度曲线 等按钮齐全） |
| 5 | 取用器材 | 通过。点器材库格子落台面，toast「已取用试管」 | 通过 |
| 6 | 属性面板 | **本批修复**。原来是贴底抽屉 `max-height:72%`（≈205px），底部动作按钮被切；现占满画布（294px）+ 卡内可滚动，`放酒精灯加热 / 稀硝酸 / AgNO₃ / BaCl₂ / 倒入其他容器 / 旋转 / 稀释 / 0.5·1·2 mol/L / 倒空洗净 / 移出台面` 全部可见可点（实测 `scrollTop` 可到 91） | 通过。右侧浮卡 236×505，`scrollHeight == clientHeight`，无裁切 |
| 7 | 返回键层级 | **本批修复**。面板开着按返回先关面板（`on:false`、history 深度 1→0），再按提示「再按一次返回退出物化实验室」，2 秒内再按退出（pid 消失） | 同左，三连测通过 |
| 8 | 页签切换 | 通过（化学 ↔ 物理电学 ↔ 力学 ↔ 光热 各自渲染） | 通过。物理电学串并联电路、电流读数、电表读数、快速搭建正常 |
| 9 | 拖动器材 | 合成输入（CDP touch / `uitest drag`）在手机上抓不到命中点，多次尝试器材不动、有时台面装饰位移 —— 判定为**注入手法问题不是缺陷**（`interact.js` 的 `pointerdown` 要求落在 `.item-g` 的可见描边上；画面里试点位落在透明区域等于点空白） | 同上。真实点击选中（虚线框）正常；拖拽建议用真机手指复验 |
| 10 | 搜索框 / 软键盘 | 点搜索框出现焦点框与光标，软键盘未弹出（模拟器 `uitest` 注入环境下常见），文字可注入；搜索只在本分类内过滤，停在「气体药品」分类下搜「试管」提示无匹配 | 同类行为，未做软键盘复验 |
| 11 | 侧滑手势 | 左右边缘内滑弹出的是系统「智慧多窗」侧边栏（模拟器系统行为），不是应用返回手势 | 同左 |

## 手机竖屏三处修正的落点（2027-01-02）

1. **壳侧注入安全区**：`entry/src/main/ets/pages/Index.ets` 新增 `applySafeTop()` / `watchWindowSize()`。`onPageEnd` 后按窗口宽度判断：`getUIContext().px2vp(windowRect.width) <= 640` 时取 `getWindowAvoidArea(TYPE_SYSTEM).topRect.height` 注入 `--nb-safe-top`，否则注入 0；`windowSizeChange` 时重算（转屏/分屏）。这样平板和桌面端拿到的值恒为 0，视觉零变化。
2. **CSS 必须放文件末尾**：`.topbar` 是纵向 flex 的子项，`base.css` 写了 `flex:0 0 var(--tb-h)`，**只改 `height` 不生效**（实测注入 39px 后 computed height 仍是 96px）。所以 `styles/touch.css` 末尾单独一段 `@media (max-width:640px)` 同时压 `height` / `flex-basis` / `padding-top`。
3. **属性面板**：末尾同一段把 `.float-card` 的 `max-height` 从 72%（被 `@media max-width:880px` 的 `calc(100% - 96px)` 覆盖成 205px）提到 `calc(100% - 6px)` 并加 `overflow-y:auto`；`dragsheet.js` 的把手仍可往下拖收小。
4. **返回键层级**：`src/main.js` 的 `initBackKey` layers 里补 `#chem-inspector` / `#phy-inspector`，关闭路径与面板右上 ✕ 完全一致（清选中 → 重画 → 重绘面板），修掉「面板开着按返回直接弹退出提示」的老缺口。

## 模拟器上的关键命令

```
hdc tconn 127.0.0.1:5555          # 模拟器起在 5555，list targets 初始为 [Empty] 时手动连
hdc install -r entry-default-signed.hap
hdc shell power-shell wakeup      # 屏幕锁着时 aa start 会报 10106102，先唤醒再下滑解锁
hdc shell uitest uiInput swipe 1440 1700 1440 600 1200   # 平板锁屏上滑解锁
hdc shell aa start -a EntryAbility -b com.yyefree.nblab
hdc shell uitest uiInput keyEvent 2                       # 返回键
hdc shell snapshot_display -f /data/local/tmp/x.jpeg       # 截图（手机 1280×2832 / 平板 2880×1920）
```

命令行起指定模拟器（`Start-Process -ArgumentList` 必须整串传，用数组会把含空格的实例名拆坏）：

```
Emulator.exe -hvd "Mate 90 Pro" -path "%LOCALAPPDATA%\Huawei\Emulator\deployed" -imageRoot "%LOCALAPPDATA%\Huawei\Sdk"
```

同一台机器同时开两个模拟器不稳（31.4 GB 内存，DevEco 常占 20+ GB，开一个后约剩 6 GB），按需 `Stop-Process -Name Emulator -Force` 切换。

---

## 已知缺口（都是"知道但本批没做"，不是遗漏）

1. ~~**返回键的浮层优先级**~~ 已接：`Index.ets` 用 `javaScriptProxy` 注册了 `window.NBAndroid`（只暴露 `exit()`），网页 `src/app/backkey.js` 在浮层全部关完后回调它，落到和「退无可退」同一套 `askExit()`（第一次只 toast 提示，2 秒内再按才 `terminateSelf()`）。待补一小条：右侧器材属性面板不在 `initBackKey` 的 layers 里，返回不会收它。
2. **应用内自更新不适用**：`update.json` 那套是给国内安卓侧 OTA 用的。鸿蒙的 hap 走应用市场分发，页面里的「检查更新」在鸿蒙包里应隐藏或改成"请到应用市场更新"。
3. **图标**：现在直接复用安卓的 1024 PNG。鸿蒙推荐分层图标（`layered_image`），后续可换。
4. **包名与主体**：`bundleName` 暂定 `com.yyefree.nblab`，上架前要和个人/企业开发者主体对齐，改包名要同步改 `AppScope/app.json5`。
5. **上架资质**：鸿蒙应用市场发布需开发者实名认证；教育类应用通常还要软件著作权等材料 —— 和安卓备案是两条独立的线，别混在一起办。
6. **2in1（鸿蒙 PC）暂不支持**：`setWindowSystemBarEnable` 在 2in1 上编译即报 `This API is unavailable to 2in1`，本批把 `deviceTypes` 收为 phone / tablet。要支持 PC 需单独分支（PC 上不做状态栏裁剪），后续再开。

---

## 版本号规则（和安卓分开管）

- 鸿蒙 `versionCode` 是**整数**，从 `1000000` 起，每次发版 +1（脚本 `--bump` 处理）。
- `versionName` 用普通 semver（`1.0.0` 起），保存在 `versionName.txt`。
- 网页自身的版本仍是打包时间戳 `vYYYYMMDD-HHMMSS`，同步脚本会把它打印出来对照，避免"网页改了但 hap 没重打"。

---

## 发布签名（release，2027-01-02 实测通过）

调试签名（`.sign/` 里 DevEco 自动生成的）只认固定调试设备，不能外发。要给别人装必须走发布证书 + 发布 Profile：

1. AGC 建应用拿到 **APP ID**，包名 `com.yyefree.nblab`，支持设备勾手机 + 平板。
2. 本地生成发布密钥与 CSR（`keytool` 或 DevEco 自带 `jbr\bin\keytool.exe`，EC secp256r1 / `SHA256withECDSA` / 3650 天），密钥材料放仓库外（本文档不记录路径与口令）。
3. AGC「证书」上传 CSR 建**发布证书**，再「Profile」建**发布**类型 Profile 并绑定该证书与应用。
4. 命令行按 release 出包（`-p buildMode=release`），产物 `entry-default-unsigned.hap`。
5. 用 `hap-sign-tool.jar` 做本地发布签名：

```
java -jar tools\hap-sign-tool.jar sign-app -mode localSign ^
  -keyAlias <alias> -keyPwd <pwd> -keystorePwd <pwd> -signAlg SHA256withECDSA ^
  -appCertFile <发布证书.cer> -profileFile <发布 Profile.p7b> -keystoreFile <发布密钥.p12> ^
  -inFile entry-default-unsigned.hap -outFile <正式包>.hap -signCode 1
```

6. 校验：`verify-app -inFile <正式包>.hap -outCertChain c.cer -outProfile p.p7b`，输出里出现 `profile type is: release` 与 `Digest verify result: true` 才算正式包。

发布包已在 HarmonyOS 7.0 平板模拟器上 `hdc uninstall` → `install -r` → `aa start` 跑通；正式包发到 GitHub Releases（`harmony-v<网页版本>` 标签），仓库本身不存二进制。

## 模拟器提速实测（2027-01-02）

结论先说：**慢不在软件模拟**。`bcdedit` 为 `hypervisorlaunchtype Auto`，Hyper-V 平台全开，DevEco 日志有 `Windows Hypervisor Platform accelerator is operational` —— WHPX 硬件加速本来就是生效的。慢主要来自"启动时镜像签名校验 + 13.2 寸 2880×1920 大画布渲染 + hdc 每条命令都是一个 RPC"。

启动耗时构成（冷启，`Log\Emulator.log` 实测）：`userdata.img` 校验 1.3 s、`sys_prod.img` 9.6 s、`system.img` 24–49 s，其余是客户机启动，合计 60–80 s。

保留的四条措施：

| 措施 | 效果 |
| --- | --- |
| `-bootMode snapshot` 快照启动 | 冷启 60–80 s → **9.1 s**（前提：上一次用 `-stop` 正常关停；改 `config.ini` 会让快照失效退回冷启） |
| 电源计划切"高性能"（`powercfg /setactive 8c5e7fda-…`） | 避免 CPU 降频拖慢启动与渲染 |
| Defender 排除 Emulator / Sdk / DevEco / 工程目录 | 少一层实时扫描开销 |
| 脚本场景加 `-noWindow` | 不画宿主窗口，批量跑截图/点击时更省 |

稳态开销（4 核 4 GB、2880×1920）：`aa start` 0.2–1.1 s、`snapshot_display` 0.4–0.6 s、`uitest uiInput click` 约 0.38 s。这是 hdc RPC 的固有成本，不是卡死。

试过但不推荐的两种改法（都已在实机验证后还原）：

- **压分辨率**：把实例改成 1920×1280 后屏幕操作确实降到 0.24–0.33 s，但客户机密度没跟着按比例变，dp 被压小，顶栏按钮挤成一列、`更多` 被裁 —— 布局不再代表平板，已还原 2880×1920 / density 320。
- **堆核数内存**：改 8 核 8 GB 后冷启反而 80 s 起、单条操作 0.7–2.2 s，不如华为默认的 4 核 4 GB，已还原。
- 要改分辨率请用 `Emulator.exe -screen "宽 高 密度 寸"` 让像素与密度一起变，别只改 `config.ini` 的宽高。
