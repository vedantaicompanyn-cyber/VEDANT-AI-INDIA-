# VEDA — VEDANT AI INDIA
## Master Product & UI/UX Blueprint

**Product:** VEDANT AI INDIA  
**Assistant name:** VEDA  
**Document type:** Product, UX, interaction, and implementation blueprint  
**Status:** Prototype specification; integrations are planned, not assumed to be operational.

---

## 1. Product Vision

Build a flagship-grade, mobile-first personal AI assistant with a serene, minimal interface and powerful capabilities revealed progressively. The visual direction takes inspiration from J.A.R.V.I.S., Apple VisionOS, and Nothing OS without implying affiliation.

The central design principle is **Zero-Clutter Progressive Disclosure**: keep the Home screen calm and focused, while placing advanced capabilities inside the Chat, Tools, History, and Settings surfaces.

### Product goals
- Provide a consistent assistant identity and conversational experience.
- Make voice interaction the primary, easily accessible action.
- Support multilingual interaction, including Hindi, Bengali, English, and Hinglish.
- Present vision, creation, automation, and memory features in a coherent interface.
- Clearly distinguish simulated prototype interactions from connected production capabilities.

---

## 2. Design System

### 2.1 Color and surfaces

| Token | Value | Usage |
|---|---|---|
| Base background | `#050508` | Main canvas |
| Glass surface | `rgba(255,255,255,0.04)` | Cards, pills, panels |
| Rim border | `rgba(255,255,255,0.12)` | Glass edges |
| Cyan accent | `#00F0FF` | Default accent |
| Stark Gold | `#FFB800` | Theme option |
| Neon Rose | `#FF2A85` | Theme option |
| Emerald | `#00E676` | Theme option |
| Monochrome | `#FFFFFF` | Theme option |

Glass panels use a target blur of 24px where supported. Maintain readable contrast over translucent surfaces. Accent changes should update the Orb, active controls, focus indicators, and relevant highlights consistently.

### 2.2 Motion

Use the spring-like easing curve:

```css
cubic-bezier(0.22, 1, 0.36, 1)
```

Apply it to screen transitions, drawers, state changes, and press feedback. Respect reduced-motion preferences in a production implementation. Motion should reinforce state, not distract.

### 2.3 Responsive behavior
- Mobile-first target width: 375–430px.
- Support narrow and wider phone screens without horizontal overflow.
- Account for safe-area insets around the floating dock.
- Keep touch targets comfortable and provide visible focus states.
- Verify layouts in portrait orientation and at browser text scaling settings.

---

## 3. App Startup and Navigation

### 3.1 Neural boot sequence

Target duration: 2.5 seconds.

1. **0.0–1.0s:** Deep Obsidian background; central energy spark expands into the layered Neural Orb.
2. **1.0–2.0s:** Display the following status lines:
   - `> NEURAL CORE & SMART MEMORY ... ONLINE`
   - `> VOICE PRINT BIOMETRIC LOCK ... ARMED`
   - `> GEMINI LIVE + OFFLINE ENGINE ... READY`
3. **2.0–2.5s:** Morph the startup Orb into the Home Orb. Avoid an abrupt visual cut.

In a prototype, these lines are visual boot-sequence copy only. Do not imply that biometric security, memory services, or AI engines are active unless they have actually been connected and verified.

### 3.2 Four screens and one central action

The bottom floating dock contains four navigation destinations and one central action:

| Item | Type | Behavior |
|---|---|---|
| Home | Screen | Opens the Orb Stage |
| Chat | Screen | Opens conversation and builder interface |
| Mic | Central action | From any tab, opens Home and activates Listening state |
| Tools | Screen | Opens automation and agents hub |
| History | Screen | Opens conversation history and Smart Memory |

**Critical rule:** There is no separate Mic screen. The central elevated Mic is an action trigger, not a fifth destination.

Screen changes should preserve appropriate transient state where practical. The Mic action should always return to Home before activating the Orb's Listening state.

---

## 4. Header Architecture

Keep the header to three glass elements.

### 4.1 Left pill — Engine and language
- Engine selector: Gemini Live / Offline Engine.
- Auto-Language Detect indicator.
- The selected engine should have a clear active state.
- A real engine switch requires configured cloud and local engine adapters.

### 4.2 Center pill — Persona and mood
Provide these personas:
- **J.A.R.V.I.S.:** Tactical, formal, concise, technically capable.
- **Best Friend:** Casual, fun, supportive.
- **Caring Companion:** Warm, caring, emotionally supportive.
- **Shayarana:** Poetic and soulful.
- **Teacher / Mentor:** Step-by-step educational and coding guidance.
- **Nautanki / Comedy:** Humorous, dramatic, entertaining.

Include an Auto-Mood Sync toggle. Do not claim vocal emotion recognition unless a consent-based, validated audio-processing capability is implemented. Persona changes should be available manually regardless.

### 4.3 Right icon — Studio and Security
Open a slide-over settings drawer containing:
- Theme and Orb style.
- Voice tone, pitch, and speed controls.
- Whisper Mode preference.
- Voice biometric lock status and enrollment flow.
- Wake-word and gesture preferences.

Sensitive security controls must not be represented as operational until implemented and tested.

---

## 5. Screen Specifications

### 5.1 Home — Orb Stage

**Purpose:** A calm, voice-first command surface.

Components:
- Status pill for Voice Lock and Wake-Word.
- Large multi-layer Neural Orb.
- Live subtitle area for user speech and assistant responses.
- Camera Vision quick action.
- Screen Read quick action.

Orb states:
- **Idle:** Calm ambient pulse.
- **Listening:** Brighter glow and responsive motion.
- **Thinking:** Distinct rotating or flowing visual treatment.
- **Speaking:** Rhythmic pulse synchronized to speech amplitude when audio data is available.

The prototype may simulate these states. Production audio-reactive behavior requires microphone permission and audio amplitude data.

### 5.2 Chat — Text and Live Builder

Components:
- Scrollable conversation timeline.
- Distinct user and assistant glass bubbles.
- Message actions: Copy, Speak, and Code Export where relevant.
- Composer with send action.
- Builder preview cards for app or website requests.

Builder cards should communicate whether a preview is static, interactive, or connected to a real build environment. Download/export controls must only appear as functional when an actual export artifact has been generated.

### 5.3 Tools — Automation and Agents Hub

Organize the screen into three Bento sections.

**A. Phone controls**
- Wi-Fi
- Torch
- Bluetooth
- Volume
- Open App

**B. Social and message autopilot**
- WhatsApp Agent
- Instagram / Social Media Agent

**C. Specialist agents**
- App Builder Agent
- Website Maker Agent
- Coding Assistant
- Study / Research Agent

For every action, show permission requirements and execution status. Android system controls and cross-app automation require native integration, supported APIs, and user-granted permissions. A web UI alone cannot toggle all Android system settings or silently operate other apps.

### 5.4 History — Logs and Smart Memory Vault

Provide two tabs:
- Chat / Voice History.
- Smart Memory.

Memory cards should support:
- View.
- Edit.
- Forget.

Production memory must have clear consent, persistence, deletion semantics, and privacy controls. A browser-only prototype may keep temporary in-session demonstration data and must label it accordingly.

---

## 6. Global Background Task Pill

Show a compact floating capsule while a supported background task is running.

The capsule should include:
- Task identity and short status.
- Stop action.
- Expand action or access to task details.

Only show an active/running status when a real task has started. For a prototype, label the task as a simulation. Production background execution requires a suitable native service or backend task system.

---

## 7. Interaction and Accessibility Requirements

- Provide clear pressed, selected, disabled, loading, success, and error states.
- Use touch-friendly controls and semantic labels.
- Ensure keyboard navigation for web builds.
- Provide visible focus outlines.
- Respect reduced-motion preferences.
- Keep text legible against glass surfaces.
- Avoid color as the only way to communicate state.
- Confirm destructive actions such as Forget.
- Handle missing permissions and unavailable APIs with helpful explanations.
- Do not claim an action succeeded until the underlying service confirms success.

---

## 8. Technical Architecture

### 8.1 Frontend prototype
Suggested structure:

```text
├── index.html
├── styles.css
├── app.js
├── BLUEPRINT.md
└── README.md
```

The initial prototype may keep CSS and JavaScript in `index.html`; split them into dedicated files as the project grows.

### 8.2 Suggested application layers
- **Presentation layer:** Screens, components, navigation, theme tokens, and animation.
- **Interaction layer:** UI state, Orb states, forms, message actions, and local prototype behavior.
- **Service adapters:** AI engine, speech, vision, memory, and task execution interfaces.
- **Platform layer:** Android permissions, native device controls, app intents, and background services.
- **Backend layer:** Authentication, secure API mediation, memory persistence, task orchestration, and audit logging.

Keep API keys and credentials out of frontend source code and public repositories. Use a secure backend for secrets and privileged service calls.

### 8.3 Integration boundaries

| Capability | Required implementation |
|---|---|
| Gemini Live | Authenticated API/service integration |
| Offline AI | Local model/runtime and device capability checks |
| Speech input/output | Browser or native speech APIs and permissions |
| Voice biometric lock | Secure enrollment, verification, anti-spoofing, consent, and protected storage |
| Wake-word | Supported native/background audio implementation |
| Camera Vision | Camera permission and vision processing service |
| Screen Read | Supported OS capture/accessibility flow with explicit permission |
| Android controls | Native Android APIs and user-granted permissions |
| WhatsApp / Instagram | Supported official APIs or approved user-mediated workflows |
| Smart Memory | Secure storage, user controls, and deletion support |
| Background task pill | Real task state from a native service or backend |

---

## 9. Prototype Acceptance Checklist

### Navigation and layout
- [ ] Exactly four screen destinations: Home, Chat, Tools, History.
- [ ] Central Mic is an action, not a separate screen.
- [ ] Mic from every tab returns to Home and activates Listening.
- [ ] Header contains the three intended glass elements.
- [ ] No horizontal overflow at 375px, 390px, 414px, and 430px widths.

### Home and Orb
- [ ] Boot sequence targets 2.5 seconds and morphs into Home.
- [ ] Idle, Listening, Thinking, and Speaking states are distinguishable.
- [ ] Camera Vision and Screen Read entry points are visible.
- [ ] Simulated features are clearly labelled.

### Chat and Tools
- [ ] Chat supports sending and rendering messages.
- [ ] Copy and speak actions provide feedback.
- [ ] Builder requests show a preview card.
- [ ] All Tools tiles provide honest feedback about demo or connected status.

### History and settings
- [ ] History and Smart Memory tabs switch correctly.
- [ ] Memory Edit and Forget actions work in the prototype.
- [ ] Theme selection updates the interface consistently.
- [ ] Settings drawer opens and closes accessibly.

### Production readiness
- [ ] API credentials are server-side.
- [ ] Permissions and consent flows are implemented.
- [ ] Real task states come from the executing service.
- [ ] Security, privacy, accessibility, and device compatibility are reviewed.

---

## 10. Scope and Release Status

This blueprint defines the intended product and interaction architecture. It does not certify that cloud AI, offline AI, biometric verification, wake-word, camera streaming, screen capture, Android system controls, social automation, or persistent memory are already operational.

A production release should proceed in stages:
1. Complete and test the responsive UI prototype.
2. Separate frontend modules and add automated interaction checks.
3. Integrate one AI engine and speech input/output.
4. Add vision and memory with explicit permissions and privacy controls.
5. Add Android-native controls and approved social workflows.
6. Perform security, accessibility, reliability, and device testing before release.
