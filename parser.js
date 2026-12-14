// O'zbekcha buyruqlarni tushunish (internetsiz, telefonning o'zida ishlaydi).
const Uz = (() => {
  const cyr = {'а':'a','б':'b','в':'v','г':'g','д':'d','е':'e','ё':'yo','ж':'j','з':'z','и':'i','й':'y','к':'k','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r','с':'s','т':'t','у':'u','ф':'f','х':'x','ц':'ts','ч':'ch','ш':'sh','щ':'sh','ъ':'','ь':'','ы':'i','э':'e','ю':'yu','я':'ya','ў':'o','қ':'q','ғ':'g','ҳ':'h'};
  const APOS = "'`ʻʼ‘’´ʹ′";
  function norm(s) {
    let out = '';
    for (const ch of String(s).toLowerCase()) {
      if (cyr[ch] !== undefined) out += cyr[ch];
      else if (APOS.includes(ch)) continue;
      else if (/[\p{L}\p{N}]/u.test(ch)) out += ch;
      else out += ' ';
    }
    return out.replace(/\s+/g, ' ').trim();
  }
  function tokens(raw) {
    const out = [];
    for (const w of String(raw).trim().split(/\s+/)) {
      if (!w) continue;
      for (const p of norm(w).split(' ')) if (p) out.push({n: p, raw: w});
    }
    return out;
  }
  const units = {nol:0,bir:1,ikki:2,uch:3,tort:4,besh:5,olti:6,yetti:7,sakkiz:8,toqqiz:9};
  const tens = {on:10,yigirma:20,ottiz:30,qirq:40,ellik:50,oltmish:60,yetmish:70,sakson:80,toqson:90};
  const suffixes = ['tadan','gacha','inchi','taga','nchi','dan','chi','ta','ga','ka','qa','da','ni'];
  function base(t) {
    if (t in units) return {v: units[t], k: 0};
    if (t in tens) return {v: tens[t], k: 1};
    if (t === 'yuz') return {v: 100, k: 2};
    return null;
  }
  function numWord(tok) {
    if (/^\d+$/.test(tok)) return {v: parseInt(tok, 10), k: 3, s: false};
    const b = base(tok); if (b) return {...b, s: false};
    for (const suf of suffixes) {
      if (tok.length > suf.length + 1 && tok.endsWith(suf)) {
        const bb = base(tok.slice(0, -suf.length)); if (bb) return {...bb, s: true};
      }
    }
    const m = tok.match(/^(\d+)[a-z]+$/); if (m) return {v: parseInt(m[1], 10), k: 3, s: true};
    return null;
  }
  const isNumber = t => numWord(t) !== null;
  function parseNumber(t, i) {
    let j = i, total = 0, seg = 0, hasT = false, hasU = false, any = false;
    while (j < t.length) {
      const w = numWord(t[j]); if (!w) break;
      if (w.k === 3) { if (any) break; return [w.v, j + 1]; }
      if (w.k === 2) { total += (seg === 0 ? 1 : seg) * 100; seg = 0; hasT = hasU = false; }
      else if (w.k === 1) { if (hasT || hasU) break; seg += w.v; hasT = true; }
      else { if (hasU) break; seg += w.v; hasU = true; }
      any = true; j++;
      if (w.s) break;
    }
    return any ? [total + seg, j] : null;
  }
  function unitSec(tok) {
    if (tok.startsWith('daqiqa') || tok.startsWith('minut') || tok === 'min') return 60;
    if (tok.startsWith('soniya') || tok.startsWith('sekund') || tok === 'sek') return 1;
    if (tok.startsWith('soat')) return 3600;
    return null;
  }
  function parseDuration(t) {
    let total = 0, found = false, bare = null, i = 0;
    while (i < t.length) {
      const n = parseNumber(t, i), half = t[i].startsWith('yarim');
      if (n || half) {
        let value, j;
        if (n) { value = n[0]; j = n[1]; if (j < t.length && t[j].startsWith('yarim')) { value += 0.5; j++; } }
        else { value = 0.5; j = i + 1; }
        const u = j < t.length ? unitSec(t[j]) : null;
        if (u) { total += value * u; found = true; i = j + 1; continue; }
        if (n && bare === null) bare = n[0];
        i = j; continue;
      }
      i++;
    }
    if (found) return Math.round(total);
    return bare !== null ? bare * 60 : null;
  }
  function parseClock(t, now = new Date()) {
    if (t.some(x => x.startsWith('keyin') || x === 'song' || x.startsWith('songra'))) {
      const sec = parseDuration(t);
      if (sec > 0) { const d = new Date(now.getTime() + sec * 1000); return {h: d.getHours(), m: d.getMinutes()}; }
    }
    let start = t.findIndex(x => x.startsWith('soat')) + 1;
    if (start <= 0 || start >= t.length || !isNumber(t[start])) {
      start = t.findIndex(isNumber); if (start < 0) return null;
    }
    const hp = parseNumber(t, start); if (!hp) return null;
    let h = hp[0], m = 0, j = hp[1];
    if (j < t.length && t[j].startsWith('yarim')) { m = 30; j++; }
    else if (j < t.length) { const mp = parseNumber(t, j); if (mp && mp[0] >= 0 && mp[0] <= 59) m = mp[0]; }
    const evening = t.some(x => /^(kechqurun|kechki|kechasi|tushdan|kunduz)/.test(x));
    if (evening && h >= 1 && h <= 11) h += 12;
    if (t.some(x => x.startsWith('tun')) && h === 12) h = 0;
    if (h === 24) h = 0;
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return {h, m};
  }
  function lev(a, b) {
    const prev = Array.from({length: b.length + 1}, (_, i) => i), cur = new Array(b.length + 1);
    for (let i = 1; i <= a.length; i++) {
      cur[0] = i;
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      for (let j = 0; j <= b.length; j++) prev[j] = cur[j];
    }
    return prev[b.length];
  }
  const sim = (a, b) => (!a || !b) ? 0 : 1 - lev(a, b) / Math.max(a.length, b.length);
  return {norm, tokens, parseNumber, parseDuration, parseClock, isNumber, sim};
})();

const Parser = (() => {
  const fillers = new Set(['iltimos','menga','mening','ilova','ilovani','ilovasini','dastur','dasturni','dasturini','qil','qilib','qiling','ber','bering','berchi','chi','ni','ham','hozir','tez','yordamchi']);
  function stripSuffix(s) {
    for (const suf of ['larini','lardan','ini','ni','ga','ka','qa','da','dan']) if (s.length > suf.length + 2 && s.endsWith(suf)) return s.slice(0, -suf.length);
    return s;
  }
  function dativeIndex(t, kw) {
    const end = kw < 0 ? t.length : kw;
    for (let i = end - 1; i >= 0; i--) { const s = t[i]; if (s.length > 3 && /(ga|ka|qa)$/.test(s)) return i; }
    return -1;
  }
  function dativeName(t, kw) {
    const di = dativeIndex(t, kw); if (di < 0) return '';
    const words = [];
    for (let i = di - 1; i >= 0 && di - i <= 2 && !fillers.has(t[i]) && !Uz.isNumber(t[i]); i--) words.unshift(t[i]);
    words.push(t[di].slice(0, -2));
    return words.join(' ').trim();
  }
  function parse(raw, now = new Date()) {
    const toks = Uz.tokens(raw).filter(x => x.n !== 'yordamchi');
    const t = toks.map(x => x.n);
    if (!t.length) return {a: 'unknown'};
    const has = (...st) => t.some(tok => st.some(s => tok.startsWith(s)));
    const idx = (...st) => t.findIndex(tok => st.some(s => tok.startsWith(s)));
    const off = has('ochir', 'ochr', 'uchir', 'vikl', 'otkl');
    const on = has('yoq', 'yond', 'vkl');
    const openIdx = t.findIndex(x => (x.startsWith('och') && !x.startsWith('ochir') && !x.startsWith('ochr')) || x === 'kir' || x.startsWith('zapus'));

    if (t.length <= 3 && has('toxta', 'bekor', 'kerakmas')) return {a: 'stop'};

    if (has('sms', 'smsk', 'eseme') || (has('xabar') && has('yoz', 'jonat', 'yubor'))) {
      const kw = idx('sms', 'smsk', 'eseme', 'xabar');
      const who = dativeName(t, kw);
      let text = '';
      const deb = t.indexOf('deb');
      if (deb > 0) { const from = Math.min(dativeIndex(t, kw) + 1, deb); text = toks.slice(from, deb).map(x => x.raw).join(' '); }
      else { const v = t.findIndex(x => /^(yoz|jonat|yubor)/.test(x)); if (v >= 0) text = toks.slice(v + 1).map(x => x.raw).join(' '); }
      if (who) return {a: 'sms', who, text: text.replace(/^[\s,."«»]+|[\s,."«»]+$/g, '')};
    }
    if (has('qongiroq', 'qongirok', 'zvon', 'dzvon') || (has('telefon') && has('qil'))) {
      const kw = idx('qongiroq', 'qongirok', 'zvon', 'dzvon', 'telefon');
      let who = dativeName(t, kw);
      if (!who) { const d = t.filter(x => /^\d+$/.test(x)).join(''); if (d.length >= 3) who = d; }
      if (who) return {a: 'call', who};
    }
    if (has('budilnik', 'budelnik', 'uygot', 'uygat', 'signal')) {
      const c = Uz.parseClock(t, now);
      return c ? {a: 'alarm', h: c.h, m: c.m} : {a: 'unknown'};
    }
    if (has('taymer', 'taimer', 'taymr')) { const s = Uz.parseDuration(t); if (s > 0) return {a: 'timer', sec: s}; }
    if (has('fonar', 'fanar', 'chiroq', 'fleshka', 'vspishk')) return {a: 'torch', on: !off};
    if (has('ovozsiz', 'jimrejim', 'bezzvuk') || (has('jim') && has('rejim'))) return {a: 'ringer', mode: 'silent'};
    if (has('tebran', 'vibr')) return {a: 'ringer', mode: 'vibrate'};
    if ((has('ovozli', 'oddiy', 'normal') && has('rejim')) || (has('ovoz') && on && !has('baland', 'past'))) return {a: 'ringer', mode: 'normal'};
    if (has('ovoz', 'gromk', 'tovush') && has('baland', 'kotar', 'kuchay', 'oshir', 'past', 'pasay', 'kamay')) return {a: 'volume'};
    if (has('yorqin', 'yorug', 'yarkost')) {
      if (has('avto')) return {a: 'brightness', auto: true};
      for (let i = 0; i < t.length; i++) { const n = Uz.parseNumber(t, i); if (n) return {a: 'brightness', percent: Math.max(0, Math.min(100, n[0]))}; }
      if (has('past', 'pasay', 'kamay')) return {a: 'brightness', percent: 25};
      return {a: 'brightness', percent: 100};
    }
    if (has('wifi', 'vayfay', 'vaifai', 'vayfai', 'wayfay') || (has('vay', 'wi') && has('fay', 'fi', 'fai'))) return {a: 'wifi', on: !off};
    if (has('bluetooth', 'blutuz', 'blyutuz', 'blutus', 'blyutus')) return {a: 'bt', on: !off};
    if (has('internet', 'mobilinternet')) return {a: 'data'};
    if (has('qulfla', 'qulf', 'blokla')) return {a: 'lock'};
    if (has('skrinshot', 'skrin', 'screenshot')) return {a: 'screenshot'};
    if (has('soat', 'vaqt') && has('necha', 'qancha')) return {a: 'time'};
    if (has('sana') || (has('bugun') && has('nechanchi', 'qaysi'))) return {a: 'date'};
    if (has('batare', 'zaryad', 'quvvat')) return {a: 'battery'};
    if (openIdx >= 0) {
      const name = t.filter((s, i) => i !== openIdx && !fillers.has(s) && !s.startsWith('och')).map(stripSuffix).filter(s => s && !fillers.has(s)).join(' ');
      if (name) return {a: 'open_app', name};
    }
    return {a: 'unknown'};
  }
  return {parse};
})();

if (typeof module !== 'undefined') module.exports = {Uz, Parser};
