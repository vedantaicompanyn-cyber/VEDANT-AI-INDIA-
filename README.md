# 🌌 VEDA — VEDANT AI INDIA

> **An ultra-clean, zero-clutter, multimodal personal AI assistant inspired by J.A.R.V.I.S., Apple VisionOS, and Nothing OS.**

![Status](https://img.shields.io/badge/Status-Prototype-00F0FF)
![Platform](https://img.shields.io/badge/Platform-Mobile--First-111827)
![AI Engine](https://img.shields.io/badge/AI%20Engine-Integration%20Ready-7C3AED)

---

## ✨ Overview

**VEDA** is the personal AI assistant experience at the heart of **VEDANT AI INDIA**. The project aims to bring multilingual conversation, voice interaction, camera and screen understanding, Android automation, social workflows, and app/website creation into a calm, frosted-glass interface.

The repository now contains a working web app: a premium mobile-first UI connected to a Gemini-powered backend. Chat, voice conversation, camera/screenshot vision, the live website/app builder, personas, memory and history are real. Phone control, WhatsApp/Instagram automation, biometric voice lock, offline engine and always-on wake-word are clearly labelled previews because they need a native Android app and extra services.

## 🚀 What works today

| Feature | Status |
|---|---|
| Chat with Gemini in Hindi, Bengali, English and Hinglish (replies follow your language) | ✅ Real |
| Voice conversation: speak, get a spoken reply (Chrome/Android; uses the browser's speech services) | ✅ Real |
| 6 personas (J.A.R.V.I.S., Best Friend, Caring Companion, Shayarana, Teacher, Nautanki) that change the AI's tone | ✅ Real |
| Auto-Mood Sync: switches persona from what you ask | ✅ Real (text based) |
| Camera Vision: point your camera and ask (needs camera permission) | ✅ Real |
| Screen Read: upload a screenshot and ask about it | ✅ Real |
| Live Builder: ask for a website or app, get a sandboxed live preview plus downloadable code | ✅ Real |
| Smart Memory: saved facts are sent with your chats; stored only on your device | ✅ Real |
| Searchable chat/voice history, stored only on your device | ✅ Real |
| Themes, orb styles, voice, pitch, speed and Whisper Mode | ✅ Real |
| **v2.0** Engine pill: Gemini cloud, Offline engine (time, date, math, saved memories) and Privacy Shield (no cloud AI, voice input or sync) | ✅ Real |
| **v2.0** Emotion Radar ring: mood estimated from the words you type or say, not from your voice | ✅ Real (estimate) |
| **v2.0** Proactive briefing card from your memories, history and optional weather (asks location only when you tap) | ✅ Real |
| **v2.0** Agent team: Research, Web Builder and Social agents run as chained AI calls and return a live preview plus an Instagram post | ✅ Real |
| **v2.0** Focus & battery: calmer visuals, silent replies and live battery level (where the browser allows) | ✅ Real |
| **v2.0** Ghost Pointer: AI cursor demo inside VEDA that asks before the final action | 🧪 In-app demo (other apps need the Android accessibility service) |
| **v2.0** 2×2 home widget preview and PWA install button | 🧪 Preview (real widgets need the Android app) |
| Wi-Fi and Bluetooth settings, flashlight and media-volume bridge in the Android companion | 🧪 Native Android bridge included; Build #86 APK compiled successfully; device-level behavior still needs runtime verification |
| WhatsApp/Instagram agents, floating task pill | 🧪 Preview (native app needed) |
| Voice biometric lock, always-on wake-word, flip-to-mute, offline engine | 🧪 Preview (native app needed) |

## 🎨 UI / UX Architecture

- **Deep Matte Obsidian:** `#050508`.
- **Frosted glass:** translucent panels with a 24px blur and fine rim borders.
- **Dynamic accent themes:** Cyan, Stark Gold, Neon Rose, Emerald, and Monochrome.
- **Neural boot sequence:** 2.5-second animated introduction that transitions into Home.
- **Four navigation screens:** Home, Chat, Tools, and History.
- **Central elevated Mic action:** from any tab, returns to Home and activates the Orb listening state. There is no separate Mic screen.
- **Mobile-first layout:** designed for narrow phone screens, with responsive spacing and no intended horizontal overflow.

## 🧭 Main Screens

| Screen | Purpose |
|---|---|
| Home | Neural Orb, voice state, subtitles, Camera Vision and Screen Read actions |
| Chat | Conversation, message actions, and builder preview cards |
| Tools | Phone-control concepts, social agents, and specialist AI agents |
| History | Conversation history and Smart Memory cards |

## 🛠️ Technology Direction

- **Frontend:** HTML5, CSS3, JavaScript.
- **AI services:** Google Gemini API or another configured LLM service.
- **Voice:** Web Speech API, cloud speech services, and/or local TTS.
- **Android automation:** Native Android integration, MacroDroid, or Tasker where appropriate.
- **Deployment:** GitHub Pages or another static web host for the frontend prototype.

**Core stability update (15 Dec 2026):** Chat API requests now have a 90-second timeout when `AbortController` is available. If the backend does not respond in time, VEDA returns a clear retryable error instead of waiting indefinitely. Android Build #85 completed successfully; device-level behavior is not yet verified.

**Startup health-check update (15 Dec 2026):** The `/health` warm-up request now has a 90-second timeout, checks the HTTP response status, and safely marks the engine indicator offline if the check fails. Android Build #86 completed successfully; real-device startup behavior remains to be verified.

**Animation stability update (15 Dec 2026):** The Home Orb animation now runs as a single scheduled animation loop and pauses while the document is hidden, then resumes when the app becomes visible. This avoids unnecessary background animation work and prevents duplicate animation loops. Android Build #87 completed successfully; runtime battery/performance behavior still needs device verification.

**Network status stability update (15 Dec 2026):** VEDA now marks the cloud engine offline when the browser/WebView reports a lost network connection, avoids starting the health check when already offline, and retries the health check when connectivity returns. Android Build #88 completed successfully; actual reconnect behavior still needs device verification.

**Background clock stability update (15 Dec 2026):** The Home clock now stops its 30-second refresh interval while the app is hidden and refreshes immediately when the app becomes visible again. This reduces unnecessary background timer work. Android Build #89 completed successfully; device-level timer behavior remains to be verified.

**Camera background safety update (15 Dec 2026):** If VEDA is sent to the background while Camera Vision is active, it now stops the camera media tracks, releases the video stream, and displays a message that the camera was paused. Reopen Camera Vision to start the camera again. Android Build #90 is expected; real-device camera release behavior remains to be verified.

The repository includes an Android WebView companion and JavaScript bridge for flashlight, Android Internet/Bluetooth settings panels, and media volume. Wi-Fi and Bluetooth are opened as system settings because modern Android does not permit ordinary apps to silently toggle these radios. The APK must be built and installed before these controls work; the GitHub Pages website alone cannot access them.

## 📂 Project Structure

```text
├── index.html             # App markup (phone-frame on desktop, full screen on mobile)
├── styles.css             # Glassmorphism, themes, orb and motion
├── app.js                 # Orb, chat, voice, vision, builder, memory, settings
├── veda-v2.js             # v2.0: engines, emotion ring, briefing, agent team, Ghost Pointer, focus, widget
├── config.js              # Public API_BASE_URL (never put secrets here)
├── manifest.webmanifest   # Add-to-home-screen metadata
├── icon.svg               # App icon
├── desk.png               # Demo scene for Camera Vision when no camera is available
├── server/
│   ├── server.js          # Node.js Gemini proxy (API key stays server-side)
│   ├── package.json
│   └── .env.example       # Private environment variables
├── render.yaml            # One-click Render blueprint for the API
├── BLUEPRINT.md           # Product and design specification
└── README.md
```

## 🚀 Quick Start

Clone the repository:

```bash
git clone https://github.com/vedantaicompanyn-cyber/VEDANT-AI-INDIA-.git
cd VEDANT-AI-INDIA-
```

Open `index.html` for the UI-only preview. To run the AI chat locally, use Node.js 20.6 or newer:

```bash
cd server
cp .env.example .env
# Add your real GEMINI_API_KEY and frontend origin to .env
npm start
```

Set `GEMINI_API_KEY` as a private environment variable before starting the server. For local development, serve the frontend from an HTTP origin and set that exact origin in `ALLOWED_ORIGINS`. The frontend calls `/api/chat` by default. For separate hosts, set the public `API_BASE_URL` value in `config.js` to your backend origin (for example, `https://api.example.com`); this value is not a secret. GitHub Pages can host only the static frontend; it does not run this Node.js backend.

## 🔐 Privacy, Security & Integration Notice

Messages, saved memories and images you choose to send are forwarded to Google's Gemini API through your backend. History and memories are kept in your browser's local storage only; clear them in the History tab. Camera frames are sent only when you tap a Vision question or the shutter. Features such as real Gemini Live conversations, offline AI, biometric voice authentication, always-on wake-word detection, camera streaming, screen capture, Android system controls, WhatsApp/Instagram automation, and background execution are **previews only** in this web app. They require appropriate APIs, permissions, native application components, backend services, and security review.

Do not store API keys, voiceprints, passwords, or other secrets in frontend code or a public repository. Configure `GEMINI_API_KEY` only in the backend host's private environment settings; never commit a real `.env` file. The API includes request validation, an origin allowlist, a per-client in-memory rate limit (uses `X-Forwarded-For` when `TRUST_PROXY=true`; tune `TRUST_PROXY_HOPS` to your host), image type and size checks, and bounded request sizes. AI-built pages run in a sandboxed iframe without access to this site. Before public production use, add persistent distributed rate limiting, authentication/abuse controls, monitoring, and provider-cost limits.

## 🤝 Contributing & License

Contributions and improvements are welcome. A license has not yet been selected; until one is added, the repository should not be assumed to grant broad reuse or redistribution rights.

Created with ❤️ for **VEDANT AI INDIA**.


## ☁️ Deploy the API on Render

1. Open the repository in Render and choose **New → Blueprint**.
2. Select this GitHub repository; Render reads the root `render.yaml` and creates the `veda-ai-api` web service.
3. In the service environment settings, add the private `GEMINI_API_KEY` and set `ALLOWED_ORIGINS` to the exact public origin serving the frontend (for example, your GitHub Pages URL, with no trailing slash). Do not put the API key in GitHub.
4. After deployment, open `https://YOUR-RENDER-SERVICE.onrender.com/health`. It should return `ok: true` and `configured: true` once the key is set.
5. Copy the service base URL into `API_BASE_URL` in the public `config.js` file and commit that change. This URL is public; the API key is not.

The free Render instance may sleep when idle, so its first request can take longer. A successful health check confirms the server is running, not that Gemini chat has been fully tested.


## 📱 Android companion build

The native Android project is in `android/`. It loads the published VEDA web app and exposes a restricted JavaScript bridge for the flashlight, Android Internet/Bluetooth settings panels, and media volume. **Latest verified build: #134 — GitHub Actions completed successfully on 16 Dec 2026; the `VEDA-Android-debug` artifact was uploaded.** A successful CI build confirms compilation and artifact upload, not real-device behavior. Runtime verification of voice playback, app launching, camera, flashlight, volume and system panels remains a separate step. This is a debug APK for testing, not a signed production release. The user must grant camera/microphone permissions when prompted. Wi-Fi and Bluetooth open Android system settings; the app does not silently switch those radios.

### Core Stability — Build #91
- Added a 60-second timeout and cancellation for pending Gemini Cloud TTS requests.
- Pending speech output is cancelled when VEDA goes into the background, when a new voice input starts, or when the conversation is cancelled; intentional cancellation does not show a TTS error toast.
- Android debug APK build status: queued/in progress after this commit. Real-device speech playback still requires verification.

### Core Stability — Build #92
- Camera Vision now cancels a pending demo-scene scan when the app moves to the background and shows a paused message instead of allowing delayed scan UI updates.
- Closing the Vision overlay also clears its pending scan timer and scanning indicator; camera stream cleanup remains in place.
- Android debug APK build status: queued/in progress after this commit. Real-device behavior remains to be verified.


### Core Stability — Build #93
- Camera Vision now validates the permission-request session after the camera prompt resolves. If the overlay was closed or VEDA moved to the background while permission was pending, any late camera stream is immediately stopped instead of being attached to a hidden screen.
- Closing Vision or backgrounding the app invalidates pending camera requests. Android debug APK build status: triggered by the app.js commit; real-device permission-race behavior remains to be verified.


### Core Stability — Build #94
- Camera Vision now tracks both the main demo scan timer and its staggered detection-highlight timers. Closing Vision or backgrounding VEDA cancels every pending scan effect, preventing stale highlights from appearing after the scan has been stopped.
- Android debug APK build is triggered by the `app.js` commit. Real-device behavior remains to be verified.


### Core Stability — Build #95
- Camera Vision now checks that the same Vision session is still open before displaying an AI answer, speaking it aloud, saving a reminder, or showing an error. Results that arrive after the overlay is closed, the app is backgrounded, or a new Vision session starts are ignored.
- Android debug APK build is triggered by the `app.js` commit. Real-device behavior remains to be verified.

**Advanced voice stability update (15 Dec 2026):** If Gemini Cloud TTS fails on Android, VEDA now falls back to the device's native text-to-speech engine using the selected language, pitch, speed and whisper volume. Starting a new speech or cancelling a reply also stops any native TTS already in progress. Cloud TTS remains the primary voice engine; this fallback and Android build still require real-device verification.

### Phone Automation — YouTube launch fallback
- The native app launcher now tries YouTube's installed launcher activity first, then opens the YouTube website in an available browser if the app is unavailable or cannot be launched.
- Android debug build is triggered by this native change. Verify on a device; this code change does not prove that YouTube opens on every device.


### Phone Automation — App launcher reliability
- Android now resolves installed-app launch intents on the UI thread for Maps, Chrome, WhatsApp, Spotify, Gmail, Photos, Phone, Messages and Play Store. Missing or blocked apps show a clear toast instead of failing silently.
- Camera and Settings launch failures also show feedback. YouTube retains its direct-launch and browser fallback.
- Android debug APK build is triggered by this native change. Actual app-opening behavior still needs verification on a device.


### Phone Automation — Honest launch-request feedback
- The Open App sheet now says “Trying to open …” after the Android bridge accepts a launch request, rather than implying that the target app has already opened.
- Android native feedback remains responsible for reporting missing apps or launch failures. Device-level success still requires real-phone verification.


### Camera Vision — Pending request cancellation
- Starting a new Vision question now cancels the previous in-flight Vision request. Closing Vision or sending VEDA to the background also aborts its pending request, rather than merely ignoring a late response.
- Cancellation is scoped to Vision and does not cancel ordinary chat requests. Android debug APK build is triggered by the `app.js` commit; real-device behavior remains to be verified.


### Voice Input — Native recognition session guard
- Native Android speech recognition now assigns each start a session ID. Results and errors from a cancelled or superseded session are ignored, including callbacks already queued for the WebView.
- Stopping recognition invalidates the active session. This prevents late native callbacks from being mistaken for a newer microphone request. Device-level behavior still needs testing.


### Voice Input — Background session cleanup
- When VEDA moves to the background during active voice input, it now cancels the native Android or browser recognition session and returns the voice state to idle.
- Late recognition results from the cancelled conversation are ignored. This complements the Android session-ID guard; background behavior still needs real-device verification.


### Voice Output — Cancelled response session guard
- Cloud TTS now uses a speech-output session ID. If speech is stopped or replaced while the request or response parsing is pending, the old response is ignored and cannot start playback or trigger a native fallback.
- Active audio object URLs are revoked when playback is stopped, completed, or fails. Android build and real-device playback/cancellation behavior still require verification.


### Core Stability — Chat API response guard hotfix
- Removed an accidentally misplaced speech-output session check from the shared chat API function. Chat requests now parse and validate their own response normally; speech session checks remain scoped to the TTS playback flow.
- Android debug build is triggered by this frontend fix. Chat and voice flows still require runtime testing on the device.


### Advanced Voice — Cancelled playback cleanup
- Cloud audio playback now settles its pending playback promise when the active audio is paused by a newer speech session or cancellation.
- Audio event handlers are detached and the temporary object URL is revoked through one idempotent cleanup path, preventing stale playback handlers and retained audio URLs.
- Runtime voice behavior still requires testing on an Android device.

## Screen Read — Request cancellation

- Screen Read requests now carry an abort signal and a session guard. Closing the Screen Read overlay or backgrounding VEDA cancels pending analysis and prevents late responses from replacing the current screen.
- Uploaded screenshot processing checks that the same Screen Read session is still active before updating the preview or starting analysis.
- Closing or backgrounding Screen Read also stops speech output associated with that screen. Android build success does not replace on-device verification.

## Advanced Voice — Background session guard

- When VEDA is backgrounded during an in-flight voice response, the voice conversation session is invalidated as well as stopping active speech playback.
- A late AI response from the previous voice session is ignored, preventing stale text or speech from restarting after the app is backgrounded.
- This is a lifecycle safeguard; actual voice behavior still requires device testing.

## Core Stability — Background chat cancellation

- Standard chat and build requests now use an abort controller. If VEDA is backgrounded while one is pending, the request is cancelled and the typing indicator is removed without showing a misleading network error.
- The chat controller is cleared after completion so a later request can start normally. Multi-agent workflows are unchanged by this safeguard.

## Advanced Voice — Pending answer cancellation

- Voice answer requests now use their own abort controller. Cancelling a voice conversation or backgrounding VEDA aborts the pending backend request as well as invalidating its conversation ID.
- Expected cancellation is kept quiet instead of displaying a network error; the controller is cleared safely after completion. This reduces stale voice work and unnecessary backend usage.

## Android Lifecycle — Native voice cleanup

- When the Android Activity is destroyed, VEDA now invalidates the active speech-recognition session before releasing native resources.
- Pending speech is cleared; the recognizer is cancelled and destroyed; TextToSpeech is stopped and shut down; and the WebView bridge is detached before the WebView is destroyed.


## Android Permissions — WebView media least privilege

- WebView camera and microphone requests now map only the requested media resource to its matching Android runtime permission. A camera-only request no longer requires microphone permission, and unsupported WebView resources are denied.
- If a new media permission request replaces an older pending request, the older request is denied. Pending WebView media and file-picker requests are also safely denied/completed when the Activity is destroyed.
- Android Build #115 is triggered by this native change. CI success confirms compilation; camera/microphone permission behavior still needs real-device verification.


## Android Sign-In — Lifecycle-safe callback handling

- Google Sign-In cancellation or a missing activity result now exits without attempting to parse a null result.
- Firebase completion callbacks check that the Activity is still active before showing feedback or calling the WebView bridge. A destroyed WebView is no longer accessed by a late sign-in callback.
- Android Build #116 is triggered by this native change. CI compilation does not replace real-device sign-in testing.


## Android File Picker — Single-completion cleanup

- File-picker callbacks now pass through one cleanup helper that clears the pending callback before completing it, preventing duplicate completion and stale references.
- Replacing a picker request, picker launch failure, cancellation/result parsing failure, and Activity destruction all complete the pending callback safely with either the selected files or a null cancellation result.
- Android Build #117 is triggered by this native change. File selection and cancellation still need real-device verification.


## Android Navigation — Safe external-link handling

- Links outside VEDA now open only supported `https`, `http`, `tel`, and `mailto` schemes through Android. Unsupported schemes are blocked instead of being handed to an arbitrary external intent handler.
- If no installed app can handle a supported link, VEDA shows a clear message rather than allowing an uncaught launch exception to interrupt the app.
- Android Build #118 is triggered by this native change. External-link behavior still needs real-device verification.


## Android Lifecycle — Phone-control sync callback cleanup

- Delayed phone-control refresh callbacks are now kept as one tracked runnable and removed before rescheduling, preventing duplicate queued refreshes across repeated Activity resumes.
- The runnable checks that the Activity and WebView are still active before calling the JavaScript bridge, and pending callbacks are removed when the Activity is destroyed.
- Android Build #119 is triggered by this native change. Resume and teardown behavior still needs real-device verification.

## Android Permissions — Bluetooth callback lifecycle cleanup

- The Bluetooth permission-result refresh now reuses the tracked phone-control sync runnable instead of creating an anonymous delayed callback. It removes any queued copy before scheduling and checks that the Activity and WebView are still active.
- Activity teardown clears the pending torch state and Bluetooth permission-request flag alongside other pending native state. This prevents stale permission state from being retained during destruction.
- Android Build #120 is triggered by this native change. Bluetooth permission prompts and radio-state refresh still require real-device verification.

## Android Permissions — Flashlight permission request guard

- Repeated flashlight toggles while the camera permission prompt is open now update the pending desired state without launching duplicate permission requests. The latest requested ON/OFF state is applied after permission is resolved.
- The permission callback clears its pending flag and ignores results if the Activity or WebView is no longer active. A denied permission or unavailable flash reports a failed result instead of applying a stale toggle.
- Android Build #121 is triggered by this native change. Permission-prompt and flashlight behavior still require real-device verification.

## Android Voice — Text-to-Speech lifecycle guard

- Native TextToSpeech initialization callbacks now exit if the Activity is finishing/destroyed or the TTS engine has already been released.
- Native speech start/stop bridge work checks Activity lifecycle before queuing or touching TTS state. The shared speech helper also refuses to speak after teardown.
- Android Build #122 is triggered by this native change. Voice playback and teardown still require real-device verification.

## Android Voice — Microphone permission prompt guard

- Repeated native voice-start requests while the microphone permission prompt is open now share one permission request. The newest recognition session/language remains the one eligible to start after permission is granted.
- The permission callback clears the pending flag before checking the active recognition session, so a cancelled or superseded session cannot start listening. Activity teardown also clears the pending flag.
- Android Build #123 is triggered by this native change. Microphone permission and voice recognition still require real-device verification.

## Android Voice — Recognition lifecycle entry guard

- Queued JavaScript bridge start/stop requests now exit if the Activity is finishing or destroyed, preventing delayed UI-thread work from touching a torn-down screen.
- Native recognition also verifies that its session is still current and the Activity is active before using the SpeechRecognizer.
- Android Build #124 validates compilation; microphone behavior still needs real-device testing.

## Android Permissions — WebView media prompt guard

- While a camera/microphone permission dialog for WebView is already pending, additional WebView media permission requests are denied instead of opening overlapping Android permission prompts.
- The pending flag is cleared when the permission result arrives, when the request launch fails, and during Activity teardown. The existing pending request is then granted or denied using the actual runtime permission state.
- Android Build #125 checks compilation; camera/microphone access still needs real-device verification.

## Android Security — WebView media origin restriction

- WebView camera/microphone permission requests are now accepted only from the app's trusted HTTPS GitHub Pages host. Requests from other origins are denied before Android runtime permissions are considered.
- This is a defense-in-depth check; the existing resource allowlist and runtime permission checks remain in place.
- Android Build #126 validates compilation. Camera/microphone behavior should still be checked on a real device.

## Android Security — Trusted-origin file picker

- The Android file picker now opens only when the WebView's current page uses HTTPS and the exact trusted VEDA host. File-picker requests from other or malformed origins are completed as cancelled without launching the system picker.
- Existing single-completion cleanup remains in place for accepted requests, picker failures, cancellation, and Activity teardown.
- Android Build #127 validates compilation; file selection and origin handling still require real-device verification.

## Android Security — WebView local-file access disabled

- The hosted HTTPS VEDA WebView now explicitly disables direct file access, content-URI access, file-URL cross-origin access, and universal access from file URLs.
- User-selected uploads continue to use the trusted-origin Android system file picker; this change removes unnecessary direct local-file access from the web content.
- Android Build #128 validates compilation. File uploads and camera/voice flows should still be checked on a real device.

## Android Security — Mixed content blocked

- Android WebView now uses `MIXED_CONTENT_NEVER_ALLOW`, preventing insecure HTTP subresources from loading inside VEDA's HTTPS page.
- HTTPS app content remains supported; any legacy HTTP-only embedded resource will be blocked and should be migrated to HTTPS rather than weakening this policy.
- Android Build #129 validates compilation. Verify all app screens and integrations on a real device after installing the build.

## Android Security — WebView Safe Browsing

- Android WebView now enables Chromium Safe Browsing on Android 8.0 (API 26) and newer, while retaining compatibility with the app's minimum Android version.
- This adds protection against known unsafe web content; it does not replace HTTPS-only app hosting, origin checks, or user caution.
- Android Build #130 validates compilation. Safe Browsing behavior and all app flows still need real-device verification.

## Android Security — External WebView frame restriction

- WebView now blocks navigation of non-trusted subframes, preventing external iframe content from using the VEDA page's native JavaScript bridge.
- Trusted HTTPS VEDA-host frames continue to load. External top-level links continue to open through Android's supported link handling.
- Android Build #131 validates compilation. Check app-builder previews and any embedded third-party content on a real device because external frames are intentionally restricted.

## Android Security — Exact trusted HTTPS origin

- Navigation, file-picker access, and WebView camera/microphone permissions now share one trusted-origin check: HTTPS, the exact VEDA GitHub Pages host, and the default HTTPS port (443).
- Requests using a non-standard port on the same hostname are not treated as the trusted app origin. Normal GitHub Pages URLs continue to use the default HTTPS port.
- Android Build #132 validates compilation; file uploads, camera, microphone, and navigation still need device-level checks.

## Android Security — Revalidate media permission after prompt

- Before granting a pending WebView camera or microphone request, the native permission callback rechecks the WebView's current page URL against VEDA's exact trusted HTTPS origin.
- If the page is no longer on the trusted origin, the pending WebView media request is denied even when Android runtime permissions were granted.
- Android Build #133 validates compilation; camera/microphone behavior still requires real-device testing.

## Android Security — Revalidate file picker result

- After Android's file picker returns, the native callback checks that the WebView is still on VEDA's exact trusted HTTPS origin before returning selected URIs.
- If the page changed to an untrusted origin, or the Activity is finishing/destroyed, the pending chooser receives a null result.
- Android Build #134 completed successfully in GitHub Actions (run #134); the `VEDA-Android-debug` artifact is available. File upload and trusted-origin handling still need real-device testing.


## Startup UI — boot visibility fallback

- Added a small startup fail-safe that reveals the existing VEDA app shell after 3.2 seconds if optional initialization or the splash sequence does not finish.
- The normal startup animation remains unchanged when initialization succeeds; the fallback only prevents the header, navigation dock, and other boot-hidden controls from remaining invisible.
- No layout, colors, orb styling, or screen design were changed.
- A new Android build is required to verify the fix on the device.
