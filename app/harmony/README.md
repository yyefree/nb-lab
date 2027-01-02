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
4. **签名**：`File → Project Structure → Signing Configs` → 勾 `Automatically generate signature`。
   需要账号已完成实名；DevEco 会自动申请 `.p12` / `.cer` / `.p7b` 并把这些路径写回 `build-profile.json5`。
   **证书文件不要入库**（当前 `build-profile.json5` 里 `signingConfigs` 是空数组，就是等这一步来填）。
   > 没有账号时**无法用 SDK 自带证书顶替**：SDK 的 `toolchains/lib/` 里只有 OpenHarmony 开源测试证书（`OpenHarmony.p12` 等），华为模拟器与华为设备都不认这条证书链，本地自签装不上。
5. **出包**：`Build → Build Hap(s)/APP(s) → Build Hap(s)`，产物在
   `entry/build/default/outputs/default/entry-default-signed.hap`。
6. **装到设备**：`hdc install entry/build/default/outputs/default/entry-default-signed.hap`
   （模拟器同样可以用；**未签名包任何设备都装不上**，只能做编译验证）。

   用 DevEco 自带模拟器验收时还有两道前置：先在 Device Manager 里**同意两份协议**（`tools/emulator/agreement/` 下的 HarmonyOS SDK 协议与软件服务协议，落地在 `%LOCALAPPDATA%\Huawei\Emulator26.0\.emu_config`），再**下载对应机型的系统镜像**（GB 级，需登录账号）。`%LOCALAPPDATA%\Huawei\Emulator\deployed\` 下没有任何实例，说明这台机器还没建过模拟器。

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

产物：`entry/build/default/outputs/default/entry-default-unsigned.hap`。

---

## 首次真机必须验的清单

本工程**已于 2027-01-02 用 DevEco Studio 26.0（SDK API 26，`HarmonyOS 26.0.1`）命令行编译通过**：`BUILD SUCCESSFUL`，`CompileArkTS` 零错误零警告，产物 `entry-default-unsigned.hap` 1633 KB。**仍未签名、仍未在真机/模拟器上跑过**，下面每条都要过一次，有问题按条回改：

| # | 验收项 | 关注点 |
| --- | --- | --- |
| 1 | 首屏能否正常渲染 | `$rawfile('www/index.html')` 是否正确解析；壳里已带失败提示与「重新加载」 |
| 2 | **localStorage 是否可用** | 最高风险项。闯关进度（`nbQuest.v1`）、实验报告草稿都依赖它，rawfile 协议下 `domStorageAccess(true)` 的实际行为必须实测 |
| 3 | 顶栏是否被状态栏压住 | 壳开了 `setWindowLayoutFullScreen(true)`，若重叠，需在网页侧注入安全区 padding，或改回非沉浸 |
| 4 | 返回键行为 | 现实现为「网页有历史就后退一格，退到底交给系统退出」。**浮层优先关闭这一层还没接**，见下方缺口 1 |
| 5 | 滑杆拖动 / canvas 绘图手感 | ArkWeb 内核与安卓 WebView 不同，拖动手感与帧率需实测 |
| 6 | 竖屏 / 横屏 / 平板 | `module.json5` 声明 phone / tablet（2in1 见缺口 6） |
| 7 | 输入法弹起时页面是否被顶变形 | 实验台没有输入框，一般无影响，仍建议点一次搜索框确认 |

---

## 已知缺口（都是"知道但本批没做"，不是遗漏）

1. **返回键的浮层优先级**：安卓端是"先关浮层/网页层级，退到底再退出"。鸿蒙侧要复刻这条，需要在网页里暴露一个约定函数（比如 `window.nbBack()` 同步返回是否已消费），再由 `Index.ets` 用 `runJavaScript` 调用。目前骨架只做了网页历史后退 —— 因为 dist 里还没有这个钩子，硬写会在真机上静默失效。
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
