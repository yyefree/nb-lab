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
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/**
 * 自更新：从远端清单取 update.json，比对 versionCode，下载新版 APK 后交给
 * 系统安装器。整套只用系统 API，无第三方依赖。
 *
 * 更新源以国内可达为准：默认先走 AtomGit（仓库 apk/ 目录 + 根 update.json），
 * 取不到再回退局域网（开发机 5200）；也可用 setManifestUrl() 指定单一源覆盖。
 *
 * update.json 形如：
 * { "versionCode":2026123003, "versionName":"4.25",
 *   "url":"https://atomgit.com/api/v5/repos/oYiFei123456/nb-lab/raw/apk/NB-Lab.apk?ref=main",
 *   "urlFallback":"https://raw.githubusercontent.com/yyefree/nb-lab/main/apk/NB-Lab.apk",
 *   "size":650000, "sha256":"…", "note":"..." }
 *
 * 完整性：清单带了 size / sha256 就必须对上才允许调起安装器；对不上直接删包换备用源，
 * 避免 CDN 截断或中途改包被装进去（v5.115 起）。
 */
public final class Updater {

    /** AtomGit 主源（国内）：raw 走 API v5，文本与二进制均返回原始字节 */
    private static final String MANIFEST_ATOMGIT =
            "https://atomgit.com/api/v5/repos/oYiFei123456/nb-lab/raw/update.json?ref=main";
    /** 局域网兜底（开发机 5200 端口发 update.json） */
    private static final String MANIFEST_LAN = "http://192.168.1.2:5200/update.json";
    private static final String PREF = "nblab";
    private static final String KEY_URL = "update_manifest";

    private Updater() {}

    /** 候选清单地址：用户自填优先，否则 AtomGit → 局域网 */
    public static String[] manifestUrls(Context ctx) {
        String s = ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString(KEY_URL, null);
        if (s != null && s.trim().length() > 0) return new String[] { s.trim() };
        return new String[] { MANIFEST_ATOMGIT, MANIFEST_LAN };
    }

    public static String manifestUrl(Context ctx) {
        return manifestUrls(ctx)[0];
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
        final String[] urls = manifestUrls(act);
        if (urls.length == 0) {
            if (manual) toast(act, "未设置更新源");
            return;
        }
        new Thread(new Runnable() {
            public void run() {
                JSONObject o = null;
                String lastErr = null;
                for (int i = 0; i < urls.length; i++) {
                    try {
                        o = fetchJson(urls[i]);
                        break;
                    } catch (Exception e) {
                        lastErr = e.getClass().getSimpleName();
                    }
                }
                if (o == null) {
                    final String msg = lastErr == null ? "无可用更新源" : lastErr;
                    if (manual) {
                        act.runOnUiThread(new Runnable() {
                            public void run() {
                                toast(act, "检查更新失败：" + msg);
                            }
                        });
                    }
                    return;
                }

                final int remoteCode = o.optInt("versionCode", 0);
                final String remoteName = o.optString("versionName", "");
                final String apkUrl = o.optString("url", "");
                final String apkFallback = o.optString("urlFallback", "");
                final long apkSize = o.optLong("size", 0);
                final String apkSha = o.optString("sha256", "").trim().toLowerCase();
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
                                .setPositiveButton("立即更新", (d, w) -> download(act, apkUrl, apkFallback, apkSize, apkSha))
                                .setNegativeButton("稍后", null)
                                .show();
                    }
                });
            }
        }).start();
    }

    /** 取清单 JSON：追加时间戳破 CDN 缓存，失败抛异常交给调用方换下一个源 */
    private static JSONObject fetchJson(String url) throws Exception {
        String full = url + (url.indexOf('?') >= 0 ? "&" : "?") + "_t=" + System.currentTimeMillis();
        HttpURLConnection c = (HttpURLConnection) new URL(full).openConnection();
        try {
            c.setConnectTimeout(6000);
            c.setReadTimeout(6000);
            c.setRequestProperty("Cache-Control", "no-cache");
            c.setRequestProperty("Accept", "application/json, text/plain, */*");
            return new JSONObject(readAll(c.getInputStream()));
        } finally {
            c.disconnect();
        }
    }

    /** 下载并调起安装：主地址失败再试备用地址；清单要求以清单为准 */
    public static void download(final Activity act, final String apkUrl, final String apkFallback) {
        download(act, apkUrl, apkFallback, 0, "");
    }

    public static void download(final Activity act, final String apkUrl, final String apkFallback,
                                final long expSize, final String expSha) {
        toast(act, "开始下载更新…");
        new Thread(new Runnable() {
            public void run() {
                final File target = new File(ApkProvider.dirOf(act), "nb-update.apk");
                String[] tries = (apkFallback == null || apkFallback.length() == 0)
                        ? new String[] { apkUrl } : new String[] { apkUrl, apkFallback };
                String err = null;
                for (int i = 0; i < tries.length; i++) {
                    String why = fetchTo(tries[i], target, expSize, expSha);
                    if (why == null) {
                        act.runOnUiThread(new Runnable() {
                            public void run() {
                                toast(act, "下载完成，准备安装");
                                install(act, target);
                            }
                        });
                        return;
                    }
                    err = "第 " + (i + 1) + " 个地址：" + why;
                }
                final String msg = err == null ? "未知错误" : err;
                act.runOnUiThread(new Runnable() {
                    public void run() {
                        toast(act, "下载失败：" + msg);
                    }
                });
            }
        }).start();
    }

    /** 兼容旧调用：只有主地址 */
    public static void download(Activity act, String apkUrl) {
        download(act, apkUrl, "");
    }

    /** 单地址下载到 .part 再改名；成功返回 null，失败返回原因（原文直接给用户看） */
    private static String fetchTo(String apkUrl, File target, long expSize, String expSha) {
        File part = new File(target.getParentFile(), "nb-update.apk.part");
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(apkUrl).openConnection();
            c.setConnectTimeout(8000);
            c.setReadTimeout(20000);
            c.setRequestProperty("Cache-Control", "no-cache");
            InputStream in = c.getInputStream();
            FileOutputStream out = new FileOutputStream(part);
            byte[] buf = new byte[64 * 1024];
            int n;
            long got = 0;
            while ((n = in.read(buf)) > 0) { out.write(buf, 0, n); got += n; }
            out.flush();
            out.close();
            in.close();
            // 完整性：清单里声明了 size / sha256 就必须对上
            if (expSize > 0 && got != expSize) {
                part.delete();
                return "包大小不符（下载 " + got + " / 期望 " + expSize + "）";
            }
            if (expSha != null && expSha.length() > 0 && !expSha.equals(sha256Of(part))) {
                part.delete();
                return "包校验失败（sha256 不符）";
            }
            if (target.exists()) target.delete();
            return part.renameTo(target) ? null : "改名失败";
        } catch (Exception e) {
            part.delete();
            return e.getClass().getSimpleName();
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** 文件 SHA-256 小写十六进制；出错返回空串（调用方按校验不过处理） */
    private static String sha256Of(File f) {
        FileInputStream in = null;
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            in = new FileInputStream(f);
            byte[] buf = new byte[64 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
            byte[] d = md.digest();
            StringBuilder sb = new StringBuilder(d.length * 2);
            for (byte b : d) sb.append(Character.forDigit((b >> 4) & 0xF, 16)).append(Character.forDigit(b & 0xF, 16));
            return sb.toString();
        } catch (Exception e) {
            return "";
        } finally {
            if (in != null) try { in.close(); } catch (Exception ignore) {}
        }
    }

    /** 调起系统安装器（API 26+ 需要“安装未知应用”授权） */
    public static void install(final Activity act, File apk) {
        if (Build.VERSION.SDK_INT >= 26 && !act.getPackageManager().canRequestPackageInstalls()) {
            new AlertDialog.Builder(act)
                    .setTitle("需要允许安装应用")
                    .setMessage("系统要求先允许「物化实验室」安装未知来源应用，授权后返回即可继续安装。")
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
