package com.vedantaicompanyn.veda;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

public class MainActivity extends Activity {
    private static final String APP_URL = "https://vedantaicompanyn-cyber.github.io/VEDANT-AI-INDIA-/";
    private static final String APP_HOST = "vedantaicompanyn-cyber.github.io";
    private WebView webView;
    private PermissionRequest pendingWebPermission;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(android.graphics.Color.rgb(5, 5, 8));
        getWindow().setNavigationBarColor(android.graphics.Color.rgb(5, 5, 8));
        webView = new WebView(this);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(true);
        webView.getSettings().setMediaPlaybackRequiresUserGesture(false);
        webView.addJavascriptInterface(new VedaAndroidBridge(), "VEDAAndroid");
        webView.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equals(uri.getScheme()) && APP_HOST.equals(uri.getHost())) return false;
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
                return true;
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    boolean camera = checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
                    boolean mic = checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
                    if (camera && mic) request.grant(request.getResources());
                    else {
                        pendingWebPermission = request;
                        requestPermissions(new String[]{Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO}, 41);
                    }
                });
            }
        });
        setContentView(webView);
        webView.loadUrl(APP_URL);
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == 41 && pendingWebPermission != null) {
            boolean granted = checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                    && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
            if (granted) pendingWebPermission.grant(pendingWebPermission.getResources());
            else pendingWebPermission.deny();
            pendingWebPermission = null;
        }
    }

    private void openSettings(Intent intent, Intent fallback) {
        try { startActivity(intent); }
        catch (Exception e) {
            try { startActivity(fallback); }
            catch (Exception ignored) { runOnUiThread(() -> Toast.makeText(this, "Setting unavailable", Toast.LENGTH_SHORT).show()); }
        }
    }

    private class VedaAndroidBridge {
        @JavascriptInterface public boolean openWifiSettings() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 29)
                    openSettings(new Intent(Settings.Panel.ACTION_INTERNET_CONNECTIVITY), new Intent(Settings.ACTION_WIFI_SETTINGS));
                else openSettings(new Intent(Settings.ACTION_WIFI_SETTINGS), new Intent(Settings.ACTION_SETTINGS));
            });
            return true;
        }

        @JavascriptInterface public boolean openBluetoothSettings() {
            runOnUiThread(() -> openSettings(new Intent(Settings.ACTION_BLUETOOTH_SETTINGS), new Intent(Settings.ACTION_SETTINGS)));
            return true;
        }

        @JavascriptInterface public boolean setTorch(boolean enabled) {
            if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.CAMERA}, 42));
                return false;
            }
            try {
                CameraManager manager = (CameraManager) getSystemService(CAMERA_SERVICE);
                for (String cameraId : manager.getCameraIdList()) {
                    CameraCharacteristics c = manager.getCameraCharacteristics(cameraId);
                    Boolean flash = c.get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
                    Integer facing = c.get(CameraCharacteristics.LENS_FACING);
                    if (Boolean.TRUE.equals(flash) && (facing == null || facing == CameraCharacteristics.LENS_FACING_BACK)) {
                        manager.setTorchMode(cameraId, enabled);
                        return true;
                    }
                }
            } catch (Exception ignored) { }
            return false;
        }

        @JavascriptInterface public boolean setMediaVolume(int percent) {
            try {
                AudioManager audio = (AudioManager) getSystemService(AUDIO_SERVICE);
                int max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
                int target = Math.round(max * Math.max(0, Math.min(100, percent)) / 100f);
                audio.setStreamVolume(AudioManager.STREAM_MUSIC, target, AudioManager.FLAG_SHOW_UI);
                return true;
            } catch (Exception e) { return false; }
        }
    }

    @Override public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (webView != null) { webView.removeJavascriptInterface("VEDAAndroid"); webView.destroy(); }
        super.onDestroy();
    }
}
