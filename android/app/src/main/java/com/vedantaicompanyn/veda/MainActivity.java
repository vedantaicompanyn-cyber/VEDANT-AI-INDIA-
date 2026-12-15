package com.vedantaicompanyn.veda;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.media.AudioManager;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.SpeechRecognizer;
import android.speech.RecognizerIntent;
import android.speech.RecognitionListener;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient.FileChooserParams;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebSettings;
import android.webkit.WebViewClient;
import android.widget.Toast;
import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.common.api.ApiException;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.GoogleAuthProvider;
import com.google.firebase.auth.AuthCredential;
import java.util.Locale;

public class MainActivity extends Activity {
    private static final String APP_URL = "https://vedantaicompanyn-cyber.github.io/VEDANT-AI-INDIA-/";
    private static final String APP_HOST = "vedantaicompanyn-cyber.github.io";
    private WebView webView;
    private VedaAndroidBridge androidBridge;
    private ValueCallback<Uri[]> pendingFileChooser;
    private PermissionRequest pendingWebPermission;
    private boolean webMediaPermissionRequestPending = false;
    private TextToSpeech textToSpeech;
    private SpeechRecognizer speechRecognizer;
    private String pendingRecognitionLanguage;
    private long speechSessionId = 0;
    private long pendingRecognitionSessionId = 0;
    private boolean speechPermissionRequestPending = false;
    private boolean ttsReady = false;
    private static final int GOOGLE_SIGN_IN_REQUEST = 44;
    private FirebaseAuth firebaseAuth;
    private String pendingSpeech, pendingLanguage;
    private float pendingPitch = 1f, pendingRate = 1f, pendingVolume = 1f;
    private Boolean pendingTorchState = null;
    private boolean torchPermissionRequestPending = false;
    private boolean bluetoothPermissionRequestPending = false;

    private static boolean isTrustedAppOrigin(Uri uri) {
        return uri != null
                && "https".equalsIgnoreCase(uri.getScheme())
                && APP_HOST.equalsIgnoreCase(uri.getHost())
                && (uri.getPort() == -1 || uri.getPort() == 443);
    }
    private final Runnable phoneControlSync = () -> {
        if (webView != null && !isFinishing() && !isDestroyed()) {
            webView.evaluateJavascript(
                    "window.VEDASyncPhoneControls && window.VEDASyncPhoneControls()", null);
        }
    };

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(android.graphics.Color.rgb(5, 5, 8));
        getWindow().setNavigationBarColor(android.graphics.Color.rgb(5, 5, 8));
        textToSpeech = new TextToSpeech(this, status -> {
            if (isFinishing() || isDestroyed() || textToSpeech == null) return;
            ttsReady = status == TextToSpeech.SUCCESS;
            if (ttsReady && pendingSpeech != null) {
                String text = pendingSpeech, lang = pendingLanguage;
                float pitch = pendingPitch, rate = pendingRate, volume = pendingVolume;
                pendingSpeech = null;
                speakNative(text, lang, pitch, rate, volume);
            }
        });
        firebaseAuth = FirebaseAuth.getInstance();
        if (SpeechRecognizer.isRecognitionAvailable(this)) speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
        webView = new WebView(this);
        WebSettings webSettings = webView.getSettings();
        webSettings.setJavaScriptEnabled(true);
        webSettings.setDomStorageEnabled(true);
        // The app is served over HTTPS; local-file access is not needed.
        // User-selected files continue through the explicit system file picker.
        webSettings.setAllowFileAccess(false);
        webSettings.setAllowContentAccess(false);
        webSettings.setAllowFileAccessFromFileURLs(false);
        webSettings.setAllowUniversalAccessFromFileURLs(false);
        // Never allow insecure HTTP subresources inside VEDA's HTTPS page.
        webSettings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        // Enable Chromium Safe Browsing on Android versions that support it.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            webSettings.setSafeBrowsingEnabled(true);
        }
        webSettings.setMediaPlaybackRequiresUserGesture(false);
        // VEDA's UI and logic are hosted on GitHub Pages, not bundled in the APK.
        // Bypass stale WebView cache so newly deployed app.js / veda-v2.js load on launch.
        webSettings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        webView.clearCache(true);
        androidBridge = new VedaAndroidBridge();
        webView.addJavascriptInterface(androidBridge, "VEDAAndroid");
        webView.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme();
                if (isTrustedAppOrigin(uri)) return false;
                // External frames must not inherit access to VEDA's JavaScript bridge.
                if (!request.isForMainFrame()) return true;
                if (!"https".equalsIgnoreCase(scheme) && !"http".equalsIgnoreCase(scheme)
                        && !"tel".equalsIgnoreCase(scheme) && !"mailto".equalsIgnoreCase(scheme)) {
                    Toast.makeText(MainActivity.this, "Unsupported link type", Toast.LENGTH_SHORT).show();
                    return true;
                }
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "No app available to open this link", Toast.LENGTH_SHORT).show();
                }
                return true;
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
                completePendingFileChooser(null);
                Uri pageUri = view == null || view.getUrl() == null ? null : Uri.parse(view.getUrl());
                boolean trustedOrigin = isTrustedAppOrigin(pageUri);
                if (!trustedOrigin) {
                    try { filePathCallback.onReceiveValue(null); } catch (Exception ignored) { }
                    return true;
                }
                pendingFileChooser = filePathCallback;
                try {
                    Intent intent = fileChooserParams.createIntent();
                    startActivityForResult(intent, 43);
                    return true;
                } catch (Exception e) {
                    completePendingFileChooser(null);
                    runOnUiThread(() -> Toast.makeText(MainActivity.this, "File picker unavailable", Toast.LENGTH_SHORT).show());
                    return false;
                }
            }
            @Override public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    if (webView == null || isFinishing() || isDestroyed()) {
                        request.deny();
                        return;
                    }
                    Uri permissionOrigin = request.getOrigin();
                    boolean trustedOrigin = isTrustedAppOrigin(permissionOrigin);
                    if (!trustedOrigin) {
                        request.deny();
                        return;
                    }
                    if (webMediaPermissionRequestPending) {
                        request.deny();
                        return;
                    }
                    if (pendingWebPermission != null) {
                        try { pendingWebPermission.deny(); } catch (Exception ignored) { }
                        pendingWebPermission = null;
                    }
                    String[] resources = request.getResources();
                    boolean needsCamera = false, needsMic = false, unsupported = false;
                    for (String resource : resources) {
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) needsCamera = true;
                        else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) needsMic = true;
                        else unsupported = true;
                    }
                    if (unsupported || (!needsCamera && !needsMic)) {
                        request.deny();
                        return;
                    }
                    boolean cameraGranted = !needsCamera || checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
                    boolean micGranted = !needsMic || checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
                    if (cameraGranted && micGranted) {
                        request.grant(resources);
                        return;
                    }
                    java.util.ArrayList<String> missing = new java.util.ArrayList<>();
                    if (needsCamera && !cameraGranted) missing.add(Manifest.permission.CAMERA);
                    if (needsMic && !micGranted) missing.add(Manifest.permission.RECORD_AUDIO);
                    pendingWebPermission = request;
                    webMediaPermissionRequestPending = true;
                    try {
                        requestPermissions(missing.toArray(new String[0]), 41);
                    } catch (Exception e) {
                        webMediaPermissionRequestPending = false;
                        pendingWebPermission = null;
                        request.deny();
                    }
                });
            }
        });
        setContentView(webView);
        webView.loadUrl(APP_URL);
    }

    private void speakNative(String text, String language, float pitch, float rate, float volume) {
        if (isFinishing() || isDestroyed() || textToSpeech == null || !ttsReady || text == null || text.trim().isEmpty()) return;
        Locale locale = Locale.forLanguageTag(language == null ? "en-IN" : language);
        int result = textToSpeech.setLanguage(locale);
        if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
            textToSpeech.setLanguage(Locale.ENGLISH);
        }
        textToSpeech.setPitch(Math.max(0.5f, Math.min(2f, pitch)));
        textToSpeech.setSpeechRate(Math.max(0.5f, Math.min(2f, rate)));
        Bundle params = new Bundle();
        params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, Math.max(0f, Math.min(1f, volume)));
        textToSpeech.speak(text, TextToSpeech.QUEUE_FLUSH, params, "veda-" + System.currentTimeMillis());
    }

    @Override protected void onResume() {
        super.onResume();
        // Android 10+ returns from the Internet panel asynchronously. Refresh more
        // than once so the WebView reflects the actual Wi-Fi state after the panel closes.
        if (webView != null && !isFinishing() && !isDestroyed()) {
            webView.removeCallbacks(phoneControlSync);
            webView.postDelayed(phoneControlSync, 500);
            webView.postDelayed(phoneControlSync, 1200);
            webView.postDelayed(phoneControlSync, 2200);
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == GOOGLE_SIGN_IN_REQUEST) {
            if (resultCode != RESULT_OK || data == null || isFinishing() || isDestroyed()) return;
            try {
                GoogleSignInAccount account = GoogleSignIn.getSignedInAccountFromIntent(data).getResult(ApiException.class);
                String idToken = account == null ? null : account.getIdToken();
                if (idToken == null) throw new IllegalStateException("Google ID token missing");
                AuthCredential credential = GoogleAuthProvider.getCredential(idToken, null);
                firebaseAuth.signInWithCredential(credential).addOnCompleteListener(this, task -> {
                    if (isFinishing() || isDestroyed()) return;
                    if (task.isSuccessful()) {
                        if (webView != null) {
                            String token = org.json.JSONObject.quote(idToken);
                            webView.evaluateJavascript("window.VEDAFirebaseNativeToken && window.VEDAFirebaseNativeToken(" + token + ")", null);
                        }
                    } else {
                        String reason = task.getException() == null ? "Unknown Firebase error" : task.getException().getClass().getSimpleName() + ": " + task.getException().getMessage();
                        Toast.makeText(this, "Firebase sign-in failed: " + reason, Toast.LENGTH_LONG).show();
                    }
                });
            } catch (Exception e) {
                if (isFinishing() || isDestroyed()) return;
                String reason = e instanceof ApiException ? "Google status code " + ((ApiException) e).getStatusCode() : e.getClass().getSimpleName() + ": " + e.getMessage();
                Toast.makeText(this, "Google sign-in error: " + reason, Toast.LENGTH_LONG).show();
            }
            return;
        }
        if (requestCode == 43) {
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                try { results = FileChooserParams.parseResult(resultCode, data); }
                catch (Exception ignored) { results = null; }
            }
            // Do not return a selected file if the WebView left VEDA while the picker was open.
            Uri currentPageUri = webView == null || webView.getUrl() == null
                    ? null : Uri.parse(webView.getUrl());
            if (!isTrustedAppOrigin(currentPageUri) || isFinishing() || isDestroyed()) {
                results = null;
            }
            completePendingFileChooser(results);
        }
    }

    private void completePendingFileChooser(Uri[] results) {
        ValueCallback<Uri[]> callback = pendingFileChooser;
        pendingFileChooser = null;
        if (callback != null) {
            try { callback.onReceiveValue(results); } catch (Exception ignored) { }
        }
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == 42) {
            torchPermissionRequestPending = false;
            Boolean desiredState = pendingTorchState;
            pendingTorchState = null;
            if (desiredState == null || isFinishing() || isDestroyed() || webView == null) return;
            boolean desired = desiredState;
            boolean granted = checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
            boolean ok = granted && androidBridge != null && androidBridge.applyTorch(desired);
            webView.post(() -> {
                if (webView != null && !isFinishing() && !isDestroyed()) {
                    webView.evaluateJavascript("window.VEDATorchResult && window.VEDATorchResult(" + desired + "," + ok + ")", null);
                }
            });
            return;
        }
        if (requestCode == 45) {
            speechPermissionRequestPending = false;
            final long session = pendingRecognitionSessionId;
            if (session != speechSessionId) return;
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                startNativeRecognition(pendingRecognitionLanguage, session);
            } else {
                notifyWebSpeechError("not-allowed", session);
            }
            return;
        }
        if (requestCode == 46) {
            bluetoothPermissionRequestPending = false;
            if (webView != null && !isFinishing() && !isDestroyed()) {
                webView.removeCallbacks(phoneControlSync);
                webView.postDelayed(phoneControlSync, 300);
            }
            return;
        }
        if (requestCode == 41) {
            webMediaPermissionRequestPending = false;
            PermissionRequest request = pendingWebPermission;
            pendingWebPermission = null;
            if (request == null) return;
            boolean needsCamera = false, needsMic = false;
            for (String resource : request.getResources()) {
                if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) needsCamera = true;
                if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) needsMic = true;
            }
            boolean granted = (!needsCamera || checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
                    && (!needsMic || checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED);
            // The page may have navigated while Android's runtime permission dialog was open.
            Uri currentPageUri = webView == null || webView.getUrl() == null
                    ? null : Uri.parse(webView.getUrl());
            boolean currentPageTrusted = isTrustedAppOrigin(currentPageUri);
            if (granted && currentPageTrusted && !isFinishing() && !isDestroyed()) {
                request.grant(request.getResources());
            } else {
                request.deny();
            }
        }
    }

    private void notifyWebSpeechResult(String value, long session) {
        if (webView != null) webView.post(() -> {
            if (session == speechSessionId) webView.evaluateJavascript("window.VEDANativeSpeechResult && window.VEDANativeSpeechResult(" + org.json.JSONObject.quote(value) + ")", null);
        });
    }

    private void notifyWebSpeechError(String error, long session) {
        if (webView != null) webView.post(() -> {
            if (session == speechSessionId) webView.evaluateJavascript("window.VEDANativeSpeechError && window.VEDANativeSpeechError(" + org.json.JSONObject.quote(error) + ")", null);
        });
    }

    private void startNativeRecognition(String language, long session) {
        if (session != speechSessionId || isFinishing() || isDestroyed()) return;
        if (speechRecognizer == null) {
            notifyWebSpeechError("unavailable", session);
            return;
        }
        try {
            speechRecognizer.cancel();
            speechRecognizer.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle params) { }
                @Override public void onBeginningOfSpeech() { }
                @Override public void onRmsChanged(float rmsdB) { }
                @Override public void onBufferReceived(byte[] buffer) { }
                @Override public void onEndOfSpeech() { }
                @Override public void onError(int error) {
                    if (session != speechSessionId) return;
                    String code = error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "not-allowed"
                            : error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ? "no-speech"
                            : error == SpeechRecognizer.ERROR_NETWORK || error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT ? "network"
                            : "recognition-failed";
                    notifyWebSpeechError(code, session);
                }
                @Override public void onResults(Bundle results) {
                    if (session != speechSessionId) return;
                    java.util.ArrayList<String> matches = results == null ? null : results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (matches != null && !matches.isEmpty() && matches.get(0) != null) notifyWebSpeechResult(matches.get(0), session);
                    else notifyWebSpeechError("no-speech", session);
                }
                @Override public void onPartialResults(Bundle partialResults) { }
                @Override public void onEvent(int eventType, Bundle params) { }
            });
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, language == null || language.isEmpty() ? "en-IN" : language);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, language == null || language.isEmpty() ? "en-IN" : language);
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            speechRecognizer.startListening(intent);
        } catch (Exception e) {
            notifyWebSpeechError("unavailable", session);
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
        @JavascriptInterface public void signInWithGoogle() {
            runOnUiThread(() -> {
                try {
                    String clientId = getString(getResources().getIdentifier("default_web_client_id", "string", getPackageName()));
                    GoogleSignInOptions options = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                            .requestIdToken(clientId)
                            .requestEmail()
                            .build();
                    Intent signInIntent = GoogleSignIn.getClient(MainActivity.this, options).getSignInIntent();
                    startActivityForResult(signInIntent, GOOGLE_SIGN_IN_REQUEST);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Google sign-in unavailable", Toast.LENGTH_LONG).show();
                }
            });
        }

        @JavascriptInterface public void signOutGoogle() {
            runOnUiThread(() -> {
                firebaseAuth.signOut();
                GoogleSignIn.getClient(MainActivity.this, new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN).build()).signOut();
            });
        }
        @JavascriptInterface public int getWifiState() {
            try {
                WifiManager wifi = (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
                if (wifi == null) return -1;
                int state = wifi.getWifiState();
                if (state == WifiManager.WIFI_STATE_ENABLED) return 1;
                if (state == WifiManager.WIFI_STATE_DISABLED) return 0;
                // Avoid displaying OFF while Android is still enabling/disabling Wi-Fi.
                return -1;
            } catch (SecurityException e) {
                return -1;
            } catch (Exception e) {
                return -1;
            }
        }

        @JavascriptInterface public int getBluetoothState() {
            if (Build.VERSION.SDK_INT >= 31 && checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
                if (!bluetoothPermissionRequestPending) {
                    bluetoothPermissionRequestPending = true;
                    runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.BLUETOOTH_CONNECT}, 46));
                }
                return -1;
            }
            try {
                BluetoothManager manager = (BluetoothManager) getSystemService(BLUETOOTH_SERVICE);
                BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
                return adapter == null ? 0 : (adapter.isEnabled() ? 1 : 0);
            } catch (SecurityException e) { return -1; }
        }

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

        @JavascriptInterface public void startSpeechRecognition(String language) {
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                final long session = ++speechSessionId;
                pendingRecognitionSessionId = session;
                pendingRecognitionLanguage = language;
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    if (!speechPermissionRequestPending) {
                        speechPermissionRequestPending = true;
                        requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 45);
                    }
                    return;
                }
                startNativeRecognition(language, session);
            });
        }

        @JavascriptInterface public void stopSpeechRecognition() {
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                speechSessionId++;
                if (speechRecognizer != null) {
                    try { speechRecognizer.cancel(); } catch (Exception ignored) { }
                }
            });
        }

        @JavascriptInterface public boolean speakText(String text, String language, float pitch, float rate, float volume) {
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed() || textToSpeech == null) return;
                if (ttsReady) speakNative(text, language, pitch, rate, volume);
                else {
                    pendingSpeech = text;
                    pendingLanguage = language;
                    pendingPitch = pitch;
                    pendingRate = rate;
                    pendingVolume = volume;
                }
            });
            return true;
        }

        @JavascriptInterface public void stopSpeaking() {
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                pendingSpeech = null;
                if (textToSpeech != null) {
                    try { textToSpeech.stop(); } catch (Exception ignored) { }
                }
            });
        }

        @JavascriptInterface public boolean setTorch(boolean enabled) {
            runOnUiThread(() -> {
                if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                    pendingTorchState = enabled;
                    if (!torchPermissionRequestPending) {
                        torchPermissionRequestPending = true;
                        requestPermissions(new String[]{Manifest.permission.CAMERA}, 42);
                    }
                    return;
                }
                boolean ok = applyTorch(enabled);
                if (webView != null) webView.post(() -> webView.evaluateJavascript(
                        "window.VEDATorchResult && window.VEDATorchResult(" + enabled + "," + ok + ")", null));
            });
            return true;
        }

        private boolean applyTorch(boolean enabled) {
            try {
                CameraManager manager = (CameraManager) getSystemService(CAMERA_SERVICE);
                if (manager == null) return false;
                for (String cameraId : manager.getCameraIdList()) {
                    CameraCharacteristics c = manager.getCameraCharacteristics(cameraId);
                    Boolean flash = c.get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
                    Integer facing = c.get(CameraCharacteristics.LENS_FACING);
                    if (Boolean.TRUE.equals(flash) && (facing == null || facing == CameraCharacteristics.LENS_FACING_BACK)) {
                        manager.setTorchMode(cameraId, enabled);
                        return true;
                    }
                }
            } catch (Exception e) { return false; }
            return false;
        }

        @JavascriptInterface public boolean launchApp(String appName) {
            String name = appName == null ? "" : appName.trim().toLowerCase(Locale.ROOT);
            // Resolve package launch intents on the UI thread and report missing apps clearly.
            if ("youtube".equals(name)) {
                runOnUiThread(() -> {
                    try {
                        Intent launch = getPackageManager().getLaunchIntentForPackage("com.google.android.youtube");
                        if (launch != null) {
                            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(launch);
                            return;
                        }
                    } catch (Exception ignored) { }
                    try {
                        Intent web = new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com"));
                        web.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(web);
                    } catch (Exception webError) {
                        Toast.makeText(MainActivity.this, "YouTube app and browser are unavailable", Toast.LENGTH_SHORT).show();
                    }
                });
                return true;
            }

            if ("camera".equals(name)) {
                runOnUiThread(() -> {
                    try { startActivity(new Intent("android.media.action.IMAGE_CAPTURE")); }
                    catch (Exception e) { Toast.makeText(MainActivity.this, "Camera app unavailable", Toast.LENGTH_SHORT).show(); }
                });
                return true;
            }
            if ("settings".equals(name)) {
                runOnUiThread(() -> {
                    try { startActivity(new Intent(Settings.ACTION_SETTINGS)); }
                    catch (Exception e) { Toast.makeText(MainActivity.this, "Settings unavailable", Toast.LENGTH_SHORT).show(); }
                });
                return true;
            }

            final String packageName;
            switch (name) {
                case "maps": packageName = "com.google.android.apps.maps"; break;
                case "chrome": packageName = "com.android.chrome"; break;
                case "whatsapp": packageName = "com.whatsapp"; break;
                case "spotify": packageName = "com.spotify.music"; break;
                case "gmail": packageName = "com.google.android.gm"; break;
                case "photos": packageName = "com.google.android.apps.photos"; break;
                case "phone": packageName = "com.google.android.dialer"; break;
                case "messages": packageName = "com.google.android.apps.messaging"; break;
                case "play store": packageName = "com.android.vending"; break;
                default: return false;
            }

            runOnUiThread(() -> {
                try {
                    Intent launch = getPackageManager().getLaunchIntentForPackage(packageName);
                    if (launch == null) {
                        Toast.makeText(MainActivity.this, appName + " is not installed or cannot be opened", Toast.LENGTH_SHORT).show();
                        return;
                    }
                    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(launch);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Could not open " + appName, Toast.LENGTH_SHORT).show();
                }
            });
            return true;
        }


        @JavascriptInterface public boolean openYoutubeSearch(String query) {
            String q = query == null ? "" : query.trim();
            if (q.isEmpty() || q.length() > 120) return false;
            try {
                Uri uri = Uri.parse("https://www.youtube.com/results?search_query=" + Uri.encode(q));
                Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                intent.setPackage("com.google.android.youtube");
                runOnUiThread(() -> {
                    try { startActivity(intent); }
                    catch (Exception e) {
                        try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                        catch (Exception ignored) { Toast.makeText(MainActivity.this, "YouTube unavailable", Toast.LENGTH_SHORT).show(); }
                    }
                });
                return true;
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface public boolean isWhatsAppNotificationAccessEnabled() {
            String enabled = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
            return enabled != null && enabled.contains(getPackageName() + "/" + WhatsAppNotificationListener.class.getName());
        }

        @JavascriptInterface public void openNotificationAccessSettings() {
            runOnUiThread(() -> openSettings(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS), new Intent(Settings.ACTION_SETTINGS)));
        }

        @JavascriptInterface public String getWhatsAppNotifications() {
            return getSharedPreferences("wa_notifications", MODE_PRIVATE).getString("items", "[]");
        }

        @JavascriptInterface public boolean setMediaVolume(int percent) {
            try {
                AudioManager audio = (AudioManager) getSystemService(AUDIO_SERVICE);
                int max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
                int target = Math.round(max * Math.max(0, Math.min(100, percent)) / 100f);
                // Apply volume quietly; repeatedly opening the system volume panel while
                // the user drags the slider makes the control difficult to use.
                audio.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0);
                return true;
            } catch (Exception e) { return false; }
        }
    }

    @Override public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        // Invalidate queued permission results and recognition callbacks before releasing native services.
        speechSessionId++;
        pendingRecognitionSessionId = speechSessionId;
        pendingSpeech = null;
        speechPermissionRequestPending = false;
        pendingTorchState = null;
        torchPermissionRequestPending = false;
        bluetoothPermissionRequestPending = false;
        webMediaPermissionRequestPending = false;
        if (pendingWebPermission != null) {
            try { pendingWebPermission.deny(); } catch (Exception ignored) { }
            pendingWebPermission = null;
        }
        completePendingFileChooser(null);
        if (webView != null) webView.removeCallbacks(phoneControlSync);
        if (speechRecognizer != null) {
            try { speechRecognizer.cancel(); } catch (Exception ignored) { }
            speechRecognizer.destroy();
            speechRecognizer = null;
        }
        if (textToSpeech != null) {
            try { textToSpeech.stop(); } catch (Exception ignored) { }
            textToSpeech.shutdown();
            textToSpeech = null;
        }
        if (webView != null) { webView.removeJavascriptInterface("VEDAAndroid"); webView.destroy(); webView = null; }
        super.onDestroy();
    }
}