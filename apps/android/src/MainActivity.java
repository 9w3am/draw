package io.github.w3am.draw;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.*;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.JSONObject;

/** 그려 줘 안드로이드 앱. 사이트를 열고 저장, 붙여 넣기, 그림 고르기를 이어 준다. */
public class MainActivity extends Activity {
    static final String HOST = "9w3am.github.io", ORIGIN = "https://" + HOST, URL = ORIGIN + "/draw/";
    WebView web; ValueCallback<Uri[]> picking;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this); web.setBackgroundColor(Color.WHITE); web.setOverScrollMode(android.view.View.OVER_SCROLL_NEVER); setContentView(web);
        WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW); s.setTextZoom(100);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))
            WebViewCompat.addWebMessageListener(web, "GeuryeoApp", Collections.singleton(ORIGIN), (v, m, from, main, reply) -> { if (main) reply.postMessage(answer(m.getData())); });
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT))
            WebViewCompat.addDocumentStartJavaScript(web, asset("google.js"), new HashSet<>(Arrays.asList("https://www.google.com", "https://www.google.co.kr")));
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (!r.isForMainFrame() || HOST.equals(r.getUrl().getHost())) return false;
                String k = r.getUrl().getScheme();
                if ("https".equals(k) || "http".equals(k)) try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException e) { }
                return true;
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (!r.isForMainFrame() || isFinishing()) return; v.loadUrl("about:blank");
                new AlertDialog.Builder(MainActivity.this).setMessage("인터넷에 연결되지 않았어요.").setCancelable(false).setPositiveButton("다시 열기", (d, w) -> web.loadUrl(URL)).setNegativeButton("닫기", (d, w) -> finish()).show();
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picking != null) picking.onReceiveValue(null); picking = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                try { startActivityForResult(i, 1); } catch (ActivityNotFoundException e) { picking = null; return false; } return true;
            }
        });
        if (b == null || web.restoreState(b) == null) web.loadUrl(URL);
    }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }

    @Override protected void onActivityResult(int q, int r, Intent d) {
        if (q != 1 || picking == null) return; Uri[] out = null;
        if (r == RESULT_OK && d != null) { ClipData c = d.getClipData(); if (c != null) { out = new Uri[c.getItemCount()]; for (int i = 0; i < out.length; i++) out[i] = c.getItemAt(i).getUri(); } else if (d.getData() != null) out = new Uri[]{ d.getData() }; }
        picking.onReceiveValue(out); picking = null;
    }

    String answer(String text) {
        JSONObject out = new JSONObject();
        try {
            JSONObject in = new JSONObject(text); out.put("id", in.getInt("id"));
            if ("save".equals(in.getString("t"))) out.put("ok", save(in.getString("name"), in.getString("type"), Base64.decode(in.getString("data"), Base64.DEFAULT)));
            else if ("paste".equals(in.getString("t"))) paste(out);
        } catch (Exception e) { }
        return out.toString();
    }
    boolean save(String name, String type, byte[] d) {
        boolean pic = type.startsWith("image/"); ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.DISPLAY_NAME, name); v.put(MediaStore.MediaColumns.MIME_TYPE, type);
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, (pic ? Environment.DIRECTORY_PICTURES : Environment.DIRECTORY_DOWNLOADS) + "/그려 줘"); v.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri u = null;
        try {
            u = getContentResolver().insert(pic ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI : MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(d); }
            v.clear(); v.put(MediaStore.MediaColumns.IS_PENDING, 0); getContentResolver().update(u, v, null, null); return true;
        } catch (Exception e) { if (u != null) getContentResolver().delete(u, null, null); return false; }
    }
    void paste(JSONObject out) throws Exception {
        ClipboardManager m = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE); ClipData c = m.getPrimaryClip(); if (c == null || c.getItemCount() == 0) return; ClipData.Item i = c.getItemAt(0);
        if (i.getUri() != null) { String t = getContentResolver().getType(i.getUri()); if (t != null && t.startsWith("image/")) try (InputStream s = getContentResolver().openInputStream(i.getUri())) { byte[] d = all(s); out.put("type", t); out.put("data", Base64.encodeToString(d, Base64.NO_WRAP)); return; } }
        CharSequence t = i.getText(); if (t != null) out.put("text", t.toString());
    }
    static byte[] all(InputStream s) throws IOException { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int n; while ((n = s.read(b)) > 0) { o.write(b, 0, n); if (o.size() > 40 << 20) throw new IOException("big"); } return o.toByteArray(); }
    String asset(String n) { try (InputStream s = getAssets().open(n)) { return new String(all(s), StandardCharsets.UTF_8); } catch (IOException e) { return ""; } }
}
