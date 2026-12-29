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

/**
 * 物化实验室 —— 单 Activity + WebView 外壳。
 * 页面本体打包在 assets/www/index.html（由 dist 单文件复制而来），完全离线运行。
 * 启动时做一次静默自动更新检查（Updater）。
 */
public class MainActivity extends Activity {

    private WebView web;
    private long lastCheck = 0L;
    private static final long CHECK_GAP_MS = 30L * 60 * 1000;   // 半小时内不重复检查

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
                        finish();
                    }
                });
            }
        }, "NBAndroid");

        web.loadUrl("file:///android_asset/www/index.html");
        setContentView(web);
        hideSystemBars();
        web.setFocusable(true);
        web.requestFocus();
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
        if (code == KeyEvent.KEYCODE_BACK && web != null && web.canGoBack()) {
            web.goBack();
            return true;
        }
        return super.onKeyDown(code, e);
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.loadUrl("about:blank");
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
