'use strict';
const $ = id => document.getElementById(id);
const S = {
  get(k, d = '') { const v = localStorage.getItem('ovoz_' + k); return v === null ? d : v; },
  set(k, v) { localStorage.setItem('ovoz_' + k, v); }
};

// ---------- Sozlamalar ----------
function hookBase() {
  let u = S.get('hook').trim();
  u = u.split('?')[0].replace(/\/+$/, '').replace(/\/(test|buyruq)$/i, '');
  return u;
}
const model = () => S.get('model').trim() || 'gemini-flash-latest';
const geminiKey = () => S.get('key').trim();

function loadSettings() {
  $('s_hook').value = S.get('hook');
  $('s_key').value = S.get('key');
  $('s_model').value = S.get('model');
  $('s_engine').value = S.get('engine', 'auto');
  $('s_autolisten').checked = S.get('autolisten', '0') === '1';
  $('s_speak').checked = S.get('speak', '1') === '1';
  $('s_contacts').value = S.get('contacts');
  $('s_apps').value = S.get('apps');
}
function saveSettings() {
  S.set('hook', $('s_hook').value.trim());
  S.set('key', $('s_key').value.trim());
  S.set('model', $('s_model').value.trim());
  S.set('engine', $('s_engine').value);
  S.set('autolisten', $('s_autolisten').checked ? '1' : '0');
  S.set('speak', $('s_speak').checked ? '1' : '0');
  S.set('contacts', $('s_contacts').value);
  S.set('apps', $('s_apps').value);
}
function showSettings(on) { $('settings').hidden = !on; $('home').hidden = on; if (on) loadSettings(); }

// ---------- Kontaktlar va ilovalar ----------
function pairs(text) {
  return text.split('\n').map(l => l.split('=')).filter(p => p.length >= 2)
    .map(p => [p[0].trim(), p.slice(1).join('=').trim()]).filter(p => p[0] && p[1]);
}
function findContact(who) {
  const digits = who.replace(/[^\d+]/g, '');
  if (digits.length >= 3 && digits.length >= who.replace(/\s/g, '').length - 1) return {name: digits, number: digits};
  const q = Uz.norm(who);
  const cands = [q, q.replace(/im$/, ''), q.replace(/m$/, ''), q.replace(/ga$/, '')].filter(c => c.length >= 2);
  let best = null, score = 0;
  for (const [name, number] of pairs(S.get('contacts'))) {
    const n = Uz.norm(name);
    for (const c of cands) {
      let s = Math.max(Uz.sim(n, c), Uz.sim(n.replace(/ /g, ''), c.replace(/ /g, '')));
      for (const w of n.split(' ')) s = Math.max(s, Uz.sim(w, c) * 0.97);
      if (s > score) { score = s; best = {name, number}; }
    }
  }
  return score >= 0.7 ? best : null;
}
const APPS = {
  telegram: 'org.telegram.messenger', instagram: 'com.instagram.android', insta: 'com.instagram.android',
  youtube: 'com.google.android.youtube', yutub: 'com.google.android.youtube', whatsapp: 'com.whatsapp', vatsap: 'com.whatsapp',
  chrome: 'com.android.chrome', xrom: 'com.android.chrome', brauzer: 'com.android.chrome', gmail: 'com.google.android.gm', pochta: 'com.google.android.gm',
  xarita: 'com.google.android.apps.maps', karta: 'com.google.android.apps.maps', maps: 'com.google.android.apps.maps',
  tiktok: 'com.zhiliaoapp.musically', facebook: 'com.facebook.katana', feysbuk: 'com.facebook.katana',
  kamera: 'com.sec.android.app.camera', galereya: 'com.sec.android.gallery3d', soat: 'com.sec.android.app.clockpackage',
  kalkulyator: 'com.sec.android.app.popupcalculator', sozlamalar: 'com.android.settings', sozlama: 'com.android.settings', nastroyka: 'com.android.settings',
  playmarket: 'com.android.vending', play: 'com.android.vending', kontaktlar: 'com.samsung.android.app.contacts', telefon: 'com.samsung.android.dialer',
  xabarlar: 'com.samsung.android.messaging', macrodroid: 'com.arlosoft.macrodroid', yandex: 'ru.yandex.taxi', yandexgo: 'ru.yandex.taxi',
  payme: 'uz.dida.payme', spotify: 'com.spotify.music', kalendar: 'com.google.android.calendar', taqvim: 'com.google.android.calendar'
};
function findApp(name, pkgHint) {
  const q = Uz.norm(name).replace(/ /g, '');
  const table = Object.assign({}, APPS);
  for (const [n, p] of pairs(S.get('apps'))) table[Uz.norm(n).replace(/ /g, '')] = p;
  let best = null, score = 0;
  for (const [n, p] of Object.entries(table)) {
    let s = Uz.sim(n, q); if (q.includes(n) || n.includes(q)) s = Math.max(s, 0.85);
    if (s > score) { score = s; best = p; }
  }
  if (score >= 0.7) return best;
  if (pkgHint && /^[a-z][\w.]+\.[\w.]+$/i.test(pkgHint)) return pkgHint;
  return null;
}

// ---------- MacroDroid ----------
async function macro(cmd, p = {}) {
  const base = hookBase();
  if (!base) throw new Error('MacroDroid webhook manzili kiritilmagan (⚙️ Sozlamalar)');
  if (!navigator.onLine) throw new Error('Internet yo\'q');
  const q = new URLSearchParams({cmd, arg: p.arg ?? '', arg2: p.arg2 ?? '', text: p.text ?? '', level: p.level ?? '0'});
  await fetch(`${base}/buyruq?${q}`, {mode: 'no-cors', cache: 'no-store'});
}

// ---------- Bajarish ----------
const two = n => String(n).padStart(2, '0');
function durText(sec) {
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return [h && `${h} soat`, m && `${m} daqiqa`, s && `${s} soniya`].filter(Boolean).join(' ');
}
const MONTHS = ['yanvar','fevral','mart','aprel','may','iyun','iyul','avgust','sentabr','oktabr','noyabr','dekabr'];
const DAYS = ['yakshanba','dushanba','seshanba','chorshanba','payshanba','juma','shanba'];

async function execute(it) {
  switch (it.a) {
    case 'alarm': await macro('alarm', {arg: it.h, arg2: it.m, text: 'Ovozli yordamchi'}); return `⏰ Budilnik ${two(it.h)}:${two(it.m)} ga qo'yildi`;
    case 'timer': await macro('timer', {arg: it.sec, text: 'Ovozli yordamchi'}); return `⏱ Taymer: ${durText(it.sec)}`;
    case 'torch': await macro(it.on ? 'torch_on' : 'torch_off'); return it.on ? '🔦 Fonar yoqildi' : '🔦 Fonar o\'chirildi';
    case 'ringer': await macro({normal: 'sound_normal', vibrate: 'sound_vibrate', silent: 'sound_silent'}[it.mode]);
      return {normal: '🔔 Ovozli rejim', vibrate: '📳 Tebranish rejimi', silent: '🔕 Ovozsiz rejim'}[it.mode];
    case 'brightness':
      if (it.auto) { await macro('brightness_auto'); return '☀️ Yorqinlik: avto'; }
      await macro('brightness', {level: it.percent}); return `☀️ Yorqinlik ${it.percent}%`;
    case 'wifi': await macro(it.on ? 'wifi_on' : 'wifi_off'); return it.on ? '📶 Wi‑Fi yoqilmoqda' : '📶 Wi‑Fi o\'chirilmoqda';
    case 'bt': await macro(it.on ? 'bt_on' : 'bt_off'); return it.on ? '🔵 Bluetooth yoqilmoqda' : '🔵 Bluetooth o\'chirilmoqda';
    case 'data': await macro('data_panel'); return '🌐 Internet paneli ochildi';
    case 'lock': await macro('lock'); return '🔒 Ekran qulflandi';
    case 'screenshot': await macro('screenshot'); return '📸 Skrinshot olindi';
    case 'say': await macro('say', {text: it.text}); return `🗣 ${it.text}`;
    case 'open_app': {
      const pkg = findApp(it.name, it.pkg);
      if (!pkg) return `«${it.name}» ilovasini topmadim. ⚙️ Sozlamalarda «nom = paket» qilib qo'shing.`;
      await macro('open_app', {arg: pkg}); return `📱 ${it.name} ochilmoqda`;
    }
    case 'call': {
      const c = findContact(it.who);
      if (!c) return `«${it.who}» tezkor kontaktlarda yo'q. ⚙️ Sozlamalarda qo'shing.`;
      return {ask: `📞 ${c.name} (${c.number}) ga qo'ng'iroq qilaymi?`, run: async () => { await macro('call', {arg: c.number}); return `📞 Qo'ng'iroq: ${c.name}`; }};
    }
    case 'sms': {
      const c = findContact(it.who);
      if (!c) return `«${it.who}» tezkor kontaktlarda yo'q. ⚙️ Sozlamalarda qo'shing.`;
      if (!it.text) return 'SMS matnini ham ayting: «Akmalga sms yoz kech qolaman»';
      return {ask: `✉️ ${c.name} ga: «${it.text}» — yuboraymi?`, run: async () => { await macro('sms', {arg: c.number, text: it.text}); return `✅ SMS yuborildi: ${c.name}`; }};
    }
    case 'time': { const d = new Date(); return `🕐 Soat ${two(d.getHours())}:${two(d.getMinutes())}`; }
    case 'date': { const d = new Date(); return `📅 Bugun ${d.getDate()}-${MONTHS[d.getMonth()]}, ${DAYS[d.getDay()]}`; }
    case 'battery': {
      if (navigator.getBattery) { const b = await navigator.getBattery(); return `🔋 Batareya: ${Math.round(b.level * 100)}%${b.charging ? ' (quvvatlanmoqda)' : ''}`; }
      return 'Batareyani bu brauzer ko\'rsatmaydi';
    }
    case 'volume': return 'Ovoz balandligini hozircha MacroDroid buyrug\'i boshqarmaydi';
    case 'stop': return '👌 Bekor qilindi';
    case 'answer': return it.text;
    default: return '🤔 Tushunmadim';
  }
}

// ---------- Gemini ----------
const SYSTEM = now => `You are the voice assistant on the user's Android phone. The user speaks UZBEK. Never answer in Russian.
You may get the user's audio and/or a transcript that may contain mistakes; trust the audio first.
Current local time: ${now} (Asia/Tashkent).
Reply ONLY with one JSON object:
{"transcript": "what the user said, Uzbek Latin",
 "action": one of ["alarm","timer","torch_on","torch_off","open_app","call","sms","silent","vibrate","normal_sound","brightness",
   "wifi_on","wifi_off","bt_on","bt_off","lock","screenshot","data","say","time","date","battery","answer"],
 "hour": 0-23, "minute": 0-59, "seconds": int, "app": "app name", "package": "Android package name if you know it",
 "contact": "contact name in nominative case, without suffixes (Onamga -> Onam)", "text": "sms text or text to say",
 "percent": 0-100, "answer": "reply in Uzbek Latin, at most 3 short sentences"}
Rules: compute absolute time for relative alarms. Questions, chat or anything that is not a phone action -> "answer" in Uzbek.
Never invent phone numbers.`;

async function gemini(text, wavB64) {
  const key = geminiKey();
  if (!key) throw new Error('Gemini kaliti kiritilmagan (⚙️ Sozlamalar)');
  const now = new Date().toLocaleString('en-GB', {weekday: 'long', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'});
  const parts = [];
  if (wavB64) parts.push({inline_data: {mime_type: 'audio/wav', data: wavB64}});
  parts.push({text: text ? `Transcript: "${text}"` : 'Listen to the audio.'});
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model())}:generateContent`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', 'x-goog-api-key': key},
    body: JSON.stringify({
      system_instruction: {parts: [{text: SYSTEM(now)}]},
      contents: [{role: 'user', parts}],
      generationConfig: {responseMimeType: 'application/json', temperature: 0.2}
    })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Gemini ${r.status}: ${j.error?.message || ''}`);
  let out = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
  out = out.replace(/^```(json)?/, '').replace(/```$/, '');
  const g = JSON.parse(out);
  const m = {
    alarm: () => g.hour !== undefined ? {a: 'alarm', h: g.hour, m: g.minute || 0} : {a: 'answer', text: 'Soatni ayting'},
    timer: () => ({a: 'timer', sec: g.seconds || 60}),
    torch_on: () => ({a: 'torch', on: true}), torch_off: () => ({a: 'torch', on: false}),
    open_app: () => ({a: 'open_app', name: g.app || '', pkg: g.package}),
    call: () => ({a: 'call', who: g.contact || ''}), sms: () => ({a: 'sms', who: g.contact || '', text: g.text || ''}),
    silent: () => ({a: 'ringer', mode: 'silent'}), vibrate: () => ({a: 'ringer', mode: 'vibrate'}), normal_sound: () => ({a: 'ringer', mode: 'normal'}),
    brightness: () => ({a: 'brightness', percent: g.percent ?? 70}),
    wifi_on: () => ({a: 'wifi', on: true}), wifi_off: () => ({a: 'wifi', on: false}), bt_on: () => ({a: 'bt', on: true}), bt_off: () => ({a: 'bt', on: false}),
    lock: () => ({a: 'lock'}), screenshot: () => ({a: 'screenshot'}), data: () => ({a: 'data'}), say: () => ({a: 'say', text: g.text || ''}),
    time: () => ({a: 'time'}), date: () => ({a: 'date'}), battery: () => ({a: 'battery'})
  };
  const it = (m[g.action] || (() => ({a: 'answer', text: g.answer || '🤔 Tushunmadim'})))();
  return {it, transcript: g.transcript};
}

// ---------- Ovozni yozish (Gemini uchun WAV 16 kHz) ----------
function recordWav() {
  return new Promise(async (resolve, reject) => {
    let stream, ctx;
    try {
      stream = await navigator.mediaDevices.getUserMedia({audio: {channelCount: 1, echoCancellation: true, noiseSuppression: true}});
      ctx = new AudioContext({sampleRate: 16000});
    } catch (e) { return reject(new Error('Mikrofonga ruxsat yo\'q')); }
    const src = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const chunks = []; let spoke = false, lastLoud = 0; const t0 = performance.now();
    const finish = () => {
      proc.disconnect(); src.disconnect(); stream.getTracks().forEach(t => t.stop()); ctx.close();
      recorder.stop = () => {};
      resolve(spoke ? toWavB64(chunks, ctx.sampleRate) : null);
    };
    recorder.stop = finish;
    proc.onaudioprocess = e => {
      const d = e.inputBuffer.getChannelData(0); chunks.push(new Float32Array(d));
      let sum = 0; for (let i = 0; i < d.length; i++) sum += d[i] * d[i];
      const rms = Math.sqrt(sum / d.length), now = performance.now();
      if (rms > 0.02) { spoke = true; lastLoud = now; }
      if ((spoke && now - lastLoud > 1300) || now - t0 > 9000 || (!spoke && now - t0 > 6000)) finish();
    };
    src.connect(proc); proc.connect(ctx.destination);
  });
}
const recorder = {stop: () => {}};
function toWavB64(chunks, rate) {
  const len = chunks.reduce((a, c) => a + c.length, 0);
  const buf = new ArrayBuffer(44 + len * 2), v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, len * 2, true);
  let o = 44;
  for (const c of chunks) for (let i = 0; i < c.length; i++, o += 2) v.setInt16(o, Math.max(-1, Math.min(1, c[i])) * 0x7fff, true);
  let bin = ''; const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

// ---------- Chrome nutq tanish ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function browserListen() {
  return new Promise((resolve, reject) => {
    const r = new SR();
    r.lang = 'uz-UZ'; r.interimResults = true; r.maxAlternatives = 1; r.continuous = false;
    let final = '', done = false;
    r.onresult = e => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript; else interim += e.results[i][0].transcript;
      }
      $('heard').textContent = final || interim;
    };
    r.onerror = e => { if (!done) { done = true; reject(e.error || 'error'); } };
    r.onend = () => { if (!done) { done = true; resolve(final.trim()); } };
    recorder.stop = () => r.stop();
    r.start();
  });
}

// ---------- Asosiy oqim ----------
let busy = false, pending = null;
function setStatus(s) { $('status').textContent = s; }
function log(s) { const d = document.createElement('div'); d.textContent = new Date().toLocaleTimeString('uz', {hour: '2-digit', minute: '2-digit'}) + '  ' + s; $('log').prepend(d); }
function speak(s) {
  if (S.get('speak', '1') !== '1' || !('speechSynthesis' in window)) return;
  const voice = speechSynthesis.getVoices().find(v => /^uz/i.test(v.lang));
  if (!voice) return; // o'zbek ovozi bo'lmasa, o'qimaydi
  const u = new SpeechSynthesisUtterance(s.replace(/[^\p{L}\p{N}\s.,!?:%'ʻ-]/gu, ''));
  u.voice = voice; u.lang = voice.lang; speechSynthesis.cancel(); speechSynthesis.speak(u);
}

async function handle(text, wavB64) {
  setStatus('⏳ …');
  let it = text ? Parser.parse(text) : {a: 'unknown'};
  if ((it.a === 'unknown') && navigator.onLine && geminiKey()) {
    try {
      const g = await gemini(text, wavB64);
      it = g.it; if (g.transcript) $('heard').textContent = `«${g.transcript}»`;
    } catch (e) { it = {a: 'answer', text: '⚠️ ' + e.message}; }
  } else if (it.a === 'unknown' && !geminiKey()) {
    it = {a: 'answer', text: '🤔 Tushunmadim (murakkab gaplar uchun Gemini kalitini kiriting)'};
  }
  let res;
  try { res = await execute(it); } catch (e) { res = '⚠️ ' + e.message; }
  if (typeof res === 'object') { askConfirm(res); return; }
  setStatus(res); speak(res); log(res);
}

function askConfirm(r) {
  pending = r; $('confirmText').textContent = r.ask; $('confirm').hidden = false; setStatus('Tasdiqlang'); speak(r.ask);
}

async function listen() {
  if (busy) { recorder.stop(); return; }
  busy = true; $('mic').classList.add('on'); $('heard').textContent = ''; $('confirm').hidden = true;
  const engine = S.get('engine', 'auto');
  const useBrowser = SR && engine !== 'gemini' && S.get('srBroken', '0') !== '1';
  try {
    if (useBrowser) {
      setStatus('🎤 Gapiring…');
      try {
        const text = await browserListen();
        stopMicUi();
        if (!text) { setStatus('🙉 Eshitmadim. Qaytadan bosing.'); return; }
        $('heard').textContent = `«${text}»`;
        await handle(text, null);
        return;
      } catch (err) {
        if (engine === 'browser' || !['language-not-supported', 'service-not-allowed', 'network'].includes(err)) {
          stopMicUi(); setStatus(err === 'no-speech' ? '🙉 Eshitmadim. Qaytadan bosing.' : `⚠️ Chrome nutq xatosi: ${err}`); return;
        }
        if (err === 'language-not-supported') S.set('srBroken', '1');
      }
    }
    if (!geminiKey()) { stopMicUi(); setStatus('Chrome o\'zbekchani tanimadi. ⚙️ Sozlamalarda Gemini kalitini kiriting.'); return; }
    if (!navigator.onLine) { stopMicUi(); setStatus('Internet yo\'q'); return; }
    setStatus('🎤 Gapiring… (Gemini)');
    const wav = await recordWav();
    stopMicUi();
    if (!wav) { setStatus('🙉 Eshitmadim. Qaytadan bosing.'); return; }
    await handle('', wav);
  } catch (e) { stopMicUi(); setStatus('⚠️ ' + (e.message || e)); }
}
function stopMicUi() { busy = false; $('mic').classList.remove('on'); }

function updateNet() {
  const ok = navigator.onLine;
  $('netState').textContent = ok ? '🟢 Internet bor' : '🔴 Internet yo\'q — buyruqlar telefonga yetmaydi';
}

// ---------- Ishga tushirish ----------
window.addEventListener('DOMContentLoaded', () => {
  $('mic').onclick = listen;
  $('openSettings').onclick = () => showSettings(true);
  $('closeSettings').onclick = () => { saveSettings(); showSettings(false); setStatus('💾 Saqlandi'); };
  $('yes').onclick = async () => { $('confirm').hidden = true; const r = pending; pending = null; if (!r) return;
    let m; try { m = await r.run(); } catch (e) { m = '⚠️ ' + e.message; } setStatus(m); log(m); };
  $('no').onclick = () => { $('confirm').hidden = true; pending = null; setStatus('Bekor qilindi'); };
  $('typeForm').onsubmit = e => { e.preventDefault(); const t = $('typed').value.trim(); if (!t) return; $('typed').value = ''; $('heard').textContent = `«${t}»`; handle(t, null); };
  $('testHook').onclick = async () => { saveSettings(); try { await macro('notify', {text: 'Ovozli Yordamchi ulandi ✅'}); alert('Yuborildi. Telefonda «Ovozli Yordamchi ulandi» bildirishnomasi chiqdimi?'); } catch (e) { alert(e.message); } };
  $('testGemini').onclick = async () => { saveSettings(); try { const g = await gemini('Salom, o\'zingni qisqa tanishtir', null); alert(g.it.text || JSON.stringify(g.it)); } catch (e) { alert(e.message); } };
  $('pickContact').onclick = async () => {
    if (!('contacts' in navigator)) { alert('Bu brauzer kontakt tanlashni qo\'llamaydi, qo\'lda yozing.'); return; }
    try {
      const list = await navigator.contacts.select(['name', 'tel'], {multiple: true});
      const lines = list.filter(c => c.tel?.length).map(c => `${(c.name || [''])[0]} = ${c.tel[0].replace(/\s/g, '')}`);
      $('s_contacts').value = ($('s_contacts').value.trim() + '\n' + lines.join('\n')).trim();
    } catch (e) {}
  };
  window.addEventListener('online', updateNet); window.addEventListener('offline', updateNet); updateNet();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (speechSynthesis) speechSynthesis.getVoices();
  if (!hookBase()) { showSettings(true); }
  else if (new URLSearchParams(location.search).get('listen') === '1' || S.get('autolisten', '0') === '1') setTimeout(listen, 400);
});
