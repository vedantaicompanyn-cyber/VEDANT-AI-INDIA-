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
import android.provider.AlarmClock;
import android.provider.CalendarContract;
import android.provider.ContactsContract;
import android.provider.Settings;
import android.content.pm.ResolveInfo;
import android.database.Cursor;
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
import android.webkit.WebResourceResponse;
import androidx.webkit.WebViewAssetLoader;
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
    private static final String APP_URL = "https://appassets.androidplatform.net/assets/www/index.html";
    private static final String APP_HOST = "appassets.androidplatform.net";
    private static final String APP_PATH = "/assets/www";
    private static final int BRIDGE_VERSION = 3;
    private final java.security.SecureRandom secureRandom = new java.security.SecureRandom();
    // Only the top-level VEDA page receives this token. Sandboxed preview iframes (AI-generated HTML)
    // and any other page cannot read it, so they cannot call the native bridge.
    private volatile String bridgeToken = "";
    private volatile boolean pageTrusted = false;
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
    private static final int REQ_CONTACTS = 47;
    private String pendingContactKind, pendingContactName, pendingContactText;

    private static boolean isTrustedUrl(String url) {
        if (url == null) return false;
        try {
            Uri u = Uri.parse(url);
            String path = u.getPath() == null ? "" : u.getPath();
            return "https".equals(u.getScheme()) && APP_HOST.equals(u.getHost())
                    && (path.equals(APP_PATH) || path.startsWith(APP_PATH + "/"));
        } catch (Exception e) { return false; }
    }

    private String newBridgeToken() {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        StringBuilder sb = new StringBuilder();
        for (byte b : bytes) sb.append(String.format(Locale.ROOT, "%02x", b));
        return sb.toString();
    }

    private boolean authorized(String token) {
        String expected = bridgeToken;
        if (!pageTrusted || token == null || expected.isEmpty()) return false;
        return java.security.MessageDigest.isEqual(
                expected.getBytes(java.nio.charset.StandardCharsets.UTF_8),
                token.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    private void evalTrusted(String js) {
        if (webView != null && pageTrusted) webView.evaluateJavascript(js, null);
    }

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
        // The UI is packaged in the APK. Keep normal caching for remote optional
        // services while the app shell and main screens remain available offline.
        webSettings.setCacheMode(WebSettings.LOAD_DEFAULT);
        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        androidBridge = new VedaAndroidBridge();
        webView.addJavascriptInterface(androidBridge, "VEDAAndroid");
        webView.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, String url) {
                return assetLoader.shouldInterceptRequest(Uri.parse(url));
            }
            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                // Revoke bridge access until the new page proves it is the trusted VEDA page.
                pageTrusted = false;
                bridgeToken = "";
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (!isTrustedUrl(url)) return;
                String token = newBridgeToken();
                bridgeToken = token;
                pageTrusted = true;
                view.evaluateJavascript("window.__VEDA_TOKEN=" + org.json.JSONObject.quote(token)
                        + ";window.VEDASyncPhoneControls&&window.VEDASyncPhoneControls();", null);
            }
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
                Uri origin = request.getOrigin();
                if (!pageTrusted || origin == null || !"https".equals(origin.getScheme()) || !APP_HOST.equals(origin.getHost())) {
                    request.deny();
                    return;
                }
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
                        if (webView != null && pageTrusted) {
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
        if (requestCode == REQ_CONTACTS) {
            String kind = pendingContactKind, name = pendingContactName, text = pendingContactText;
            pendingContactKind = null; pendingContactName = null; pendingContactText = null;
            if (kind != null && name != null) {
                if (checkSelfPermission(Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED) resolveContactAndOpen(kind, name, text);
                else Toast.makeText(this, "Contacts permission is needed to find \"" + name + "\"", Toast.LENGTH_LONG).show();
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

    // ---- Phone actions: every one only opens a system screen or sets a low-risk item; the user finishes call/send/save. ----
    private static String clean(String value, int max) {
        if (value == null) return "";
        String v = value.replaceAll("[\\p{Cntrl}&&[^\\n]]", " ").trim();
        return v.length() > max ? v.substring(0, max) : v;
    }

    private static boolean looksLikeNumber(String value) {
        return value != null && value.matches("^[+0-9][0-9 ()\\-]{2,19}$");
    }

    private void dialOrSms(String kind, String to, String text) {
        String target = clean(to, 40);
        if (target.isEmpty()) { Toast.makeText(this, "No number or contact given", Toast.LENGTH_SHORT).show(); return; }
        if (looksLikeNumber(target)) { openDialOrSms(kind, target, text, null); return; }
        if (checkSelfPermission(Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
            pendingContactKind = kind; pendingContactName = target; pendingContactText = text;
            requestPermissions(new String[]{Manifest.permission.READ_CONTACTS}, REQ_CONTACTS);
            return;
        }
        resolveContactAndOpen(kind, target, text);
    }

    private void resolveContactAndOpen(String kind, String name, String text) {
        String[] found = lookupContact(name);
        if (found == null) { Toast.makeText(this, "No contact found for \"" + name + "\"", Toast.LENGTH_LONG).show(); return; }
        openDialOrSms(kind, found[1], text, found[0]);
    }

    /** Returns {displayName, number} of the best match, or null. Exact name beats prefix beats shortest partial match. */
    private String[] lookupContact(String name) {
        String needle = name.toLowerCase(Locale.ROOT);
        String bestName = null, bestNumber = null;
        int bestScore = 0;
        try (Cursor c = getContentResolver().query(
                ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                new String[]{ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER},
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " LIKE ?",
                new String[]{"%" + name + "%"}, null)) {
            if (c == null) return null;
            while (c.moveToNext()) {
                String display = c.getString(0), number = c.getString(1);
                if (display == null || number == null) continue;
                String lower = display.toLowerCase(Locale.ROOT);
                int score = lower.equals(needle) ? 1000 : lower.startsWith(needle) ? 500 - Math.min(lower.length(), 400) : 100 - Math.min(lower.length(), 90);
                if (score > bestScore) { bestScore = score; bestName = display; bestNumber = number; }
            }
        } catch (Exception e) { return null; }
        return bestName == null ? null : new String[]{bestName, bestNumber};
    }

    private void openDialOrSms(String kind, String number, String text, String displayName) {
        try {
            Intent intent;
            if ("sms".equals(kind)) {
                intent = new Intent(Intent.ACTION_SENDTO, Uri.fromParts("smsto", number, null));
                intent.putExtra("sms_body", text == null ? "" : clean(text, 500));
            } else {
                intent = new Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", number, null));
            }
            startActivity(intent);
            if (displayName != null) Toast.makeText(this, displayName + " · " + number, Toast.LENGTH_SHORT).show();
        } catch (Exception e) {
            Toast.makeText(this, "Could not open " + ("sms".equals(kind) ? "messages" : "dialer"), Toast.LENGTH_SHORT).show();
        }
    }

    private String findLaunchablePackage(String name) {
        String q = clean(name, 40).toLowerCase(Locale.ROOT);
        if (q.isEmpty()) return null;
        try {
            PackageManager pm = getPackageManager();
            Intent main = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
            String bestPackage = null;
            int bestScore = 0;
            for (ResolveInfo info : pm.queryIntentActivities(main, 0)) {
                String pkg = info.activityInfo.packageName;
                if (getPackageName().equals(pkg)) continue;
                String label = String.valueOf(info.loadLabel(pm)).toLowerCase(Locale.ROOT);
                int score = label.equals(q) ? 1000
                        : label.startsWith(q) ? 600 - Math.min(label.length(), 300)
                        : label.contains(q) ? 300 - Math.min(label.length(), 200)
                        : (label.length() >= 4 && q.contains(label)) ? 100 : 0;
                if (score > bestScore) { bestScore = score; bestPackage = pkg; }
            }
            return bestPackage;
        } catch (Exception e) { return null; }
    }

    private class VedaAndroidBridge {
        // Not protected: lets the page detect that this build requires the token on every call.
        @JavascriptInterface public int vedaBridgeVersion() { return BRIDGE_VERSION; }

        @JavascriptInterface public void signInWithGoogle(String token) {
            if (!authorized(token)) return;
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

        @JavascriptInterface public void signOutGoogle(String token) {
            if (!authorized(token)) return;
            runOnUiThread(() -> {
                firebaseAuth.signOut();
                GoogleSignIn.getClient(MainActivity.this, new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN).build()).signOut();
            });
        }
        @JavascriptInterface public int getWifiState(String token) {
            if (!authorized(token)) return -1;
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

        @JavascriptInterface public int getBluetoothState(String token) {
            if (!authorized(token)) return -1;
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

        @JavascriptInterface public boolean openWifiSettings(String token) {
            if (!authorized(token)) return false;
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 29)
                    openSettings(new Intent(Settings.Panel.ACTION_INTERNET_CONNECTIVITY), new Intent(Settings.ACTION_WIFI_SETTINGS));
                else openSettings(new Intent(Settings.ACTION_WIFI_SETTINGS), new Intent(Settings.ACTION_SETTINGS));
            });
            return true;
        }

        @JavascriptInterface public boolean openBluetoothSettings(String token) {
            if (!authorized(token)) return false;
            runOnUiThread(() -> openSettings(new Intent(Settings.ACTION_BLUETOOTH_SETTINGS), new Intent(Settings.ACTION_SETTINGS)));
            return true;
        }

        @JavascriptInterface public void startSpeechRecognition(String token, String language) {
            if (!authorized(token)) return;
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

        @JavascriptInterface public void stopSpeechRecognition(String token) {
            if (!authorized(token)) return;
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                speechSessionId++;
                if (speechRecognizer != null) {
                    try { speechRecognizer.cancel(); } catch (Exception ignored) { }
                }
            });
        }

        @JavascriptInterface public boolean speakText(String token, String text, String language, float pitch, float rate, float volume) {
            if (!authorized(token)) return false;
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

        @JavascriptInterface public void stopSpeaking(String token) {
            if (!authorized(token)) return;
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                pendingSpeech = null;
                if (textToSpeech != null) {
                    try { textToSpeech.stop(); } catch (Exception ignored) { }
                }
            });
        }

        @JavascriptInterface public boolean setTorch(String token, boolean enabled) {
            if (!authorized(token)) return false;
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

        @JavascriptInterface public boolean launchApp(String token, String appName) {
            if (!authorized(token)) return false;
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
                case "camera":
                    runOnUiThread(() -> { try { startActivity(new Intent("android.media.action.IMAGE_CAPTURE")); } catch (Exception e) { Toast.makeText(MainActivity.this, "Camera app unavailable", Toast.LENGTH_SHORT).show(); } });
                    return true;
                case "settings":
                    runOnUiThread(() -> startActivity(new Intent(Settings.ACTION_SETTINGS)));
                    return true;
                default: {
                    String found = findLaunchablePackage(name);
                    if (found == null) return false;
                    packageName = found;
                    break;
                }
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


        @JavascriptInterface public boolean openYoutubeSearch(String token, String query) {
            if (!authorized(token)) return false;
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

        @JavascriptInterface public boolean dial(String token, String to) {
            if (!authorized(token)) return false;
            runOnUiThread(() -> dialOrSms("dial", to, null));
            return true;
        }

        @JavascriptInterface public boolean composeSms(String token, String to, String message) {
            if (!authorized(token)) return false;
            runOnUiThread(() -> dialOrSms("sms", to, message));
            return true;
        }

        @JavascriptInterface public boolean setAlarm(String token, int hour, int minute, String label) {
            if (!authorized(token) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return false;
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(AlarmClock.ACTION_SET_ALARM)
                            .putExtra(AlarmClock.EXTRA_HOUR, hour)
                            .putExtra(AlarmClock.EXTRA_MINUTES, minute)
                            .putExtra(AlarmClock.EXTRA_MESSAGE, clean(label, 60))
                            .putExtra(AlarmClock.EXTRA_SKIP_UI, true);
                    startActivity(intent);
                    Toast.makeText(MainActivity.this, String.format(Locale.ROOT, "Alarm %02d:%02d", hour, minute), Toast.LENGTH_SHORT).show();
                } catch (Exception e) { Toast.makeText(MainActivity.this, "Clock app unavailable", Toast.LENGTH_SHORT).show(); }
            });
            return true;
        }

        @JavascriptInterface public boolean setTimer(String token, int seconds, String label) {
            if (!authorized(token) || seconds < 1 || seconds > 86400) return false;
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(AlarmClock.ACTION_SET_TIMER)
                            .putExtra(AlarmClock.EXTRA_LENGTH, seconds)
                            .putExtra(AlarmClock.EXTRA_MESSAGE, clean(label, 60))
                            .putExtra(AlarmClock.EXTRA_SKIP_UI, true);
                    startActivity(intent);
                } catch (Exception e) { Toast.makeText(MainActivity.this, "Clock app unavailable", Toast.LENGTH_SHORT).show(); }
            });
            return true;
        }

        @JavascriptInterface public boolean addCalendarEvent(String token, String title, double startMillis, double endMillis, String location) {
            if (!authorized(token) || !(startMillis > 0) || !(endMillis > startMillis)) return false;
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_INSERT)
                            .setData(CalendarContract.Events.CONTENT_URI)
                            .putExtra(CalendarContract.Events.TITLE, clean(title, 100))
                            .putExtra(CalendarContract.Events.EVENT_LOCATION, clean(location, 100))
                            .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, (long) startMillis)
                            .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, (long) endMillis);
                    startActivity(intent);
                } catch (Exception e) { Toast.makeText(MainActivity.this, "Calendar app unavailable", Toast.LENGTH_SHORT).show(); }
            });
            return true;
        }

        @JavascriptInterface public boolean openMaps(String token, String query, boolean navigate) {
            if (!authorized(token)) return false;
            String q = clean(query, 120);
            if (q.isEmpty()) return false;
            runOnUiThread(() -> {
                Uri uri = navigate ? Uri.parse("google.navigation:q=" + Uri.encode(q)) : Uri.parse("geo:0,0?q=" + Uri.encode(q));
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                    intent.setPackage("com.google.android.apps.maps");
                    startActivity(intent);
                } catch (Exception appError) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/maps/search/?api=1&query=" + Uri.encode(q)))); }
                    catch (Exception webError) { Toast.makeText(MainActivity.this, "Maps unavailable", Toast.LENGTH_SHORT).show(); }
                }
            });
            return true;
        }

        @JavascriptInterface public boolean openWebSearch(String token, String query) {
            if (!authorized(token)) return false;
            String q = clean(query, 120);
            if (q.isEmpty()) return false;
            runOnUiThread(() -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/search?q=" + Uri.encode(q)))); }
                catch (Exception e) { Toast.makeText(MainActivity.this, "Browser unavailable", Toast.LENGTH_SHORT).show(); }
            });
            return true;
        }

        @JavascriptInterface public boolean openSettingsPage(String token, String page) {
            if (!authorized(token)) return false;
            String p = page == null ? "" : page.trim().toLowerCase(Locale.ROOT);
            String action;
            switch (p) {
                case "wifi": action = Settings.ACTION_WIFI_SETTINGS; break;
                case "bluetooth": action = Settings.ACTION_BLUETOOTH_SETTINGS; break;
                case "display": action = Settings.ACTION_DISPLAY_SETTINGS; break;
                case "sound": action = Settings.ACTION_SOUND_SETTINGS; break;
                case "battery": action = Settings.ACTION_BATTERY_SAVER_SETTINGS; break;
                case "location": action = Settings.ACTION_LOCATION_SOURCE_SETTINGS; break;
                case "airplane": action = Settings.ACTION_AIRPLANE_MODE_SETTINGS; break;
                default: return false;
            }
            final String target = action;
            runOnUiThread(() -> openSettings(new Intent(target), new Intent(Settings.ACTION_SETTINGS)));
            return true;
        }

        @JavascriptInterface public boolean isWhatsAppNotificationAccessEnabled(String token) {
            if (!authorized(token)) return false;
            String enabled = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
            return enabled != null && enabled.contains(getPackageName() + "/" + WhatsAppNotificationListener.class.getName());
        }

        @JavascriptInterface public void openNotificationAccessSettings(String token) {
            if (!authorized(token)) return;
            runOnUiThread(() -> openSettings(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS), new Intent(Settings.ACTION_SETTINGS)));
        }

        @JavascriptInterface public String getWhatsAppNotifications(String token) {
            if (!authorized(token)) return "[]";
            return WhatsAppStore.read(MainActivity.this);
        }

        @JavascriptInterface public boolean setMediaVolume(String token, int percent) {
            if (!authorized(token)) return false;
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