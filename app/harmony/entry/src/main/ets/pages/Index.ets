import { webview } from '@kit.ArkWeb';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { bundleManager, common, Want } from '@kit.AbilityKit';
import { window, promptAction } from '@kit.ArkUI';
import { http } from '@kit.NetworkKit';

const DOMAIN: number = 0x0000;
const TAG: string = 'NbLab';
/* Web 调试开关：只有本地调试构建才打开。发布包（HAP 已上架发行版）必须保持 false，
   否则 ArkWeb 会为调试留出端口与额外检查，既拖慢首屏也把调试面暴露到本机。 */
const WEB_DEBUG: boolean = false;

/* 升级清单：与安卓端共用仓库根的 update.json，安卓读顶层字段，鸿蒙读 harmony 段。
   AtomGit 的 raw 只认 /api/v5/repos/<user>/<repo>/raw/<path>?ref=<branch> 这一种形态，
   其它域名形态会 404/418；GitHub raw 作备用。 */
const UPDATE_URL: string = 'https://atomgit.com/api/v5/repos/oYiFei123456/nb-lab/raw/update.json?ref=main';
const UPDATE_URL_BACKUP: string = 'https://raw.githubusercontent.com/yyefree/nb-lab/main/update.json';
const RELEASE_PAGE: string = 'https://atomgit.com/oYiFei123456/nb-lab/releases';

interface HarmonyUpdate {
  versionCode: number;
  versionName: string;
  url: string;
  page: string;
  size: number;
  sha256: string;
  note: string;
}

interface UpdateManifest {
  harmony?: HarmonyUpdate;
}

/**
 * 提供给网页的壳桥，名字与安卓端保持一致：window.NBAndroid
 * 网页 src/app/backkey.js 在浮层全部关完后会调 NBAndroid.exit()，
 * 这里接到和「退无可退」同一套节奏上，返回键/侧滑手势/网页回调三条路行为一致。
 *
 * version()/checkUpdate() 让网页 src/main.js 的 bindUpdateEntry() 认得这颗桥：
 * 它只要求 window.NBAndroid 上有 checkUpdate 函数，就会把「检查更新」按钮显示出来，
 * 按钮文案用 version() 的返回值拼在末尾，所以网页侧不需要为鸿蒙另开分支。
 */
class ShellBridge {
  onExit: () => void = () => { };
  onCheck: () => void = () => { };
  versionName: string = '';

  exit(): void {
    this.onExit();
  }

  version(): string {
    return this.versionName;
  }

  checkUpdate(): void {
    this.onCheck();
  }
}

/**
 * 唯一页面：一个铺满屏幕的 ArkWeb 容器，加载 rawfile/www/index.html。
 *
 * 为什么用 rawfile 而不是远程地址：物化实验室要求离线可用（实验台本身不联网），
 * 网页包已打包成单个 HTML，CSS/JS 全部内联，放进 rawfile 后不需要任何外部请求。
 *
 * 需要保持开启的能力：
 *   - javaScriptAccess：整个实验台都是 JS 驱动的；
 *   - domStorageAccess：知识闯关进度、实验报告草稿存在 localStorage（键 nbQuest.v1 等）；
 *   - fileAccess：rawfile 走本地资源协议，关掉后页面里的相对引用会取不到。
 */
@Entry
@Component
struct Index {
  private controller: webview.WebviewController = new webview.WebviewController();
  private bridge: ShellBridge = new ShellBridge();
  private lastExitAt: number = 0;
  private sizeWatcher: boolean = false;
  @State loadFailed: boolean = false;

  aboutToAppear(): void {
    // 调试期打开 Web 调试开关（DevEco 里可在日志面板 / chrome 系调试器审查网页）。
    // 发布包里 WEB_DEBUG 为 false，不会留下调试端口。
    if (WEB_DEBUG) {
      try {
        webview.WebviewController.setWebDebuggingAccess(true);
      } catch (e) {
        const err = e as BusinessError;
        hilog.warn(DOMAIN, TAG, 'debug access not set: %{public}s', err.message);
      }
    }
    this.bridge.onExit = () => this.askExit();
    this.bridge.onCheck = () => this.doCheckUpdate();
    this.bridge.versionName = this.selfVersionName();
  }

  /**
   * 手机竖屏顶栏避让系统状态栏。
   *
   * 为什么需要：EntryAbility 开了沉浸式（setWindowLayoutFullScreen(true)），网页铺满整块屏幕，
   * 鸿蒙手机的状态栏（时间/电量）画在网页上面，会压住网页顶栏的「物化」logo 与页签。
   * 平板的状态栏在沉浸式下不显示，所以这个缺陷只在手机竖屏暴露。
   *
   * 做法：把状态栏高度（vp）注入成 CSS 变量 --nb-safe-top，styles/touch.css 的 ≤640px 档
   * 用它给顶栏补高度。只在窄窗口（≤640vp，即手机竖屏）注入，平板/大窗保持 0，视觉不变。
   */
  private applySafeTop(): void {
    try {
      const ctx = this.getUIContext().getHostContext() as common.UIAbilityContext;
      window.getLastWindow(ctx).then((win: window.Window) => {
        const rect = win.getWindowProperties().windowRect;
        let topVp = 0;
        if (this.getUIContext().px2vp(rect.width) <= 640) {
          const area = win.getWindowAvoidArea(window.AvoidAreaType.TYPE_SYSTEM);
          topVp = Math.round(this.getUIContext().px2vp(area.topRect.height));
        }
        this.controller.runJavaScript(
          `document.documentElement.style.setProperty('--nb-safe-top','${topVp}px')`
        ).catch((e: BusinessError) => {
          hilog.warn(DOMAIN, TAG, 'inject safe top failed: %{public}s', e.message);
        });
      }).catch((e: BusinessError) => {
        hilog.warn(DOMAIN, TAG, 'window not ready for safe top: %{public}s', e.message);
      });
    } catch (e) {
      const err = e as BusinessError;
      hilog.warn(DOMAIN, TAG, 'safe top skipped: %{public}s', err.message);
    }
  }

  /** 屏幕旋转/分屏会改变宽度，重新判断一次是否需要注入安全区（只绑定一次监听）。 */
  private watchWindowSize(): void {
    if (this.sizeWatcher) return;
    this.sizeWatcher = true;
    try {
      const ctx = this.getUIContext().getHostContext() as common.UIAbilityContext;
      window.getLastWindow(ctx).then((win: window.Window) => {
        win.on('windowSizeChange', () => this.applySafeTop());
      }).catch((e: BusinessError) => {
        hilog.warn(DOMAIN, TAG, 'windowSizeChange not bound: %{public}s', e.message);
      });
    } catch (e) {
      const err = e as BusinessError;
      hilog.warn(DOMAIN, TAG, 'size watcher skipped: %{public}s', err.message);
    }
  }

  private retry(): void {
    this.loadFailed = false;
    try {
      this.controller.loadUrl($rawfile('www/index.html'));
    } catch (e) {
      const err = e as BusinessError;
      hilog.error(DOMAIN, TAG, 'reload failed: %{public}s', err.message);
    }
  }

  /**
   * 退应用：与安卓端节奏一致，第一次按只提示「再按一次返回退出物化实验室」，
   * 2 秒内再按一次才真正退出，避免学生按错一下就把整个实验台关掉。
   */
  private askExit(): void {
    const now = Date.now();
    if (now - this.lastExitAt < 2000) {
      this.lastExitAt = 0;
      try {
        const ctx = this.getUIContext().getHostContext() as common.UIAbilityContext;
        ctx.terminateSelf();
      } catch (e) {
        const err = e as BusinessError;
        hilog.error(DOMAIN, TAG, 'terminateSelf failed: %{public}s', err.message);
      }
      return;
    }
    this.lastExitAt = now;
    try {
      this.getUIContext().getPromptAction().showToast({ message: '再按一次返回退出物化实验室', duration: 2000 });
    } catch (e) {
      const err = e as BusinessError;
      hilog.warn(DOMAIN, TAG, 'toast failed: %{public}s', err.message);
    }
  }

  /**
   * 返回键：与安卓端一致，先让网页消费（网页首屏有哨兵记录，accessBackward 恒为真，
   * 有浮层时 popstate 会逐层关闭），退到底了网页回调 NBAndroid.exit() 回到 askExit()。
   */
  onBackPress(): boolean {
    try {
      if (this.controller.accessBackward()) {
        this.controller.backward();
        return true;
      }
    } catch (e) {
      // 页面还没加载完时控制器会抛错，忽略即可
    }
    this.askExit();
    return true;
  }

  /* ---------------- 应用内升级检查 ---------------- */

  /**
   * 为什么只能「检查 + 引导下载」而不能像安卓那样自己装：
   * 装 HAP 要走 @ohos.bundle.installer，那是系统接口、需要 ohos.permission.INSTALL_BUNDLE，
   * 普通应用与 app_gallery 分发包都拿不到。鸿蒙的正规升级路径是应用市场统一推送，
   * 侧载场景下只能把用户送到下载页，由用户自己确认安装。
   */

  /** 自身版本号，读不到的降级成 0 / 空串（不影响实验台本体）。 */
  private selfVersionCode(): number {
    try {
      return bundleManager.getBundleInfoForSelfSync(bundleManager.BundleFlag.GET_BUNDLE_INFO_DEFAULT).versionCode;
    } catch (e) {
      const err = e as BusinessError;
      hilog.warn(DOMAIN, TAG, 'self version code unavailable: %{public}s', err.message);
      return 0;
    }
  }

  private selfVersionName(): string {
    try {
      return bundleManager.getBundleInfoForSelfSync(bundleManager.BundleFlag.GET_BUNDLE_INFO_DEFAULT).versionName;
    } catch (e) {
      return '';
    }
  }

  private toast(msg: string): void {
    try {
      this.getUIContext().getPromptAction().showToast({ message: msg, duration: 2000 });
    } catch (e) {
      const err = e as BusinessError;
      hilog.warn(DOMAIN, TAG, 'toast failed: %{public}s', err.message);
    }
  }

  /** 用浏览器打开下载页：鸿蒙没有「代装」权限，只能把用户交到能下载的地方。 */
  private openReleasePage(uri: string): void {
    try {
      const ctx = this.getUIContext().getHostContext() as common.UIAbilityContext;
      const want: Want = {
        action: 'ohos.want.action.viewData',
        entities: ['entity.system.browsable'],
        uri: uri
      };
      ctx.startAbility(want).catch((e: BusinessError) => {
        hilog.warn(DOMAIN, TAG, 'open page failed: %{public}s', e.message);
        this.toast('没有可用浏览器，请手动打开 ' + RELEASE_PAGE);
      });
    } catch (e) {
      const err = e as BusinessError;
      hilog.warn(DOMAIN, TAG, 'open page skipped: %{public}s', err.message);
      this.toast('没有可用浏览器，请手动打开 ' + RELEASE_PAGE);
    }
  }

  private fetchManifest(url: string): Promise<string> {
    return new Promise<string>((resolve: (v: string) => void, reject: (e: Error) => void) => {
      const req = http.createHttp();
      req.request(url, {
        method: http.RequestMethod.GET,
        expectDataType: http.HttpDataType.STRING,
        connectTimeout: 8000,
        readTimeout: 8000,
        header: { 'Accept': 'application/json, text/plain, */*' }
      }).then((resp: http.HttpResponse) => {
        req.destroy();
        if (resp.responseCode === 200 && typeof resp.result === 'string') {
          resolve(resp.result);
        } else {
          reject(new Error('HTTP ' + resp.responseCode));
        }
      }).catch((e: BusinessError) => {
        req.destroy();
        reject(new Error(e.message));
      });
    });
  }

  private doCheckUpdate(): void {
    this.toast('正在检查更新…');
    this.fetchManifest(UPDATE_URL)
      .catch(() => this.fetchManifest(UPDATE_URL_BACKUP))
      .then((text: string) => this.handleManifest(text))
      .catch((e: Error) => {
        hilog.warn(DOMAIN, TAG, 'check update failed: %{public}s', e.message);
        this.toast('检查更新失败，请稍后再试');
      });
  }

  private handleManifest(text: string): void {
    let mf: UpdateManifest | null = null;
    try {
      mf = JSON.parse(text) as UpdateManifest;
    } catch (e) {
      this.toast('升级清单格式不对');
      return;
    }
    const h: HarmonyUpdate | undefined = mf?.harmony;
    if (!h || typeof h.versionCode !== 'number') {
      this.toast('清单里还没有鸿蒙版本信息');
      return;
    }
    const localCode = this.selfVersionCode();
    const localName = this.selfVersionName();
    if (h.versionCode <= localCode) {
      this.toast('已是最新版本 v' + localName);
      return;
    }
    const sizeMb = (h.size / 1048576).toFixed(1);
    const msg = '当前 v' + localName + '，最新 v' + h.versionName + '（' + sizeMb + ' MB）。\n\n'
      + (h.note ?? '') + '\n\n鸿蒙不允许应用内静默安装：点「去下载」会打开下载页，下载后请手动安装。';
    try {
      this.getUIContext().getPromptAction().showDialog({
        title: '发现新版本 v' + h.versionName,
        message: msg,
        buttons: [{ text: '稍后', color: '#5b6c86' }, { text: '去下载', color: '#1a6fe8' }]
      }).then((res: promptAction.ShowDialogSuccessResponse) => {
        if (res.index === 1) {
          this.openReleasePage(h.page || h.url || RELEASE_PAGE);
        }
      }).catch((e: BusinessError) => {
        hilog.warn(DOMAIN, TAG, 'update dialog failed: %{public}s', e.message);
        this.toast('发现新版本 v' + h.versionName + '，请打开 ' + RELEASE_PAGE);
      });
    } catch (e) {
      const err = e as BusinessError;
      hilog.warn(DOMAIN, TAG, 'update dialog skipped: %{public}s', err.message);
      this.toast('发现新版本 v' + h.versionName + '，请打开 ' + RELEASE_PAGE);
    }
  }

  build() {
    Stack() {
      Web({ src: $rawfile('www/index.html'), controller: this.controller })
        .javaScriptAccess(true)
        .domStorageAccess(true)
        .fileAccess(true)
        .javaScriptProxy({
          object: this.bridge,
          name: 'NBAndroid',
          methodList: ['exit', 'version', 'checkUpdate'],
          controller: this.controller
        })
        .width('100%')
        .height('100%')
        .onPageEnd((event: OnPageEndEvent) => {
          hilog.info(DOMAIN, TAG, 'page end: %{public}s', event.url ?? '');
          this.loadFailed = false;
          // 页面加载完再注入才有 document 可写；绑定监听放在这里同样只做一次
          this.watchWindowSize();
          this.applySafeTop();
        })
        .onErrorReceive((event: OnErrorReceiveEvent) => {
          // 只认主文档失败：子资源（图标等）取不到不该把整页盖成「加载失败」，
          // 之前任何一次子资源报错都会弹出重试浮层。
          if (event.request.isMainFrame()) {
            this.loadFailed = true;
          }
        })

      if (this.loadFailed) {
        Column({ space: 12 }) {
          Text('实验台加载失败')
            .fontSize(16)
            .fontColor('#5b6c86')
          Text('网页包可能没有同步进 rawfile/www，\n请在工程根目录执行 node tools/sync-harmony-www.mjs 后重新构建。')
            .fontSize(13)
            .fontColor('#8493a8')
            .textAlign(TextAlign.Center)
          Button('重新加载')
            .fontSize(14)
            .onClick(() => this.retry())
        }
        .width('80%')
        .padding(20)
        .backgroundColor('#ffffff')
        .borderRadius(12)
      }
    }
    .width('100%')
    .height('100%')
    .backgroundColor('#eef5fb')
  }
}
