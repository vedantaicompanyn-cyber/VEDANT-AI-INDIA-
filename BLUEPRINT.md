> **Implementation status (v2.0):** the web app implements the engine switch (Gemini, Offline, Privacy Shield), Emotion Radar (estimated from words), Proactive briefing, agent team, Focus & battery, a Ghost Pointer in-app demo and a 2x2 widget preview. Voice biometric lock, always-on wake-word, controlling other apps and real home-screen widgets need the Android companion app and are previews in the web build. See README.md for the exact status table.

# MASTER PRODUCT & UI/UX ARCHITECTURE SPECIFICATION (v2.0 — AUTONOMOUS AI OS)

## 1. PROJECT OVERVIEW & DESIGN PHILOSOPHY
Build a futuristic, ultra-clean, flagship-grade Mobile AI Super-Assistant & Autonomous OS (inspired by Iron Man's J.A.R.V.I.S., Apple VisionOS, and Nothing OS).
- **Core Design Principle:** "Zero-Clutter Progressive Disclosure." Keep the main screen serene, spacious, and minimal; house all advanced tools, multi-agent workflows, and controls inside clean Bento-box grids, frosted glass pills, and slide-over drawers.
- **4-Layer Visual Texture System:**
  - **Base Background:** Deep Matte Obsidian (`#050508`) for zero eye strain and maximum contrast.
  - **Surface Cards & Docks:** Frosted Smoked Glass (`rgba(255, 255, 255, 0.04)` with `backdrop-filter: blur(24px)`).
  - **Edges & Rims:** Crisp micro-light border (`1px solid rgba(255, 255, 255, 0.12)`).
  - **Dynamic Theme & Emotion Glows:** Theme engine shifting primary accent glow across the UI (Cyan `#00F0FF`, Stark Gold `#FFB800`, Neon Rose `#FF2A85`, Emerald `#00E676`, Pure Monochrome `#FFFFFF`).

---

## 2. BOOT-UP SEQUENCE & ZERO-CLUTTER NAVIGATION

### A. 2.5s Neural Boot-Up Loading Screen
- **0.0s–1.0s:** Pitch-black screen (`#050508`). A central energy spark expands into a 3D multi-layered Glass Neural Orb.
- **1.0s–2.0s:** Sleek monospace micro-text fades in below the orb:
  - `> NEURAL CORE, PROACTIVE ENGINE & MEMORY ... ONLINE`
  - `> VOICE PRINT BIOMETRIC LOCK ... ARMED`
  - `> GEMINI LIVE + OFFLINE VAULT ... READY`
- **2.0s–2.5s (Seamless Morph):** Smoothly transition the loading orb directly into the Home Screen's central active Orb without abrupt cuts.

### B. Bottom Floating Glass Dock (4 Tabs + 1 Central Mic Action — NO Separate Mic Screen)
1. **Home (`Orb & Vision Stage`):** Main screen featuring the central 3D Neural Orb, Emotion Radar Ring, Vision triggers, and live voice subtitles.
2. **Chat (`Conversational & Multi-Agent Builder`):** Clean messaging interface + interactive App & Website Builder sandbox cards.
3. **Center Mic Button (Elevated Glowing Trigger):**
   - **Strict Rule:** Do NOT create a separate "Mic Screen".
   - **Behavior:** Tapping the Center Mic button from ANY tab (*Chat*, *Tools*, or *History*) immediately switches the view to the **Home Screen** and activates the **Glowing Orb** into "Listening State".
4. **Tools (`Automation & Multi-Agent Hub`):** Bento-box dashboard for phone controls, social media autopilot, Ghost Pointer, and specialized AI agents.
5. **History (`Logs & Smart Memory Vault`):** Past conversation timeline and editable user memory cards.

---

## 3. TOP HEADER BAR (MINIMAL — 3 GLASS PILLS ONLY)
1. **Left Pill (Engine, Privacy & Auto-Language):**
   - Toggles between `Gemini Live` (Cloud), `Offline Engine`, and `100% Local Privacy Shield` (encrypted on-device mode).
   - Displays `Auto-Language Detect` badge (automatically detects and replies in Hindi, Bengali, English, Hinglish, etc.).
2. **Center Pill (Persona & Auto-Mood Sync Dropdown):**
   - Instant personality and tone switcher:
     - **J.A.R.V.I.S.** (Tony Stark genius, tactical, formal-tech)
     - **Best Friend** (Casual, fun, supportive)
     - **GF / Companion** (Warm, caring, emotional)
     - **Shayarana** (Poetic, romantic, soulful)
     - **Teacher / Mentor** (Step-by-step educational & coding guide)
     - **Nautanki / Comedy** (Humorous, dramatic, entertaining)
   - Includes **Auto-Mood Sync** toggle that adapts tone automatically based on user emotion.
3. **Right Icon (Studio & Security Settings Drawer):**
   - Slide-over panel containing:
     - **Theme & Orb Style Changer**
     - **Multi-Gemini Voice Selector** (Voice pitch, speed, and **Whisper Mode** for low-volume night replies)
     - **User Voice Biometric Lock** (Recognizes ONLY the owner's voice; ignores/refuses unauthorized speakers)
     - **Wake-Word & Gestures** (Single-word wake trigger, Shake-to-wake, Flip-phone-to-mute)
     - **2x2 Home Screen Widget Preview & Config**

---

## 4. DETAILED SCREEN & UPGRADED FEATURE SPECIFICATIONS

### Screen 1: Home Screen (Orb, Emotion Radar & Dual Vision)
- **Top Status Pill:** `🔒 Voice Lock: Owner Verified` | `Proactive Mode: Active`
- **Proactive Briefing Card (Dismissible Glass Pill):** Appears gently when needed (e.g., *"Good Morning! 3 priority messages summarized & weather is clear"*).
- **Centerpiece (3D Neural Orb + Emotion Radar Ring):**
  - Fluid 3D orb reacting to voice amplitude and Persona color.
  - Ultra-thin outer **Voice Stress & Emotion Radar Ring** that subtly shifts hue based on user vocal stress/mood.
- **Live Subtitles:** Translucent floating text showing real-time speech and AI response.
- **Quick Action Pills (Below Orb):**
  - `📷 Camera Vision`: Live camera viewfinder to inspect objects/text and ask questions.
  - `📱 Screen Read`: Reads current mobile screen content to explain errors or draft replies.

### Screen 2: Chat Screen (Conversational + Multi-Agent Teamwork)
- Frosted-glass chat bubbles with copy, speak-aloud, and export actions.
- **Multi-Agent Collaboration Cards:** When given a complex task (e.g., *"Build a gym website and write an Instagram launch post"*), show a clean progress tracker where **Research Agent**, **Web Builder Agent**, and **Social Agent** collaborate and output a **Live Interactive Preview Sandbox** right inside the chat.

### Screen 3: Tools Screen (4-Section Bento Grid)
1. **Phone Control & Focus Guardian:** Glowing toggles for `Wi-Fi`, `Torch`, `Bluetooth`, `Volume`, `Open App`, and `Smart Battery/Focus Optimizer`.
2. **Ghost Pointer (Screen-Overlay Live Control):** Toggle and demo trigger for a glowing on-screen AI cursor that navigates apps, types text, and pauses for user confirmation before final actions (e.g., sending messages or placing orders).
3. **Social & Message Autopilot:**
   - `WhatsApp Agent`: Send messages, summarize chats, and smart auto-reply.
   - `Instagram & Social Media Agent`: DM auto-reply and automated AI replies to post comments.
4. **Multi-Type AI Agents:** Dedicated launch tiles for `App Maker Agent`, `Website Builder Agent`, `Coding Assistant`, and `Study/Research Agent`.

### Screen 4: History & Smart Memory Vault
- Tabbed view switching between **Chat/Voice Timeline** and **Smart Memory**.
- **Smart Memory Cards:** Saved user preferences, routines, and notes with `Edit` and `Forget` controls.

### Global Overlay: Dynamic Floating Pill (Minimized Background Execution)
- When executing tasks across other apps (e.g., WhatsApp messaging or Ghost Pointer actions), display a compact top floating capsule (`🟢 JARVIS • Ghost Pointer Active...`) with a quick stop/expand button.

---

## 5. INTERACTION & POLISH STANDARDS
- Use smooth spring physics (`cubic-bezier(0.22, 1, 0.36, 1)`) for all tab transitions, orb pulsing, and drawer slides.
- Include subtle visual haptic feedback states on button taps.
- Optimize strictly for mobile viewports (`375px–430px`) with zero horizontal overflow.
