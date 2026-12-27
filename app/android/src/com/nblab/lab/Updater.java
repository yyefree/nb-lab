package com.nblab.lab;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * 自更新：从局域网（或任意 HTTP 服务器）取 update.json，比对 versionCode，
 * 下载新版 APK 后交给系统安装器。整套只用系统 API，无第三方依赖。
 *
 * update.json 形如：
 * { "versionCode":3, "versionName":"1.2",
 *   "url":"http://192.168.1.2:5200/nb-lab.apk",
 *   "size":281000, "note":"..." }
 */
public final class Updater {

    /** 默认更新源，可在设置里改；留空则跳过自动检查 */
    private static final String DEFAULT_MANIFEST = "http://192.168.1.2:5200/update.json";
    private static final String PREF = "nblab";
    private static final String KEY_URL = "update_manifest";

    private Updater() {}

    public static String manifestUrl(Context ctx) {
        String s = ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString(KEY_URL, null);
        return s == null ? DEFAULT_MANIFEST : s;
    }

    public static void setManifestUrl(Context ctx, String url) {
        ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putString(KEY_URL, url).apply();
    }

    public static int myVersionCode(Context ctx) {
        try {
            PackageInfo pi = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            return Build.VERSION.SDK_INT >= 28 ? (int) pi.getLongVersionCode() : pi.versionCode;
        } catch (Exception e) {
            return 0;
        }
    }

    public static String myVersionName(Context ctx) {
        try {
            return ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "?";
        }
    }

    /** 在后台线程调用；回调回到主线程 */
    public static void check(final Activity act, final boolean manual) {
        final String url = manifestUrl(act);
        if (url == null || url.length() == 0) {
            if (manual) toast(act, "未设置更新源");
            return;
        }
        new Thread(new Runnable() {
            public void run() {
                try {
                    HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                    c.setConnectTimeout(3000);
                    c.setReadTimeout(3000);
                    c.setRequestProperty("Cache-Control", "no-cache");
                    final JSONObject o = new JSONObject(readAll(c.getInputStream()));
                    c.disconnect();

                    final int remoteCode = o.optInt("versionCode", 0);
                    final String remoteName = o.optString("versionName", "");
                    final String apkUrl = o.optString("url", "");
                    final String note = o.optString("note", "");
                    final int mine = myVersionCode(act);

                    act.runOnUiThread(new Runnable() {
                        public void run() {
                            if (remoteCode <= mine || apkUrl.isEmpty()) {
                                if (manual) toast(act, "已是最新版本 v" + myVersionName(act));
                                return;
                            }
                            new AlertDialog.Builder(act)
                                    .setTitle("发现新版本 v" + remoteName)
                                    .setMessage("当前 v" + myVersionName(act) + " → 新版本 v" + remoteName
                                            + (note.isEmpty() ? "" : "\n\n" + note))
                                    .setPositiveButton("立即更新", (d, w) -> download(act, apkUrl))
                                    .setNegativeButton("稍后", null)
                                    .show();
                        }
                    });
                } catch (final Exception e) {
                    if (manual) {
                        act.runOnUiThread(new Runnable() {
                            public void run() {
                                toast(act, "检查更新失败：" + e.getClass().getSimpleName());
                            }
                        });
                    }
                }
            }
        }).start();
    }

    /** 下载并调起安装 */
    public static void download(final Activity act, final String apkUrl) {
        toast(act, "开始下载更新…");
        new Thread(new Runnable() {
            public void run() {
                File target = new File(ApkProvider.dirOf(act), "nb-update.apk");
                File part = new File(ApkProvider.dirOf(act), "nb-update.apk.part");
                try {
                    HttpURLConnection c = (HttpURLConnection) new URL(apkUrl).openConnection();
                    c.setConnectTimeout(5000);
                    c.setReadTimeout(15000);
                    InputStream in = c.getInputStream();
                    FileOutputStream out = new FileOutputStream(part);
                    byte[] buf = new byte[64 * 1024];
                    int n;
                    while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                    out.flush();
                    out.close();
                    in.close();
                    c.disconnect();
                    if (target.exists()) target.delete();
                    part.renameTo(target);

                    act.runOnUiThread(new Runnable() {
                        public void run() {
                            toast(act, "下载完成，准备安装");
                            install(act, target);
                        }
                    });
                } catch (final Exception e) {
                    part.delete();
                    act.runOnUiThread(new Runnable() {
                        public void run() {
                            toast(act, "下载失败：" + e.getClass().getSimpleName());
                        }
                    });
                }
            }
        }).start();
    }

    /** 调起系统安装器（API 26+ 需要“安装未知应用”授权） */
    public static void install(final Activity act, File apk) {
        if (Build.VERSION.SDK_INT >= 26 && !act.getPackageManager().canRequestPackageInstalls()) {
            new AlertDialog.Builder(act)
                    .setTitle("需要允许安装应用")
                    .setMessage("系统要求先允许「NB虚拟实验室」安装未知来源应用，授权后返回即可继续安装。")
                    .setPositiveButton("去设置", (d, w) -> {
                        try {
                            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                    Uri.parse("package:" + act.getPackageName()));
                            act.startActivity(i);
                        } catch (Exception ignore) {}
                    })
                    .setNegativeButton("取消", null)
                    .show();
            return;
        }
        Uri u = ApkProvider.uriFor(apk);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(u, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            act.startActivity(i);
        } catch (Exception e) {
            toast(act, "无法调起安装器：" + e.getMessage());
        }
    }

    private static String readAll(InputStream in) throws Exception {
        java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
        byte[] b = new byte[4096];
        int n;
        while ((n = in.read(b)) > 0) bo.write(b, 0, n);
        in.close();
        return new String(bo.toByteArray(), "UTF-8");
    }

    private static void toast(final Activity act, final String s) {
        act.runOnUiThread(new Runnable() {
            public void run() {
                Toast.makeText(act, s, Toast.LENGTH_SHORT).show();
            }
        });
    }
}
