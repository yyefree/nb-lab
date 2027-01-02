import { webview } from '@kit.ArkWeb';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { BusinessError } from '@kit.BasicServicesKit';

const DOMAIN: number = 0x0000;
const TAG: string = 'NbLab';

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
  @State loadFailed: boolean = false;

  aboutToAppear(): void {
    // 调试期打开 Web 调试开关（DevEco 里可在日志面板 / chrome 系调试器审查网页）。
    // 正式发布前建议改为 false，避免调试端口暴露。
    try {
      webview.WebviewController.setWebDebuggingAccess(true);
    } catch (e) {
      const err = e as BusinessError;
      hilog.warn(DOMAIN, TAG, 'debug access not set: %{public}s', err.message);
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
   * 返回键：与安卓端一致，先让网页消费（网页内若有可后退的历史就先退一格），
   * 退到底了再交回系统，由系统退出应用。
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
    return false;
  }

  build() {
    Stack() {
      Web({ src: $rawfile('www/index.html'), controller: this.controller })
        .javaScriptAccess(true)
        .domStorageAccess(true)
        .fileAccess(true)
        .width('100%')
        .height('100%')
        .onPageEnd((event: OnPageEndEvent) => {
          hilog.info(DOMAIN, TAG, 'page end: %{public}s', event.url ?? '');
          this.loadFailed = false;
        })
        .onErrorReceive(() => {
          // 只标记失败并给出重试入口，不吞掉错误：原始错误由 ArkWeb 自己打在 hilog 里
          this.loadFailed = true;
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
