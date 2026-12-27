# 物化实验室 · 安装包（Android / HarmonyOS）

网页本体始终是 `dist/物化实验室.html`（单文件、离线）。`app/` 下只是两种原生外壳，把这份 HTML 装进 WebView / ArkWeb，从而得到桌面图标和系统级全屏。

```
app/
├─ android/   免 Gradle 的 APK 构建工程（build-tools 直出）
│   ├─ AndroidManifest.xml
│   ├─ src/com/nblab/lab/MainActivity.java   WebView 外壳
│   ├─ res/mipmap-*/ic_launcher.png          启动图标（tools/mkicon.mjs 生成）
│   ├─ assets/www/index.html                 ← 由 build.ps1 自动同步 dist
│   ├─ build.ps1                             一键构建
│   ├─ versionStamp.txt                      当日构建序号（yyyyMMdd:seq）
│   └─ versionCode.txt                       当前 versionCode（由 build.ps1 回写，仅作参考）
└─ harmony/   DevEco Studio 工程（Stage 模型 + ArkWeb）
    ├─ AppScope/、entry/…                    工程骨架
    └─ entry/src/main/resources/rawfile/nblab.html   ← 同一份 HTML
```

## Android（已可直接安装）

产物：`release/NB-Lab.apk`（约 260 KB）

- 包名 `com.nblab.lab`，`minSdk 24`（Android 7.0+），`targetSdk 35`
- 桌面名称「物化实验室」，图标为蓝底白 NB
- 用调试证书自签名（`nb-debug.keystore`，口令都是 `android`），手机装的时候需要允许「安装未知来源应用」
- 横屏为主（`sensorLandscape`），系统栏全隐，屏幕常亮

### 版本号规则（2026-12-27 起）

- `versionCode = YYYYMMDD × 100 + 当日序号`（例：`2026122702` = 2026-12-27 第 2 次出包），由 `build.ps1` 读 `versionStamp.txt` 自动推导，当天多次构建序号自增（上限 99）
- `versionName = 主版本.次版本`，每次出包自动次版本 +1（4.4 → 4.5 …）
- 为什么不用小整数自增：历史包曾出现 versionCode 落后于已安装版本，安装器报「已存在更高版本，无法打开」；日期型编码跨批次天然单调递增，覆盖安装不会再被拦
- 网页版本号仍跟随打包时间戳 `vYYYYMMDD-HHMMSS`，与 APK 各自独立

重新构建：

```powershell
node tools/build.mjs                                   # 先出 dist
powershell -ExecutionPolicy Bypass -File app\android\build.ps1
```

首跑需要工具链（只需一次），默认从本聊天目录下的 `.build\` 取：

```
.build\jdk    JDK 17（Adoptium）
.build\bt     Android build-tools 34.0.0
.build\plat   Android platform 35（android.jar）
```

换机器时把这三个目录放到任意位置，设 `$env:NB_TOOLS` 指向它们即可。

> 构建踩坑记录（PowerShell 5.1）：数组传给原生 exe 会在 `:` 处被拆开，故 javac 走 `@argfile`（路径必须正斜杠）、d8/aapt2/zipalign/apksigner 一律 `cmd /c` 拼单行；签名必须用纯 ASCII 输出名，中文文件名会在 cmd 代码页里变坏。

## HarmonyOS（需 DevEco Studio 出包）

`.hap` 必须由华为账号自动签名，命令行无法凭空生成可用签名，所以这里给的是**可直接打开的 DevEco 工程**：

1. DevEco Studio（5.0 及以上）→ Open → 选 `app/harmony`
2. 首次打开会提示同步 hvigor 依赖，等它跑完
3. 菜单 File → Project Structure → Signing Configs → 勾 **Automatically generate signature**（登录华为账号）
4. 连上平板（开发者模式 + USB 调试）→ 右上角 Run ▶，或 Build → Build Hap(s) 出包后 `hdc install`

工程要点：

- `bundleName` = `com.nblab.lab`，`compatibleSdkVersion` = `5.0.0(12)`，设备类型含 `tablet / phone / 2in1`
- 页面 `pages/Index.ets` 用 `Web({ src: $rawfile('nblab.html') })` 加载离线网页，关缩放、开 DOM 存储
- `EntryAbility` 里 `setWindowLayoutFullScreen(true)` + `setWindowSystemBarEnable([])`，实验台铺满整屏
- 网页本体在 `entry/src/main/resources/rawfile/nblab.html`，与 Android 的 assets 同源，更新时重新跑一次 `build.ps1` 即可同步

> 注意：HarmonyOS NEXT（5.0，纯血鸿蒙）不跑 Android APK，必须用这里的 HAP；HarmonyOS 2/3/4 两者都能装。

---

## 自动更新（v1.3 起）

App 每次启动会静默向局域网服务拉一次 `update.json`，比较 `versionCode`，有新版就弹窗提示，点「立即更新」自动下载并调起系统安装器（同签名，覆盖安装，数据不丢）。

链路：

1. `tools/lanserve.mjs` 提供 `/update.json`，内容由 `app/android/versionCode.txt`、`versionName.txt`、`install/NB-Lab.apk` 的实时大小动态拼出，无需手工维护
2. `Updater.java`：默认源 `http://192.168.1.2:5200/update.json`，3 秒超时；30 分钟内不重复检查；下载到外部私有目录 `Android/data/com.nblab.lab/files/update/nb-update.apk`
3. `ApkProvider.java`：把该文件以 `content://com.nblab.lab.apk/update/nb-update.apk` 交给系统安装器（targetSdk 35 下不能用 `file://`）
4. manifest 已声明 `INTERNET`、`REQUEST_INSTALL_PACKAGES`，并开 `usesCleartextTraffic="true"`（HTTP 明文在 targetSdk 28+ 默认被禁，不开连不上更新源）

手动检查入口：网页「更多 / 资料」弹窗右上角有「检查更新 · v1.3 (4)」按钮，仅在安卓外壳内出现（`window.NBAndroid` 存在时）。

两点前提：

- 平板和电脑要在同一局域网，且电脑上 `lanserve`（5200）在跑（双击 `装到平板.bat`）
- 电脑 IP 变了要改 `Updater.java` 里的 `DEFAULT_MANIFEST`，或让平板仍用原 IP：更新只走局域网，不联网
- 首次点「立即更新」系统会要求允许「物化实验室」安装未知来源应用，允许一次即可