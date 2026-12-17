'use strict';
// APP_STUDIO_RELEASE_TRIGGER: include the dedicated App Studio in the next Android APK.
/* VEDA — frontend. Chat, voice, vision and the live builder talk to the backend (/api/chat).
   Phone control, WhatsApp/Instagram agents, biometric lock and screen capture of other apps
   are previews: they need a native app and are labelled as such in the UI. */

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const icons = () => { try { window.lucide && lucide.createIcons({ attrs: { 'stroke-width': 1.75 } }); } catch (e) {} };
const wait = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* Native bridge wrapper. Newer Android builds (bridge version >= 2) require a per-page token on every call;
   the token is only injected into this top-level page, so sandboxed preview iframes cannot use the bridge.
   Older builds have no version method and are called as before. */
const VEDANative = (() => {
  const raw = window.VEDAAndroid;
  if (!raw) return null;
  const needsToken = typeof raw.vedaBridgeVersion === 'function';
  return new Proxy({}, {
    get: (_, name) => {
      if (typeof name !== 'string' || typeof raw[name] !== 'function') return undefined;
      return needsToken ? (...args) => raw[name](window.__VEDA_TOKEN || '', ...args) : (...args) => raw[name](...args);
    }
  });
})();
/* Bridge version 3+ means the Android app can run phone actions (call, SMS draft, alarm, maps ...). */
const NATIVE_LEVEL = (() => {
  try { const r = window.VEDAAndroid; return r && typeof r.vedaBridgeVersion === 'function' ? Number(r.vedaBridgeVersion()) || 0 : 0; }
  catch (_) { return 0; }
})();
const API_BASE = ((window.VEDA_CONFIG && window.VEDA_CONFIG.API_BASE_URL) || '').replace(/\/+$/, '');

const store = {
  get(k, d) { try { const v = localStorage.getItem('veda.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('veda.' + k, JSON.stringify(v)); } catch (e) {} }
};

/* ---------- state ---------- */
const THEMES = [['Cyan', '#00F0FF'], ['Stark Gold', '#FFB800'], ['Neon Rose', '#FF2A85'], ['Emerald', '#00E676'], ['Monochrome', '#FFFFFF']];
const PERSONAS = {
  jarvis:   { label: 'J.A.R.V.I.S.',      desc: 'Tactical, formal, genius-grade',    color: '#00F0FF' },
  friend:   { label: 'Best Friend',       desc: 'Casual, fun, always got your back', color: '#00E676' },
  companion:{ label: 'Caring Companion',  desc: 'Warm, caring, emotional',           color: '#FF2A85' },
  shayar:   { label: 'Shayarana',         desc: 'Poetic, romantic, soulful',         color: '#FFB800' },
  teacher:  { label: 'Teacher / Mentor',  desc: 'Step-by-step, patient guidance',    color: '#FFFFFF' },
  nautanki: { label: 'Nautanki / Comedy', desc: 'Dramatic, funny, entertaining',     color: '#FFB800' }
};
const SPEECH_LANGS = { auto: ['Auto', 'en-IN'], en: ['English', 'en-IN'], hi: ['हिंदी', 'hi-IN'], bn: ['বাংলা', 'bn-IN'] };

// Distinct VEDA agent voice identities. Each uses a separate Gemini TTS voice.
const VOICE_AGENTS = {
  jarvis:   { label: 'J.A.R.V.I.S.', voice: 'Charon', pitch: 0.96, speed: 0.96, style: 'calm, precise, formal and composed' },
  friday:   { label: 'F.R.I.D.A.Y.', voice: 'Aoede', pitch: 1.08, speed: 1.08, style: 'bright, quick, confident and friendly' },
  edith:    { label: 'E.D.I.T.H.', voice: 'Kore', pitch: 1.00, speed: 1.00, style: 'crisp, firm, concise and alert' },
  vision:   { label: 'V.I.S.I.O.N.', voice: 'Sadaltager', pitch: 0.94, speed: 0.92, style: 'thoughtful, measured, analytical and gentle' },
  ultron:   { label: 'U.L.T.R.O.N.', voice: 'Algenib', pitch: 0.86, speed: 0.94, style: 'deep, gravelly, mechanical and authoritative' },
  karen:    { label: 'K.A.R.E.N.', voice: 'Callirrhoe', pitch: 1.08, speed: 1.02, style: 'youthful, clear, upbeat and helpful' },
  alfred:   { label: 'A.L.F.R.E.D.', voice: 'Gacrux', pitch: 0.92, speed: 0.90, style: 'mature, warm, refined and reassuring' },
  cortana:  { label: 'C.O.R.T.A.N.A.', voice: 'Zephyr', pitch: 1.06, speed: 1.02, style: 'bright, intelligent, focused and agile' },
  tars:     { label: 'T.A.R.S.', voice: 'Orus', pitch: 0.90, speed: 1.00, style: 'direct, even, dry-humoured and efficient' },
  glados:   { label: 'G.L.A.D.O.S.', voice: 'Despina', pitch: 1.02, speed: 0.94, style: 'smooth, cool, controlled and precise' }
};

const DEFAULTS = {
  name: 'VEDA', persona: 'jarvis', accent: '#00F0FF', autoMood: false, orbStyle: 'nebula',
  speechLang: 'auto', voiceURI: '', voiceAgent: 'jarvis', geminiVoice: 'male', pitch: 1, speed: 1, whisper: false, speak: true,
  lock: true, wake: 'Hey VEDA', wakeCustom: false, shake: true, flip: true,
  engine: 'cloud', proactive: true, focus: false, ghost: true, widget: 'orb'
};
const S = Object.assign({}, DEFAULTS, store.get('prefs', {}), { state: 'idle', tab: 'home', rgb: [0, 240, 255] });
if (!PERSONAS[S.persona]) S.persona = 'jarvis';
const savePrefs = () => store.set('prefs', Object.fromEntries(Object.keys(DEFAULTS).map(k => [k, S[k]])));

let MEM = store.get('mem', []);       // [{tag,text,ts}]
let HIST = store.get('hist', []);     // [{k,t,s,ts}]
const convo = [];                     // chat context sent to the server
let inFlight = false, chatRequestController = null, voiceRequestController = null;


/* ---------- Google account + Firestore sync ---------- */
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDPMI7ieqqq_Yr5NH6J94xz7X-AWJME404",
  authDomain: "vedant-ai-india.firebaseapp.com",
  projectId: "vedant-ai-india",
  storageBucket: "vedant-ai-india.firebasestorage.app",
  messagingSenderId: "73980822768",
  appId: "1:73980822768:web:bb95939f8da18c7113ae35",
  measurementId: "G-HV2R8TG4JR"
};
let cloudAuth = null, cloudDb = null, cloudUser = null, cloudReady = false, cloudBusy = false;
function cloudStatus(message) { const el = $('#cloudStatus'); if (el) el.textContent = message; }
function makeId() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'veda-' + Date.now() + '-' + Math.random().toString(36).slice(2); }
async function replaceCloudCollection(name, items) {
  if (!cloudUser || !cloudDb || !cloudReady) return;
  const col = cloudDb.collection('users').doc(cloudUser.uid).collection(name);
  const snap = await col.get(), keep = new Set(items.map(x => x.id));
  const batch = cloudDb.batch();
  snap.docs.forEach(d => { if (!keep.has(d.id)) batch.delete(d.ref); });
  items.forEach(item => { const clean = Object.assign({}, item); delete clean.id; batch.set(col.doc(item.id), clean, { merge: true }); });
  await batch.commit();
}
async function persistCloud() {
  if (S.engine === 'shield') return;
  if (!cloudUser || !cloudReady || cloudBusy) return;
  cloudBusy = true;
  try {
    await Promise.all([replaceCloudCollection('memories', MEM), replaceCloudCollection('history', HIST)]);
  } catch (e) { console.warn('VEDA cloud sync:', e); cloudStatus('Sync paused. Check your connection and Firestore rules.'); }
  finally { cloudBusy = false; }
}
async function loadCloudData(user) {
  cloudReady = false;
  if (S.engine === 'shield') { cloudStatus('Privacy Shield on · sync paused.'); return; }
  cloudStatus('Syncing your Smart Memory and History…');
  const base = cloudDb.collection('users').doc(user.uid);
  const [memSnap, histSnap] = await Promise.all([base.collection('memories').get(), base.collection('history').get()]);
  const remoteMem = memSnap.docs.map(d => Object.assign({ id: d.id }, d.data()));
  const remoteHist = histSnap.docs.map(d => Object.assign({ id: d.id }, d.data()));
  MEM.forEach(x => { if (!x.id) x.id = makeId(); });
  HIST.forEach(x => { if (!x.id) x.id = makeId(); });
  const merge = (local, remote) => {
    const map = new Map();
    [...remote, ...local].forEach(x => { const old = map.get(x.id); if (!old || Number(x.ts || 0) >= Number(old.ts || 0)) map.set(x.id, x); });
    return [...map.values()].sort((a,b) => Number(b.ts || 0) - Number(a.ts || 0));
  };
  MEM = merge(MEM, remoteMem).slice(0,20);
  HIST = merge(HIST, remoteHist).slice(0,100);
  store.set('mem', MEM); store.set('hist', HIST);
  renderMem(); renderHist();
  cloudReady = true;
  await persistCloud();
  cloudStatus('Signed in as ' + (user.email || 'Google account') + ' · Memory and History sync on.');
  $('#googleSignIn').hidden = true; $('#googleSignOut').hidden = false;
}
function setupCloud() {
  if (cloudAuth) return;
  if (!window.firebase || !firebase.apps) { cloudStatus('Cloud sync is offline · the app is still ready to use.'); return; }
  try {
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    cloudAuth = firebase.auth(); cloudDb = firebase.firestore();
    cloudAuth.onAuthStateChanged(async user => {
      cloudUser = user || null; cloudReady = false;
      if (!user) {
        cloudStatus('Not signed in · data stays on this device.');
        $('#googleSignIn').hidden = false; $('#googleSignOut').hidden = true; return;
      }
      try { await loadCloudData(user); }
      catch (e) { console.warn('VEDA cloud load:', e); cloudStatus('Sign-in is active, but Firestore access is blocked. Update the secure database rules.'); }
    });
  } catch (e) { console.warn(e); cloudStatus('Cloud sync setup failed.'); }
}
window.VEDASetupCloud = setupCloud;
window.VEDAFirebaseNativeToken = async idToken => {
  try { await cloudAuth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(idToken)); }
  catch (e) { cloudStatus('Google sign-in failed: ' + (e.message || 'Please try again.')); }
};
$('#googleSignIn').onclick = async () => {
  try {
    if (!cloudAuth) throw new Error('Firebase is still loading. Try again in a moment.');
    if (VEDANative && VEDANative.signInWithGoogle) { try { return VEDANative.signInWithGoogle(); } catch (_) { toast('Update the VEDA app to sign in'); return; } }
    const provider = new firebase.auth.GoogleAuthProvider();
    await cloudAuth.signInWithPopup(provider);
  } catch (e) { cloudStatus(e.message || 'Google sign-in failed.'); }
};
$('#googleSignOut').onclick = async () => {
  try { if (VEDANative && VEDANative.signOutGoogle) VEDANative.signOutGoogle(); await cloudAuth.signOut(); }
  catch (e) { cloudStatus(e.message || 'Sign-out failed.'); }
};

/* ---------- helpers ---------- */
let toastT;
function toast(msg) { $('#toastTxt').textContent = msg; $('#toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('#toast').classList.remove('show'), 2400); }
function relTime(ts) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'Just now'; if (m < 60) return m + 'm ago';
  const h = Math.round(m / 60); if (h < 24) return h + 'h ago';
  const d = Math.round(h / 24); return d < 7 ? d + 'd ago' : Math.round(d / 7) + 'w ago';
}
function detectLang(t) {
  if (/[ঀ-৿]/.test(t)) return 'BN';
  if (/[ऀ-ॿ]/.test(t)) return 'HI';
  if (/\b(kya|hai|kaise|kaisa|bhai|yaar|karo|kar|mujhe|aaj|kal|bata|banao|hoon|nahi|acha|accha|chahiye|mera|meri|laga|do|baje|mausam|tum|aap)\b/i.test(t)) return 'HI-EN';
  return 'EN';
}
const setLang = l => { $('#langBadge').textContent = 'AUTO·' + l; };
const cssAccent = () => (getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#00F0FF');
const stripMd = t => t.replace(/```[\s\S]*?```/g, ' ').replace(/[*_`#>]/g, '');

/* very small, safe markdown: escape first, then format */
function md(text) {
  let h = esc(text);
  h = h.replace(/```(?:[a-z]+)?\n?([\s\S]*?)```/gi, (_, c) => `<pre><code>${c.replace(/\n$/, '')}</code></pre>`);
  h = h.replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
  return h;
}

/* ---------- accent / persona ---------- */
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function setAccent(hex, save = true) {
  S.accent = hex; S.rgb = hexRgb(hex);
  const r = document.documentElement.style; r.setProperty('--accent', hex); r.setProperty('--a', S.rgb.join(','));
  $$('.swc').forEach(b => b.setAttribute('aria-pressed', b.dataset.c.toLowerCase() === hex.toLowerCase()));
  if (save) savePrefs();
}
function renderPersonaMenu() {
  $('#pmenu').innerHTML = Object.entries(PERSONAS).map(([k, p]) =>
    `<button class="pitem" role="menuitemradio" aria-checked="${k === S.persona}" data-persona="${k}"><span class="pd" style="background:${p.color};box-shadow:0 0 10px ${p.color}"></span><span><b>${p.label}</b><small>${p.desc}</small></span><i data-lucide="check"></i></button>`).join('') +
    `<div class="pfoot"><span>Auto-Mood Sync<small>Shifts persona from what you ask</small></span><button class="sw" role="switch" aria-checked="${S.autoMood}" id="moodSw" aria-label="Auto-Mood Sync"></button></div>`;
  icons();
}
function setPersona(k, quiet) {
  S.persona = k; $('#personaTxt').textContent = PERSONAS[k].label; setAccent(PERSONAS[k].color, false); savePrefs();
  $$('.pitem').forEach(b => b.setAttribute('aria-checked', b.dataset.persona === k));
  if (!quiet) toast('Persona · ' + PERSONAS[k].label);
}
function moodFor(text) {
  const x = text.toLowerCase();
  if (/joke|funny|hasao|comedy|nautanki/.test(x)) return ['Playful', 'nautanki'];
  if (/shayari|shayar|ghazal|poem|kavita|romantic/.test(x)) return ['Romantic', 'shayar'];
  if (/code|bug|debug|error|explain|study|exam|learn|samjhao/.test(x)) return ['Curious', 'teacher'];
  if (/sad|lonely|stress|anxious|udaas|akela|tired|miss you/.test(x)) return ['Caring', 'companion'];
  return null;
}
function applyMood(text) {
  if (typeof updateEmotion === 'function') updateEmotion(text);
  if (!S.autoMood) return;
  const m = moodFor(text);
  if (m && m[1] !== S.persona) { setPersona(m[1], true); toast(`Mood: ${m[0]} → ${PERSONAS[S.persona].label}`); }
}

/* ---------- navigation ---------- */
function go(tab) {
  S.tab = tab;
  $$('.screen').forEach(s => s.classList.toggle('active', s.id === tab));
  $$('.dbtn').forEach(b => b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (tab === 'chat') { const m = $('#msgs'); m.scrollTop = m.scrollHeight; }
}
$$('.dbtn').forEach(b => b.onclick = () => go(b.dataset.tab));

/* ---------- orb engine ---------- */
const orb = $('#orb'), cv = $('#wave'), cx = cv.getContext('2d');
let amp = 0, t = 0;
const LABEL = { idle: () => 'Idle · Tap to talk', listening: () => 'Listening…', thinking: () => 'Thinking…', speaking: () => 'Speaking' };
function setState(s) {
  S.state = s; orb.classList.remove('idle', 'listening', 'thinking', 'speaking'); orb.classList.add(s);
  $('#stateTxt').textContent = LABEL[s](); $('#micBtn').classList.toggle('live', s === 'listening');
  $('#micBtn').setAttribute('aria-label', s === 'listening' ? 'Stop listening' : 'Activate voice');
}
let frameId = null;
function startFrame() {
  if (frameId === null && !document.hidden) frameId = requestAnimationFrame(frame);
}
function frame() {
  frameId = null;
  if (document.hidden) return;
  t += 1 / 60; let tg;
  if (S.state === 'listening') tg = .32 + .4 * Math.abs(Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1)) + Math.random() * .12;
  else if (S.state === 'thinking') tg = .14 + .06 * Math.sin(t * 9);
  else if (S.state === 'speaking') tg = .18 + .6 * Math.max(0, Math.sin(t * 11)) * Math.abs(Math.sin(t * 2.3));
  else tg = .06 + .04 * Math.sin(t * 1.6);
  amp += (tg - amp) * .16; orb.style.setProperty('--amp', amp.toFixed(3));
  if (S.tab === 'home' && !(S.focus && Math.floor(t * 60) % 2)) { draw(); if (typeof drawEmotionRing === 'function') drawEmotionRing(cx, 260, t); }
  startFrame();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    stopClock();
    // Cancel an in-flight standard chat request when VEDA is backgrounded.
    if (chatRequestController) { chatRequestController.abort(); chatRequestController = null; }
    // Stop an active microphone session as well as speech output when VEDA is backgrounded.
    // This prevents native/browser recognition from continuing or submitting a late result.
    if (S.state === 'listening') cancelConvo();
    else {
      // Invalidate an in-flight voice answer too; otherwise it could speak after returning from background.
      convoId++;
      if (voiceRequestController) { voiceRequestController.abort(); voiceRequestController = null; }
      stopSpeechOutput();
    }
    // Cancel any demo scan so its delayed UI updates do not run in the background.
    clearVisionTimers();
    const visionOverlay = $('#vision');
    if (visionOverlay && visionOverlay.classList.contains('show') && !stream) {
      $('#ret').classList.remove('scanning');
      $('#visAns').textContent = 'Vision scan paused while VEDA is in the background. Tap a question or shutter to scan again.';
      $('#demoTag').textContent = 'DEMO SCENE';
    }
    // Invalidate pending Vision work when VEDA is backgrounded.
    visionSession++;
    if (visionRequestController) { visionRequestController.abort(); visionRequestController = null; }
    // Invalidate pending Screen Read work and stop speech tied to a hidden screen.
    srSession++;
    if (srRequestController) { srRequestController.abort(); srRequestController = null; }
    stopSpeechOutput();
    // Release camera hardware when VEDA is backgrounded.
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      stream = null;
      liveCam = false;
      const video = $('#video');
      if (video) { video.pause(); video.srcObject = null; video.hidden = true; }
      const demo = $('#demoImg');
      if (demo) demo.hidden = false;
      const answer = $('#visAns');
      if (answer && $('#vision').classList.contains('show')) {
        answer.textContent = 'Camera paused while VEDA is in the background. Reopen Camera Vision to use it again.';
      }
      const tag = $('#demoTag');
      if (tag) tag.textContent = 'CAMERA PAUSED';
    }
  } else {
    startFrame();
    startClock();
  }
});
function draw() {
  const W = 520, c = W / 2, [r, g, b] = S.rgb; cx.clearRect(0, 0, W, W);
  const base = S.orbStyle === 'minimal' ? 118 : 136;
  for (let k = 0; k < 3; k++) {
    cx.beginPath();
    for (let i = 0; i <= 180; i++) {
      const a = i / 180 * Math.PI * 2;
      const n = Math.sin(a * 6 + t * 2 + k) * .5 + Math.sin(a * 11 - t * 3 + k * 2) * .35 + Math.sin(a * 3 + t * 1.3) * .3;
      const rr = base + k * 14 + n * amp * 52, x = c + Math.cos(a) * rr, y = c + Math.sin(a) * rr;
      i ? cx.lineTo(x, y) : cx.moveTo(x, y);
    }
    cx.closePath(); cx.strokeStyle = `rgba(${r},${g},${b},${.55 - k * .16})`; cx.lineWidth = k ? 1.4 : 2.2; cx.stroke();
  }
  if (S.state === 'thinking') { cx.beginPath(); cx.arc(c, c, base + 52, t * 4, t * 4 + 1.2); cx.strokeStyle = `rgba(${r},${g},${b},.8)`; cx.lineWidth = 3; cx.lineCap = 'round'; cx.stroke(); }
  if (S.state === 'listening') {
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * Math.PI * 2, l = 6 + amp * 26 * Math.abs(Math.sin(i * 1.7 + t * 8));
      cx.beginPath(); cx.moveTo(c + Math.cos(a) * (base + 60), c + Math.sin(a) * (base + 60)); cx.lineTo(c + Math.cos(a) * (base + 60 + l), c + Math.sin(a) * (base + 60 + l));
      cx.strokeStyle = `rgba(${r},${g},${b},.45)`; cx.lineWidth = 2; cx.stroke();
    }
  }
}

/* ---------- AI backend ---------- */
async function callAPI(payload, externalSignal, out) {
  // Render's free instance can take time to wake. Bound the wait so the UI
  // can recover instead of leaving the chat request pending indefinitely.
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeout = controller ? setTimeout(() => controller.abort(), 90000) : null;
  const abortFromVision = () => { if (controller) controller.abort(); };
  if (externalSignal) {
    if (externalSignal.aborted) abortFromVision();
    else externalSignal.addEventListener('abort', abortFromVision, { once: true });
  }
  try {
    const res = await fetch(API_BASE + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      ...(controller ? { signal: controller.signal } : {})
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || ('Server error ' + res.status));
    if (typeof data.reply !== 'string' || !data.reply.trim()) throw new Error('The AI server returned an empty reply.');
    if (out && Array.isArray(data.actions)) out.actions = data.actions.slice(0, 4);
    return data.reply.trim();
  } catch (e) {
    if (e && e.name === 'AbortError') {
      if (externalSignal && externalSignal.aborted) throw e;
      throw new Error('VEDA server took too long to respond. Please try again.');
    }
    throw e;
  } finally {
    if (timeout !== null) clearTimeout(timeout);
    if (externalSignal) externalSignal.removeEventListener('abort', abortFromVision);
  }
}
/* ---------- phone actions (Android app only) ---------- */
function localIso() {
  const d = new Date(), p = n => String(n).padStart(2, '0'), off = -d.getTimezoneOffset(), a = Math.abs(off);
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}${off >= 0 ? '+' : '-'}${p(Math.floor(a / 60))}:${p(a % 60)}`;
}
function fmtSecs(n) {
  const h = Math.floor(n / 3600), m = Math.floor(n % 3600 / 60), s = n % 60;
  return [h && h + 'h', m && m + 'm', (s || !(h || m)) && s + 's'].filter(Boolean).join(' ');
}
function runNativeAction(a) {
  const x = a && a.args || {};
  try {
    switch (a.name) {
      case 'open_app': return { ok: !!VEDANative.launchApp(String(x.name)), label: 'Open ' + x.name, fail: 'No app found for "' + x.name + '"' };
      case 'youtube_search': return { ok: !!VEDANative.openYoutubeSearch(String(x.query)), label: 'YouTube: ' + x.query };
      case 'web_search': return { ok: !!VEDANative.openWebSearch(String(x.query)), label: 'Search: ' + x.query };
      case 'open_maps': return { ok: !!VEDANative.openMaps(String(x.query), !!x.navigate), label: (x.navigate ? 'Navigate to ' : 'Maps: ') + x.query };
      case 'dial': return { ok: !!VEDANative.dial(String(x.to)), label: 'Dialer: ' + x.to };
      case 'sms': return { ok: !!VEDANative.composeSms(String(x.to), String(x.message)), label: 'Message draft for ' + x.to };
      case 'set_alarm': return { ok: !!VEDANative.setAlarm(x.hour | 0, x.minute | 0, String(x.label || '')), label: 'Alarm ' + String(x.hour).padStart(2, '0') + ':' + String(x.minute).padStart(2, '0') };
      case 'set_timer': return { ok: !!VEDANative.setTimer(x.seconds | 0, String(x.label || '')), label: 'Timer ' + fmtSecs(x.seconds | 0) };
      case 'add_calendar_event': {
        const st = new Date(x.start);
        if (isNaN(st)) return { ok: false, label: 'Calendar', fail: 'Calendar: could not read the time' };
        const mins = Math.min(1440, Math.max(5, Number(x.duration_minutes) || 60));
        return { ok: !!VEDANative.addCalendarEvent(String(x.title), st.getTime(), st.getTime() + mins * 60000, String(x.location || '')), label: 'Calendar: ' + x.title };
      }
      case 'torch': return { ok: !!VEDANative.setTorch(!!x.on), label: 'Torch ' + (x.on ? 'on' : 'off') };
      case 'set_volume': {
        const pct = Math.max(0, Math.min(100, Number(x.percent) | 0)), ok = !!VEDANative.setMediaVolume(pct);
        try { vol.value = pct; vol.style.setProperty('--p', pct + '%'); $('#volOut').textContent = pct + '%'; } catch (_) {}
        return { ok, label: 'Volume ' + pct + '%' };
      }
      case 'open_settings': return { ok: !!VEDANative.openSettingsPage(String(x.page)), label: 'Settings: ' + x.page };
      default: return { ok: false, label: String(a.name), fail: 'Unknown action' };
    }
  } catch (_) {
    return { ok: false, label: String(a && a.name), fail: 'Update the VEDA app to use this action' };
  }
}
async function runNativeActions(actions) {
  const results = [];
  for (let i = 0; i < actions.length; i++) {
    if (i) await wait(500);               // let one screen open before the next action
    results.push(runNativeAction(actions[i]));
  }
  return results;
}
let actPillTimer = null;
function showActionPill(text, ok = true) {
  const pill = document.getElementById('actPill');
  if (!pill) { toast(text); return; }
  document.getElementById('actPillTxt').textContent = text;
  pill.classList.toggle('bad', !ok);
  pill.hidden = false;
  requestAnimationFrame(() => pill.classList.add('show'));
  clearTimeout(actPillTimer);
  actPillTimer = setTimeout(() => { pill.classList.remove('show'); setTimeout(() => { if (!pill.classList.contains('show')) pill.hidden = true; }, 500); }, 3200);
}
function addActionCard(results) {
  const d = document.createElement('div'); d.className = 'msg ai';
  d.innerHTML = '<div class="actcard glass">' + results.map(r =>
    `<div class="arow ${r.ok ? 'ok' : 'bad'}"><span class="mono" aria-hidden="true">${r.ok ? '✓' : '✕'}</span><span>${esc(r.ok ? r.label : (r.fail || r.label))}</span></div>`).join('') + '</div>';
  msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight;
  showActionPill(results[0].ok ? results[0].label : (results[0].fail || results[0].label), results[0].ok);
}
function friendlyError(e) {
  if (e instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(e.message))
    return "I can't reach the VEDA server. On a free Render plan it may be waking up, so try again in a few seconds.";
  return e.message || 'Something went wrong.';
}
/* opt: source ('chat'|'voice'), mode ('chat'|'build'), image {mime,data}, noHistory */
function rememberExplicitName(text) {
  const hasIntent = /(?:remember|yaad\s+rakh|save\s+(?:this|it|that)|note\s+(?:this|it|that)|याद\s+रख|सहेज)/i.test(text);
  if (!hasIntent) return false;
  const match = text.match(/(?:my\s+name\s+is|mera\s+naam)\s+([A-Za-z][A-Za-z'-]{1,23})/i)
    || text.match(/मेरा\s+नाम\s+([\p{L}][\p{L}'-]{1,23})/u);
  if (!match) return false;
  const name = match[1].trim();
  const existing = MEM.find(m => m.tag === 'Name');
  const fact = 'The user’s name is ' + name + '.';
  if (existing) { existing.text = fact; existing.ts = Date.now(); }
  else MEM.unshift({ id: makeId(), tag: 'Name', text: fact, ts: Date.now() });
  MEM = MEM.slice(0, 20);
  saveMem();
  renderMem();
  toast('Name saved in Smart Memory');
  return true;
}


function rememberExplicitPreference(text) {
  const hasIntent = /(?:remember|yaad\s+rakh|save\s+(?:this|it|that)|note\s+(?:this|it|that)|याद\s+रख|सहेज)/i.test(text);
  if (!hasIntent) return false;
  const match = text.match(/(?:i\s+prefer(?:\s+speaking)?\s+in|my\s+preferred\s+language\s+is|prefer\s+language\s+is)\s*(Hindi|English|Bengali|Hinglish)/i)
    || text.match(/(?:मुझे\s+)?(हिंदी|अंग्रेज़ी|बंगाली|हिंग्लिश)\s+(?:में\s+बात\s+करना\s+पसंद|पसंद\s+है)/u);
  if (!match) return false;
  const raw = match[1] || match[2];
  const language = /^(hindi|हिंदी)$/i.test(raw) ? 'Hindi'
    : /^(english|अंग्रेज़ी)$/i.test(raw) ? 'English'
    : /^(bengali|बंगाली)$/i.test(raw) ? 'Bengali' : 'Hinglish';
  const fact = 'The user’s preferred language is ' + language + '.';
  const existing = MEM.find(m => m.tag === 'Preference' && /preferred language/i.test(m.text || ''));
  if (existing) { existing.text = fact; existing.ts = Date.now(); }
  else MEM.unshift({ id: makeId(), tag: 'Preference', text: fact, ts: Date.now() });
  MEM = MEM.slice(0, 20);
  saveMem();
  renderMem();
  toast('Language preference saved in Smart Memory');
  return true;
}


function rememberExplicitCode(text) {
  const match = text.match(/remember\s+(?:this\s+)?code\s*[:：-]\s*([A-Za-z0-9][A-Za-z0-9_-]{2,79})/i);
  if (!match) return false;
  const code = match[1].trim();
  const existing = MEM.find(m => m.tag === 'Code');
  const fact = 'The code the user asked me to remember is ' + code + '.';
  if (existing) { existing.text = fact; existing.ts = Date.now(); }
  else MEM.unshift({ id: makeId(), tag: 'Code', text: fact, ts: Date.now() });
  MEM = MEM.slice(0, 20);
  saveMem();
  renderMem();
  toast('Code saved in Smart Memory');
  return true;
}

async function ask(text, opt = {}) {
  if (typeof localGuard === 'function') { const local = localGuard(text, opt); if (local !== undefined) return local; }
  rememberExplicitName(text);
  rememberExplicitPreference(text);
  rememberExplicitCode(text);
  const isCodeQuestion = /what\s+code\s+did\s+i\s+ask\s+you\s+to\s+remember|which\s+code\s+did\s+i\s+ask\s+you\s+to\s+remember|maine\s+kaunsa\s+code\s+yaad\s+rakhne\s+ko\s+kaha/i.test(text);
  const codeMemory = MEM.find(m => m.tag === 'Code' && typeof m.text === 'string');
  const savedCode = codeMemory && codeMemory.text.match(/remember is\s+([^.!?]+)/i);
  if (isCodeQuestion && savedCode) {
    const reply = 'The code you asked me to remember is ' + savedCode[1].trim() + ', sir.';
    if (!opt.noHistory) { convo.push({ role: 'user', content: text.slice(0, 2000) }, { role: 'model', content: reply }); while (convo.length > 24) convo.shift(); }
    return reply;
  }
  const isPreferenceQuestion = /(?:which|what)\s+(?:language|lang)\s+(?:do\s+i\s+prefer|is\s+my\s+preference)|(?:meri|मेरी)\s+(?:preferred\s+)?language\s+(?:kya\s+hai|क्या\s+है)/i.test(text);
  const preferenceMemory = MEM.find(m => m.tag === 'Preference' && /preferred language/i.test(m.text || ''));
  const savedPreference = preferenceMemory && preferenceMemory.text.match(/preferred language is\s+([^.!?]+)/i);
  if (isPreferenceQuestion && savedPreference) {
    const language = savedPreference[1].trim();
    const reply = /[\u0900-\u097F]|\b(meri|kya|hai)\b/i.test(text)
      ? 'Aapko ' + language + ' mein baat karna pasand hai, sir.'
      : 'Your preferred language is ' + language + ', sir.';
    if (!opt.noHistory) { convo.push({ role: 'user', content: text.slice(0, 2000) }, { role: 'model', content: reply }); while (convo.length > 24) convo.shift(); }
    return reply;
  }
  if (isPreferenceQuestion && !savedPreference) {
    // Do not reconstruct a preference after the user has removed its Smart Memory card.
    const reply = "I don't have a saved language preference right now, sir.";
    if (!opt.noHistory) { convo.push({ role: 'user', content: text.slice(0, 2000) }, { role: 'model', content: reply }); while (convo.length > 24) convo.shift(); }
    return reply;
  }
  const isNameQuestion = /\bwhat(?:'s| is) my name\b|\bwho am i\b|\bmera naam (?:kya hai|batao)\b|मेरा\s+नाम\s+(?:क्या|बताओ)|मेरा\s+नाम\s+क्या\s+है/i.test(text);
  const nameMemory = MEM.find(m => m.tag === 'Name' && typeof m.text === 'string');
  const savedName = nameMemory && nameMemory.text.match(/(?:user[’']s name is|my name is)\s+([^.!?]+)/i);
  if (isNameQuestion && savedName) {
    const userName = savedName[1].trim();
    const reply = /[\u0900-\u097F]|\b(mera|naam|kya|batao)\b/i.test(text)
      ? 'Aapka naam ' + userName + ' hai, sir.'
      : 'Your name is ' + userName + ', sir.';
    if (!opt.noHistory) {
      convo.push({ role: 'user', content: text.slice(0, 2000) }, { role: 'model', content: reply });
      while (convo.length > 24) convo.shift();
    }
    return reply;
  }
  const messages = [...(opt.noHistory ? [] : convo.slice(-11)), { role: 'user', content: text }];
  const payload = { messages, persona: S.persona, name: S.name, source: opt.source || 'chat', mode: opt.mode || 'chat', accent: cssAccent(), memories: MEM.slice(0, 20).map(m => m.text) };
  if (opt.image) payload.image = opt.image;
  const native = NATIVE_LEVEL >= 3 && S.engine === 'cloud' && payload.mode === 'chat' && !opt.noHistory && !opt.image;
  if (native) { payload.native = true; payload.clientTime = localIso(); try { payload.tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (_) { payload.tz = 'UTC'; } }
  const out = {};
  const reply = await callAPI(payload, opt.signal, out);
  if (native && out.actions && out.actions.length) addActionCard(await runNativeActions(out.actions));
  if (!opt.noHistory) {
    convo.push({ role: 'user', content: text.slice(0, 2000) }, { role: 'model', content: opt.mode === 'build' ? '(Built the requested page.)' : reply.slice(0, 1500) });
    while (convo.length > 24) convo.shift();
  }
  return reply;
}
async function warmUp() {
  if (navigator.onLine === false) {
    $('#engineDot').classList.add('off');
    return;
  }
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeout = controller ? setTimeout(() => controller.abort(), 90000) : null;
  try {
    const r = await fetch(API_BASE + '/health', controller ? { signal: controller.signal } : undefined);
    const d = await r.json();
    if (!r.ok) throw new Error('Health check failed: ' + r.status);
    if (!d.configured) toast('Server is online, but the Gemini key is not set yet');
    $('#engineDot').classList.toggle('off', !d.configured);
  } catch (e) {
    $('#engineDot').classList.add('off');
  } finally {
    if (timeout !== null) clearTimeout(timeout);
  }
}
window.addEventListener('offline', () => {
  $('#engineDot').classList.add('off');
  toast('Internet connection lost · VEDA cloud engine is offline');
});
window.addEventListener('online', () => {
  $('#engineDot').classList.add('off');
  toast('Internet restored · reconnecting VEDA…');
  warmUp();
});

/* ---------- speech ---------- */
const voices = () => ('speechSynthesis' in window ? speechSynthesis.getVoices() : []);
let activeGeminiAudio = null, activeGeminiAudioUrl = null, speechRequestController = null, speechOutputSession = 0;
function stopSpeechOutput() {
  speechOutputSession++;
  if (speechRequestController) { try { speechRequestController.abort(); } catch (e) {} speechRequestController = null; }
  // Stop device TTS too, so a new reply or cancellation cannot overlap old speech.
  if (VEDANative && typeof VEDANative.stopSpeaking === 'function') {
    try { VEDANative.stopSpeaking(); } catch (e) {}
  }
  if (activeGeminiAudio) {
    try { activeGeminiAudio.pause(); activeGeminiAudio.currentTime = 0; } catch (e) {}
    activeGeminiAudio = null;
  }
  if (activeGeminiAudioUrl) { try { URL.revokeObjectURL(activeGeminiAudioUrl); } catch (e) {} activeGeminiAudioUrl = null; }
  if (window.speechSynthesis) window.speechSynthesis.cancel();
}
async function speak(text, force) {
  if (!force && !S.speak) return;
  const clean = stripMd(text), L = detectLang(clean);
  const language = L === 'HI' ? 'hi-IN' : L === 'BN' ? 'bn-IN' : 'en-IN';
  stopSpeechOutput();
  const session = speechOutputSession;
  let audioUrl = null;
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    speechRequestController = controller;
    const requestTimeout = controller ? setTimeout(() => controller.abort(), 60000) : null;
    let res;
    try {
      res = await fetch(API_BASE + '/api/tts', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean, voice: (VOICE_AGENTS[S.voiceAgent] || VOICE_AGENTS.jarvis).voice, style: (VOICE_AGENTS[S.voiceAgent] || VOICE_AGENTS.jarvis).style, language }),
        ...(controller ? { signal: controller.signal } : {})
      });
    } finally {
      if (requestTimeout !== null) clearTimeout(requestTimeout);
      if (speechRequestController === controller) speechRequestController = null;
    }
    if (session !== speechOutputSession) return;
    const data = await res.json().catch(() => ({}));
    if (session !== speechOutputSession) return;
    if (!res.ok || typeof data.audio !== 'string' || !data.audio) throw new Error(data.error || 'No audio returned');
    const raw = atob(data.audio), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const mime = String(data.mimeType || 'audio/wav').toLowerCase();
    let blob;
    if (mime.includes('audio/l16') || mime.includes('audio/pcm')) {
      // Gemini may return headerless 16-bit PCM. Wrap it as WAV for Android WebView playback.
      const rateMatch = mime.match(/rate=(\\d+)/);
      const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
      const wav = new ArrayBuffer(44 + bytes.length), view = new DataView(wav);
      const write = (offset, value) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)); };
      write(0, 'RIFF'); view.setUint32(4, 36 + bytes.length, true); write(8, 'WAVE');
      write(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
      view.setUint16(22, 1, true); view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true);
      view.setUint16(34, 16, true); write(36, 'data'); view.setUint32(40, bytes.length, true);
      new Uint8Array(wav, 44).set(bytes);
      blob = new Blob([wav], { type: 'audio/wav' });
    } else {
      blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
    }
    audioUrl = URL.createObjectURL(blob);
    const audio = new Audio(audioUrl);
    activeGeminiAudio = audio; activeGeminiAudioUrl = audioUrl;
    audio.playbackRate = Math.max(.75, Math.min(1.5, S.speed * (VOICE_AGENTS[S.voiceAgent] || VOICE_AGENTS.jarvis).speed));
    audio.volume = S.whisper ? .25 : 1;
    await new Promise((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        audio.onended = audio.onpause = audio.onerror = null;
        if (audioUrl) { URL.revokeObjectURL(audioUrl); audioUrl = null; }
        if (activeGeminiAudio === audio) { activeGeminiAudio = null; activeGeminiAudioUrl = null; }
      };
      const finish = () => { if (settled) return; settled = true; cleanup(); resolve(); };
      const fail = () => { if (settled) return; settled = true; cleanup(); reject(new Error('Audio playback failed')); };
      audio.onended = finish;
      audio.onpause = () => { if (session !== speechOutputSession) finish(); };
      audio.onerror = fail;
      audio.play().catch(fail);
    });
    return;
  } catch (e) {
    if (audioUrl) { try { URL.revokeObjectURL(audioUrl); } catch (x) {} audioUrl = null; }
    if (session !== speechOutputSession) return;
    if (activeGeminiAudio) { try { activeGeminiAudio.pause(); } catch (x) {} activeGeminiAudio = null; }
    if (e && e.name === 'AbortError') return;
    // Keep voice replies audible on Android when cloud TTS is temporarily unavailable.
    // The native engine respects the selected language, pitch, speed and whisper volume.
    if (VEDANative && typeof VEDANative.speakText === 'function') {
      try {
        if (VEDANative.speakText(clean, language, S.pitch, S.speed, S.whisper ? .25 : 1)) {
          toast('Cloud voice unavailable · using device voice');
          return;
        }
      } catch (nativeError) {}
    }
    toast('Gemini Cloud TTS unavailable · check server/model');
    return;
  }
}
const SRClass = window.SpeechRecognition || window.webkitSpeechRecognition;
let convoId = 0, rec = null;
const subUser = $('#subUser'), subAi = $('#subAi');
async function typeWords(el, str, id) {
  el.textContent = ''; const words = str.split(/\s+/), ms = Math.max(25, Math.min(90, 4000 / words.length)) / S.speed;
  for (const w of words) { if (id !== convoId) return false; el.textContent += (el.textContent ? ' ' : '') + w; await wait(ms); }
  return true;
}
function startListening() {
  if (S.engine === 'shield') { toast('Privacy Shield: voice input uses your browser speech service, so it is off. Type in Chat.'); go('chat'); $('#chatIn').focus(); return; }
  if (VEDANative && typeof VEDANative.startSpeechRecognition === 'function') {
    const id = ++convoId;
    stopSpeechOutput();
    setState('listening'); subUser.textContent = ''; subAi.textContent = '';
    window.VEDANativeSpeechResult = text => {
      if (id !== convoId) return;
      const heard = String(text || '').trim();
      if (heard) { subUser.textContent = '“' + heard + '”'; handleVoice(heard, id); }
      else { setState('idle'); subAi.textContent = 'I did not catch that. Tap the mic and try again.'; }
    };
    window.VEDANativeSpeechError = error => {
      if (id !== convoId) return;
      setState('idle');
      subAi.textContent = ({ 'not-allowed': 'Microphone permission is blocked. Allow microphone access in Android settings.', 'no-speech': 'I did not hear anything. Tap the mic and try again.', 'network': 'Speech service network error. Check your internet connection.', 'unavailable': 'Speech recognition is unavailable on this device.' })[error] || 'Voice input failed. Please try again.';
    };
    try { VEDANative.startSpeechRecognition(SPEECH_LANGS[S.speechLang][1]); }
    catch (e) { setState('idle'); subAi.textContent = 'Could not start the microphone. Please try again.'; }
    return;
  }
  if (!SRClass) { toast('Voice input is not supported in this browser. Try Chrome, or type in Chat.'); go('chat'); $('#chatIn').focus(); return; }
  const id = ++convoId; stopSpeechOutput(); setState('listening'); subUser.textContent = ''; subAi.textContent = '';
  let finalText = '', failed = false;
  const r = rec = new SRClass();
  r.lang = SPEECH_LANGS[S.speechLang][1]; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
  r.onresult = e => {
    let interim = ''; finalText = '';
    for (const res of e.results) { if (res.isFinal) finalText += res[0].transcript; else interim += res[0].transcript; }
    subUser.textContent = '“' + (finalText || interim).trim() + '”';
  };
  r.onerror = e => {
    failed = true; if (id !== convoId || e.error === 'aborted') return; setState('idle');
    subAi.textContent = ({ 'not-allowed': 'Microphone permission is blocked. Allow it in your browser settings.', 'service-not-allowed': 'Microphone permission is blocked.', 'no-speech': 'I did not hear anything. Tap the mic and try again.', 'audio-capture': 'No microphone was found.', 'network': 'The speech service could not be reached.' })[e.error] || 'Voice input failed. Please try again.';
  };
  r.onend = () => {
    if (rec === r) rec = null; if (id !== convoId) return;
    const text = finalText.trim();
    if (text) handleVoice(text, id);
    else if (S.state === 'listening') { setState('idle'); if (!failed) subAi.textContent = 'I did not catch that. Tap the mic and try again.'; }
  };
  try { r.start(); } catch (e) { setState('idle'); }
}
async function handleVoice(text, id) {
  applyMood(text); setLang(detectLang(text)); setState('thinking');
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  voiceRequestController = controller;
  try {
    const reply = await ask(text, { source: 'voice', signal: controller && controller.signal });
    if (id !== convoId) return;
    addHistory('voice', text, reply); setState('speaking');
    await Promise.all([typeWords(subAi, stripMd(reply), id), speak(reply)]);
  } catch (e) {
    if (id !== convoId) return;
    if (!e || e.name !== 'AbortError') subAi.textContent = friendlyError(e);
  } finally {
    if (voiceRequestController === controller) voiceRequestController = null;
  }
  if (id === convoId) setState('idle');
}
function cancelConvo() { convoId++; if (voiceRequestController) { voiceRequestController.abort(); voiceRequestController = null; } if (VEDANative && VEDANative.stopSpeechRecognition) { try { VEDANative.stopSpeechRecognition(); } catch (e) {} } if (rec) { try { rec.abort(); } catch (e) {} rec = null; } stopSpeechOutput(); setState('idle'); }
function onMic() { go('home'); closeAll(); S.state === 'listening' ? cancelConvo() : startListening(); }
$('#micBtn').onclick = onMic; $('#orbWrap').onclick = onMic; $('#chatMic').onclick = onMic;
$('#orbWrap').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onMic(); } };
document.addEventListener('keydown', e => {
  const a = document.activeElement;
  if (e.code === 'Space' && !/INPUT|TEXTAREA|BUTTON|SELECT/.test(a.tagName) && !a.isContentEditable && a.getAttribute('role') !== 'button') { e.preventDefault(); onMic(); }
});
let lastShake = 0;
window.addEventListener('devicemotion', e => {
  const a = e.accelerationIncludingGravity; if (!S.shake || !a) return;
  if (Math.hypot(a.x || 0, a.y || 0, a.z || 0) > 28 && Date.now() - lastShake > 2500) { lastShake = Date.now(); onMic(); }
});

/* ---------- header pills ---------- */
$('#engineBtn').onclick = () => toast('Gemini cloud engine is active. The offline engine needs the native app.');
const pmenu = $('#pmenu');
$('#personaBtn').onclick = e => { e.stopPropagation(); const o = !pmenu.classList.contains('show'); pmenu.classList.toggle('show', o); $('#personaBtn').setAttribute('aria-expanded', o); };
pmenu.onclick = e => {
  e.stopPropagation();
  const it = e.target.closest('.pitem'); if (it) { setPersona(it.dataset.persona); setTimeout(closeMenu, 250); }
  if (e.target.id === 'moodSw') { S.autoMood = !S.autoMood; e.target.setAttribute('aria-checked', S.autoMood); savePrefs(); toast(S.autoMood ? 'Auto-Mood Sync on' : 'Auto-Mood Sync off'); }
};
function closeMenu() { pmenu.classList.remove('show'); $('#personaBtn').setAttribute('aria-expanded', 'false'); }
document.addEventListener('click', closeMenu);

/* ---------- drawer / sheet / overlays ---------- */
const scrim = $('#scrim'), drawer = $('#drawer'), sheet = $('#sheet');
function openDrawer() { drawer.classList.add('show'); drawer.setAttribute('aria-hidden', 'false'); scrim.classList.add('show'); }
function openSheet(html) { $('#sheetBody').innerHTML = html; icons(); sheet.classList.add('show'); sheet.setAttribute('aria-hidden', 'false'); scrim.classList.add('show'); }
function closeAll() { [drawer, sheet].forEach(x => { x.classList.remove('show'); x.setAttribute('aria-hidden', 'true'); }); scrim.classList.remove('show'); closeMenu(); }
$('#settingsBtn').onclick = openDrawer; $('#closeDrawer').onclick = closeAll; scrim.onclick = closeAll;
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeAll(); closeOverlay('vision'); closeOverlay('screenread'); } });

/* ---------- dynamic island (preview tasks) ---------- */
const island = $('#island'); let taskTimers = [];
function runTask(label, steps, doneMsg) {
  taskTimers.forEach(clearTimeout); taskTimers = [];
  island.classList.remove('stopped', 'done', 'expanded');
  $('#iTxt').textContent = label; $('#iBar').style.transition = 'none'; $('#iBar').style.width = '0';
  $('#iSteps').innerHTML = steps.map(s => `<li><i data-lucide="circle-dashed"></i>${esc(s)}</li>`).join(''); icons();
  island.classList.add('show');
  const dur = 3400, per = dur / steps.length;
  requestAnimationFrame(() => { $('#iBar').style.transition = `width ${dur}ms linear`; $('#iBar').style.width = '100%'; });
  steps.forEach((_, i) => taskTimers.push(setTimeout(() => {
    const li = $$('#iSteps li')[i]; if (!li) return;
    li.classList.add('ok'); li.innerHTML = `<i data-lucide="circle-check"></i>${esc(steps[i])}`; icons();
  }, per * (i + 1) - 200)));
  taskTimers.push(setTimeout(() => { island.classList.add('done'); $('#iTxt').textContent = doneMsg; toast(doneMsg); }, dur + 100));
  taskTimers.push(setTimeout(() => island.classList.remove('show'), dur + 2400));
}
$('#iStop').onclick = () => { taskTimers.forEach(clearTimeout); island.classList.add('stopped'); $('#iTxt').textContent = 'Task stopped'; $('#iBar').style.transition = 'none'; setTimeout(() => island.classList.remove('show'), 1400); };
$('#iExpand').onclick = () => island.classList.toggle('expanded');

/* ---------- chat ---------- */
const msgs = $('#msgs'), chatIn = $('#chatIn');
const aiActions = () => `<div class="acts"><button class="act" data-a="copy" aria-label="Copy"><i data-lucide="copy"></i></button><button class="act" data-a="speak" aria-label="Speak aloud"><i data-lucide="volume-2"></i></button><button class="act" data-a="export" aria-label="Export"><i data-lucide="download"></i></button></div>`;
function addMsg(role, text, opt = {}) {
  const d = document.createElement('div'); d.className = 'msg ' + role + (opt.error ? ' err' : '');
  d.innerHTML = role === 'ai'
    ? `<p class="who mono"><span data-name>${esc(S.name)}</span> · ${PERSONAS[S.persona].label}</p><div class="bubble glass">${md(text)}</div>` +
      (opt.error ? `<div class="acts"><button class="btn" data-a="retry" style="height:30px;font-size:12px"><i data-lucide="rotate-ccw"></i>Retry</button></div>` : aiActions())
    : `<div class="bubble">${esc(text)}</div>`;
  d.dataset.raw = text; if (opt.retry) d.dataset.retry = opt.retry;
  msgs.appendChild(d); icons(); msgs.scrollTop = msgs.scrollHeight; return d;
}
msgs.addEventListener('click', e => {
  const b = e.target.closest('.act, [data-a]'); if (!b) return;
  const m = b.closest('.msg'), text = m.dataset.raw || m.querySelector('.bubble').textContent;
  if (b.dataset.a === 'copy') copy(text);
  if (b.dataset.a === 'speak') { speak(text, true); toast('Speaking aloud'); }
  if (b.dataset.a === 'export') download(`${S.name.toLowerCase()}-reply.md`, text, 'text/markdown');
  if (b.dataset.a === 'retry') { const q = m.dataset.retry; m.remove(); sendChat(q, { retry: true }); }
});
function copy(txt) {
  (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Copied'), () => {
    const a = document.createElement('textarea'); a.value = txt; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} a.remove(); toast(ok ? 'Copied' : 'Copy is not available');
  });
}
function download(name, content, type) {
  const u = URL.createObjectURL(new Blob([content], { type })), a = Object.assign(document.createElement('a'), { href: u, download: name });
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000); toast('Exported ' + name);
}
chatIn.oninput = () => { $('#sendBtn').disabled = inFlight || !chatIn.value.trim(); };
$('#composer').onsubmit = e => { e.preventDefault(); const v = chatIn.value.trim(); if (!v || inFlight) return; chatIn.value = ''; $('#sendBtn').disabled = true; sendChat(v); };
$$('#chatChips .chip').forEach(c => c.onclick = () => sendChat(c.dataset.p));

const isBuild = t => /(build|create|make|generate|design|develop|banao|bana do|banado).{0,60}(website|web site|web page|webpage|landing page|\bapp\b|calculator|game|portfolio|dashboard|tracker|todo|to-do)/i.test(t);
function extractHtml(reply) {
  let m = reply.match(/```html\s*([\s\S]*?)```/i) || reply.match(/```html\s*([\s\S]*)$/i);
  const code = m ? m[1].trim() : (/^\s*<!doctype html|^\s*<html/i.test(reply) ? reply.trim() : '');
  return /<[a-z!][\s\S]*>/i.test(code) ? code : '';
}
async function sendChat(text, opt = {}) {
  if (inFlight) return; go('chat');
  if (!opt.retry) addMsg('user', text);
  applyMood(text); setLang(detectLang(text));
  inFlight = true; $('#sendBtn').disabled = true;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  chatRequestController = controller;
  const ty = document.createElement('div'); ty.className = 'msg ai'; ty.innerHTML = '<div class="bubble glass typing"><i></i><i></i><i></i></div>';
  msgs.appendChild(ty); msgs.scrollTop = msgs.scrollHeight;
  try {
    const build = isBuild(text);
    if (build && S.engine === 'cloud' && typeof isMultiTask === 'function' && isMultiTask(text)) { ty.remove(); await runMultiAgent(text); return; }
    const reply = await ask(text, { mode: build ? 'build' : 'chat', signal: controller && controller.signal });
    ty.remove();
    const html = build ? extractHtml(reply) : '';
    if (html) { addMsg('ai', reply.replace(/```[\s\S]*?(```|$)/g, '').trim() || 'Here is your build. Preview it below, or download the code.'); addBuilder(html, text); }
    else addMsg('ai', reply);
    addHistory('chat', text, html ? 'Built a page: ' + text : reply);
  } catch (e) {
    ty.remove();
    if (!e || e.name !== 'AbortError') addMsg('ai', 'Connection issue: ' + friendlyError(e), { error: true, retry: text });
  } finally {
    if (chatRequestController === controller) chatRequestController = null;
    inFlight = false; $('#sendBtn').disabled = !chatIn.value.trim();
  }
}

function addBuilder(html, prompt) {
  const isApp = /\bapp\b|tracker|todo|to-do|calculator|game|dashboard/i.test(prompt) && !/website|web site|landing|portfolio/i.test(prompt);
  const fname = (prompt.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'veda-build') + '.html';
  const d = document.createElement('div'); d.className = 'msg ai wide';
  d.innerHTML = `<div class="builder glass"><div class="b-head"><span class="b-title"><i data-lucide="${isApp ? 'smartphone' : 'globe'}"></i>Live Builder · ${isApp ? 'App' : 'Website'}</span><div class="mseg" role="tablist"><button class="on" data-v="prev" role="tab" aria-selected="true">Preview</button><button data-v="code" role="tab" aria-selected="false">Code</button></div></div><div class="b-body"><iframe title="Live preview" sandbox="allow-scripts"></iframe><pre class="mono"></pre><div class="b-steps"><div><i data-lucide="circle-dashed"></i>Scaffolding layout</div><div><i data-lucide="circle-dashed"></i>Writing components</div><div><i data-lucide="circle-dashed"></i>Applying your theme glow</div><div><i data-lucide="circle-dashed"></i>Rendering live preview</div></div></div><div class="b-foot"><button class="btn primary grow" data-b="dl"><i data-lucide="download"></i>Download code</button><button class="btn" data-b="copy" aria-label="Copy code"><i data-lucide="copy"></i></button></div></div>`;
  msgs.appendChild(d); icons(); msgs.scrollTop = msgs.scrollHeight;
  d.querySelector('iframe').srcdoc = html; d.querySelector('pre').textContent = html;
  [...d.querySelectorAll('.b-steps div')].forEach((s, i) => setTimeout(() => { s.classList.add('ok'); s.innerHTML = `<i data-lucide="circle-check"></i>${esc(s.textContent)}`; icons(); }, 380 * (i + 1)));
  setTimeout(() => d.querySelector('.b-steps').classList.add('hide'), 380 * 5);
  d.querySelector('.mseg').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    d.querySelectorAll('.mseg button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
    d.querySelector('.b-body').classList.toggle('code', b.dataset.v === 'code');
  };
  d.querySelector('.b-foot').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.b === 'dl') download(fname, html, 'text/html'); if (b.dataset.b === 'copy') copy(html);
  };
}

/* ---------- Android device controls ---------- */
const NATIVE = 'Install the VEDA Android app to use native device controls.';
const androidBridge = VEDANative || null;
window.VEDASyncPhoneControls = function () {
  if (!androidBridge) return;
  [['Wi-Fi', 'getWifiState'], ['Bluetooth', 'getBluetoothState']].forEach(([name, method]) => {
    const tile = document.querySelector('[data-toggle="' + name + '"]');
    if (!tile || typeof androidBridge[method] !== 'function') return;
    let state = -1;
    try { state = Number(androidBridge[method]()); } catch (_) { state = -1; }
    if (!Number.isFinite(state) || state < 0) { tile.classList.remove('on'); tile.setAttribute('aria-pressed', 'false'); tile.dataset.stateUnknown = 'true'; }
    else { tile.dataset.stateUnknown = 'false'; tile.classList.toggle('on', state === 1); tile.setAttribute('aria-pressed', String(state === 1)); }
  });
};
window.VEDASyncPhoneControls();
document.addEventListener('visibilitychange', () => { if (!document.hidden) window.VEDASyncPhoneControls(); });
$$('[data-toggle]').forEach(b => b.onclick = () => {
  const feature = b.dataset.toggle;
  if (!androidBridge) { toast(feature + ' needs the VEDA Android app'); return; }
  if (feature === 'Wi-Fi') {
    const ok = androidBridge.openWifiSettings();
    toast(ok ? 'Opening Android Internet settings' : 'Could not open Internet settings');
    return;
  }
  if (feature === 'Bluetooth') {
    const ok = androidBridge.openBluetoothSettings();
    toast(ok ? 'Opening Android Bluetooth settings' : 'Could not open Bluetooth settings');
    return;
  }
  if (feature === 'Torch') {
    const on = !b.classList.contains('on');
    try {
      const accepted = androidBridge.setTorch(on);
      if (!accepted) toast('Could not start torch control');
    } catch (_) {
      toast('Torch control unavailable on this device');
    }
  }
});
const vol = $('#vol');
function volUpd() {
  vol.style.setProperty('--p', vol.value + '%');
  $('#volOut').textContent = vol.value + '%';
  if (androidBridge) { try { androidBridge.setMediaVolume(Number(vol.value)); } catch (_) {} }
}
vol.oninput = volUpd; volUpd();
$$('[data-sw]').forEach(b => b.onclick = () => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', v); toast(`${b.dataset.sw} ${v ? 'on' : 'off'} · preview only`); });
$('#openApp').onclick = () => openSheet(`<h3>Open App</h3><p class="sub">Choose an app installed on this phone.</p><div class="apps">${[['YouTube', 'youtube'], ['Maps', 'map'], ['Chrome', 'globe'], ['WhatsApp', 'message-circle'], ['Spotify', 'music'], ['Gmail', 'mail'], ['Camera', 'camera'], ['Photos', 'image'], ['Phone', 'phone'], ['Messages', 'messages-square'], ['Play Store', 'store'], ['Settings', 'settings']].map(([n, i]) => `<button class="app-btn glass" data-app="${n}"><i data-lucide="${i}"></i>${n}</button>`).join('')}</div>`);
$('#waSend').onclick = () => openSheet(`<h3>WhatsApp Agent</h3><p class="sub">Enter the recipient's full number with country code, create your message, then review and send it in WhatsApp.</p><label for="waNumber" class="sr-only">WhatsApp number with country code</label><input class="field" id="waNumber" type="tel" inputmode="numeric" autocomplete="tel" placeholder="Country code + number (e.g. 919876543210)" aria-label="WhatsApp number with country code"><label for="waMsg" class="sr-only">Message</label><textarea class="field" id="waMsg">Running 10 mins late, start without me!</textarea><div style="display:flex;gap:8px;margin-top:12px"><button class="btn grow" id="waDraft"><i data-lucide="sparkles"></i>Smart draft</button><button class="btn primary grow" id="waGo"><i data-lucide="message-circle"></i>Open WhatsApp</button></div>`);
function renderWhatsAppNotifications() {
  let enabled = false;
  try { enabled = !!(androidBridge && androidBridge.isWhatsAppNotificationAccessEnabled && androidBridge.isWhatsAppNotificationAccessEnabled()); } catch (_) {}
  let items = [];
  try { items = enabled && androidBridge.getWhatsAppNotifications ? JSON.parse(androidBridge.getWhatsAppNotifications() || '[]') : []; } catch (e) {}
  openSheet(`<h3>WhatsApp Notifications</h3><p class="sub">VEDA only reads WhatsApp notifications after you enable Android Notification Access. Messages stay on this device.</p><button class="btn primary" id="waAccess">${enabled ? 'Notification access enabled' : 'Enable notification access'}</button><button class="btn" id="waRefresh" style="margin-top:8px">Refresh</button><div class="slist" id="waNotices">${items.length ? items.map(x => `<div class="sum"><b>${esc(x.title || 'WhatsApp')}</b>${esc(x.text || '')}<small>${new Date(x.time || Date.now()).toLocaleString()}</small></div>`).join('') : '<p class="empty">No WhatsApp notifications captured yet.</p>'}</div>`);
}
$('#waSum').onclick = renderWhatsAppNotifications;

/* ---------- Comment AI: user-pasted comments, AI classification and reply draft ---------- */
function openCommentAI() {
  openSheet(`<h3>Comment AI</h3><p class="sub">Paste a comment to classify it and draft a reply. Nothing is posted automatically.</p><label for="commentInput" class="sr-only">Social media comment</label><textarea class="field" id="commentInput" rows="4" placeholder="Paste an Instagram or social media comment…"></textarea><div style="display:flex;gap:8px;margin-top:10px"><button class="btn primary grow" id="commentGenerate"><i data-lucide="sparkles"></i>Analyze &amp; Reply</button><button class="btn" id="commentClear">Clear</button></div><div id="commentResult" class="sum" style="margin-top:12px;white-space:pre-wrap;display:none"></div><button class="btn" id="commentCopy" style="margin-top:8px;display:none"><i data-lucide="copy"></i>Copy reply</button>`);
}
$('#commentAiOpen').onclick = openCommentAI;
$('#sheetBody').addEventListener('click', async e => {
  if (e.target.closest('#waAccess')) { if (androidBridge && androidBridge.openNotificationAccessSettings) { try { androidBridge.openNotificationAccessSettings(); } catch (_) { toast('Update the VEDA app'); } } else toast('Open this feature in the VEDA Android app'); return; }
  if (e.target.closest('#waRefresh')) { renderWhatsAppNotifications(); return; }
  if (e.target.closest('#commentClear')) { $('#commentInput').value = ''; $('#commentResult').style.display = 'none'; $('#commentCopy').style.display = 'none'; return; }
  if (e.target.closest('#commentCopy')) { const result = $('#commentResult').textContent; const match = result.match(/(?:Suggested reply|Reply)\s*:\s*([\s\S]*)/i); copy((match ? match[1] : result).trim()); return; }
  if (e.target.closest('#commentGenerate')) {
    const btn = e.target.closest('#commentGenerate'), input = ($('#commentInput').value || '').trim();
    if (!input) { toast('Paste a comment first'); return; }
    btn.disabled = true; btn.textContent = 'Analyzing…';
    try {
      // Keep a small on-device history so consecutive replies do not sound repetitive.
      const recentReplies = store.get('commentReplies', []).filter(x => typeof x === 'string').slice(0, 8);
      const recentNote = recentReplies.length
        ? ' Recent replies already used; avoid repeating their wording or opening: ' + recentReplies.map(x => '"' + x.slice(0, 180) + '"').join(' | ')
        : '';
      const prompt = 'You are Comment AI for a social media creator. Analyze the user-provided comment and return exactly these sections: Category: Positive / Negative / Neutral / Spam (choose one); Intent: one short sentence; Suggested reply: one concise, natural reply that sounds like a real creator talking to their audience. Match the comment language and script. Keep it warm, specific to the actual words and details in the comment, respectful and conversational. Mention one relevant detail from the comment when possible. Avoid generic replies that could fit any comment. Vary sentence structure and opening naturally; do not force a thank-you when the comment is a question or criticism. Never promise, announce, schedule or imply that the creator will make, upload, post, share or deliver future content. A request for a tutorial is only a suggestion, not permission to commit. Acknowledge it positively without committing; for example, “Thanks for the suggestion! A tutorial on this could be helpful.” Only include a firm commitment when the creator explicitly provided that commitment in the comment context. Use the current persona only as a light tone guide. Avoid robotic, corporate or overly formal phrases such as “Gratitude noted”, “we shall endeavor”, “acknowledged” or “your appreciation is noted”. For positive comments, thank the person naturally; for criticism, respond calmly without arguing; for spam or abuse, recommend hiding/reporting instead of engaging. Do not add fake promises, hashtags or unnecessary emojis. Do not claim you posted anything.' + recentNote + ' Comment: ' + input.slice(0, 2000);
      let answer = await ask(prompt, { source: 'chat', noHistory: true });
      // Replace robotic suggested replies reliably, even if the model changes its wording.
      const roboticReply = /\b(?:gratitude|acknowledged|endeavor|maintain (?:this )?standard|appreciation is noted)\b/i;
      if (roboticReply.test(answer)) {
        const replyStart = answer.search(/suggested\s+reply\s*:/i);
        const naturalReply = "Suggested reply: Thank you so much! I'm really glad you enjoyed it.";
        answer = replyStart >= 0 ? answer.slice(0, replyStart) + naturalReply : answer.trim() + "\n" + naturalReply;
      }
      let replyMatch = answer.match(/(?:Suggested reply|Reply)\s*:\s*([\s\S]*)/i);
      // Enforce a no-unapproved-promises rule even if the model ignores the prompt.
      const futurePromise = /\b(?:i(?:'ll|\s+will)|we(?:'ll|\s+will)|coming soon|stay tuned|definitely\s+(?:make|create|post|share|upload)|working\s+on\s+(?:(?:it|this|that|a|the)\s+)?(?:tutorial|guide|video|step[- ]by[- ]step|it|this|that)|(?:i|we)\s+(?:am|are)\s+(?:working|putting|making|creating|preparing|writing|recording|uploading|sharing)|put\s+(?:a|the|this|that)\s+(?:tutorial|guide|video)\s+together|break\s+down\s+(?:the\s+)?steps\s+(?:for\s+you|clearly)|upload(?:ing)?\s+(?:it|a|the|this|that)\s+(?:tutorial|guide|video)?|share\s+(?:it|a|the|this|that)\s+(?:tutorial|guide|video)?)\b/i;
      if (replyMatch && futurePromise.test(replyMatch[1])) {
        const safeReply = /\b(?:tutorial|guide|how[- ]to|step[- ]by[- ]step)\b/i.test(input)
          ? 'Thanks for the suggestion! A tutorial on this could be helpful.'
          : 'Thanks for the feedback! I appreciate you sharing it.';
        answer = answer.slice(0, replyMatch.index) + 'Suggested reply: ' + safeReply;
        replyMatch = answer.match(/(?:Suggested reply|Reply)\s*:\s*([\s\S]*)/i);
      }
      const draftedReply = (replyMatch ? replyMatch[1] : answer).trim();
      if (draftedReply) store.set('commentReplies', [draftedReply, ...recentReplies.filter(x => x !== draftedReply)].slice(0, 8));
      $('#commentResult').textContent = answer; $('#commentResult').style.display = 'block'; $('#commentCopy').style.display = 'inline-flex';
    } catch (err) { toast(friendlyError(err)); }
    finally { btn.disabled = false; btn.innerHTML = '<i data-lucide="sparkles"></i>Analyze &amp; Reply'; icons(); }
    return;
  }
  const app = e.target.closest('[data-app]'); if (app) { const name = app.dataset.app; closeAll(); if (!androidBridge || typeof androidBridge.launchApp !== 'function') { toast('Open App needs the VEDA Android app'); return; } const requested = androidBridge.launchApp(name); toast(requested ? 'Trying to open ' + name + '…' : name + ' is not supported by this launcher'); return; }
  if (e.target.closest('#waDraft')) {
    const btn = e.target.closest('#waDraft'), box = $('#waMsg'); btn.disabled = true;
    try { box.value = await ask(`Rewrite this as a clear, natural WhatsApp message. Keep the original meaning and match the current persona's tone. Output only the message: ${box.value}`, { source: 'voice', noHistory: true }); }
    catch (err) { toast(friendlyError(err)); } btn.disabled = false;
  }
  if (e.target.closest('#waGo')) {
    const message = ($('#waMsg').value || '').trim();
    const number = ($('#waNumber').value || '').replace(/\\D/g, '');
    if (!number || number.length < 8 || number.length > 15) { toast('Enter a valid number with country code'); return; }
    if (!message) { toast('Write a message first'); return; }
    window.location.href = 'https://wa.me/' + number + '?text=' + encodeURIComponent(message);
  }
});
$$('[data-agent]').forEach(b => b.onclick = () => { go('chat'); setTimeout(() => sendChat(b.dataset.agent), 350); });

$('#appStudioBack').onclick = () => go('tools');
$('#appBuilderBtn').onclick = () => {
  closeAll();
  go('appstudio');
  $('#appBuildResult').hidden = true;
  $('#appBuildStatus').hidden = true;
  $('#appIdea').focus();
};
let builtAppHtml = '';
$('#appBuildStart').onclick = async () => {
  const idea = ($('#appIdea').value || '').trim();
  if (!idea) { toast('First describe the app you want to build'); $('#appIdea').focus(); return; }
  if (S.engine !== 'cloud') { toast('Switch to Gemini cloud to build an app'); return; }
  const btn = $('#appBuildStart'), status = $('#appBuildStatus');
  btn.disabled = true; status.hidden = false; $('#appBuildResult').hidden = true;
  $('#appBuildStatusTitle').textContent = 'Creating your app…';
  $('#appBuildStatusText').textContent = 'Planning screens and interactions';
  try {
    await wait(350);
    $('#appBuildStatusText').textContent = 'Generating app layout and working features';
    const reply = await ask(idea, { mode: 'app' });
    const generated = extractHtml(reply);
    if (!generated) throw new Error('The builder did not return a complete HTML app. Please try describing the app more clearly.');
    builtAppHtml = generated;
    $('#appPreview').srcdoc = generated;
    $('#appCode').textContent = generated;
    $('#appBuildName').textContent = idea.length > 34 ? idea.slice(0, 34) + '…' : idea;
    $('#appBuildStatusTitle').textContent = 'Your app is ready';
    $('#appBuildStatusText').textContent = 'Live preview created successfully';
    $('#appBuildResult').hidden = false;
    $('#appBuildStatus').hidden = true;
    addHistory('chat', 'App Builder: ' + idea, 'Created an interactive HTML app prototype.');
    toast('App created · preview is ready');
    $('#appBuildResult').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (err) {
    $('#appBuildStatusTitle').textContent = 'Could not finish the build';
    $('#appBuildStatusText').textContent = friendlyError(err);
    toast(friendlyError(err));
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i data-lucide="sparkles"></i>Build my app';
    icons();
  }
};
$('#appstudio').addEventListener('click', e => {
  const tab = e.target.closest('[data-appview]');
  if (!tab) return;
  $$('#appstudio [data-appview]').forEach(x => x.classList.toggle('on', x === tab));
  const code = tab.dataset.appview === 'code';
  $('#appPreview').hidden = code;
  $('#appCode').hidden = !code;
});
$('#appDownload').onclick = () => {
  if (!builtAppHtml) return;
  const name = ($('#appBuildName').textContent || 'veda-app').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 36) || 'veda-app';
  download(name + '.html', builtAppHtml, 'text/html');
};
$('#appCopy').onclick = () => { if (builtAppHtml) copy(builtAppHtml); };


/* ---------- history & memory (stored on this device) ---------- */
function addHistory(k, t, s) {
  HIST.unshift({ id: makeId(), k, t: t.length > 38 ? t.slice(0, 38) + '…' : t, s: s.slice(0, 400), ts: Date.now() });
  HIST = HIST.slice(0, 100); store.set('hist', HIST); renderHist(); persistCloud();
}
function renderHist() {
  const q = $('#hSearch').value.toLowerCase(), now = new Date(), day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const groups = { Today: [], Yesterday: [], Earlier: [] };
  HIST.filter(i => (i.t + i.s).toLowerCase().includes(q)).forEach(i => (i.ts >= day0 ? groups.Today : i.ts >= day0 - 864e5 ? groups.Yesterday : groups.Earlier).push(i));
  let out = '';
  for (const [g, items] of Object.entries(groups)) {
    if (!items.length) continue;
    out += `<h3 class="sec mono">${g}</h3><div class="tl">${items.map(i => `<button class="tli glass"><span class="ic"><i data-lucide="${i.k === 'voice' ? 'audio-lines' : 'message-square'}"></i></span><span style="flex:1;min-width:0"><h4>${esc(i.t)}<time class="mono">${new Date(i.ts).toTimeString().slice(0, 5)}</time></h4><p>${esc(i.s)}</p></span></button>`).join('')}</div>`;
  }
  $('#tlWrap').innerHTML = out || `<p class="empty">${HIST.length ? 'No conversations match.' : 'Your conversations will appear here. They are stored only on this device.'}</p>`; icons();
}
$('#hSearch').oninput = renderHist;
$('#tlWrap').onclick = e => { const b = e.target.closest('.tli'); if (b) b.classList.toggle('open'); };
$('#clearHist').onclick = () => { if (!HIST.length) return toast('History is already empty'); if (confirm('Clear all saved history on this device and your signed-in account?')) { HIST = []; store.set('hist', HIST); renderHist(); persistCloud(); toast('History cleared'); } };
function renderMem() {
  $('#mems').innerHTML = MEM.length ? MEM.map((m, i) => `<article class="mem glass" data-i="${i}"><div class="mh"><span class="tag mono">${esc(m.tag)}</span><time class="mono">${relTime(m.ts)}</time></div><p class="mt">${esc(m.text)}</p><div class="mf"><button class="sbtn" data-m="edit"><i data-lucide="pencil"></i>Edit</button><button class="sbtn danger" data-m="forget"><i data-lucide="trash-2"></i>Forget</button></div></article>`).join('') : '<p class="empty">Nothing saved yet. Tap Add to teach me something about you.</p>'; icons();
}
function saveMem() { store.set('mem', MEM); persistCloud(); }
$('#mems').onclick = e => {
  const b = e.target.closest('[data-m]'); if (!b) return;
  const card = b.closest('.mem'), i = +card.dataset.i, mt = card.querySelector('.mt');
  if (b.dataset.m === 'edit') {
    if (mt.isContentEditable) { MEM[i].text = (mt.textContent.trim() || MEM[i].text).slice(0, 200); MEM[i].ts = Date.now(); saveMem(); renderMem(); toast('Memory updated'); }
    else { mt.contentEditable = 'true'; mt.focus(); getSelection().selectAllChildren(mt); getSelection().collapseToEnd(); b.innerHTML = '<i data-lucide="check"></i>Save'; icons(); }
  } else { card.classList.add('leaving'); setTimeout(() => { MEM.splice(i, 1); saveMem(); renderMem(); toast(`${S.name} forgot that`); }, 420); }
};
$('#mems').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('mt') && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); e.target.closest('.mem').querySelector('[data-m=edit]').click(); } });
$('#addMem').onclick = () => { if (MEM.length >= 20) return toast('Memory is full (20). Forget something first.'); MEM.unshift({ id: makeId(), tag: 'Note', text: 'New memory', ts: Date.now() }); saveMem(); renderMem(); $('#mems .mem [data-m=edit]').click(); };
$$('[data-htab]').forEach(b => b.onclick = () => { $$('[data-htab]').forEach(x => x.setAttribute('aria-selected', x === b)); $('#logsPane').hidden = b.dataset.htab !== 'logs'; $('#memPane').hidden = b.dataset.htab !== 'mem'; });

/* ---------- camera vision (live with Gemini; demo scene when no camera) ---------- */
let stream = null, visTimer, visTimers = [], liveCam = false, visionSession = 0, visionRequestController = null;
function clearVisionTimers() {
  clearTimeout(visTimer); visTimer = null;
  visTimers.forEach(timer => clearTimeout(timer)); visTimers = [];
}
function grabFrame(source, w, h) {
  const max = 900, k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
  return { mime: 'image/jpeg', data: c.toDataURL('image/jpeg', .8).split(',')[1] };
}
async function openVision() {
  const session = ++visionSession;
  const ov = $('#vision'); ov.classList.add('show'); ov.setAttribute('aria-hidden', 'false'); $('#visAns').textContent = 'Starting camera…';
  try {
    const requestedStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    // The overlay may have closed or the app may have backgrounded while permission was pending.
    if (session !== visionSession || !ov.classList.contains('show') || document.hidden) {
      requestedStream.getTracks().forEach(track => track.stop());
      return;
    }
    stream = requestedStream;
    const v = $('#video'); v.srcObject = stream; v.hidden = false; $('#demoImg').hidden = true; liveCam = true;
    $('#demoTag').textContent = 'LIVE CAMERA'; $('#objTag').textContent = 'AI · Gemini'; $('#ret').classList.remove('scanning');
    $$('#vision .det').forEach(d => d.classList.remove('on')); $('#visAns').textContent = 'Point at something and tap a question, or press the shutter.';
  } catch (e) {
    if (session !== visionSession || !ov.classList.contains('show') || document.hidden) return;
    liveCam = false; $('#demoImg').hidden = false; $('#video').hidden = true; $('#demoTag').textContent = 'DEMO SCENE'; $('#objTag').textContent = 'AI · Demo'; scanVision();
  }
}
function scanVision() {
  $$('#vision .det').forEach(d => d.classList.remove('on')); $('#ret').classList.add('scanning'); clearVisionTimers(); $('#visAns').textContent = 'Scanning the scene…';
  visTimer = setTimeout(() => { visTimer = null; $('#ret').classList.remove('scanning'); $$('#vision .det').forEach((d, i) => { visTimers.push(setTimeout(() => d.classList.add('on'), i * 160)); }); $('#visAns').textContent = 'Demo scene: a ceramic mug, an open notebook and a sticky note. Allow the camera to ask about real objects.'; }, 1500);
}
const VQP = { what: 'What is in this image? Answer briefly.', read: 'Read out any text visible in this image.', translate: 'Translate any text in this image into Hindi.', remind: 'In one short line, what should I remember or do based on this image?', look: 'Describe what you see in two short sentences.' };
const VQDEMO = { what: 'A matte ceramic mug next to a ruled notebook with handwritten notes.', read: 'The sticky note says: “Call Mom 7 PM”.', translate: 'हिंदी में: “शाम 7 बजे मम्मी को फ़ोन करना है।”', remind: 'Call Mom today at 7:00 PM', look: 'A tidy desk with a mug, a notebook and a sticky note.' };
async function askVision(key) {
  if (visionRequestController) visionRequestController.abort();
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  visionRequestController = controller;
  const session = visionSession, el = $('#visAns');
  const isCurrentSession = () => session === visionSession && $('#vision').classList.contains('show') && !document.hidden;
  el.textContent = 'Thinking…';
  try {
    let ans;
    if (liveCam) { const v = $('#video'); if (!v.videoWidth) throw new Error('The camera is not ready yet.'); ans = await ask(VQP[key], { source: 'voice', noHistory: true, image: grabFrame(v, v.videoWidth, v.videoHeight), signal: controller && controller.signal }); }
    else { await wait(500); ans = VQDEMO[key]; }
    // Ignore results from a Vision screen that was closed or replaced while AI was working.
    if (!isCurrentSession()) return;
    el.textContent = ans; speak(ans);
    if (key === 'remind') { MEM.unshift({ id: makeId(), tag: 'Note', text: ans.slice(0, 200), ts: Date.now() }); MEM = MEM.slice(0, 20); saveMem(); renderMem(); toast('Saved to Smart Memory'); }
  } catch (e) { if (isCurrentSession() && (!e || e.name !== 'AbortError')) el.textContent = friendlyError(e); }
  finally { if (visionRequestController === controller) visionRequestController = null; }
}
$$('[data-vq]').forEach(b => b.onclick = () => askVision(b.dataset.vq));
$('#shutter').onclick = () => liveCam ? askVision('look') : scanVision();
function closeOverlay(id) { const ov = $('#' + id); ov.classList.remove('show'); ov.setAttribute('aria-hidden', 'true'); if (id === 'vision') { visionSession++; if (visionRequestController) { visionRequestController.abort(); visionRequestController = null; } clearVisionTimers(); $('#ret').classList.remove('scanning'); if (stream) { stream.getTracks().forEach(tr => tr.stop()); stream = null; liveCam = false; } } if (id === 'screenread') { srSession++; if (srRequestController) { srRequestController.abort(); srRequestController = null; } stopSpeechOutput(); } }
$$('[data-close]').forEach(b => b.onclick = () => closeOverlay(b.dataset.close));
($('#visionBtn') || {}).onclick = openVision;  // button may be absent from a simplified home screen

/* ---------- screen read (demo capture, or upload a real screenshot) ---------- */
let srImage = null, srSession = 0, srRequestController = null;
($('#readBtn') || {}).onclick = () => {
  srSession++;
  const ov = $('#screenread'); ov.classList.add('show'); ov.setAttribute('aria-hidden', 'false');
  if (srImage) return;
  $('#capture').classList.add('scanning'); $('#srAns').textContent = 'Demo capture. A web page cannot read other apps, so upload a screenshot for a real read.';
  setTimeout(() => $('#capture').classList.remove('scanning'), 1500);
};
function fileToImage(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { const f = grabFrame(img, img.naturalWidth, img.naturalHeight); URL.revokeObjectURL(url); res({ image: f, url: 'data:image/jpeg;base64,' + f.data }); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Could not read that image.')); }; img.src = url;
  });
}
async function srAsk(prompt) {
  if (srRequestController) srRequestController.abort();
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  srRequestController = controller;
  const session = srSession, el = $('#srAns');
  const isCurrent = () => session === srSession && $('#screenread').classList.contains('show') && !document.hidden;
  el.textContent = 'Reading…';
  try {
    const answer = await ask(prompt, { source: 'voice', noHistory: true, image: srImage, signal: controller && controller.signal });
    if (!isCurrent()) return;
    el.textContent = answer;
    await speak(answer);
  } catch (e) { if (isCurrent() && (!e || e.name !== 'AbortError')) el.textContent = friendlyError(e); }
  finally { if (srRequestController === controller) srRequestController = null; }
}
$('#srFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const session = srSession;
  try {
    const { image, url } = await fileToImage(f);
    if (session !== srSession || !$('#screenread').classList.contains('show') || document.hidden) return;
    srImage = image;
    $('#capture').innerHTML = `<img src="${url}" alt="Uploaded screenshot" style="width:100%;height:100%;object-fit:contain;background:#000">`;
    $('#srTag').textContent = 'YOUR SCREENSHOT'; srAsk('Explain what is on this screenshot in two or three short sentences. Highlight anything urgent.');
  } catch (err) { toast(err.message); }
};
$$('[data-sr]').forEach(b => b.onclick = () => {
  const k = b.dataset.sr;
  if (k === 'upload') return $('#srFile').click();
  if (k === 'copy') return copy($('#srAns').textContent);
  if (!srImage) { $('#srAns').textContent = k === 'explain' ? 'Demo: Arjun needs the final deck numbers by 5 PM and flagged the Q3 revenue slide.' : 'Demo draft: “On it, Arjun. I’ll recheck the Q3 slide and send the deck by 4:30 PM.”'; return; }
  srAsk(k === 'explain' ? 'Explain what is on this screenshot in two or three short sentences. Highlight anything urgent.' : 'Draft a short, polite reply to the conversation shown in this screenshot. Output only the reply.');
});

/* ---------- settings ---------- */
$('#swatches').innerHTML = THEMES.map(([n, c]) => `<button class="swc" data-c="${c}" aria-pressed="false" aria-label="${n} theme" title="${n}" style="background:radial-gradient(circle at 35% 30%,#fff,${c} 45%);box-shadow:0 0 14px ${c}66"></button>`).join('');
$('#swatches').onclick = e => { const b = e.target.closest('.swc'); if (b) { setAccent(b.dataset.c); toast(b.title + ' glow'); } };
$('#orbOpts').onclick = e => { const b = e.target.closest('[data-orb]'); if (!b) return; S.orbStyle = b.dataset.orb; savePrefs(); syncOrbOpts(); };
function syncOrbOpts() { $$('#orbOpts .opt').forEach(x => x.setAttribute('aria-pressed', x.dataset.orb === S.orbStyle)); orb.classList.remove('nebula', 'reactor', 'minimal', 'plasma'); orb.classList.add(S.orbStyle); }
$('#langOpts').innerHTML = Object.entries(SPEECH_LANGS).map(([k, [n]]) => `<button class="opt" data-sl="${k}" aria-pressed="${k === S.speechLang}">${n}</button>`).join('');
$('#langOpts').onclick = e => { const b = e.target.closest('[data-sl]'); if (!b) return; S.speechLang = b.dataset.sl; savePrefs(); $$('#langOpts .opt').forEach(x => x.setAttribute('aria-pressed', x === b)); toast('Speech language · ' + SPEECH_LANGS[S.speechLang][0]); };
const voiceSel = $('#voiceSel');
if (!VOICE_AGENTS[S.voiceAgent]) S.voiceAgent = 'jarvis';
voiceSel.value = S.voiceAgent;
voiceSel.onchange = e => { S.voiceAgent = VOICE_AGENTS[e.target.value] ? e.target.value : 'jarvis'; savePrefs(); const profile = VOICE_AGENTS[S.voiceAgent]; toast(profile.label + ' voice · ' + profile.voice); };
[['pitch', 'pitchOut'], ['speed', 'speedOut']].forEach(([i, o]) => {
  const el = $('#' + i); el.value = S[i];
  const u = () => { S[i] = +el.value; $('#' + o).textContent = (+el.value).toFixed(1); el.style.setProperty('--p', ((el.value - el.min) / (el.max - el.min) * 100) + '%'); };
  el.oninput = () => { u(); savePrefs(); }; u();
});
function bindSw(id, key, on, off) { const el = $('#' + id); el.setAttribute('aria-checked', S[key]); el.onclick = e => { S[key] = !S[key]; e.currentTarget.setAttribute('aria-checked', S[key]); savePrefs(); toast(S[key] ? on : off); syncStatus(); }; }
bindSw('whisperSw', 'whisper', 'Whisper Mode on', 'Whisper Mode off');
bindSw('speakSw', 'speak', 'Voice replies will be spoken', 'Spoken voice replies off');
bindSw('lockSw', 'lock', 'Voice lock preview on', 'Voice lock preview off');
bindSw('shakeSw', 'shake', 'Shake to wake on', 'Shake to wake off');
bindSw('flipSw', 'flip', 'Flip to mute · native app only', 'Flip to mute off');
function syncStatus() { $('#vsTxt').textContent = S.lock ? 'Voice Lock · Preview' : 'Voice Lock · Off'; }
$('#previewVoice').onclick = () => { const profile = VOICE_AGENTS[S.voiceAgent] || VOICE_AGENTS.jarvis; speak(`Hello, I'm ${profile.label}. ${S.name}, your system is ready.`, true); toast(`Previewing ${profile.label} voice${S.whisper ? ' · whisper' : ''}`); };
$('#vp').innerHTML = Array.from({ length: 14 }, (_, i) => `<i style="animation-delay:${i * .05}s;height:${30 + Math.sin(i) * 30 + 30}%"></i>`).join('');
$('#enroll').onclick = () => { $('#vp').classList.add('on'); $('#vpTxt').textContent = 'Listening… (preview)'; setTimeout(() => { $('#vp').classList.remove('on'); $('#vpTxt').textContent = 'Voice print enrolled'; toast('Preview only · no voice data is stored'); }, 2200); };
let guestT;
$('#guestTest').onclick = async () => {
  if (!S.lock) return toast('Turn on the voice lock preview first');
  closeAll(); go('home'); const id = ++convoId; if (window.speechSynthesis) window.speechSynthesis.cancel(); setState('listening'); subAi.textContent = '';
  subUser.textContent = '“Hey, unlock the phone and read my messages”'; await wait(1500); if (id !== convoId) return;
  setState('idle'); $('#vstatus').classList.add('alert'); $('#vsTxt').textContent = 'Unrecognized voice · Blocked';
  subAi.textContent = `Simulated: voice print mismatch. A real lock would ignore this command and only obey the owner.`;
  clearTimeout(guestT); guestT = setTimeout(() => { $('#vstatus').classList.remove('alert'); syncStatus(); }, 4500);
};
$('#nameIn').oninput = e => { S.name = e.target.value.trim() || 'VEDA'; applyName(); savePrefs(); };
$('#wakeIn').oninput = e => { S.wake = e.target.value.trim() || ('Hey ' + S.name); S.wakeCustom = true; savePrefs(); };
function applyName() {
  $$('[data-name]').forEach(el => el.textContent = S.name);
  chatIn.placeholder = `Message ${S.name}…`; document.title = `${S.name} — Mobile AI Super-Assistant`;
  if (!S.wakeCustom) { S.wake = 'Hey ' + S.name; $('#wakeIn').value = S.wake; }
}

/* ---------- boot ---------- */
function clock() { const d = new Date(); $('#clock').textContent = (d.getHours() % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0'); }
let clockTimer = null;
function startClock() {
  clock();
  if (clockTimer === null && !document.hidden) clockTimer = setInterval(clock, 30000);
}
function stopClock() {
  if (clockTimer !== null) clearInterval(clockTimer);
  clockTimer = null;
}
function fit() { const p = $('#app'); if (innerWidth <= 440) { p.style.zoom = ''; return; } p.style.zoom = Math.min(1, (innerHeight - 40) / 844, (innerWidth - 24) / 390); }
addEventListener('resize', fit);
async function boot() {
  const app = $('#app'), wrap = $('#orbWrap'), splash = $('#splash');
  // Hang-proof: even if optional startup work never finishes, reveal the controls after 3.2 s.
  const bootRevealFallback = setTimeout(() => { if (app) app.classList.remove('boot'); if (splash) splash.classList.add('gone'); }, 3200);
  try {
    fit(); icons(); renderPersonaMenu(); setAccent(S.accent, false); $('#personaTxt').textContent = PERSONAS[S.persona].label;
    $('#nameIn').value = S.name; $('#wakeIn').value = S.wake; applyName(); syncOrbOpts(); syncStatus(); setState('idle'); renderHist(); renderMem(); startClock();
    addMsg('ai', `Namaste, I'm ${S.name}. Ask me anything in Hindi, Bengali, English or Hinglish. Try “build a website for my café”.`);
    try { setupCloud(); } catch (cloudError) { console.warn('VEDA cloud setup skipped:', cloudError); }
    try { warmUp(); } catch (warmError) { console.warn('VEDA warm-up skipped:', warmError); }
    if (app && wrap) {
      const pr = app.getBoundingClientRect(), or = wrap.getBoundingClientRect();
      wrap.style.transition = 'none';
      wrap.style.transform = `translateY(${((pr.top + pr.height / 2) - (or.top + or.height / 2)) / (+app.style.zoom || 1)}px)`;
    }
    startFrame();
    setTimeout(() => { const brand = $('#brand'); if (brand) brand.classList.add('on'); }, 500);
    $$('.line').forEach((l, i) => setTimeout(() => l.classList.add('on'), 1000 + i * 300));
    await wait(2000);
  } catch (error) {
    console.error('VEDA startup error:', error);
  } finally {
    clearTimeout(bootRevealFallback);
    if (app) app.classList.remove('boot');
    if (splash) splash.classList.add('gone');
    if (wrap) { wrap.style.transition = ''; wrap.style.transform = ''; }
    setTimeout(() => {
      if (splash && splash.isConnected) splash.remove();
      if (orb) orb.classList.remove('spawn');
    }, 650);
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

window.VEDATorchResult = function (enabled, ok) {
  const tile = document.querySelector('[data-toggle="Torch"]');
  if (!tile) return;
  if (ok) { tile.classList.toggle('on', !!enabled); tile.setAttribute('aria-pressed', String(!!enabled)); toast('Torch ' + (enabled ? 'on' : 'off')); }
  else { tile.classList.remove('on'); tile.setAttribute('aria-pressed', 'false'); toast('Torch permission denied or flash unavailable'); }
};
