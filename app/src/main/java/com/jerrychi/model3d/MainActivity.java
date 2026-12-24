package com.jerrychi.model3d;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.OpenableColumns;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.security.KeyStore;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** 把打包在 App 裡的編輯器顯示出來，並提供存檔、分享、選檔、返回鍵。 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String BASE = "https://" + HOST + "/";
    private static final int PICK = 1;
    private static final String FOLDER = "3D模型編輯器";

    private WebView web;
    private FrameLayout root;
    private ValueCallback<Uri[]> picker;
    private long lastBack;
    private boolean pageReady;

    private static class Out { Uri uri; OutputStream os; String mime, where; }
    private static class In { Uri uri; String name, type; }
    private final Map<Integer, Out> outs = new HashMap<Integer, Out>();
    private final Map<Integer, In> ins = new HashMap<Integer, In>();
    private final List<Integer> waiting = new ArrayList<Integer>();
    private int next = 1;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        root = new FrameLayout(this);
        root.setBackgroundColor(getResources().getColor(R.color.bar, getTheme()));
        web = new WebView(this);
        web.setBackgroundColor(getResources().getColor(R.color.bg, getTheme()));
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        // 避開狀態列、導覽列和鍵盤
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets i) {
                v.setPadding(i.getSystemWindowInsetLeft(), i.getSystemWindowInsetTop(), i.getSystemWindowInsetRight(), i.getSystemWindowInsetBottom());
                return i.consumeSystemWindowInsets();
            }
        });
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        if (b == null) receive(getIntent());
        web.loadUrl(BASE + "index.html");
    }

    // ---- 頁面內容：只從 App 裡讀 ----
    private class Client extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String p = u.getPath() == null ? "/" : u.getPath();
            try {
                if (p.startsWith("/incoming/")) {
                    In in; synchronized (ins) { in = ins.get(Integer.parseInt(p.substring(10))); }
                    if (in != null) return ok(in.type, getContentResolver().openInputStream(in.uri));
                } else if (!p.contains("..")) return ok(type(p), getAssets().open("www" + ("/".equals(p) ? "/index.html" : p)));
            } catch (Exception e) { /* 下面回 404 */ }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
        }
        private WebResourceResponse ok(String type, InputStream in) {
            Map<String, String> h = new HashMap<String, String>();
            h.put("Cache-Control", "no-cache");
            return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null, 200, "OK", h, in);
        }
        private String type(String p) {
            if (p.endsWith(".html") || p.equals("/")) return "text/html";
            if (p.endsWith(".js") || p.endsWith(".mjs")) return "text/javascript";
            return "application/octet-stream";
        }
        // API 24 起的方法；備用編譯法的 android.jar 是 API 23，所以不寫 @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (HOST.equals(r.getUrl().getHost())) return false;
            try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException e) { /* 沒有瀏覽器 */ }
            return true;
        }
    }

    // ---- 選檔 ----
    private class Chrome extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (picker != null) picker.onReceiveValue(null);
            picker = cb;
            boolean image = false;
            for (String a : p.getAcceptTypes()) if (a.startsWith("image/")) image = true;
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(image ? "image/*" : "*/*");
            i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
            try { startActivityForResult(i, PICK); } catch (ActivityNotFoundException e) { picker = null; cb.onReceiveValue(null); }
            return true;
        }
    }
    @Override protected void onActivityResult(int req, int res, Intent d) {
        if (req != PICK || picker == null) return;
        Uri[] r = null;
        if (res == RESULT_OK && d != null) {
            ClipData c = d.getClipData();
            if (c != null) { r = new Uri[c.getItemCount()]; for (int i = 0; i < r.length; i++) r[i] = c.getItemAt(i).getUri(); }
            else if (d.getData() != null) r = new Uri[]{d.getData()};
        }
        picker.onReceiveValue(r);
        picker = null;
    }

    // ---- 從別的 App 開啟或分享進來 ----
    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (receive(i) && pageReady) web.evaluateJavascript("window.onIncoming&&onIncoming()", null);
    }
    private boolean receive(Intent i) {
        if (i == null) return false;
        Uri u = Intent.ACTION_SEND.equals(i.getAction()) ? (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM) : Intent.ACTION_VIEW.equals(i.getAction()) ? i.getData() : null;
        if (u == null || !"content".equals(u.getScheme())) return false;
        In in = new In(); in.uri = u; in.name = "檔案";
        String t = getContentResolver().getType(u); in.type = t == null ? "application/octet-stream" : t;
        Cursor c = null;
        try { c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null); if (c != null && c.moveToFirst() && c.getString(0) != null) in.name = c.getString(0); }
        catch (Exception e) { /* 用預設檔名 */ } finally { if (c != null) c.close(); }
        synchronized (ins) { int id = next++; ins.put(id, in); waiting.add(id); }
        return true;
    }

    // ---- 返回鍵 ----
    @Override public void onBackPressed() {
        if (!pageReady) { super.onBackPressed(); return; }
        web.evaluateJavascript("!!(window.onBack&&onBack())", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) {
                if ("true".equals(v)) return;
                long now = SystemClock.elapsedRealtime();
                if (now - lastBack < 2500) finish();
                else { lastBack = now; Toast.makeText(MainActivity.this, "再按一次離開", Toast.LENGTH_SHORT).show(); }
            }
        });
    }
    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { root.removeView(web); web.destroy(); super.onDestroy(); }

    // ---- 給網頁呼叫的功能（在背景執行緒執行）----
    private class Bridge {
        @JavascriptInterface public int begin(String name) {
            try {
                String ext = name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
                String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                boolean img = ext.equals("png"), vid = ext.equals("mp4") || ext.equals("webm");
                if (mime == null || !(img || vid || ext.equals("zip") || ext.equals("json"))) mime = "application/octet-stream";
                Out o = new Out(); o.mime = mime;
                String dir = (img ? "Pictures" : vid ? "Movies" : "Download") + "/" + FOLDER;
                o.where = (img ? "相簿／圖片" : vid ? "相簿／影片" : "下載") + "／" + FOLDER;
                ContentValues v = new ContentValues();
                v.put("_display_name", name); v.put("mime_type", mime); v.put("relative_path", dir); v.put("is_pending", 1);
                o.uri = getContentResolver().insert(Uri.parse("content://media/external_primary/" + (img ? "images/media" : vid ? "video/media" : "downloads")), v);
                if (o.uri == null) return 0;
                o.os = getContentResolver().openOutputStream(o.uri);
                synchronized (outs) { int id = next++; outs.put(id, o); return id; }
            } catch (Exception e) { return 0; }
        }
        private Out get(int id) { synchronized (outs) { return outs.get(id); } }
        @JavascriptInterface public boolean chunk(int id, String b64) {
            try { get(id).os.write(Base64.decode(b64, Base64.DEFAULT)); return true; } catch (Exception e) { return false; }
        }
        @JavascriptInterface public boolean finish(int id) {
            try { Out o = get(id); o.os.close(); ContentValues v = new ContentValues(); v.put("is_pending", 0); getContentResolver().update(o.uri, v, null, null); return true; } catch (Exception e) { return false; }
        }
        @JavascriptInterface public void abort(int id) {
            try { Out o = get(id); o.os.close(); getContentResolver().delete(o.uri, null, null); } catch (Exception e) { /* 已經沒有檔案 */ }
        }
        @JavascriptInterface public String where(int id) { Out o = get(id); return o == null ? "" : o.where; }
        @JavascriptInterface public void share(int id) {
            Out o = get(id); if (o == null) return;
            Intent i = new Intent(Intent.ACTION_SEND).setType(o.mime).putExtra(Intent.EXTRA_STREAM, o.uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri("", o.uri));
            startActivity(Intent.createChooser(i, "分享").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        }
        @JavascriptInterface public String takeIncoming() {
            JSONArray a = new JSONArray();
            synchronized (ins) {
                for (int id : waiting) try { In in = ins.get(id); a.put(new JSONObject().put("url", BASE + "incoming/" + id).put("name", in.name).put("type", in.type)); } catch (Exception e) { /* 略過 */ }
                waiting.clear();
            }
            return a.toString();
        }
        @JavascriptInterface public void ready(final String css) {
            Matcher m = Pattern.compile("rgba?\\((\\d+), ?(\\d+), ?(\\d+).*").matcher(css);
            final int c = m.matches() ? Color.rgb(Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)), Integer.parseInt(m.group(3))) : Color.WHITE;
            runOnUiThread(new Runnable() { @Override public void run() {
                pageReady = true; root.setBackgroundColor(c);
                boolean light = Color.red(c) + Color.green(c) + Color.blue(c) > 380;
                View d = getWindow().getDecorView(); int f = d.getSystemUiVisibility(), bars = 0x2000 | 0x10; // 淺色背景用深色圖示
                d.setSystemUiVisibility(light ? f | bars : f & ~bars);
            } });
        }
        // API 金鑰：用手機安全晶片保管的鑰匙加密
        @JavascriptInterface public void setAI(String json) {
            try {
                Cipher c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.ENCRYPT_MODE, key());
                prefs().edit().putString("ai", Base64.encodeToString(c.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(c.doFinal(json.getBytes("UTF-8")), Base64.NO_WRAP)).apply();
            } catch (Exception e) { prefs().edit().remove("ai").apply(); }
        }
        @JavascriptInterface public String getAI() {
            try {
                String[] p = prefs().getString("ai", "").split(":"); if (p.length != 2) return "{}";
                Cipher c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(p[0], Base64.NO_WRAP)));
                return new String(c.doFinal(Base64.decode(p[1], Base64.NO_WRAP)), "UTF-8");
            } catch (Exception e) { return "{}"; }
        }
        private SharedPreferences prefs() { return getSharedPreferences("ai", MODE_PRIVATE); }
        private SecretKey key() throws Exception {
            KeyStore k = KeyStore.getInstance("AndroidKeyStore"); k.load(null);
            if (k.containsAlias("ai")) return (SecretKey) k.getKey("ai", null);
            KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            g.init(new KeyGenParameterSpec.Builder("ai", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
            return g.generateKey();
        }
    }
}
