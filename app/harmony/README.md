# NB 虚拟实验室 · HarmonyOS 工程

Stage 模型 + ArkWeb，网页本体放在 `entry/src/main/resources/rawfile/nblab.html`。

## 出包步骤

1. DevEco Studio 5.0+ → **Open** → 选本目录（`app/harmony`）
2. 等首次自动同步（hvigor 依赖下载）结束
3. **File → Project Structure → Signing Configs** → 勾选 *Automatically generate signature*，登录华为账号
4. 平板开「开发者模式 + USB 调试」并连线 → 右上角 **Run ▶**
   或者 **Build → Build Hap(s)** 后：`hdc install entry/build/default/outputs/default/entry-default-signed.hap`

## 结构

```
AppScope/app.json5                     bundleName / 版本 / 图标
entry/src/main/module.json5            tablet+phone 设备类型、启动 Ability
entry/src/main/ets/entryability/       全屏沉浸 + loadContent
entry/src/main/ets/pages/Index.ets     Web($rawfile('nblab.html'))
entry/src/main/resources/rawfile/      离线网页本体（887 KB）
```

## 说明

- 纯血鸿蒙（HarmonyOS NEXT 5.x）不兼容 APK，必须用本工程的 HAP；HarmonyOS 2/3/4 两者都能装。
- 网页更新后，跑一次 `app/android/build.ps1` 会把 `dist` 同步进这里的 rawfile。