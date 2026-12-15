'use strict';
/* VEDA v2.0 additions. Loaded after app.js, so it can use its globals ($, S, ask, go, MEM, ...).
   What is real here:
   - Engine pill: Gemini cloud / Offline (local answers) / Privacy Shield (no cloud AI, voice or sync)
   - Emotion Radar: estimated from the words you type or say (not from your voice)
   - Proactive briefing: built from your own memories, history and optional weather
   - Agent team: three real chained AI calls (Research, Web Builder, Social)
   - Ghost Pointer: an in-app demo of confirm-before-act automation (other apps need the Android app)
   - Focus & battery: calmer visuals, silent replies, live battery level where the browser allows it
   - Widget: 2x2 preview only (real widgets need the Android app) */

const ENGINES = {
  cloud:   { label: 'Gemini',  toast: 'Gemini cloud engine · full AI, voice and vision' },
  offline: { label: 'Offline', toast: 'Offline engine · time, date, math and your saved memories only' },
  shield:  { label: 'Shield',  toast: 'Privacy Shield · no cloud AI, no voice input, no sync. Typing only.' }
};

/* ---------- engine / privacy shield ---------- */
function applyEngine(announce) {
  if (!ENGINES[S.engine]) S.engine = 'cloud';
  $('#engineTxt').textContent = ENGINES[S.engine].label;
  const dot = $('#engineDot');
  dot.classList.toggle('local', S.engine === 'offline');
  dot.classList.toggle('shield', S.engine === 'shield');
  if (S.engine !== 'cloud') dot.classList.remove('off'); else if (announce) warmUp();
  if (announce) toast(ENGINES[S.engine].toast);
  syncStatusV2();
}
$('#engineBtn').onclick = () => {
  const order = ['cloud', 'offline', 'shield'];
  S.engine = order[(order.indexOf(S.engine) + 1) % order.length];
  savePrefs(); applyEngine(true);
  if (S.engine === 'shield') { cancelConvo(); if (typeof cloudStatus === 'function') cloudStatus('Privacy Shield on · sync paused.'); }
  else if (typeof persistCloud === 'function') persistCloud();
};

function safeMath(expr) {
  const e = expr.replace(/[x×]/gi, '*').replace(/÷/g, '/').replace(/,/g, '').replace(/\^/g, '**').trim();
  if (!/^[0-9+\-*/().%\s]+$/.test(e) || !/[0-9]/.test(e) || !/[+\-*/%]/.test(e)) return null;
  try { const v = Function('"use strict";return (' + e + ')')(); return Number.isFinite(v) ? +v.toFixed(6) : null; } catch (err) { return null; }
}
function localAnswer(text) {
  const x = text.toLowerCase(), now = new Date();
  const m = text.match(/(\d[\d.,\s]*(?:\s*[-+*/x×÷%^]\s*[\d.(),\s]+)+)/);
  if (m) { const v = safeMath(m[1]); if (v !== null) return `${m[1].trim()} = ${v}`; }
  if (/\btime\b|kitne baje|samay|कितने बजे|समय/.test(x)) return 'It is ' + now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '.';
  if (/\bdate\b|\bday\b|today|aaj|tarikh|तारीख|आज/.test(x)) return 'Today is ' + now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '.';
  if (/my name|mera naam|मेरा नाम|who am i/.test(x)) {
    const n = MEM.find(k => k.tag === 'Name'); return n ? n.text : "I don't have your name saved yet. Say “remember my name is …” first.";
  }
  if (/remember|memor|yaad|याद/.test(x) && /what|list|show|kya|batao|दिखा/.test(x)) {
    return MEM.length ? 'Here is what I remember:\n' + MEM.slice(0, 10).map(k => '• ' + k.text).join('\n') : 'Nothing is saved in Smart Memory yet.';
  }
  const where = S.engine === 'shield' ? 'Privacy Shield' : 'Offline engine';
  return `${where} can answer time, date, quick math and your saved memories. Tap the engine pill to switch back to Gemini for everything else.`;
}
function localGuard(text, opt) {
  if (S.engine === 'cloud') return undefined;
  if (opt.image) throw new Error(S.engine === 'shield' ? 'Privacy Shield is on, so camera frames and screenshots are not sent anywhere. Switch the engine pill to Gemini to use Vision.' : 'The offline engine cannot analyse images. Switch the engine pill to Gemini.');
  if (opt.mode === 'build') return 'Building pages needs the Gemini cloud engine. Tap the engine pill to switch.';
  return localAnswer(text);
}

/* ---------- emotion radar (estimated from words) ---------- */
const EMO = {
  happy:  { label: 'Happy',      rgb: [0, 230, 118],  re: /\b(happy|great|awesome|amazing|love it|thanks|thank you|wonderful|yay|excited|khush|mast|badhiya|shukriya|dhanyavad)\b|😀|😊|😍|🎉|खुश|धन्यवाद|शुक्रिया|আনন্দ|ধন্যবাদ/i },
  sad:    { label: 'Low',        rgb: [90, 140, 255], re: /\b(sad|lonely|alone|crying|depressed|hopeless|miss you|udaas|akela|dukhi)\b|😢|😭|उदास|अकेला|दुखी|মন খারাপ|একা/i },
  stress: { label: 'Stressed',   rgb: [255, 160, 40], re: /\b(stress|stressed|anxious|anxiety|worried|nervous|panic|deadline|overwhelmed|tension|ghabra|chinta)\b|😰|😟|तनाव|चिंता|घबरा|টেনশন|চিন্তা/i },
  angry:  { label: 'Frustrated', rgb: [255, 77, 94],  re: /\b(angry|furious|hate|annoyed|irritated|frustrated|useless|gussa|bakwas)\b|😡|🤬|गुस्सा|बकवास|রাগ/i }
};
let emoCur = null, emoTarget = null, emoTimer;
function detectEmotion(text) { for (const k of Object.keys(EMO)) if (EMO[k].re.test(text)) return k; return null; }
function updateEmotion(text) {
  const k = detectEmotion(text), chip = $('#emoTxt');
  clearTimeout(emoTimer);
  if (!k) { return; }
  emoTarget = EMO[k].rgb; chip.hidden = false; chip.textContent = 'Mood · ' + EMO[k].label;
  emoTimer = setTimeout(() => { emoTarget = null; chip.hidden = true; }, 90000);
}
$('#emoTxt').onclick = () => toast('Estimated from the words you type or say. It is not a voice or health measurement.');
function drawEmotionRing(ctx, c, t) {
  const goal = emoTarget || S.rgb;
  if (!emoCur) emoCur = goal.slice();
  emoCur = emoCur.map((v, i) => v + (goal[i] - v) * 0.04);
  const [r, g, b] = emoCur.map(Math.round), R = 244;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.arc(c, c, R, 0, Math.PI * 2); ctx.strokeStyle = `rgba(${r},${g},${b},.2)`; ctx.stroke();
  const speed = emoTarget ? 1.6 : 0.7, len = emoTarget ? 1.8 : 1.1;
  ctx.beginPath(); ctx.arc(c, c, R, t * speed, t * speed + len); ctx.strokeStyle = `rgba(${r},${g},${b},.75)`; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(c, c, R, t * speed + Math.PI, t * speed + Math.PI + len * 0.45); ctx.strokeStyle = `rgba(${r},${g},${b},.4)`; ctx.stroke();
  ctx.restore();
}

/* ---------- proactive briefing ---------- */
const WX_TEXT = { 0: 'clear', 1: 'mostly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'foggy', 48: 'foggy', 51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle', 61: 'light rain', 63: 'rain', 65: 'heavy rain', 71: 'light snow', 73: 'snow', 75: 'heavy snow', 80: 'rain showers', 81: 'rain showers', 82: 'heavy showers', 95: 'thunderstorm', 96: 'thunderstorm', 99: 'thunderstorm' };
function cachedWeather() { const w = store.get('wx', null); return w && Date.now() - w.t < 3600e3 ? w.txt : ''; }
async function fetchWeather() {
  if (S.engine !== 'cloud') throw new Error('Weather needs the Gemini (online) engine.');
  const pos = await new Promise((res, rej) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(res, rej, { timeout: 10000, maximumAge: 600000 }) : rej(new Error('Location is not supported here.')));
  const { latitude, longitude } = pos.coords;
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude.toFixed(2)}&longitude=${longitude.toFixed(2)}&current=temperature_2m,weather_code&timezone=auto`);
  const d = await r.json(), cur = d.current;
  const txt = `${Math.round(cur.temperature_2m)}°C, ${WX_TEXT[cur.weather_code] || 'changeable'}`;
  store.set('wx', { t: Date.now(), txt }); return txt;
}
function greetingWord() { const h = new Date().getHours(); return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 22 ? 'Good evening' : 'Good night'; }
function renderBrief() {
  const el = $('#brief'), nameMem = MEM.find(k => k.tag === 'Name'), nm = nameMem && (nameMem.text.match(/name is\s+([^.!?]+)/i) || [])[1];
  const bits = [];
  if (HIST[0]) bits.push('Last time: ' + HIST[0].t);
  if (MEM.length) bits.push(MEM.length + ' saved ' + (MEM.length === 1 ? 'memory' : 'memories'));
  const wx = cachedWeather(); if (wx) bits.push('Weather: ' + wx);
  if (!bits.length) bits.push('Tap the orb to talk, or open Chat to type.');
  $('#briefTitle').textContent = greetingWord() + (nm ? ', ' + nm.trim() : '') + '!';
  $('#briefBody').textContent = bits.join(' · ');
  $('#briefWx').hidden = !!wx || S.engine !== 'cloud';
  el.hidden = false; icons();
}
$('#briefClose').onclick = () => { $('#brief').hidden = true; };
$('#briefWx').onclick = async e => {
  const b = e.currentTarget; b.disabled = true; b.textContent = 'Locating…';
  try { await fetchWeather(); renderBrief(); toast('Weather added'); }
  catch (err) { toast(err.code === 1 ? 'Location permission was denied' : (err.message || 'Could not get weather')); b.textContent = 'Add weather'; }
  b.disabled = false;
};
function maybeBrief() { if (S.proactive && !S.focus && S.tab === 'home') renderBrief(); }

/* ---------- agent team (three real chained AI calls) ---------- */
const SOCIAL_RE = /instagram|insta\b|caption|social media|reel|linkedin|tweet|hashtag|launch post|marketing post|\bpost\b/i;
const isMultiTask = t => isBuild(t) && SOCIAL_RE.test(t);
const AG_STATE = { queued: 'Queued', working: 'Working…', done: 'Done', failed: 'Failed' };
function agentCard() {
  const rows = [['research', 'search', 'Research Agent', 'Audience, sections, tone'], ['builder', 'globe', 'Web Builder Agent', 'Writes the page'], ['social', 'instagram', 'Social Agent', 'Launch post and hashtags']];
  const d = document.createElement('div'); d.className = 'msg ai wide';
  d.innerHTML = `<div class="agents glass"><div class="b-head"><span class="b-title"><i data-lucide="users"></i>Agent team</span><span class="demo-tag mono" data-at>Working</span></div>` +
    rows.map(([k, i, n, s]) => `<div class="arow" data-ag="${k}" data-state="queued"><span class="aic"><i data-lucide="${i}"></i></span><span class="atx"><b>${n}</b><small>${s}</small></span><span class="ast mono">Queued</span></div>`).join('') +
    `<div class="abar"><i></i></div></div>`;
  msgs.appendChild(d); icons(); msgs.scrollTop = msgs.scrollHeight; return d;
}
function setAgent(card, k, state, note) {
  const row = card.querySelector(`[data-ag="${k}"]`); if (!row) return;
  row.dataset.state = state; row.querySelector('.ast').textContent = AG_STATE[state];
  if (note) row.querySelector('small').textContent = note;
  const done = card.querySelectorAll('.arow[data-state=done],.arow[data-state=failed]').length;
  card.querySelector('.abar i').style.width = Math.round(done / 3 * 100) + '%';
  if (done === 3) card.querySelector('[data-at]').textContent = 'Finished';
  msgs.scrollTop = msgs.scrollHeight;
}
async function runMultiAgent(task) {
  const card = agentCard();
  let brief = '';
  setAgent(card, 'research', 'working');
  try {
    brief = await ask(`Task: ${task}\nAct as a research agent. In under 90 words give: target audience, 4 to 5 page sections, tone, and 3 headline ideas. Plain bullets, no markdown headings.`, { noHistory: true });
    setAgent(card, 'research', 'done', 'Brief ready');
  } catch (e) { setAgent(card, 'research', 'failed', 'Skipped, continuing without a brief'); }
  setAgent(card, 'builder', 'working'); setAgent(card, 'social', 'working');
  const ctx = brief ? `\n\nResearch brief:\n${brief}` : '';
  const [site, post] = await Promise.allSettled([
    ask(`${task}${ctx}`, { mode: 'build', noHistory: true }),
    ask(`Write an Instagram launch post for this request: ${task}${ctx}\nGive a caption in the user's language (max 70 words, emojis welcome) and then 6 hashtags on a new line. Output only the post.`, { noHistory: true })
  ]);
  const html = site.status === 'fulfilled' ? extractHtml(site.value) : '';
  setAgent(card, 'builder', html ? 'done' : 'failed', html ? 'Page ready' : (site.status === 'rejected' ? friendlyError(site.reason) : 'No page was returned'));
  setAgent(card, 'social', post.status === 'fulfilled' ? 'done' : 'failed', post.status === 'fulfilled' ? 'Post ready' : friendlyError(post.reason));
  if (html) addBuilder(html, task);
  if (post.status === 'fulfilled') addMsg('ai', '**Instagram launch post**\n' + post.value);
  if (!html && post.status !== 'fulfilled') throw new Error(site.status === 'rejected' ? site.reason.message : 'The agents returned nothing.');
  addHistory('chat', task, 'Agent team built a page' + (post.status === 'fulfilled' ? ' and an Instagram post' : '') + ': ' + task);
}

/* ---------- Ghost Pointer (in-app demo) ---------- */
let ghostBusy = false, ghostAbort = false;
const ghost = $('#ghost');
function ghostTo(el) {
  return new Promise(res => {
    const app = $('#app'), z = +app.style.zoom || 1, ar = app.getBoundingClientRect(), er = el.getBoundingClientRect();
    const x = (er.left + er.width / 2 - ar.left) / z, y = (er.top + er.height / 2 - ar.top) / z;
    ghost.classList.add('show'); ghost.style.transform = `translate(${x}px,${y}px)`; setTimeout(res, 950);
  });
}
function ghostTap() { ghost.classList.remove('tap'); void ghost.offsetWidth; ghost.classList.add('tap'); return wait(350); }
function confirmAction(title, detail) {
  return new Promise(res => {
    openSheet(`<h3>${esc(title)}</h3><p class="sub">${esc(detail)}</p><div style="display:flex;gap:8px"><button class="btn grow" id="gDeny">Cancel</button><button class="btn primary grow" id="gAllow">Allow</button></div>`);
    let iv; const done = v => { clearInterval(iv); closeAll(); res(v); };
    $('#gAllow').onclick = () => done(true); $('#gDeny').onclick = () => done(false);
    iv = setInterval(() => { if (!sheet.classList.contains('show')) { clearInterval(iv); res(false); } }, 250);
  });
}
$('#iStop').addEventListener('click', () => { ghostAbort = true; });
async function runGhost() {
  if (!S.ghost) return toast('Turn Ghost Pointer on first');
  if (ghostBusy) return; ghostBusy = true; ghostAbort = false; taskActive = true;
  const steps = ['Opening History', 'Switching to Smart Memory', 'Drafting the memory', 'Waiting for your OK'];
  taskTimers.forEach(clearTimeout); taskTimers = [];
  island.classList.remove('stopped', 'done', 'expanded'); island.classList.add('show');
  $('#iTxt').textContent = 'Ghost Pointer active…'; $('#iBar').style.transition = 'width .6s'; $('#iBar').style.width = '5%';
  $('#iSteps').innerHTML = steps.map(s => `<li><i data-lucide="circle-dashed"></i>${esc(s)}</li>`).join(''); icons();
  const tick = i => { const li = $$('#iSteps li')[i]; if (li) { li.classList.add('ok'); li.innerHTML = `<i data-lucide="circle-check"></i>${esc(steps[i])}`; icons(); } $('#iBar').style.width = Math.round((i + 1) / steps.length * 100) + '%'; };
  const finish = (msg, cls) => { ghost.classList.remove('show'); island.classList.add(cls || 'done'); $('#iTxt').textContent = msg; setTimeout(() => island.classList.remove('show'), 2200); ghostBusy = false; taskActive = false; };
  const text = 'Prefers short replies in Hinglish at night';
  try {
    closeAll(); await ghostTo($('[data-tab=history]')); if (ghostAbort) return finish('Stopped', 'stopped'); await ghostTap(); go('history'); tick(0); await wait(750);
    await ghostTo($('[data-htab=mem]')); if (ghostAbort) return finish('Stopped', 'stopped'); await ghostTap(); $('[data-htab=mem]').click(); tick(1); await wait(300);
    await ghostTo($('#addMem')); if (ghostAbort) return finish('Stopped', 'stopped'); tick(2);
    ghost.classList.add('wait'); tick(3);
    const ok = await confirmAction('Ghost Pointer wants to save a memory', `“${text}”. Nothing is saved until you allow it.`);
    ghost.classList.remove('wait');
    if (!ok || ghostAbort) return finish(ok ? 'Stopped' : 'Cancelled, nothing was saved', 'stopped');
    if (MEM.length >= 20) return finish('Memory is full (20)', 'stopped');
    await ghostTap(); MEM.unshift({ id: makeId(), tag: 'Preference', text, ts: Date.now() }); saveMem(); renderMem(); await wait(200);
    const card = $('#mems .mem'); if (card) { await ghostTo(card); await ghostTap(); }
    finish('Saved to Smart Memory'); toast('Saved to Smart Memory');
  } catch (e) { finish('Ghost Pointer stopped', 'stopped'); }
}
$('#ghostRun').onclick = runGhost;

/* ---------- focus & battery optimizer ---------- */
let battery = null, lowWarned = false;
function renderFocus() {
  const sw = $('#focusSw'); sw.setAttribute('aria-checked', S.focus);
  document.body.classList.toggle('focus', !!S.focus);
  let txt = S.focus ? 'Focus on · calm visuals, silent replies' : 'Focus off';
  if (battery) txt = Math.round(battery.level * 100) + '%' + (battery.charging ? ' charging' : '') + ' · ' + (S.focus ? 'Focus on' : 'Focus off');
  $('#focusTxt').textContent = txt;
  $('#focusIc').setAttribute('data-lucide', battery && battery.charging ? 'battery-charging' : 'battery-medium'); icons();
}
let speakBefore = null;
function setFocus(on, quiet) {
  if (on === !!S.focus) return;
  S.focus = on;
  if (on) { speakBefore = S.speak; S.speak = false; speechSynthesis && speechSynthesis.cancel(); $('#brief').hidden = true; }
  else if (speakBefore !== null) { S.speak = speakBefore; speakBefore = null; }
  $('#speakSw') && $('#speakSw').setAttribute('aria-checked', S.speak);
  savePrefs(); renderFocus(); syncStatusV2();
  if (!quiet) toast(on ? 'Focus on: calmer visuals, no spoken replies, nudges paused' : 'Focus off');
}
$('#focusSw').onclick = () => setFocus(!S.focus);
if (navigator.getBattery) navigator.getBattery().then(b => {
  battery = b; renderFocus();
  const check = () => { renderFocus(); if (b.level <= 0.2 && !b.charging && !S.focus && !lowWarned) { lowWarned = true; toast('Battery ' + Math.round(b.level * 100) + '%. Turn on Focus in Tools to save power.'); } };
  b.addEventListener('levelchange', check); b.addEventListener('chargingchange', renderFocus); check();
}).catch(() => {});

/* ---------- 2x2 widget preview ---------- */
function renderWidget() {
  const w = $('#widgetPrev'), d = new Date();
  w.dataset.style = S.widget;
  $('#wClock').textContent = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  $('#wDate').textContent = d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
  $('#wPersona').textContent = PERSONAS[S.persona].label;
  $$('#widgetOpts .opt').forEach(o => o.setAttribute('aria-pressed', o.dataset.w === S.widget));
}
$('#widgetOpts').onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; S.widget = b.dataset.w; savePrefs(); renderWidget(); };
$('#widgetPrev').onclick = () => { toast('Widget tap · starts voice'); onMic(); };
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#installPwa').hidden = false; });
$('#installPwa').onclick = async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch (e) {} installEvt = null; $('#installPwa').hidden = true; };

/* ---------- proactive toggle + status ---------- */
function syncStatusV2() {
  $('#wakeTxt').textContent = S.engine === 'shield' ? 'Privacy Shield' : S.proactive && !S.focus ? 'Proactive · On' : 'Proactive · Off';
}
$('#proactiveSw').setAttribute('aria-checked', S.proactive);
$('#proactiveSw').onclick = e => {
  S.proactive = !S.proactive; e.currentTarget.setAttribute('aria-checked', S.proactive); savePrefs(); syncStatusV2();
  toast(S.proactive ? 'Proactive Mode on' : 'Proactive Mode off'); if (!S.proactive) $('#brief').hidden = true;
};

/* ---------- init ---------- */
applyEngine(false); renderFocus(); renderWidget(); setInterval(renderWidget, 30000); syncStatusV2();
setTimeout(maybeBrief, 3400);
