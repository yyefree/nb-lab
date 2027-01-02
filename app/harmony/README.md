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

## 首次真机必须验的清单

本工程**已于 2027-01-02 用 DevEco Studio 26.0（SDK API 26，`HarmonyOS 26.0.1`）命令行编译通过**：`BUILD SUCCESSFUL`，`CompileArkTS` 零错误零警告，产物 `entry-default-unsigned.hap` 1633 KB。

**2027-01-02 已在 DevEco 自带模拟器（MatePad Pro 13，HarmonyOS 7.0.0(26.0.1)，2880×1920）上真跑通**：`hdc install -r` 直接装未签名 hap 成功（模拟器不校验签名），`aa start` 起得来，网页正常渲染、器材取用/属性面板/拖动都可用。下表按实测结果标注：

| # | 验收项 | 实测结果 |
| --- | --- | --- |
| 1 | 首屏渲染 | 通过。`$rawfile('www/index.html')` 正常解析，顶栏「物化实验室 · 网页版 v20270101-123226 · 免费版」完整显示 |
| 2 | **localStorage** | 页面脚本读 `nbQuest.v1` 无异常，`domStorageAccess(true)` 在 rawfile 协议下可用 |
| 3 | 顶栏安全区 | 通过。沉浸式布局下顶栏未被状态栏压住 |
| 4 | 返回键行为 | 通过（本批改完）。空台面按返回只提示「再按一次返回退出物化实验室」，2 秒内再按才退出；浮层存在时先逐层关闭。器材属性面板（右侧 inspector）不算浮层，返回不会收它 —— 要收得在 `initBackKey` 的 layers 里补一条 |
| 5 | 滑杆 / canvas 手感 | 通过。`uitest uiInput drag` 拖器材可跟手移动，套装选择与画布刷新正常 |
| 6 | 竖屏 / 横屏 / 平板 | 平板横屏（2880×1920）验证通过；手机竖屏未测 |
| 7 | 输入法顶变形 | 未测（实验台无输入框） |

模拟器上跑通的关键几条命令（都在 `sdk\default\openharmony\toolchains\hdc.exe`）：

```
hdc tconn 127.0.0.1:5555          # 模拟器起在 5555，list targets 初始为 [Empty] 时手动连
hdc install -r entry-default-unsigned.hap
hdc shell power-shell wakeup      # 屏幕锁着时 aa start 会报 10106102，先唤醒再下滑解锁
hdc shell uitest uiInput swipe 1440 1500 1440 300 300
hdc shell aa start -a EntryAbility -b com.yyefree.nblab
hdc shell uitest uiInput click 2493 519     # 点「试管」取用器材（坐标按 2880×1920 折算）
hdc shell uitest uiInput keyEvent 2         # 返回键
hdc shell snapshot_display -f /data/local/tmp/x.jpeg   # 截图
```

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
