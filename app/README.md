# 物化实验室 · 安装包（Android）

网页本体始终是 `dist/物化实验室.html`（单文件、离线）。`app/android/` 是一个原生外壳，把这份 HTML 装进 WebView，从而得到桌面图标和系统级全屏。`app/harmony/` 是给 HarmonyOS NEXT 的同类外壳（ArkWeb），细节见 `app/harmony/README.md`。

> 关于鸿蒙：**HarmonyOS 4.x 及以下仍兼容安卓包**，直接装 `apk/NB-Lab.apk` 即可，不需要额外工程；只有「纯血鸿蒙」NEXT（5.0 起，已移除 AOSP 兼容层）必须走 `app/harmony/` 出 `.hap`。该工程目前是**待编译的骨架**（开发机无 DevEco SDK），首次真机验收清单见其 README。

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
└─ harmony/   HarmonyOS NEXT 外壳（ArkWeb，待装 DevEco 后编译）
    ├─ AppScope/app.json5                    包名 / versionCode / versionName
    ├─ entry/src/main/ets/pages/Index.ets    ArkWeb 容器 + 返回键 + 失败重试
    ├─ entry/src/main/resources/rawfile/www/ ← 由 tools/sync-harmony-www.mjs 同步 dist
    └─ README.md                             构建、签名与真机验收清单
```

## Android（已可直接安装）

产物：`release/NB-Lab.apk`（约 260 KB）

- 包名 `com.nblab.lab`，`minSdk 24`（Android 7.0+），`targetSdk 35`
- 桌面名称「物化实验室」，图标为蓝底白 NB
- 用调试证书自签名（`nb-debug.keystore`，口令见构建机本地说明，不入库），手机装的时候需要允许「安装未知来源应用」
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


## 自动更新（v1.3 起）

App 每次启动会静默向局域网服务拉一次 `update.json`，比较 `versionCode`，有新版就弹窗提示，点「立即更新」自动下载并调起系统安装器（同签名，覆盖安装，数据不丢）。

链路：

1. `tools/lanserve.mjs` 提供 `/update.json`，内容由 `app/android/versionCode.txt`、`versionName.txt`、`install/NB-Lab.apk` 的实时大小动态拼出，无需手工维护
2. `Updater.java`：默认源 `http://<局域网 IP>:5200/update.json`，3 秒超时；30 分钟内不重复检查；下载到外部私有目录 `Android/data/com.nblab.lab/files/update/nb-update.apk`
3. `ApkProvider.java`：把该文件以 `content://com.nblab.lab.apk/update/nb-update.apk` 交给系统安装器（targetSdk 35 下不能用 `file://`）
4. manifest 已声明 `INTERNET`、`REQUEST_INSTALL_PACKAGES`，并开 `usesCleartextTraffic="true"`（HTTP 明文在 targetSdk 28+ 默认被禁，不开连不上更新源）

手动检查入口：网页「更多 / 资料」弹窗右上角有「检查更新 · v1.3 (4)」按钮，仅在安卓外壳内出现（`window.NBAndroid` 存在时）。

两点前提：

- 平板和电脑要在同一局域网，且电脑上 `lanserve`（5200）在跑（双击 `装到平板.bat`）
- 电脑 IP 变了要改 `Updater.java` 里的 `DEFAULT_MANIFEST`，或让平板仍用原 IP：更新只走局域网，不联网
- 首次点「立即更新」系统会要求允许「物化实验室」安装未知来源应用，允许一次即可