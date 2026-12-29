package vn.kumo.napdi;
import android.app.Activity;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;

public class Main extends Activity {
  private WebView web;
  private static final String HOME = "file:///android_asset/index.html";
  private void immersive() {
    getWindow().getDecorView().setSystemUiVisibility(
      View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN |
      View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
      View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }
  public void onWindowFocusChanged(boolean focus) {
    super.onWindowFocusChanged(focus);
    if (focus) immersive();
  }
  public void onCreate(Bundle state) {
    super.onCreate(state);
    immersive();
    web = new WebView(this);
    web.setBackgroundColor(0xff152f43);
    web.setKeepScreenOn(true);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setAllowUniversalAccessFromFileURLs(false);
    web.setWebViewClient(new WebViewClient(){
      public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){
        return !("https".equals(req.getUrl().getScheme()) &&
          "nap-di-3d-toan.onrender.com".equals(req.getUrl().getHost()));
      }
      public void onReceivedError(WebView view,WebResourceRequest req,WebResourceError error){
        if(req.isForMainFrame() && !HOME.equals(req.getUrl().toString())){
          android.widget.Toast.makeText(Main.this,"Không thể kết nối máy chủ",0).show();
          view.loadUrl(HOME);
        }
      }
    });
    setContentView(web);
    web.loadUrl(HOME);
  }
  public void onBackPressed(){
    if (!HOME.equals(web.getUrl())) web.loadUrl(HOME);
    else super.onBackPressed();
  }
  protected void onPause(){web.onPause();super.onPause();}
  protected void onResume(){super.onResume();web.onResume();immersive();}
  protected void onDestroy(){web.destroy();super.onDestroy();}
}
