import { AbilityConstant, UIAbility, Want } from '@kit.AbilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { window } from '@kit.ArkUI';
import { deviceInfo } from '@kit.BasicServicesKit';

const DOMAIN: number = 0x0000;
const TAG: string = 'NbLab';
/* 2in1（PC）不支持 setWindowSystemBarEnable，编译期会报 "This API is unavailable to 2in1"，按设备类型跳过 */
const IS_PC: boolean = deviceInfo.deviceType === '2in1';

/**
 * 物化实验室 · HarmonyOS NEXT 外壳
 *
 * 只做三件事：
 *   1. 加载 entry 里唯一的页面 pages/Index（里面是 ArkWeb 容器）；
 *   2. 打开沉浸式布局，让网页自带的顶栏贴着屏幕顶部画，和安卓端观感一致；
 *   3. 保留状态栏、隐藏底部导航条，把整块屏幕交给实验台。
 *
 * 业务逻辑全部在 rawfile/www/index.html 这个单文件里，本工程不镜像任何实验室功能。
 */
export default class EntryAbility extends UIAbility {
  onCreate(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    hilog.info(DOMAIN, TAG, 'onCreate: %{public}s', want.bundleName ?? '');
  }

  onWindowStageCreate(windowStage: window.WindowStage): void {
    windowStage.loadContent('pages/Index', (err) => {
      if (err.code) {
        hilog.error(DOMAIN, TAG, 'loadContent failed: %{public}s', JSON.stringify(err));
        return;
      }
      windowStage.getMainWindow()
        .then((win: window.Window) => {
          win.setWindowLayoutFullScreen(true);
          if (!IS_PC) {
            win.setWindowSystemBarEnable(['status']);
          }
          hilog.info(DOMAIN, TAG, 'layout ready');
        })
        .catch((e: Error) => {
          hilog.warn(DOMAIN, TAG, 'window setup skipped: %{public}s', e.message);
        });
    });
  }

  onWindowStageDestroy(): void {
    hilog.info(DOMAIN, TAG, 'onWindowStageDestroy');
  }

  onForeground(): void {
  }

  onBackground(): void {
  }

  onDestroy(): void {
  }
}
