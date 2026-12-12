# 🌌 VEDA — VEDANT AI INDIA

> **An ultra-clean, zero-clutter, multimodal personal AI assistant inspired by J.A.R.V.I.S., Apple VisionOS, and Nothing OS.**

![Status](https://img.shields.io/badge/Status-Prototype-00F0FF)
![Platform](https://img.shields.io/badge/Platform-Mobile--First-111827)
![AI Engine](https://img.shields.io/badge/AI%20Engine-Integration%20Ready-7C3AED)

---

## ✨ Overview

**VEDA** is the personal AI assistant experience at the heart of **VEDANT AI INDIA**. The project aims to bring multilingual conversation, voice interaction, camera and screen understanding, Android automation, social workflows, and app/website creation into a calm, frosted-glass interface.

The current repository is a UI prototype. Cloud AI, offline intelligence, biometric voice verification, device controls, social automation, and live vision require separate services, native Android permissions, and backend integrations before they can work as real features.

## 🚀 Product Features

### 🧠 Intelligence & Voice Experience
- Dual-engine interface for Gemini Live and an offline engine.
- Hindi, Bengali, English, and Hinglish language experience.
- Persona selector: J.A.R.V.I.S., Best Friend, Caring Companion, Shayarana, Teacher/Mentor, and Nautanki/Comedy.
- Auto-Mood Sync setting concept.
- Whisper-mode preference and voice-style controls.
- Voice biometric lock and wake-word concepts, pending secure native implementation.

### 👁️ Vision & Live Builders
- Camera Vision entry point for asking questions about objects, documents, and problems.
- Screen Read entry point for understanding on-screen content.
- App and website builder preview cards within Chat.
- Export and live sandbox workflows planned for a connected build service.

### 📱 Phone & Social Automation
- Planned Android controls: Wi-Fi, Torch, Bluetooth, Volume, and app launching.
- Planned WhatsApp and Instagram assistant workflows.
- Floating task-status pill concept for background actions.

### 🗄️ Smart Memory Vault
- Conversation and voice-history areas.
- Editable and forgettable memory-card interface.
- Memory persistence and account controls require a secure backend.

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

These are intended integration options, not claims that the services are already connected.

## 📂 Project Structure

```text
├── index.html       # Mobile-first interactive UI prototype
├── styles.css       # Planned separated visual styles
├── app.js           # Planned separated interaction logic
├── server/
│   ├── server.js    # Node.js Gemini API proxy (API key stays server-side)
│   ├── package.json # Backend runtime configuration
│   └── .env.example # Required private environment variables
├── BLUEPRINT.md     # Product and implementation specification
└── README.md        # Project documentation
```

The current prototype may keep its styles and scripts inside `index.html`. The separated files above describe the intended maintainable project structure.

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

## 🔐 Prototype & Integration Notice

This repository documents and demonstrates the user interface. Features such as real Gemini Live conversations, offline AI, biometric voice authentication, always-on wake-word detection, camera streaming, screen capture, Android system controls, WhatsApp/Instagram automation, and background execution are **not activated by the UI alone**. They require appropriate APIs, permissions, native application components, backend services, and security review.

Do not store API keys, voiceprints, passwords, or other secrets in frontend code or a public repository. Configure `GEMINI_API_KEY` only in the backend host's private environment settings; never commit a real `.env` file. The starter API includes basic request validation, an origin allowlist, a small in-memory rate limit, and bounded request sizes. Before public production use, add persistent distributed rate limiting, authentication/abuse controls, monitoring, and provider-cost limits.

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
