package com.nblab.lab;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

/**
 * 物化实验室 —— 单 Activity + WebView 外壳。
 * 页面本体打包在 assets/www/index.html（由 dist 单文件复制而来），完全离线运行。
 * 启动时做一次静默自动更新检查（Updater）。
 */
public class MainActivity extends Activity {

    private WebView web;
    private long lastCheck = 0L;
    private static final long CHECK_GAP_MS = 30L * 60 * 1000;   // 半小时内不重复检查

    /* 返回键 / 侧滑「常规退出」节奏：第一次只提示，2 秒内再按一次才退出。
       v5.119 之前是「一按就 finish()」，手势侧滑时手指一划应用就没了，学生以为崩溃。 */
    private long lastExitAt = 0L;
    private static final long EXIT_GAP_MS = 2000L;
    private Toast exitToast;
    private Object backCallback;   // android.window.OnBackInvokedCallback（API 33+，反射持有避免低版本类加载）

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);

        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }

        web = new WebView(this);
        web.setBackgroundColor(0xFF0E1319);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setDisplayZoomControls(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        if (Build.VERSION.SDK_INT >= 16) {
            s.setAllowFileAccessFromFileURLs(true);
            s.setAllowUniversalAccessFromFileURLs(true);
        }

        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient());

        // 给网页一个可选的更新入口：网页里 if (window.NBAndroid) NBAndroid.checkUpdate()
        web.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public String version() {
                return "v" + Updater.myVersionName(MainActivity.this)
                        + " (" + Updater.myVersionCode(MainActivity.this) + ")";
            }

            @JavascriptInterface
            public void checkUpdate() {
                runOnUiThread(new Runnable() {
                    public void run() {
                        Updater.check(MainActivity.this, true);
                    }
                });
            }

            /* v5.102 网页把浮层都关完之后，返回键的「退应用」由网页回调这里执行，
               这样返回键的语义是：先关最上层浮层 → 再退应用，而不是一按全没了。 */
            @JavascriptInterface
            public void exit() {
                runOnUiThread(new Runnable() {
                    public void run() {
                        askExit();
                    }
                });
            }

            /* 授权版「导出报告 HTML」：WebView 不处理 blob 下载，这里直接写进系统下载目录。
               返回 "OK:路径" 或 "ERR:原因"，网页据此提示。 */
            @JavascriptInterface
            public String saveText(String name, String content) {
                try {
                    byte[] data = content.getBytes("UTF-8");
                    if (Build.VERSION.SDK_INT >= 29) {
                        android.content.ContentValues cv = new android.content.ContentValues();
                        cv.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, name);
                        cv.put(android.provider.MediaStore.MediaColumns.MIME_TYPE, "text/html");
                        cv.put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH,
                                android.os.Environment.DIRECTORY_DOWNLOADS);
                        android.net.Uri uri = getContentResolver()
                                .insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                        if (uri == null) return "ERR:无法创建文件";
                        java.io.OutputStream os = getContentResolver().openOutputStream(uri);
                        if (os == null) return "ERR:无法写入";
                        os.write(data);
                        os.close();
                        return "OK:下载/" + name;
                    }
                    java.io.File dir = getExternalFilesDir(android.os.Environment.DIRECTORY_DOWNLOADS);
                    if (dir != null && !dir.exists()) dir.mkdirs();
                    java.io.File f = new java.io.File(dir, name);
                    java.io.FileOutputStream fo = new java.io.FileOutputStream(f);
                    fo.write(data);
                    fo.close();
                    return "OK:" + f.getAbsolutePath();
                } catch (Exception e) {
                    return "ERR:" + e.getMessage();
                }
            }
        }, "NBAndroid");

        web.loadUrl("file:///android_asset/www/index.html");
        setContentView(web);
        hideSystemBars();
        web.setFocusable(true);
        web.requestFocus();
        registerBackCallback();
    }

    /* Android 13+（targetSdk 33 以上）手势返回 / 侧滑走 OnBackInvokedCallback，
       根本不会经过 onKeyDown / onBackPressed；不注册就等于「一划就 finish()」。
       这里把它接进同一套 handleBack 逻辑。 */
    private void registerBackCallback() {
        if (Build.VERSION.SDK_INT < 33) return;
        try {
            android.window.OnBackInvokedCallback cb = new android.window.OnBackInvokedCallback() {
                @Override
                public void onBackInvoked() {
                    handleBack();
                }
            };
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, cb);
            backCallback = cb;
        } catch (Throwable t) {
            backCallback = null;
        }
    }

    private void unregisterBackCallback() {
        if (Build.VERSION.SDK_INT < 33 || backCallback == null) return;
        try {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(
                    (android.window.OnBackInvokedCallback) backCallback);
        } catch (Throwable ignored) { }
        backCallback = null;
    }

    /* 统一的返回语义：网页还有可退的层级（浮层历史）就先关浮层；
       退干净了才进入「再按一次退出」。 */
    private void handleBack() {
        if (web != null && web.canGoBack()) {
            web.goBack();
            return;
        }
        askExit();
    }

    /* 网页侧 popstate 层全部关完后通过 NBAndroid.exit() 调到这里，和「退无可退」共用同一套节奏 */
    private void askExit() {
        long now = System.currentTimeMillis();
        if (now - lastExitAt <= EXIT_GAP_MS) {
            lastExitAt = 0L;
            if (exitToast != null) { exitToast.cancel(); exitToast = null; }
            finish();
            return;
        }
        lastExitAt = now;
        if (exitToast != null) exitToast.cancel();
        exitToast = Toast.makeText(this, "再按一次返回退出物化实验室", Toast.LENGTH_SHORT);
        exitToast.show();
    }

    private void hideSystemBars() {
        View d = getWindow().getDecorView();
        d.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LOW_PROFILE
                | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        if (has) hideSystemBars();
    }

    @Override
    protected void onResume() {
        super.onResume();
        // 静默检查更新：每次启动一次，之后 30 分钟内不重复
        long now = System.currentTimeMillis();
        if (now - lastCheck > CHECK_GAP_MS) {
            lastCheck = now;
            Updater.check(this, false);
        }
    }

    @Override
    public boolean onKeyDown(int code, KeyEvent e) {
        if (code == KeyEvent.KEYCODE_BACK) {
            handleBack();
            return true;
        }
        return super.onKeyDown(code, e);
    }

    /* API 32 及以下（含三键导航、老设备的物理返回键）走这里 */
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        handleBack();
    }

    @Override
    protected void onDestroy() {
        unregisterBackCallback();
        if (exitToast != null) { exitToast.cancel(); exitToast = null; }
        if (web != null) {
            web.loadUrl("about:blank");
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
