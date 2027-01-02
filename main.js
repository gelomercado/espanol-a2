'use strict';
/* Español A2. One file, no build step.
   Full days live in days/, short lessons in lessons/. Both are plain JSON, see CLAUDE.md. */
const CACHE = 'dele-a2'; // sw.js uses the same name
const $ = id => document.getElementById(id);
const app = $('app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
const SKILLS = { reading: 'Reading', writing: 'Writing', listening: 'Listening', speaking: 'Speaking' };
const PASS = 0.6;

let config, plan, curriculum, openedOn;

/* ---------- saved progress (stays on this phone) ----------
   done, scores, texts: the short lessons (the first version of the app used only these).
   days[n]: a = answers, o = "mine was right too", c = checked tasks, s = finished steps,
            t = texts, p = ticked points, m = self-marks 0-3, done = date finished
   mine = words added from the dictionary, looked = last words looked up */
const KEY = 'dele-a2-progress';
const VERSION = 9; // the same number as "version" in config.json: see newVersion()
let state = { done: {}, scores: {}, texts: {}, theme: 'dark', days: {}, srs: {}, miss: {}, active: {}, best: {}, mine: {}, looked: [], name: '', city: '', slow: false };
try { state = Object.assign(state, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* start fresh */ }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { toast('Could not save on this phone.'); }
}
function studied() { state.active[dubaiDate()] = 1; save(); }
const record = n => (state.days[n] = Object.assign({ a: {}, o: {}, c: {}, s: {}, t: {}, p: {}, m: {} }, state.days[n]));
const peek = n => state.days[n] || { a: {}, o: {}, c: {}, s: {}, t: {}, p: {}, m: {} };

/* ---------- dates: everything uses Dubai time (UTC+4, no clock changes) ---------- */
const dubaiDate = (t = Date.now()) => new Date(t + 4 * 3600e3).toISOString().slice(0, 10);
const dubaiHour = () => new Date(Date.now() + 4 * 3600e3).getUTCHours();
const dayDiff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const addDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const niceDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const studyDates = () => new Set([...Object.keys(state.active), ...Object.values(state.done), ...Object.values(state.days).map(d => d.done).filter(Boolean)]);
function streak() {
  const dates = studyDates();
  let d = dubaiDate(), n = 0;
  if (!dates.has(d)) d = addDays(d, -1);
  while (dates.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

/* ---------- loading ---------- */
async function getText(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return r.text();
}
const getJson = async url => JSON.parse(await getText(url));
const pad = n => String(n).padStart(3, '0');
const lessonUrl = n => `lessons/day-${pad(n)}.json`;
const dayUrl = n => `days/day-${pad(n)}.json`;
const lessons = new Map(), days = new Map();
async function getLesson(n) {
  if (!lessons.has(n)) lessons.set(n, await getJson(lessonUrl(n)));
  return lessons.get(n);
}
// {name} and {city} in a day are filled in from this phone, so no personal details are published.
const personal = s => {
  const put = v => JSON.stringify(v).slice(1, -1);
  return s.replace(/\{name\}/g, () => put(state.name || 'Alex')).replace(/\{city\}/g, () => put(state.city || 'Dubái'));
};
async function getDay(n) {
  if (!days.has(n)) {
    const d = JSON.parse(personal(await getText(dayUrl(n))));
    eachBlock(d, b => (b.items || []).forEach(it => { if (b.box) it.options = b.box; if (it.tiles) shuffle(it.tiles); }));
    days.set(n, d);
  }
  return days.get(n);
}

/* ---------- Spanish voice ---------- */
const synth = window.speechSynthesis;
let voices = [], speaking = [], playing = null;
function loadVoices() {
  if (synth) voices = synth.getVoices().filter(v => v.lang.replace('_', '-').toLowerCase() === 'es-es');
}
loadVoices();
if (synth && 'onvoiceschanged' in synth) synth.onvoiceschanged = loadVoices;
function voiceFor(who) {
  const female = /m[oó]nica|marisol|elvira|helena|laura|luc[ií]a|female/i, male = /jorge|pablo|[aá]lvaro|\bmale/i;
  const want = who === 'M' ? male : female;
  return voices.find(v => want.test(v.name)) || voices[0];
}
function hush() {
  if (synth) synth.cancel();
  if (playing) playing.classList.remove('on');
  playing = null; speaking = [];
}
// Plays lines. Tapping the same button again stops. Returns true if playback started.
function say(lines, rate, btn) {
  if (!synth) { toast('This browser has no built-in voice.'); return false; }
  const same = btn && btn === playing;
  hush();
  if (same) return false;
  loadVoices();
  // Keep references: iOS Safari can drop utterances that are garbage collected.
  const batch = speaking = lines.map(l => {
    const u = new SpeechSynthesisUtterance(l.text.replace(/ [/·] /g, ', ').replace(/…/g, '')); // do not read "/" aloud
    const v = voiceFor(l.who);
    u.lang = 'es-ES'; u.rate = rate;
    if (v) u.voice = v;
    if (l.who === 'M' && (!v || v === voiceFor('F'))) u.pitch = 0.7;
    return u;
  });
  if (btn) { playing = btn; btn.classList.add('on'); }
  const end = () => { if (speaking === batch) hush(); };
  batch[batch.length - 1].onend = end;
  batch.forEach(u => { u.onerror = end; synth.speak(u); });
  if (synth.getVoices().length && !voices.length) toast('No Spain Spanish voice found. Add "Spanish (Spain)" in iPhone Settings > Accessibility, in the spoken voices section.');
  return true;
}
const rate = () => (state.slow ? 0.65 : 0.85);

let toastTimer;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 5000);
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* ---------- small formatter for lesson text: bold, italic, strike, lists, tables ---------- */
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/~~(.+?)~~/g, '<s>$1</s>');
const tableHtml = (head, rows) => `<div class="scroll"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
function md(s) {
  return s.trim().split(/\n\s*\n/).map(p => {
    const lines = p.split('\n');
    if (lines[0][0] === '|') {
      const cells = l => l.trim().slice(1, -1).split('|').map(c => inline(c.trim()));
      return tableHtml(cells(lines[0]), lines.slice(2).map(cells));
    }
    const list = /^(- |\d+\. )/;
    if (lines.every(l => list.test(l))) {
      const tag = lines[0][0] === '-' ? 'ul' : 'ol';
      return `<${tag}>${lines.map(l => `<li>${inline(l.replace(list, ''))}</li>`).join('')}</${tag}>`;
    }
    const only = p.match(/^\*\*([^*]+)\*\*$/);
    return only ? `<h3>${esc(only[1])}</h3>` : `<p>${lines.map(inline).join('<br>')}</p>`;
  }).join('');
}

/* ---------- icons ---------- */
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = {
  today: svg('<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>'),
  days: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
  words: svg('<rect x="3" y="7" width="13" height="13" rx="2"/><path d="M8 7V4h13v13h-5"/>'),
  dictionary: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>'),
  progress: svg('<path d="M5 20v-7M12 20V4M19 20v-11"/>'),
  sound: svg('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a9 9 0 010 12"/>'),
  tick: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
};
const sayBtn = (text, label) => `<button type="button" class="say" data-do="say" data-x="${esc(text)}" aria-label="Hear ${esc(label || text)}">${ICON.sound}</button>`;

/* ---------- typed answers ---------- */
const plain = s => s.toLowerCase().replace(/[¿?¡!.,;:«»"“”()]/g, ' ').replace(/\s+/g, ' ').trim();
const bare = s => plain(s).normalize('NFD').replace(/([aeiou])[\u0301\u0308]/g, '$1').normalize('NFC'); // drops á and ü marks, keeps ñ
const exact = s => { const t = s.trim().replace(/\s+/g, ' ').replace(/[.]$/, '').normalize('NFC'); return t.charAt(0).toLowerCase() + t.slice(1); };
// 'yes', 'accent' (right word, wrong accent) or 'no'
function typed(item, value) {
  const v = value.normalize('NFC');
  if (item.strict) return item.accept.some(a => exact(a) === exact(v)) ? 'yes' : 'no';
  if (item.accept.some(a => plain(a) === plain(v))) return 'yes';
  return item.accept.some(a => bare(a) === bare(v)) ? 'accent' : 'no';
}
const isRight = (item, rec, key) => {
  const v = rec.a[key];
  if (v === undefined) return false;
  return item.options ? v === item.answer : !!rec.o[key] || typed(item, v) !== 'no';
};

/* ---------- words to tap ----------
   The answer is kept as text, so it is compared like a typed one. */
const drafts = new Map(); // answers being built, by question
function laid(item, v) { // which tiles make up the text v
  const on = [];
  for (let rest = v || ''; rest;) {
    const fit = item.tiles.map((t, i) => [t, i]).filter(([t, i]) => !on.includes(i) && (rest + ' ').startsWith(t + ' ')).sort((a, b) => b[0].length - a[0].length)[0];
    if (!fit) break;
    on.push(fit[1]); rest = rest.slice(fit[0].length + 1);
  }
  return on;
}
const upper = s => s.charAt(0).toUpperCase() + s.slice(1);
const tilesHtml = (item, v) => {
  const on = laid(item, v), tile = (i, act, off) => `<button type="button" lang="es" data-do="${act}" data-x="${i}" ${off ? 'disabled' : ''}>${esc(item.tiles[i])}</button>`;
  return `<div class="built" role="group" aria-label="Your answer">${on.map(i => tile(i, 'untile')).join('') || '<span class="soft">Tap the words in order</span>'}</div>
    <div class="tiles" role="group" aria-label="Words to use">${item.tiles.map((_, i) => tile(i, 'tile', on.includes(i))).join('')}</div>`;
};

/* ---------- one question ----------
   rec holds the answers. shown = the result is visible. exam = choose now, check later. */
const ACCENTS = `<div class="keys" aria-label="Spanish letters">${[...'áéíóúüñ¿¡'].map(c => `<button type="button" data-do="key" data-x="${c}">${c}</button>`).join('')}</div>`;
function itemHtml(item, key, rec, shown, exam) {
  const v = rec.a[key], right = shown && isRight(item, rec, key);
  let h = `<div class="q" data-k="${key}" tabindex="-1">`;
  if (item.text) h += passage(item.text);
  h += `<p class="ask">${inline(item.q)}</p>`;
  if (item.say) h += `<button type="button" data-do="say" data-x="${esc(item.say)}" class="wide">${ICON.sound} Listen</button>`;
  if (item.options) {
    h += item.options.map((o, i) => {
      const cls = shown ? (i === item.answer ? ' right' : i === v ? ' wrong' : '') : i === v ? ' chosen' : '';
      const pic = item.pics && item.pics[i] ? `<span class="pic" aria-hidden="true">${item.pics[i]}</span>` : '';
      return `<button type="button" class="opt${cls}${item.pics ? ' card-opt' : ''}" data-do="pick" data-x="${i}" ${shown ? 'disabled' : ''} ${exam ? `aria-pressed="${i === v}"` : ''}><span class="abc">${item.options.length > 2 ? 'abc'[i] || 'defghijk'[i - 3] : ''}</span>${pic}<span>${esc(o)}</span></button>`;
    }).join('');
  } else if (item.tiles && !shown) {
    h += tilesHtml(item, exam ? v : drafts.get(item)) + (exam ? '' : '<button type="button" class="primary wide" data-do="built">Check</button>');
  } else if (!shown && exam) {
    h += `<div class="typed"><div class="line"><input type="text" lang="es" aria-label="Your answer" data-do="answer" value="${esc(v || '')}" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false"></div>${ACCENTS}</div>`;
  } else if (!shown) {
    h += `<form class="typed" data-do="type"><div class="line"><input type="text" lang="es" aria-label="Your answer" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="done"><button class="primary">Check</button></div>${ACCENTS}</form>`;
  } else h += `<p class="given ${right ? 'yes' : 'no'}" lang="es">${esc(item.tiles ? upper(v || '(blank)') : v || '(blank)')}</p>`;
  if (shown) {
    const near = right && item.accept && !rec.o[key] && typed(item, v) === 'accent';
    const good = item.accept && (item.accept.find(a => bare(a) === bare(v || '')) || item.accept[0]);
    h += `<div class="why ${right ? 'good' : 'bad'}"><b>${right ? (near ? '¡Casi perfecto! Watch the accent: ' + esc(good) : '¡Correcto!') : v === undefined ? 'Left blank.' : 'Not quite.'}</b>
      ${!right && item.accept ? `<span lang="es"> Answer: <b>${esc(good)}</b></span>` : ''}<p>${inline(item.why)}</p>
      ${!right && item.loose && v ? '<button type="button" data-do="mine">My answer means the same: count it</button>' : ''}</div>`;
  }
  return h + '</div>';
}
const passage = t => `<div class="text" lang="es">${t.title ? `<b class="title">${esc(t.title)}</b>` : ''}${esc(t.text)}
  ${t.text.includes('____') ? '' : `<button type="button" class="mini" data-do="say" data-x="${esc(t.text)}">${ICON.sound} Hear it</button>`}</div>${gloss(t.gloss)}`;
const gloss = g => (g ? `<p class="gloss">${inline(g)}</p>` : '');

/* ---------- blocks of a day ---------- */
const head = b => (b.title ? `<h3 class="big">${inline(b.title)}</h3>` : '');
const intro = b => `${b.exam ? '<p class="tag">Exam task</p>' : ''}${head(b)}${b.instructions ? `<p lang="es" class="instr">${esc(b.instructions)}</p>` : ''}${b.instructionsEn ? `<p class="soft small">${esc(b.instructionsEn)}</p>` : ''}${b.note ? `<p class="soft small">${esc(b.note)}</p>` : ''}`;
const pairRow = ([es, en]) => `<div class="word"><div><div class="es" lang="es">${esc(es)}</div><div class="soft">${esc(en)}</div></div>${sayBtn(es.replace(/[()]/g, ''))}</div>`;
const reveal = (label, html) => `<details class="reveal"><summary>${label}</summary><div>${html}</div></details>`;
const bankHtml = b => (b.bank ? reveal('Useful phrases', b.bank.map(pairRow).join('')) : '');
const work = (b, k, rec) => (b.items ? (b.box ? boxHtml(b, k, rec) : items(b, k, rec)) + checkRow(b, k, rec) : '');
const ready = (b, k, rec) => !b.items || blockScore(b, k, rec).seen === b.items.length; // the model text gives answers away
const oldText = t => (t ? reveal('The text you wrote before', `<p class="pre" lang="es">${esc(t)}</p>`) : '');
let aim = ''; // the gap that the next word goes to
function boxHtml(b, k, rec) { // a text with gaps and a box of words
  const parts = b.gaps.split('____'), put = b.items.map((_, i) => rec.a[`${k}.${i}`]), shown = !!rec.c[k];
  const now = put[+aim.split('.')[2]] === undefined && aim.startsWith(k + '.') ? +aim.split('.')[2] : put.indexOf(undefined);
  const word = (i, w) => (/(^|[.!?¿¡\n]|\n\S+:)\s*$/.test(parts.slice(0, i + 1).join('x')) ? upper(b.box[w]) : b.box[w]);
  const gap = (it, i) => {
    const v = put[i], own = v === undefined ? '' : esc(word(i, v)), good = `<b class="yes">${esc(word(i, it.answer))}</b>`;
    return shown ? (v === it.answer || !own ? good : `<s class="no">${own}</s> ${good}`)
      : `<button type="button" class="gap${own ? ' full' : i === now ? ' now' : ''}" data-do="gap" data-x="${i}" aria-label="Gap ${i + 1}: ${own || 'empty'}">${own || i + 1}</button>`;
  };
  return `<div class="text${shown ? '' : ' gaps'}" lang="es">${parts.map((p, i) => esc(p) + (b.items[i] ? gap(b.items[i], i) : '')).join('')}</div>` + (shown
    ? `<ol class="whys">${b.items.map((it, i) => `<li class="${put[i] === it.answer ? 'good' : 'bad'}"><b lang="es">${esc(word(i, it.answer))}</b>${/[.!?]$/.test(b.box[it.answer]) ? '' : ':'} ${inline(it.why)}</li>`).join('')}</ol>`
    : `<div class="tiles" role="group" aria-label="Words to use">${b.box.map((w, i) => `<button type="button" lang="es" data-do="fill" data-x="${i}" ${put.includes(i) ? 'disabled' : ''}>${esc(w)}</button>`).join('')}</div>
      <p class="soft small">Tap a word to put it in the next gap. Tap a gap to choose it or to empty it.</p>`);
}

const BLOCK = {
  text: b => head(b) + md(b.md),
  tip: b => `<div class="tip"><p class="tag">Exam tip</p>${md(b.md)}</div>`,
  words: b => (b.compact
    ? reveal(esc(b.title), b.items.map(w => pairRow([w.es, w.en])).join(''))
    : head(b) + b.items.map(w => `<div class="word"><div><div class="es" lang="es">${esc(w.es)}</div><div>${esc(w.en)}</div>
      ${w.note ? `<div class="small soft">${inline(w.note)}</div>` : ''}${w.tl ? `<div class="tl">🇵🇭 ${esc(w.tl)}</div>` : ''}</div>${sayBtn(w.say || w.es, w.es)}</div>`).join('')),
  grid: b => head(b) + `<div class="grid${b.items.length < 27 ? ' wide' : ''}">${b.items.map(([k, w]) => `<button type="button" data-do="say" data-x="${esc(w)}"><b>${esc(k)}</b><span lang="es">${esc(w)}</span></button>`).join('')}</div>`,
  table: b => head(b) + tableHtml(b.head.map(esc), b.rows.map(r => r.map((c, i) => (i === b.say ? `<button type="button" class="hear" lang="es" data-do="say" data-x="${esc(c)}">${ICON.sound}<span>${esc(c)}</span></button>` : esc(c))))),
  examples: b => `<h3>${esc(b.title || 'Examples')}</h3>` + b.items.map(pairRow).join(''),
  repeat: b => `<h3 class="big">Listen and repeat</h3><p class="soft small">Play each line, then say it aloud three times.</p>` + b.items.map(x => `<div class="word"><div><div class="es" lang="es">${esc(x.es)}</div>${x.tip ? `<div class="small soft">${esc(x.tip)}</div>` : ''}</div>
      <button type="button" class="say slow" data-do="slow" data-x="${esc(x.es)}" aria-label="Hear slowly: ${esc(x.es)}">slow</button>${sayBtn(x.es)}</div>`).join(''),
  dialogue: (b, k) => head(b) + `<button type="button" class="wide" data-do="lines" data-k="${k}">${ICON.sound} Hear the conversation</button><div class="chat">` +
    b.lines.map(l => `<div class="bubble${l.who === 'M' ? ' m' : ''}">${l.name ? `<b>${esc(l.name)}</b>` : ''}<span lang="es">${esc(l.text)}</span></div>`).join('') + `</div>${gloss(b.gloss)}`,
  quiz: (b, k, rec) => intro(b) + (b.texts || []).map(passage).join('') + work(b, k, rec),
  listen: (b, k, rec) => {
    const paired = b.tracks.length === b.items.length && b.tracks.length > 1, shown = !!rec.c[k];
    const track = (t, i) => {
      const n = plays[k + i] || 0;
      return `<div class="track"><b>${esc(t.label)}</b><div class="row"><button type="button" class="primary" data-do="play" data-x="${i}">▶ <span>${n < 2 ? `Listen (${n + 1} of 2)` : 'Listen again'}</span></button><button type="button" data-do="play" data-x="${i},slow">Slow</button></div>
      ${shown || !synth ? reveal('Transcript', `<div lang="es">${t.lines.map(l => `<p>—${esc(l.text)}</p>`).join('')}</div>${gloss(t.gloss)}`) : ''}</div>`;
    };
    return intro(b) + (paired ? b.items.map((it, i) => track(b.tracks[i], i) + itemHtml(it, `${k}.${i}`, rec, shown, true)).join('')
      : b.tracks.map(track).join('') + items(b, k, rec)) + checkRow(b, k, rec);
  },
  write: (b, k, rec) => {
    const texts = b.models.map(m => `<p class="tag">${plural(wordCount(m.text), 'word')}</p>${passage({ text: m.text, gloss: m.note })}`).join('') +
      (b.mistakes ? '<h3>Common mistakes</h3>' + b.mistakes.map(m => `<p><s class="no">${esc(m[0])}</s><br><span class="yes">${esc(m[1])}</span><br><span class="small soft">${esc(m[2])}</span></p>`).join('') : '');
    return `${intro(b)}${b.source ? passage(b.source) : ''}${b.points ? `<p><b>The text must cover every point</b>${b.words ? ` in ${b.words[0]}–${b.words[1]} words` : ''}</p><ul>${b.points.map(p => `<li>${inline(p)}</li>`).join('')}</ul>` : ''}${bankHtml(b)}${(b.texts || []).map(passage).join('')}${work(b, k, rec)}
      ${!b.items ? reveal('Read a model text', texts) : ready(b, k, rec) ? '<h3>Read the complete text aloud</h3>' + texts : ''}${oldText(rec.t[k])}`;
  },
  speak: (b, k, rec) => {
    const all = b.options || [b], n = i => (b.options ? ` · Opción ${i + 1}` : '');
    const models = all.map((o, i) => (!o.model ? '' : (b.items && !b.options ? (l, h) => `<h3>${l}</h3>${h}` : reveal)('Read the model answer aloud' + n(i), passage({ text: o.model, gloss: o.gloss }))) +
      (o.cards ? reveal('Note card: say what you remember' + n(i), `<ol>${o.cards.map(c => `<li lang="es">${esc(c)}</li>`).join('')}</ol>`) : '')).join('');
    return `${intro(b)}${b.image ? `<img class="photo" src="${esc(b.image.src)}" alt="${esc(b.image.alt)}">` : ''}
      ${all.map(o => (b.options ? `<h3>${inline(o.title)}</h3>` : '') + (o.points ? `<ul>${o.points.map(p => `<li>${inline(p)}</li>`).join('')}</ul>` : '')).join('')}${bankHtml(b)}
      ${b.examiner ? `<h3>${b.exam === 'S3' ? 'The role play: hear each line, then answer' : 'The questions'}</h3>` + b.examiner.map(pairRow).join('') : ''}
      ${b.options ? models + (b.items ? "<h3>Now answer the examiner's questions</h3>" : '') : ''}${work(b, k, rec)}${!b.options && ready(b, k, rec) ? models : ''}`;
  },
};
const plays = {}; // how often each recording was played since the app opened
const isExam = b => !!b.exam || !!b.test || !!b.box || b.type === 'listen'; // answers are shown only after the whole block
const items = (b, k, rec) => b.items.map((it, i) => itemHtml(it, `${k}.${i}`, rec, isExam(b) ? !!rec.c[k] : rec.a[`${k}.${i}`] !== undefined, isExam(b))).join('');
function blockScore(b, k, rec) {
  if (!b.items || !['quiz', 'listen', 'write', 'speak'].includes(b.type)) return null;
  const ks = b.items.map((_, i) => `${k}.${i}`), seen = isExam(b) ? (rec.c[k] ? ks.length : 0) : ks.filter(x => rec.a[x] !== undefined).length;
  return { total: ks.length, seen, got: seen ? ks.filter((x, i) => isRight(b.items[i], rec, x)).length : 0 };
}
function checkRow(b, k, rec) {
  const s = blockScore(b, k, rec);
  if (isExam(b) && !rec.c[k]) return '<button type="button" class="primary wide" data-do="check">Check my answers</button>';
  if (s.seen < s.total) return '';
  return `<div class="result"><b>${s.got} / ${s.total}</b> ${s.got === s.total ? '¡Perfecto!' : s.got / s.total >= PASS ? '¡Muy bien!' : 'Read the explanations, then try again.'}
    <button type="button" data-do="again">Try again</button></div>${b.lesson ? `<div class="tip"><p class="tag">${b.test ? 'What your score means' : 'Exam lesson'}</p>${md(b.lesson)}</div>` : ''}`;
}
const wordCount = s => ((s || '').replace(/\d[\d ]*\d/g, '0').match(/[\p{L}\p{N}@][^\s]*/gu) || []).length;

/* ---------- day helpers ---------- */
const eachBlock = (day, fn) => day.sections.forEach(s => s.blocks.forEach((b, i) => fn(b, `${s.id}.${i}`, s)));
function dayScore(day) {
  const rec = peek(day.day), t = { got: 0, seen: 0, total: 0, parts: [] };
  eachBlock(day, (b, k, s) => {
    const x = blockScore(b, k, rec); if (!x) return;
    t.got += x.got; t.seen += x.seen; t.total += x.total;
    const name = b.exam ? b.title : s.title.split(':')[0], last = t.parts[t.parts.length - 1];
    if (last && last.name === name) { last.got += x.got; last.seen += x.seen; last.total += x.total; } else t.parts.push(Object.assign({ name }, x));
  });
  return t;
}
const nextDay = () => { let n = 1; while (n <= plan.days.length && peek(n).done) n++; return n; };
const stepsDone = day => day.sections.filter(s => peek(day.day).s[s.id]).length;

/* ---------- screens ---------- */
const go = h => { if (location.hash === '#/' + h) render(); else location.hash = '#/' + h; };
const link = (h, html, cls) => `<a href="#/${h}" class="${cls || ''}">${html}</a>`;
let renderId = 0, here = [], day, sectionNow, session;

async function render() {
  const id = ++renderId;
  hush();
  closeSheet();
  const from = here[0]; if (from === 'dictionary') browse.y = scrollY;
  here = location.hash.slice(2).split('/').filter(Boolean).map(decodeURIComponent);
  const [a, b, c] = here;
  session = null;
  let html;
  try {
    html = await (a === 'days' ? daysPage() : a === 'day' && c === 'finish' ? finishPage(+b) : a === 'day' && c ? stepPage(+b, c) : a === 'day' ? dayPage(+b)
      : a === 'words' && b ? practicePage(b, c) : a === 'words' ? wordsPage() : a === 'dictionary' ? dictPage() : a === 'word' ? wordPage(b) : a === 'progress' ? progressPage() : a === 'short' ? shortPage(+b) : homePage());
  } catch (e) {
    console.error(e);
    html = '<div class="notice"><p>This page is not saved on your phone yet. Connect to the internet once and try again.</p><button type="button" class="primary" data-do="retry">Try again</button></div>';
  }
  if (id !== renderId) return;
  app.innerHTML = `<div class="screen">${html}</div>`;
  const tab = a === 'days' || a === 'day' || a === 'short' ? 'days' : a === 'word' || a === 'dictionary' ? 'dictionary' : a === 'words' || a === 'progress' ? a : 'today';
  $('bar').innerHTML = [['today', 'Today', ''], ['days', 'Days', 'days'], ['words', 'Words', 'words'], ['dictionary', 'Dictionary', 'dictionary'], ['progress', 'Progress', 'progress']]
    .map(([t, name, h]) => `<a href="#/${h}" ${t === tab ? 'aria-current="page"' : ''}>${ICON[t]}<span>${name}</span></a>`).join('');
  scrollTo(0, a === 'dictionary' && from === 'word' ? browse.y : 0); // back from a word: same place in the list
  if (session) drawSession();
  const open = app.querySelector('.scroll-here'); if (open) open.scrollIntoView({ block: 'center' });
}

const ring = (part, label) => `<div class="ring" style="--p:${Math.round(part * 100)}" role="img" aria-label="${esc(label)}"><span>${Math.round(part * 100)}%</span></div>`;

async function homePage() {
  openedOn = dubaiDate();
  const n = nextDay(), left = dayDiff(openedOn, config.examDate), s = streak(), h = dubaiHour();
  const hi = h < 5 || h >= 20 ? '¡Buenas noches' : h < 14 ? '¡Buenos días' : '¡Buenas tardes';
  let main;
  if (left === 0) main = `<section class="hero"><h2>¡Mucha suerte!</h2><p>Today is your exam day. Take your passport or the ID you registered with, your registration receipt, the exam notice from your centre, a pen, a number 2 pencil, an eraser and a sharpener, and arrive at least 15 minutes early.</p></section>`;
  else if (n > plan.days.length) main = '<section class="hero"><h2>¡Enhorabuena!</h2><p>You finished all 105 days. Keep your words and mistakes fresh until the exam.</p></section>';
  else if (n <= config.daysReady) {
    const d = await getDay(n), done = stepsDone(d), next = d.sections.find(x => !peek(n).s[x.id]);
    main = `<section class="hero"><div class="split"><div><p class="tag">Día ${n} of ${plan.days.length}</p><h2>${esc(d.topicEn)}</h2><p class="soft" lang="es">${esc(d.topic)}</p></div>${done ? ring(done / d.sections.length, `${done} of ${d.sections.length} steps done`) : ''}</div>
      ${link(`day/${n}${done ? '/' + (next ? next.id : 'finish') : ''}`, done ? (next ? `Continue: ${esc(next.title.split(':')[0])}` : 'See your results') : `Start Día ${n}`, 'btn primary')}
      <p class="soft small">About ${hours(d.minutes)} in ${d.sections.length} steps. Stop any time, your place is saved.</p></section>`;
  } else main = `<section class="hero"><p class="tag">You're up to date</p><h2>Next: ${esc(plan.days[n - 1].topic)}</h2><p>Día ${n} is not in the app yet. New days arrive by themselves: open the app with internet to get them. Keep your words fresh until then.</p></section>`;
  const words = await pool(), due = words.filter(isDue).length, miss = Object.keys(state.miss).length;
  const practice = words.length || miss ? `<section class="panel"><h2>Quick practice</h2>
    ${words.length ? link('words/cards', `<span><b>Word cards</b><small>${due ? plural(due, 'word') + ' to review today' : 'All reviewed for today'}</small></span>`, 'tile') : ''}
    ${words.length ? link('words/match', '<span><b>Match the pairs</b><small>Six pairs against the clock</small></span>', 'tile') : ''}
    ${miss ? link('words/fix', `<span><b>Fix my mistakes</b><small>${plural(miss, 'question')} to get right</small></span>`, 'tile') : ''}</section>` : '';
  const dates = studyDates(), week = Array.from({ length: 7 }, (_, i) => addDays(openedOn, i - 6));
  const todo = plan.days.filter(d => !peek(d.day).done).length, behind = todo - left, // days can be finished out of order
     reg = dayDiff(openedOn, config.registrationCloses);
  return `<div class="split"><h1>${hi}${state.name ? ', ' + esc(state.name) : ''}!</h1><button type="button" class="round" data-do="theme" aria-label="Switch light or dark mode">◐</button></div>
    ${state.name || state.skipName ? '' : `<form class="panel" data-do="who"><h2>What's your name?</h2><p class="soft small">The app uses it in emails and model answers. It is saved only on this phone.</p>
      <label>First name<input name="name" type="text" autocomplete="given-name" required></label><label>City where you live<input name="city" type="text" placeholder="Dubái" autocomplete="off"></label><div class="row"><button class="primary">Save</button><button type="button" data-do="skipName">Not now</button></div></form>`}
    ${main}
    <section class="panel"><div class="split"><h2>${s ? plural(s, 'day') + ' in a row' : 'Start your streak today'}</h2></div><div class="week">${week.map(d => `<div class="${dates.has(d) ? 'hit' : ''}${d === openedOn ? ' now' : ''}"><span>${'SMTWTFS'[new Date(d).getUTCDay()]}</span><i>${dates.has(d) ? ICON.tick : ''}</i></div>`).join('')}</div></section>
    ${practice}
    ${left > 0 ? `<section class="panel"><h2>${plural(left, 'day')} to the exam</h2><p class="soft">DELE A2, ${niceDate(config.examDate)}. ${reg >= 0 ? `Registration closes on ${niceDate(config.registrationCloses)}, in ${plural(reg, 'day')}.` : ''}</p>
      ${n > 1 && n <= plan.days.length && behind > 0 ? `<p class="soft">You have ${plural(todo, 'plan day')} left, so you need ${behind === 1 ? 'one extra day' : behind + ' extra days'} of study to finish in time. A Friday is a good moment for two.</p>` : ''}</section>` : ''}`;
}
const hours = m => (m < 90 ? `${m} minutes` : `${(Math.round(m / 15) / 4).toString().replace('.25', '¼').replace('.5', '½').replace('.75', '¾')} hours`);

function daysPage() {
  const n = nextDay(), now = Math.min(Math.ceil(n / 7), 15);
  return `<h1>Days</h1><p class="soft">105 days, from zero to the exam.</p>` + plan.weeks.map((w, i) => {
    const list = plan.days.slice(i * 7, i * 7 + 7), done = list.filter(d => peek(d.day).done).length;
    return `<details class="card"${i + 1 === now ? ' open' : ''}><summary><span><h2>${esc(w)}</h2><span class="soft small">Week ${i + 1}${done ? ` · ${done} of 7 done` : ''}</span></span></summary><div class="body">${list.map(d => {
      const ready = d.day <= config.daysReady, p = peek(d.day), inner = `<span class="num${p.done ? ' ok' : ''}">${p.done ? ICON.tick : d.day}</span><span><b>${esc(d.topic)}</b><small>${esc(d.focus || '')}${d.type === 'long' ? (d.focus ? ' · ' : '') + 'long day' : ''}</small></span>`;
      return ready ? link(`day/${d.day}`, inner, 'dayrow' + (d.day === n ? ' next' : '')) : `<div class="dayrow off">${inner}<small>soon</small></div>`;
    }).join('')}</div></details>`;
  }).join('') + `<details class="card"><summary><span><h2>Short lessons</h2><span class="soft small">${config.lessonsReady} extra lessons of 10–20 minutes</span></span></summary><div class="body"><p class="soft small">These are the app's first lessons, with your saved scores. Their topics overlap with the full days, so use them as extra practice.</p>${curriculum.days.slice(0, config.lessonsReady).map(d => {
    const sc = state.scores[d.day];
    return link(`short/${d.day}`, `<span class="num${state.done[d.day] ? ' ok' : ''}">${state.done[d.day] ? ICON.tick : d.day}</span><span><b>${esc(d.theme)}</b><small>${sc ? `Quiz ${sc.got}/${sc.total}` : esc(d.grammar)}</small></span>`, 'dayrow');
  }).join('')}</div></details>`;
}

async function dayPage(n) {
  day = await getDay(n);
  const rec = peek(n), done = stepsDone(day), next = day.sections.find(s => !rec.s[s.id]), sc = dayScore(day);
  return `${link('days', '‹ Days', 'back')}<div class="split"><div><p class="tag">Día ${n} · ${hours(day.minutes)}</p><h1>${esc(day.topicEn)}</h1><p class="soft" lang="es">${esc(day.topic)}</p></div>${ring(done / day.sections.length, `${done} of ${day.sections.length} steps done`)}</div>
    <section class="panel"><h2>By the end you can…</h2><ul>${day.goals.map(g => `<li>${inline(g)}</li>`).join('')}</ul></section>
    ${link(`day/${n}/${next ? next.id : 'finish'}`, next ? (done ? `Continue: ${esc(next.title.split(':')[0])}` : 'Start') : 'See your results', 'btn primary')}
    <div class="steps">${day.sections.map((s, i) => link(`day/${n}/${s.id}`, `<span class="num${rec.s[s.id] ? ' ok' : ''}">${rec.s[s.id] ? ICON.tick : i + 1}</span><span><b>${esc(s.title)}</b><small>${s.minutes} min</small></span>`, 'dayrow')).join('')}
    ${link(`day/${n}/finish`, `<span class="num${rec.done ? ' ok' : ''}">${rec.done ? ICON.tick : '★'}</span><span><b>Results</b><small>${sc.seen ? `${sc.got} right so far` : 'Your score and mistakes'}</small></span>`, 'dayrow')}</div>`;
}

async function stepPage(n, id) {
  day = await getDay(n);
  const i = day.sections.findIndex(s => s.id === id), rec = peek(n);
  if (i < 0) return dayPage(n);
  sectionNow = day.sections[i];
  const next = day.sections[i + 1];
  return `<div class="split">${link(`day/${n}`, `‹ Día ${n}`, 'back')}<span class="soft small">Step ${i + 1} of ${day.sections.length} · ${sectionNow.minutes} min</span></div>
    <div class="track-bar" aria-hidden="true">${day.sections.map((s, j) => `<i class="${j === i ? 'now' : rec.s[s.id] ? 'ok' : ''}"></i>`).join('')}</div><h1>${esc(sectionNow.title)}</h1>
    ${sectionNow.blocks.map((b, j) => blockHtml(b, `${id}.${j}`, rec)).join('')}
    ${id === 'words' ? link(`words/match/${n}`, "Play: match today's words", 'btn') : ''}
    <button type="button" class="primary wide next" data-do="step" data-x="${next ? next.id : 'finish'}">${next ? 'Next: ' + esc(next.title.split(':')[0]) : 'Finish and see my results'}</button>`;
}
const blockHtml = (b, k, rec) => `<section class="block b-${b.type}" data-b="${k}">${BLOCK[b.type](b, k, rec)}</section>`;

async function finishPage(n) {
  day = await getDay(n);
  const rec = peek(n), t = dayScore(day), part = t.total ? t.got / t.total : 0, need = Math.ceil(t.total * PASS), wrong = [];
  eachBlock(day, (b, k, s) => (blockScore(b, k, rec) ? b.items : []).forEach((it, i) => {
    const key = `${k}.${i}`, shown = isExam(b) ? rec.c[k] : rec.a[key] !== undefined;
    if (shown && !isRight(it, rec, key)) wrong.push([it, s]);
  }));
  const open = t.total - t.seen;
  return `${link(`day/${n}`, `‹ Día ${n}`, 'back')}<h1>${rec.done ? '¡Buen trabajo!' : 'Your results'}</h1>
    <section class="hero"><div class="split"><div><p class="tag">Día ${n}</p><h2>${t.got} / ${t.total} right</h2><p class="soft">${open ? `${plural(open, 'question')} still to answer.` : t.got >= need ? `Above the 60% target (${need}).` : `The target is 60%, or ${need}. Fix your mistakes and it will come.`}</p></div>${ring(part, `${Math.round(part * 100)} percent right`)}</div>
      ${t.parts.map(p => `<div class="bar-row"><span>${esc(p.name)}</span><span class="soft">${p.seen ? `${p.got} / ${p.total}` : 'not done'}</span><div class="meter"><i style="width:${p.got / p.total * 100}%"></i></div></div>`).join('')}</section>
    <button type="button" class="${rec.done ? '' : 'primary '}wide" data-do="finish">${rec.done ? `Finished on ${niceDate(rec.done)} (tap to undo)` : `Mark Día ${n} as finished`}</button>
    ${rec.done && n < config.daysReady && !peek(n + 1).done ? link(`day/${n + 1}`, `Study ahead: Día ${n + 1}`, 'btn primary') : ''}
    <section class="panel"><h2>Share your results</h2><p>Copy your results, then paste them in your DELE A2 project. Claude brings your mistakes back in later days.</p><button type="button" class="wide" data-do="copyDay">Copy my results</button></section>
    ${wrong.length ? `<section class="panel"><h2>${plural(wrong.length, 'mistake')} to fix</h2>${wrong.slice(0, 8).map(([it, s]) => `<p><span lang="es">${inline(it.q)}</span><br><b class="yes" lang="es">${esc(it.options ? it.options[it.answer] : it.accept[0])}</b> <span class="soft small">${esc(s.title.split(':')[0])}</span></p>`).join('')}${wrong.length > 8 ? `<p class="soft">And ${wrong.length - 8} more.</p>` : ''}${link('words/fix', 'Fix my mistakes', 'btn')}</section>` : ''}`;
}
function resultsText() {
  const n = day.day, rec = peek(n), t = dayScore(day), out = [`Día ${n} · my results`, `Score: ${t.got}/${t.total}${t.seen < t.total ? ` (${t.total - t.seen} not answered)` : ''}`];
  out.push(t.parts.filter(p => p.seen).map(p => `${p.name} ${p.got}/${p.total}`).join(' · '));
  const wrong = [], texts = [];
  eachBlock(day, (b, k) => {
    if (blockScore(b, k, rec)) b.items.forEach((it, i) => {
      const key = `${k}.${i}`, v = rec.a[key];
      if ((isExam(b) ? rec.c[k] : v !== undefined) && !isRight(it, rec, key)) wrong.push(`- ${it.q} | my answer: ${v === undefined ? '(blank)' : it.options ? it.options[v] : v} | right: ${it.options ? it.options[it.answer] : it.accept[0]}`);
    });
    if (b.type === 'write' && rec.t[k]) texts.push(`\n${b.title} (${plural(wordCount(rec.t[k]), 'word')}):\n${rec.t[k]}`);
  });
  if (wrong.length) out.push('\nMistakes:', ...wrong);
  return out.concat(texts, texts.length ? '\nPlease mark my writing like a DELE examiner.' : []).join('\n');
}

/* ---------- words and practice ---------- */
const STEPS = [0, 1, 3, 7, 14, 30]; // days until a word comes back
const isDue = w => { const r = state.srs[w.es]; return !r || r.d <= dubaiDate(); };
const dayWords = d => { const out = []; eachBlock(d, b => { if (b.type === 'words' && !b.compact) out.push(...b.items); if (b.type === 'grid' && /^Num/.test(b.title)) out.push(...b.items.map(([en, es]) => ({ es, en }))); }); return out; };
async function pool() {
  const seen = new Map(), add = w => { if (!seen.has(w.es)) seen.set(w.es, w); };
  for (let n = 1; n <= config.daysReady; n++) if (peek(n).done || peek(n).s.words) try { dayWords(await getDay(n)).forEach(add); } catch (e) { /* not saved offline yet */ }
  for (let n = 1; n <= config.lessonsReady; n++) if (state.done[n]) try { (await getLesson(n)).vocab.forEach(add); } catch (e) { /* not saved offline yet */ }
  Object.entries(state.mine).forEach(([es, en]) => add({ es, en }));
  return [...seen.values()];
}
async function wordsPage() {
  const ws = await pool(), due = ws.filter(isDue).length, strong = ws.filter(w => (state.srs[w.es] || {}).b >= 3).length, miss = Object.keys(state.miss).length;
  if (!ws.length) return `<h1>Words</h1><section class="panel"><h2>Your words will appear here</h2><p>Finish the Words step of a day and its words join your cards and games.</p>${link(`day/${Math.min(nextDay(), config.daysReady)}/words`, 'Go to the words', 'btn primary')}</section>${miss ? link('words/fix', `<span><b>Fix my mistakes</b><small>${plural(miss, 'question')} to get right</small></span>`, 'tile') : ''}`;
  const best = state.best.match;
  return `<h1>Words</h1><section class="hero"><div class="split"><div><h2>${due ? plural(due, 'word') + ' to review' : 'All reviewed for today'}</h2><p class="soft">${strong} of ${ws.length} words are strong. Words you know come back after 1, 3, 7, 14 and 30 days.</p></div>${ring(strong / ws.length, `${strong} of ${ws.length} words are strong`)}</div>
    ${link('words/cards', due ? 'Review word cards' : 'Practise anyway', due ? 'btn primary' : 'btn')}</section>
    <section class="panel"><h2>Games</h2>${link('words/match', `<span><b>Match the pairs</b><small>${best ? `Your best time: ${best} seconds` : 'Six pairs against the clock'}</small></span>`, 'tile')}
    ${link('words/listen', '<span><b>What did you hear?</b><small>Listen and choose the meaning</small></span>', 'tile')}
    ${miss ? link('words/fix', `<span><b>Fix my mistakes</b><small>${plural(miss, 'question')} to get right</small></span>`, 'tile') : ''}</section>
    <section class="panel"><h2>Word book</h2><input type="search" data-do="find" aria-label="Search your words" placeholder="Search Spanish or English" autocapitalize="off" autocorrect="off"><div id="book">${bookHtml(ws, '')}</div></section>`;
}
const bookHtml = (ws, find) => {
  const f = bare(find), hit = ws.filter(w => !f || bare(w.es + ' ' + w.en).includes(f));
  return hit.slice(0, f ? 40 : 12).map(w => pairRow([w.es, w.en])).join('') + (hit.length ? (!f && hit.length > 12 ? `<p class="soft small">Search to see the other ${hit.length - 12}.</p>` : '') : '<p class="soft">No word found.</p>');
};

async function practicePage(kind, arg) {
  let ws = arg && +arg <= config.daysReady ? dayWords(await getDay(+arg)) : await pool();
  if (kind !== 'fix' && ws.length < 6) ws = dayWords(await getDay(1));
  const back = arg ? `day/${arg}/words` : 'words';
  const close = link(back, '‹ Back', 'back');
  if (kind === 'cards') {
    const due = ws.filter(isDue);
    session = { kind, list: shuffle(due.length ? due : ws.slice()).slice(0, 15), i: 0, known: 0, open: false };
    session.total = session.list.length;
  } else if (kind === 'match') session = newMatch(ws, back);
  else if (kind === 'listen') {
    session = { kind: 'ask', title: 'What did you hear?', rec: { a: {}, o: {} }, i: 0, list: shuffle(ws.slice()).slice(0, 8).map(w => {
      const options = shuffle([w.en, ...shuffle([...new Set(ws.map(x => x.en))].filter(e => e !== w.en)).slice(0, 2)]);
      return { item: { q: 'What does it mean?', say: w.say || w.es, options, answer: options.indexOf(w.en), why: `${w.es} = ${w.en}` } };
    }) };
  } else {
    const list = [];
    for (const m of shuffle(Object.keys(state.miss)).slice(0, 10)) {
      const [n, key] = m.split('|'), [sid, bi, ii] = key.split('.');
      let d; try { d = await getDay(+n); } catch (e) { continue; }
      const b = ((d.sections.find(s => s.id === sid) || {}).blocks || [])[bi], it = b && b.items && b.items[ii];
      if (!it) { delete state.miss[m]; continue; }
      const texts = b.texts || [], track = b.tracks && (b.tracks.length === b.items.length ? b.tracks[ii] : b.tracks[0]);
      list.push({ miss: m, item: it, texts, track, from: `Día ${n} · ${b.title || ''}` });
    }
    save();
    if (!list.length) return `${close}<h1>Fix my mistakes</h1><section class="panel"><h2>No mistakes waiting</h2><p>Questions you miss in the daily exercises come here until you get them right.</p></section>`;
    session = { kind: 'ask', title: 'Fix my mistakes', rec: { a: {}, o: {} }, i: 0, list };
  }
  session.back = back;
  return `${close}<div id="session"></div>`;
}
function newMatch(ws, back) {
  const pick = [], used = new Set();
  for (const w of shuffle(ws.slice())) if (!used.has(w.en) && !used.has(w.es) && pick.length < 6) { pick.push(w); used.add(w.en); used.add(w.es); }
  return { kind: 'match', ws, back, left: shuffle(pick.slice()), right: shuffle(pick.slice()), got: new Set(), sel: null, start: 0, slips: 0 };
}
const endCard = (title, body) => `<section class="hero center"><h2>${title}</h2><p>${body}</p><button type="button" class="primary wide" data-do="retry">Play again</button>${link(session.back, 'Done', 'btn')}</section>`;
function drawSession() {
  const box = $('session'), s = session; if (!box) return;
  const bar = (i, n) => `<div class="meter tall"><i style="width:${i / n * 100}%"></i></div>`;
  if (s.kind === 'cards') {
    const w = s.list[s.i];
    if (!w) { box.innerHTML = endCard('¡Muy bien!', `You knew ${s.known} of ${s.total} words the first time. The others come back tomorrow.`); return; }
    const back = ((state.srs[w.es] || {}).b || 0) % 2 === 1; // English first every second time
    const front = back ? w.en : w.es;
    box.innerHTML = `${bar(s.i, s.list.length)}<button type="button" class="flash" data-do="flip" ${s.open ? 'disabled' : ''}><span class="front" lang="${back ? 'en' : 'es'}">${esc(front)}</span>
      ${s.open ? `<span class="rear">${esc(back ? w.es : w.en)}</span>${w.ex ? `<small lang="es">${esc(w.ex)}</small>` : ''}` : `<small>${back ? 'Say it in Spanish, then tap to check' : 'Say the meaning, then tap to check'}</small>`}</button>
      ${!back || s.open ? `<button type="button" class="wide" data-do="say" data-x="${esc(w.say || w.es)}">${ICON.sound} Hear it</button>` : ''}
      ${s.open ? '<div class="two"><button type="button" data-do="grade" data-x="0">Not yet</button><button type="button" class="primary" data-do="grade" data-x="1">I knew it</button></div>' : ''}`;
  } else if (s.kind === 'match') {
    const col = (list, side) => `<div>${list.map((w, i) => `<button type="button" lang="${side === 'l' ? 'es' : 'en'}" data-do="pair" data-x="${side}${i}" class="${s.got.has(w) ? 'gone' : s.sel === side + i ? 'chosen' : ''}" ${s.got.has(w) ? 'disabled' : ''}>${esc(side === 'l' ? w.es : w.en)}</button>`).join('')}</div>`;
    box.innerHTML = `<h1>Match the pairs</h1><p class="soft">Tap a Spanish word, then its meaning.</p><div class="match">${col(s.left, 'l')}${col(s.right, 'r')}</div>`;
  } else {
    const x = s.list[s.i], key = 'q' + s.i;
    if (!x) {
      const got = s.list.filter((y, i) => isRight(y.item, s.rec, 'q' + i)).length;
      box.innerHTML = endCard(got === s.list.length ? '¡Perfecto!' : '¡Buen trabajo!', `${got} of ${s.list.length} right.`); return;
    }
    const shown = s.rec.a[key] !== undefined;
    box.innerHTML = `${bar(s.i, s.list.length)}<h1>${s.title}</h1>${x.from ? `<p class="soft small">${esc(x.from)}</p>` : ''}${(x.texts || []).map(passage).join('')}
      ${x.track ? `<button type="button" class="wide" data-do="trackOf">${ICON.sound} Listen</button>` : ''}${itemHtml(x.item, key, s.rec, shown, false)}${shown ? '<button type="button" class="primary wide" data-do="nextQ">Next</button>' : ''}`;
  }
}

/* ---------- progress ---------- */
async function progressPage() {
  const sum = { reading: [0, 0], listening: [0, 0], writing: [0, 0], speaking: [0, 0] }, rows = [];
  for (let n = 1; n <= config.daysReady; n++) {
    if (!state.days[n]) continue;
    let d; try { d = await getDay(n); } catch (e) { continue; }
    const rec = peek(n), sc = dayScore(d);
    if (sc.seen) rows.push([n, d.topicEn, sc]);
    eachBlock(d, (b, k) => {
      const skill = { listen: 'listening', write: 'writing', speak: 'speaking' }[b.type] || b.skill, x = blockScore(b, k, rec);
      if (skill && x && x.seen) { sum[skill][0] += x.got; sum[skill][1] += x.seen; }
      else if (b.exam && rec.m[k] !== undefined) { sum[skill][0] += rec.m[k]; sum[skill][1] += 3; } // own marks from before version 7
    });
  }
  const points = k => (sum[k][1] ? sum[k][0] / sum[k][1] * 25 : null);
  const group = (name, a, b) => {
    const x = points(a), y = points(b), both = x !== null && y !== null, total = (x || 0) + (y || 0);
    const line = k => { const p = points(k); return `<div class="bar-row"><span>${SKILLS[k]}</span><span class="soft">${p === null ? 'no practice yet' : Math.round(p) + ' / 25'}</span><div class="meter"><i style="width:${(p || 0) * 4}%"></i></div></div>`; };
    return `<section class="panel"><div class="split"><h2>${name}</h2><b class="${both ? (total >= 30 ? 'yes' : 'no plainline') : 'soft'}">${both ? Math.round(total) + ' / 50' : '–'}</b></div>${line(a)}${line(b)}<p class="soft small">${both ? (total >= 30 ? 'Above the 30 points you need.' : `You need 30. ${Math.ceil(30 - total)} more to go.`) : 'Do both parts to see this group.'}</p></section>`;
  };
  const doneDays = plan.days.filter(d => peek(d.day).done).length;
  return `<h1>Progress</h1><div class="stats"><div><b>${doneDays}</b><span>of 105 days</span></div><div><b>${streak()}</b><span>in a row</span></div><div><b>${studyDates().size}</b><span>days studied</span></div></div>
    <p class="soft">In the exam you need 30 of 50 points in each group. These figures come from your short practice tasks, so treat them as a guide. Writing and speaking count your answers to questions, and the exam is harder: there you write the text and speak yourself.</p>
    ${group('Reading + Writing', 'reading', 'writing')}${group('Listening + Speaking', 'listening', 'speaking')}
    ${rows.length ? `<section class="panel"><h2>Your days</h2>${rows.map(([n, t, s]) => link(`day/${n}/finish`, `<span class="num${peek(n).done ? ' ok' : ''}">${n}</span><span><b>${esc(t)}</b><small>${s.got} of ${s.seen} right</small></span>`, 'dayrow')).join('')}</section>` : ''}
    <form class="panel" data-do="who"><h2>Settings</h2><label>First name<input name="name" type="text" value="${esc(state.name)}" autocomplete="given-name"></label><label>City where you live<input name="city" type="text" value="${esc(state.city)}" placeholder="Dubái" autocomplete="off"></label>
      <label class="point"><input type="checkbox" name="slow" ${state.slow ? 'checked' : ''}><span>Speak Spanish more slowly</span></label><button class="primary">Save</button><p class="soft small">Your name, city, answers and scores stay on this phone. Deleting the app deletes them.</p></form>`;
}

/* ---------- short lessons ---------- */
let lesson, questions = [];
function question(item, group, fixed) {
  const order = item.options.map((_, i) => i);
  if (!fixed) shuffle(order);
  const id = questions.push({ item, group, order, picked: null }) - 1;
  const big = item.options.every(o => [...o].length <= 3 && /\p{Extended_Pictographic}/u.test(o));
  return `<div class="q" data-q="${id}"><p class="ask">${esc(item.q)}</p>` +
    order.map((o, i) => `<button type="button" class="opt${big ? ' emoji' : ''}" data-do="answer" data-x="${o}"><span class="abc">${'abcdefghijk'[i]}</span><span>${esc(item.options[o])}</span></button>`).join('') + '<div class="why" hidden></div></div>';
}
function quizScore() {
  const qs = questions.filter(q => q.group === 'quiz'), got = qs.filter(q => q.picked === q.item.answer).length, left = qs.filter(q => q.picked === null).length;
  $('score').textContent = left ? `${got} correct, ${left} to go` : `Your score: ${got} / ${qs.length}`;
  if (!left) { state.scores[lesson.day] = { got, total: qs.length }; save(); }
}
const card = (title, body, open) => `<details class="card"${open ? ' open' : ''}><summary><h2>${title}</h2></summary><div class="body">${body}</div></details>`;
const vocabHtml = v => v.map(w => `<div class="word"><div><div class="es" lang="es">${esc(w.es)}</div><div>${esc(w.en)}</div><div class="small" lang="es">${esc(w.ex)}</div><div class="small soft">${esc(w.exEn)}</div>
  ${w.tl ? `<div class="tl">🇵🇭 ${esc(w.tl)}</div>` : ''}</div>${sayBtn(w.es + '. ' + w.ex, w.es)}</div>`).join('');
function grammarHtml(g) {
  return `<h3>${esc(g.title)}</h3>` + g.explain.map(p => `<p>${esc(p)}</p>`).join('') + (g.table ? tableHtml(g.table.head.map(esc), g.table.rows.map(r => r.map(esc))) : '') +
    '<h3>Examples</h3>' + g.examples.map(x => pairRow([x.es, x.en])).join('') +
    '<h3>Common mistakes</h3>' + g.mistakes.map(m => `<p><s class="no">${esc(m.wrong)}</s> → <span class="yes">${esc(m.right)}</span><br><span class="small soft">${esc(m.why)}</span></p>`).join('');
}
function examHtml(t, i) {
  let h = `<section class="task"><h3>${SKILLS[t.test]} · ${esc(t.task)}</h3><p lang="es">${esc(t.instructions)}</p><p class="small soft">${esc(t.instructionsEn)}</p>`;
  if (t.note) h += `<p class="small soft">${esc(t.note)}</p>`;
  if (t.test === 'reading') h += t.texts.map(passage).join('');
  if (t.test === 'listening') h += t.tracks.map((x, n) => `<div class="track"><b>${esc(x.label)}</b><div class="row"><button type="button" class="primary" data-do="shortPlay" data-x="${i},${n}">▶ Play</button><button type="button" data-do="shortPlay" data-x="${i},${n},slow">Slow</button></div>
    ${reveal('Show transcript', `<div class="pre" lang="es">${x.lines.map(l => esc((l.name ? l.name + ': ' : '') + l.text)).join('\n')}</div>`)}</div>`).join('');
  if (t.items && !t.model) return h + t.items.map(q => question(q, 'exam', t.fixed)).join('') + '</section>';
  if (t.scene) h += `<div class="scene" role="img" aria-label="${esc(t.sceneEn)}">${esc(t.scene)}</div><p class="small soft">${esc(t.sceneEn)}</p>`;
  h += `<ul>${t.bullets.map(b => `<li lang="es">${esc(b)}</li>`).join('')}</ul>`;
  return h + t.items.map(q => question(q, 'exam')).join('') + reveal('Read the model text aloud', `${passage({ text: t.model })}<p class="small soft">${esc(t.modelEn)}</p>`) + oldText(state.texts[lesson.day + '-' + i]) + '</section>';
}
async function reviewHtml(l) {
  let h = '';
  for (const back of l.review.daysBack) {
    const n = l.day - back;
    if (n < 1) continue;
    let old; try { old = await getLesson(n); } catch (e) { continue; }
    const v = old.vocab, start = (l.day * 3) % v.length;
    h += `<h3>From lesson ${n}</h3>`;
    for (let k = 0; k < 3; k++) {
      const w = v[(start + k) % v.length], toEn = k % 2 === 0, f = toEn ? 'en' : 'es';
      const others = shuffle(v.filter(x => x[f] !== w[f])).slice(0, 2).map(x => x[f]);
      h += question({ q: toEn ? `What does “${w.es}” mean?` : `How do you say “${w.en}”?`, options: [w[f], ...others], answer: 0, why: `${w.es} = ${w.en}. ${w.ex}` }, 'review');
    }
  }
  return h || '<p>Nothing to review yet. Words from this lesson come back in later ones.</p>';
}
async function shortPage(n) {
  const l = lesson = await getLesson(n), sc = state.scores[n];
  questions = [];
  const review = await reviewHtml(l);
  return `${link('days', '‹ Days', 'back')}<p class="tag">Short lesson ${n}</p><h1>${esc(l.theme)}</h1><p>${esc(l.goal)}</p>` +
    card('1. Words', vocabHtml(l.vocab), true) + card('2. Grammar', grammarHtml(l.grammar)) +
    card('3. Useful phrases', `<p>${esc(l.phrases.situation)}</p>` + l.phrases.items.map(x => pairRow([x.es, x.en])).join('')) +
    card('4. Exam practice', l.exam.map(examHtml).join('')) +
    card('5. Quick quiz', `<p id="score" class="soft">${sc ? `Last score: ${sc.got} / ${sc.total}` : `${l.quiz.length} questions`}</p>` + l.quiz.map(q => question(q, 'quiz')).join('')) +
    card('6. Remember these?', review) +
    `<button type="button" class="wide ${state.done[n] ? '' : 'primary'}" data-do="shortDone">${state.done[n] ? 'Done (tap to undo)' : 'Mark as done'}</button>`;
}

async function copy(text, note) {
  try { await navigator.clipboard.writeText(text); toast(note); } catch (e) {
    const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove(); toast(ok ? note : 'Could not copy on this phone.');
  }
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div'); box.className = 'confetti';
  box.innerHTML = Array.from({ length: 36 }, () => `<i style="left:${Math.random() * 100}%;animation-delay:${Math.random() * 0.5}s;background:var(--${['accent', 'good', 'text', 'bad'][Math.floor(Math.random() * 4)]})"></i>`).join('');
  document.body.append(box); setTimeout(() => box.remove(), 3200);
}
function setTheme() {
  document.documentElement.dataset.theme = state.theme;
  document.querySelector('meta[name=theme-color]').content = state.theme === 'dark' ? '#14171c' : '#f5f4f0';
}

/* ---------- dictionary ----------
   dict/ is built by tools/dictionary/build.py from Wiktionary. Every file name in dict/index.json contains
   its version, so a saved file never changes. DICT_READY marks the version that is completely on this phone. */
const DICT_READY = 'dict/ready.json';
const savedCache = async () => ('caches' in window ? caches.open(CACHE).catch(() => null) : null);
async function savedText(url) { // the saved copy first: these files never change
  const c = await savedCache(), hit = c && await c.match(url);
  return hit ? hit.text() : getText(url);
}
// Same as bare() in build.py: lower case, no accents (ñ stays), no punctuation.
const keyOf = s => (/^[a-zñ]+(?: [a-zñ]+)*$/.test(s) ? s : s.toLowerCase().normalize('NFD').replace(/[\u0300-\u0302\u0304-\u036f]/g, '').replace(/([^n]|^)\u0303/g, '$1').normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim());
let dictLoad = null, dictTexts = new Map(), asked = '';
function openDict() {
  dictLoad = dictLoad || (async () => {
    const c = await savedCache(), ready = c && await c.match(DICT_READY), index = ready ? await ready.json() : await getJson('dict/index.json');
    const rows = (await Promise.all(index.entries.map(f => savedText('dict/' + f)))).join('\n').split('\n'), at = new Map();
    const keys = rows.map((r, i) => { const k = keyOf(r.slice(0, r.indexOf('\t'))), l = at.get(k); if (l) l.push(i); else at.set(k, [i]); return k; });
    return { index, rows, keys, at, own: await lessonLines() };
  })().catch(e => { dictLoad = null; throw e; });
  return dictLoad;
}
const dictText = f => { if (!dictTexts.has(f)) dictTexts.set(f, savedText('dict/' + f).catch(e => { dictTexts.delete(f); throw e; })); return dictTexts.get(f); };
// Everything the lessons already translate: words, examples and phrases.
async function lessonLines() {
  const seen = new Map(), add = (es, en, from) => { const k = keyOf(es); if (k && en && !seen.has(k)) seen.set(k, { es, en, from, k: ` ${k} ` }); };
  for (let n = 1; n <= config.daysReady; n++) try {
    eachBlock(await getDay(n), b => {
      if (b.type === 'words') b.items.forEach(w => add(w.es, w.en, `Día ${n}`));
      if (b.type === 'examples') b.items.forEach(([es, en]) => add(es, en, `Día ${n}`));
      (b.bank || []).concat(b.examiner || []).forEach(([es, en]) => add(es, en, `Día ${n}`));
    });
  } catch (e) { /* not saved offline yet */ }
  for (let n = 1; n <= config.lessonsReady; n++) try { (await getLesson(n)).vocab.forEach(w => add(w.es, w.en, `Short lesson ${n}`)); } catch (e) { /* not saved offline yet */ }
  return [...seen.values()];
}
const REGION = /Mexico|Salvador|Chile|Latin America|Honduras|Venezuela|Colombia|Peru|Nicaragua|Rioplatense|Guatemala|Bolivia|Argentina|Cuba|Dominican|Ecuador|Rica|Rico|Paraguay|Panama|Central America|Philippines|South America|Uruguay|Caribbean|old-fashioned|no longer used|rare|vulgar|slang|gender-neutral/;
function entry(d, i) {
  const [word, rank, main, blocks] = d.rows[i].split('\t');
  return { i, word, rank: +rank || 99999, main, blocks: JSON.parse(blocks) };
}
const tidyGloss = g => g.replace(/^female equivalent of ([^(]+) \(“/, 'female form of $1 (“').replace(/^female equivalent of ([^:,;(]+): /, '').replace(/^clipping of ([^:]+): /, 'short for $1: ');
function brief(e) {
  if (e.main) return e.main;
  const s = e.blocks.flatMap(b => b[2]).filter(x => !x[4]), best = s.filter(x => !REGION.test(x[1])), list = (best.length ? best : s).slice(0, 2).map(x => tidyGloss(x[0]));
  if (s[0] && /vulgar|slang|offensive/.test(s[0][1]) && best.length) list.splice(0, 2, `(${s[0][1]}) ${tidyGloss(s[0][0])}`, list[0]); // never hide that a word is rude
  const t = [...new Set(list)].join('; ');
  return (best.length ? '' : s[0][1] ? `(${s[0][1]}) ` : '') + (t.length > 110 ? t.slice(0, 108).replace(/\s+\S*$/, '') + '…' : t);
}
// Exact entries, best first. Someone who types "sí" with its accent gets "sí" before "si".
const byWord = (d, q) => {
  const typedWord = q.trim().toLowerCase().normalize('NFC'), marks = /[^a-z ]/.test(typedWord), common = e => e.rank < 99999 || e.main;
  // "adios" without its accent means adiós, and "si" is not the abbreviation SI.
  const score = e => (e.word === q.trim() && (marks || common(e)) ? -2 : e.word.toLowerCase() === typedWord && (marks || (common(e) && e.word === e.word.toLowerCase())) ? -1 : e.word !== e.word.toLowerCase() && e.word !== q.trim() && !common(e) ? 1 : 0);
  return (d.at.get(keyOf(q)) || []).map(i => entry(d, i)).sort((a, b) => score(a) - score(b) || a.rank - b.rank);
};
// The words this is a form of: soy → ser, enfermeras → enfermera, dámelo → dar.
async function formsOf(d, q) {
  const k = keyOf(q), file = d.index.forms[/^[a-z]/.test(k) ? k[0] : '_'], out = [];
  if (!k || !file) return out;
  const t = await dictText(file);
  let p = t.indexOf(`\n${k}\t`);
  while (p >= 0 && t.startsWith(k + '\t', p + 1)) {
    const end = t.indexOf('\n', p + 1), cells = t.slice(p + 1, end).split('\t');
    for (let i = 2; i < cells.length; i += 2) out.push({ form: cells[1] || k, of: cells[i], how: cells[i + 1].split(',').map(n => d.index.labels[n]) });
    p = end;
  }
  const typedWord = q.trim().toLowerCase().normalize('NFC'), common = f => { const e = (d.at.get(keyOf(f.of)) || []).map(i => entry(d, i)).find(x => x.word === f.of); return e ? e.rank : 99999; };
  // A rare verb must not hide the everyday one, and forms used only with "vos" come last.
  return out.map(f => ({ ...f, n: (f.form === typedWord ? 0 : 1e6) + (f.how.every(h => h.startsWith('vos ')) ? 5e5 : 0) + common(f) })).sort((a, b) => a.n - b.n);
}
// "barata" is first of all the feminine of barato. Its own entry (a cockroach in Chile) has no checked meaning, so it goes second.
const formWins = (d, exact, forms, low) => !exact.some(e => e.main || e.rank < 99999) && forms.some(f => f.form === low && f.how.some(h => h.endsWith(' form')) && byWord(d, f.of).some(e => e.word === f.of && e.main));
const fromEnglish = (d, q) => {
  const k = keyOf(q), out = [];
  if (k.length < 2) return out;
  const near = new RegExp(`(^|[^a-z])${k.replace(/ /g, '[^a-z]+')}([^a-z]|$)`, 'i');
  const pieces = s => s.replace(/“[^”]*”|\([^)]*\)|\[[^\]]*\]/g, '').split(/[;,]/).map(x => keyOf(x).replace(/^(to|a|an|the) /, ''));
  const want = k.replace(/^(to|a|an|the) (?=.)/, '');
  let hits = 0;
  for (let i = 0; i < d.rows.length && hits < 60; i++) {
    if (!near.test(d.rows[i].slice(d.rows[i].indexOf('\t')))) continue;
    const e = entry(d, i), m = pieces(e.main).indexOf(want);
    let s = m >= 0 ? m * 50 : Infinity;
    e.blocks.flatMap(b => b[2]).slice(0, 12).forEach((x, n) => {
      const p = pieces(x[0].replace(/^female equivalent of .+? \(“(.*)”\)$/, '$1')).indexOf(want);
      if (p >= 0) s = Math.min(s, 150 + n * 150 + p * 60 + (REGION.test(x[1]) ? 3000 : 0) + (e.main ? 100 : 0));
    });
    if (s < Infinity) { out.push({ e, s: s + Math.min(e.rank, 9000) / 6 + (e.main.includes('in Spain, ') ? 900 : 0) }); hits++; }
  }
  return out.sort((a, b) => a.s - b.s).map(x => x.e);
};
// One wrong, missing or extra letter: "enfermra" → enfermera.
function closeTo(d, k) {
  const out = new Set(), abc = 'abcdefghijklmnñopqrstuvwxyz', add = w => { if (w !== k && d.at.has(w)) out.add(w); };
  for (let i = 0; i <= k.length; i++) {
    const a = k.slice(0, i), z = k.slice(i);
    add(a + z.slice(1)); if (z.length > 1) add(a + z[1] + z[0] + z.slice(2));
    for (const c of abc) { add(a + c + z); add(a + c + z.slice(1)); }
  }
  return [...out].map(w => entry(d, d.at.get(w)[0])).filter(e => e.rank < 99999).sort((a, b) => a.rank - b.rank).slice(0, 4);
}
const ACCENTED = { a: '[aá]', e: '[eé]', i: '[ií]', o: '[oó]', u: '[uúü]' };
function sentences(d, k, max) { // translated example sentences that contain the phrase
  const re = new RegExp(`(^|[^\\p{L}])${k.replace(/[aeiou]/g, c => ACCENTED[c]).replace(/ /g, '[^\\p{L}]+')}(?![\\p{L}])`, 'iu'), out = [];
  for (let i = 0; i < d.rows.length && out.length < max; i++) {
    if (!re.test(d.rows[i])) continue;
    for (const x of entry(d, i).blocks.flatMap(b => b[2])) if (x[2] && re.test(x[2]) && !out.some(o => o[0] === x[2])) out.push([x[2], x[3]]);
  }
  return out.slice(0, max);
}

const wordLink = (w, html, cls) => `<a href="#/word/${encodeURIComponent(w)}" class="${cls || ''}">${html}</a>`;
const wordRow = (w, en, extra) => `<div class="word">${wordLink(w, `<span class="es" lang="es">${esc(w)}</span>${extra ? `<span class="tl">${esc(extra)}</span>` : ''}<span>${esc(en)}</span>`, 'find')}${sayBtn(w)}</div>`;
const PRONOUNS = { me: 'me', te: 'you', se: 'oneself', nos: 'us', os: 'you all', lo: 'it, him', la: 'it, her', los: 'them', las: 'them', le: 'him, her, you', les: 'them, you' };
function howText(how) {
  const parts = how.map(h => h.split(' + ')), plus = parts[0].slice(1);
  return parts.map(p => p[0]).filter((x, i, a) => a.indexOf(x) === i).join(' · ') + plus.map((p, i) => ` + ${p} (${p === 'se' && plus[i + 1] ? 'him, her, them, you' : PRONOUNS[p]})`).join('');
}
function formRow(d, f) {
  const e = byWord(d, f.of).find(x => x.word === f.of);
  return wordRow(f.of, e ? brief(e) : 'see this word', `${f.form} · ${howText(f.how)}`);
}
/* The dictionary as a list, A to Z. Everyday words first; "All" shows every entry. */
const LETTERS = [...'abcdefghijklmnñopqrstuvwxyz'], browse = { letter: 'a', from: '', all: false, shown: 60, y: 0 }, EVERYDAY = 6000;
const inOrder = k => k.replace(/ñ/g, 'n\uffff'); // ñ has its own place after n
function listOf(d, letter, all) { // positions in d.rows, in alphabetical order
  const id = letter + all; d.lists = d.lists || {};
  if (!d.lists[id]) {
    const out = [];
    d.keys.forEach((k, i) => {
      if (k[0] !== letter) return;
      if (!all) { const [w, rank, main] = d.rows[i].split('\t', 3); if (!(main || (+rank && +rank <= EVERYDAY && w === w.toLowerCase())) || /^-|-$/.test(w)) return; }
      out.push([inOrder(k), i]);
    });
    d.lists[id] = out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1])).map(x => x[1]);
  }
  return d.lists[id];
}
const browseRows = (d, a, z) => listOf(d, browse.letter, browse.all).slice(a, z).map(i => { const e = entry(d, i); return wordRow(e.word, brief(e)); }).join('');
function browseHtml(d) {
  const { letter, from, all } = browse, list = listOf(d, letter, all), pairs = [...new Set(list.map(i => d.keys[i].slice(0, 2)).filter(p => /^[a-zñ]{2}$/.test(p)))];
  const start = from ? Math.max(0, list.findIndex(i => inOrder(d.keys[i]) >= inOrder(from))) : 0, next = LETTERS[LETTERS.indexOf(letter) + 1];
  browse.start = start;
  const pick = (what, x, on, name) => `<button type="button" data-do="${what}" data-x="${x}" class="${on ? 'primary' : ''}" aria-pressed="${on}">${name}</button>`;
  return `<div class="two">${pick('browseAll', '', !all, 'Everyday words')}${pick('browseAll', '1', all, 'All words')}</div>
    <div class="letters" role="group" aria-label="Letters">${LETTERS.map(l => pick('letter', l, l === letter, l.toUpperCase())).join('')}</div>
    ${all && list.length > 60 ? `<div class="pairs" role="group" aria-label="First two letters">${pairs.map(p => pick('from', p, p === from, p[0].toUpperCase() + p[1])).join('')}</div>` : ''}
    <h3 id="az">${(from || letter)[0].toUpperCase() + (from || letter).slice(1)} <span class="soft small">${all ? `${list.length.toLocaleString('en')} entries with ${letter.toUpperCase()}` : plural(list.length, 'everyday word')}</span></h3>
    ${list.length ? '' : `<p class="soft">No everyday words start with ${letter.toUpperCase()}. Tap “All words” to see the rare ones.</p>`}
    <div id="list">${browseRows(d, start, start + browse.shown)}</div>
    ${next ? `<button type="button" class="wide" data-do="letter" data-x="${next}">Next letter: ${next.toUpperCase()}</button>` : ''}`;
}
async function browseTo(change) {
  Object.assign(browse, { from: '', shown: 60 }, change);
  const d = await openDict(); if (asked || !$('found')) return;
  $('found').innerHTML = await searchHtml(d, '');
  const p = document.querySelector('.pairs [aria-pressed=true]'); if (p) p.parentElement.scrollLeft = p.offsetLeft - p.parentElement.offsetLeft - 60;
}
addEventListener('scroll', async () => { // more words as you scroll down
  const box = $('list'); if (!box || box.dataset.busy || box.getBoundingClientRect().bottom > innerHeight + 1500) return;
  box.dataset.busy = 1;
  const d = await openDict(), a = browse.start + browse.shown;
  if (a < listOf(d, browse.letter, browse.all).length && box.isConnected) { box.insertAdjacentHTML('beforeend', browseRows(d, a, a + 60)); browse.shown += 60; }
  delete box.dataset.busy;
}, { passive: true });
async function searchHtml(d, q) {
  const k = keyOf(q); let h = '';
  if (!k) {
    const looked = (state.looked || []).slice(0, 8).map(w => byWord(d, w).find(e => e.word === w)).filter(Boolean);
    return (looked.length ? reveal('Looked up before', looked.map(e => wordRow(e.word, brief(e))).join('')) : '') + browseHtml(d);
  }
  const exact = byWord(d, q), forms = await formsOf(d, q), known = forms.filter(f => d.at.has(keyOf(f.of))), many = k.includes(' ');
  const variant = many && !exact.length ? await phraseOf(d, k.split(' ')) : null; // "tengo hambre" → tener hambre
  if (variant) exact.push(variant);
  const rest = q.trim().replace(/^(el|la|los|las|una?|unos|unas)\s+/i, ''); // "el avión" → avión
  if (many && !exact.length && rest !== q.trim() && (byWord(d, rest).length || (await formsOf(d, rest)).some(f => d.at.has(keyOf(f.of))))) return searchHtml(d, rest);
  const low = q.trim().toLowerCase(), wins = formWins(d, exact, known, low), formFirst = wins || (known.length && known[0].form === low && !exact.some(e => e.word.toLowerCase() === low));
  const exactHtml = exact.slice(0, 5).map(e => wordRow(e.word, brief(e))).join(''), formsHtml = known.slice(0, 4).map(f => formRow(d, f)).join('');
  if (formFirst) h += formsHtml + (exactHtml ? `<h3>${wins ? 'It can also be' : 'Similar spelling'}</h3>` + exactHtml : '');
  else h += exactHtml + (formsHtml && exactHtml ? '<h3>Also a form of</h3>' : '') + formsHtml;
  const own = d.own.filter(w => (many ? w.k.includes(` ${k} `) || bare(w.en).includes(k) : w.k.includes(` ${k} `) || ` ${keyOf(w.en)} `.includes(` ${k} `))).sort((a, b) => a.k.length - b.k.length).slice(0, 4);
  const english = fromEnglish(d, q);
  const engHtml = english.length ? `<h3>“${esc(q.trim())}” in Spanish</h3>${english.slice(0, 8).map(e => wordRow(e.word, brief(e))).join('')}` : '';
  if (own.length) h += `<h3>In your lessons</h3>${own.map(w => pairRow([w.es, w.en])).join('')}`;
  // An English word such as "car" can also be a very rare Spanish word: then the English side goes first.
  const found = known.length || (exact.length && !(exact[0].rank === 99999 && !exact[0].main && english.length && english[0].rank < 99999));
  if (!found) h = engHtml + h;
  if (k.length > 1) {
    const more = [];
    for (let i = 0; i < d.keys.length && more.length < 8; i++) if (d.keys[i].startsWith(k) && d.keys[i] !== k) more.push(entry(d, i));
    if (more.length) h += `<h3>Starts with “${esc(q.trim())}”</h3>${more.map(e => wordRow(e.word, brief(e))).join('')}`;
  }
  if (found) h += engHtml;
  if (many && !exact.length) {
    const seen = sentences(d, k, 3);
    if (seen.length) h += `<h3>In translated sentences</h3>${seen.map(pairRow).join('')}`;
    if (!own.some(w => w.k.trim() === k) && !english.length) h += await partsHtml(d, q);
  }
  if (!h) {
    const near = closeTo(d, k);
    h = `<div class="notice"><p><b>No reliable entry for “${esc(q.trim())}”.</b></p><p>The app does not guess. Check the spelling, or ask in your DELE A2 project.</p></div>${near.length ? `<h3>Did you mean…?</h3>${near.map(e => wordRow(e.word, brief(e))).join('')}` : ''}`;
  }
  return h;
}
async function phraseOf(d, ws) {
  const whole = byWord(d, ws.join(' ')); if (whole.length) return whole[0];
  if (ws.length < 2) return null;
  for (const f of (await formsOf(d, ws[0])).slice(0, 6)) { const i = d.at.get(keyOf([f.of, ...ws.slice(1)].join(' '))); if (i) return entry(d, i[0]); }
  return null;
}
async function partsHtml(d, q) { // a phrase without its own entry: longest known parts first
  const ws = q.trim().split(/[^\p{L}\p{N}]+/u).filter(Boolean); let h = '', got = 0;
  for (let i = 0; i < ws.length;) {
    let n = Math.min(5, ws.length - i), row = '';
    for (; n && !row; n--) {
      const part = ws.slice(i, i + n).join(' '), e = n > 1 ? await phraseOf(d, ws.slice(i, i + n)) : byWord(d, part)[0], f = e && (e.rank < 99999 || e.main || n > 1) ? null : n === 1 && (await formsOf(d, part)).find(x => d.at.has(keyOf(x.of)));
      row = f ? formRow(d, f) : e ? wordRow(e.word, brief(e)) : '';
      if (row) { i += n; got++; break; }
    }
    if (!row) { h += `<p class="soft">“${esc(ws[i])}”: no reliable entry.</p>`; i++; } else h += row;
  }
  return got ? `<h3>Word by word</h3><p class="soft small">This whole phrase has no entry of its own. These are its parts. Together they can mean something different.</p>${h}` : '';
}

const SOURCE = 'Meanings: <a href="https://en.wiktionary.org/" target="_blank" rel="noopener">Wiktionary</a>, written and checked by people, under the <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a> licence. Main meanings of everyday words were checked again for this app.';
async function dictPage() {
  let list;
  try { const d = await openDict(); list = await searchHtml(d, asked); } catch (e) { list = '<div class="notice"><p>The dictionary is not saved on your phone yet. Connect to the internet and open this page once.</p><button type="button" class="primary" data-do="retry">Try again</button></div>'; }
  return `<h1>Dictionary</h1><input type="search" id="ask" data-do="ask" value="${esc(asked)}" aria-label="Search the dictionary" placeholder="Any Spanish or English word" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="search">
    <p class="soft small">Any form works: <b lang="es">soy</b>, <b lang="es">enfermeras</b>.</p>
    <p class="soft small" id="offline">${offlineText()}</p><div id="found">${list}</div><p class="soft small">${SOURCE}</p>`;
}
const TENSES = [['Present', 'I speak, I am speaking'], ['Past: finished action', 'I spoke'], ['Past: habit or background', 'I used to speak, I was speaking'], ['Future', 'I will speak'], ['Conditional', 'I would speak'], ['Present subjunctive', 'used after “I want that…”, “I hope that…”']];
async function verbHtml(d, word) {
  const t = await dictText(d.index.verbs), p = t.indexOf(`\n${word}\t`);
  if (p < 0) return '';
  const c = t.slice(p + word.length + 2, t.indexOf('\n', p + 1)).split('|'), who = ['yo', 'tú', 'él, ella, usted', 'nosotros', 'vosotros', 'ellos, ellas, ustedes'];
  const table = cells => tableHtml(['', ''], cells.filter(x => x[1]).map(([a, b]) => [`<span class="soft" lang="es">${a}</span>`, `<button type="button" class="hear" lang="es" data-do="say" data-x="${esc(b)}">${ICON.sound}<span>${esc(b)}</span></button>`])).replace(/<thead>.*?<\/thead>/, '');
  return `<h3>Forms</h3>${TENSES.map(([name, hint], n) => (c.slice(2 + n * 6, 8 + n * 6).some(Boolean) ? reveal(`<span>${name}<br><small class="soft">${hint}</small></span>`, table(who.map((w, i) => [w, c[2 + n * 6 + i]]))) : '')).join('')}
    ${c.slice(38).some(Boolean) ? reveal('<span>Commands<br><small class="soft">Speak!</small></span>', table(['tú', 'usted', 'vosotros', 'ustedes'].map((w, i) => [w, c[38 + i]]))) : ''}
    ${reveal('<span>-ing and “done” forms<br><small class="soft">speaking, spoken</small></span>', table([['-ing', c[0]], ['done', c[1]]]))}`;
}
const LINKED = /^(?:alternative (?:form|spelling|letter-case form)|synonym|clipping|ellipsis|misspelling|superseded spelling|obsolete spelling|apocopic form|female equivalent|male equivalent|diminutive|augmentative|superlative degree|comparative degree|initialism|abbreviation|acronym|contraction|feminine singular|feminine plural|masculine plural) of ([^:,;(“]+)/;
function sensesHtml(d, [kind, h, list], es) {
  const [g, forms] = h.split('|'), gender = { m: 'masculine', f: 'feminine', 'm pl': 'masculine plural', 'f pl': 'feminine plural', 'm sg': 'masculine', 'f sg': 'feminine' }[g] || (g ? 'masculine or feminine' : '');
  const one = s => {
    const ref = s[0].match(LINKED), to = ref && byWord(d, ref[1].trim())[0];
    return `<li class="${s[4] ? 'sub' : ''}">${s[1] ? `<span class="label">${esc(s[1])}</span> ` : ''}${esc(tidyGloss(s[0]))}${to && to.word !== es ? ` ${wordLink(to.word, `See ${esc(to.word)}`, 'see')}` : ''}${s[2] ? `<span class="eg"><span lang="es">${esc(s[2])}</span><br>${esc(s[3])}</span>` : ''}</li>`;
  };
  return `<h3>${esc([kind[0].toUpperCase() + kind.slice(1), gender].filter(Boolean).join(', '))}</h3>${forms ? `<p class="soft small">${esc(forms)}</p>` : ''}<ol class="senses">${list.slice(0, 5).map(one).join('')}</ol>${list.length > 5 ? reveal(plural(list.length - 5, 'more meaning'), `<ol class="senses" start="6">${list.slice(5).map(one).join('')}</ol>`) : ''}`;
}
// "piso" → "el piso". Nouns go on a card with their article; el agua and el hambre are feminine but take "el".
function cardWord(e) {
  const b = e.blocks[0]; if (!b || b[0] !== 'noun') return e.word;
  const g = b[1].split('|')[0], stressedA = /^h?á|^(agua|aula|alma|arma|hambre|área|águila|ala|ancla|hada|habla|hacha|asma|ave|arpa|alba|arca|ama|haba|aria|asa|ansia|ascua|aya|haya|alza)$/.test(e.word);
  return ({ m: 'el ', f: stressedA ? 'el ' : 'la ', 'm pl': 'los ', 'f pl': 'las ' }[g] || '') + e.word;
}
async function wordPage(word) {
  const d = await openDict(), all = byWord(d, word), e = all.find(x => x.word === word) || all[0], k = keyOf(word);
  if (!e) { asked = word; return dictPage(); }
  const forms = (await formsOf(d, word)).filter(f => f.form === e.word.toLowerCase() && f.of !== e.word && d.at.has(keyOf(f.of)));
  state.looked = [e.word, ...(state.looked || []).filter(w => w !== e.word)].slice(0, 20); save();
  const phrases = []; const has = ` ${k} `;
  for (let i = 0; i < d.keys.length && phrases.length < 10; i++) if (d.keys[i].length > k.length && d.keys[i].includes(' ') && ` ${d.keys[i]} `.includes(has)) phrases.push(entry(d, i));
  const own = d.own.filter(w => w.k.includes(has)).sort((a, b) => a.k.length - b.k.length).slice(0, 4), es = cardWord(e), kept = !!(state.mine || {})[es];
  const others = all.filter(x => x !== e).slice(0, 4);
  return `${link('dictionary', '‹ Dictionary', 'back')}<div class="split"><h1 lang="es">${esc(es)}</h1>${sayBtn(es)}</div><p class="big">${esc(brief(e))}</p>
    <button type="button" class="wide${kept ? '' : ' primary'}" data-do="keep" data-x="${esc(JSON.stringify([es, brief(e)]))}">${kept ? 'In my word cards (tap to remove)' : 'Add to my word cards'}</button>
    ${e.blocks.map(b => sensesHtml(d, b, e.word)).join('')}
    ${forms.length ? `<h3>Also a form of</h3>${forms.slice(0, 4).map(f => formRow(d, f)).join('')}` : ''}
    ${await verbHtml(d, e.word)}
    ${own.length ? `<h3>In your lessons</h3>${own.map(w => pairRow([w.es, w.en])).join('')}` : ''}
    ${phrases.length ? `<h3>Phrases</h3>${phrases.map(p => wordRow(p.word, brief(p))).join('')}` : ''}
    ${others.length ? `<h3>Looks similar</h3>${others.map(p => wordRow(p.word, brief(p))).join('')}` : ''}<p class="soft small">${SOURCE}</p>`;
}

/* Tap a word in a Spanish text to see what it means. */
const WORDCHAR = /[\p{L}\p{M}]/u;
function wordAt(x, y) {
  const r = document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null, n = r && r.startContainer;
  if (!n || n.nodeType !== 3 || !n.parentElement.closest('[lang=es]')) return null;
  const t = n.data; let a = r.startOffset, z = a;
  while (a && WORDCHAR.test(t[a - 1])) a--;
  while (z < t.length && WORDCHAR.test(t[z])) z++;
  if (a === z) return null;
  r.setStart(n, a); r.setEnd(n, z);
  if (![...r.getClientRects()].some(b => x >= b.left - 6 && x <= b.right + 6 && y >= b.top - 6 && y <= b.bottom + 6)) return null;
  const part = s => s.split(/[^\p{L}\p{M} ]/u), list = s => s.split(' ').filter(Boolean); // only words of the same sentence
  return { word: t.slice(a, z), before: list(part(t.slice(0, a)).pop()).slice(-3), after: list(part(t.slice(z))[0]).slice(0, 3) };
}
// The longest phrase around the word that has its own entry: buenos → buenos días.
async function phraseAround(d, { word, before, after }) {
  const ws = [...before, word, ...after], at = before.length;
  for (let n = Math.min(5, ws.length); n > 1; n--) for (let i = Math.max(0, at - n + 1); i <= at && i + n <= ws.length; i++) { const e = await phraseOf(d, ws.slice(i, i + n)); if (e && (e.main || /[^ ]{4}/.test(e.word))) return e; }
  return null;
}
async function peekWord(at) {
  const { word } = at; let h;
  try {
    const d = await openDict(), exact = byWord(d, word), forms = (await formsOf(d, word)).filter(f => d.at.has(keyOf(f.of))), low = word.toLowerCase();
    const same = exact.filter(e => e.word.toLowerCase() === low), list = same.length ? same : forms.some(f => f.form === low) ? [] : exact;
    const phrase = await phraseAround(d, at);
    const own = list.slice(0, 2).map(e => wordRow(e.word, brief(e))).join(''), formOf = forms.filter(f => f.form === low || !list.length).slice(0, 2).map(f => formRow(d, f)).join('');
    h = (phrase ? wordRow(phrase.word, brief(phrase), 'phrase') : '') + (formWins(d, exact, forms, low) ? formOf + own : own + formOf) || '<p>No reliable entry for this word. It may be a name.</p>';
  } catch (e) { h = '<p>The dictionary is not saved on your phone yet. Connect to the internet once.</p>'; }
  $('sheet').innerHTML = `<div class="split"><h2 lang="es">${esc(word)}</h2><button type="button" class="round" data-do="closeSheet" aria-label="Close">✕</button></div>${h}`;
  $('sheet').hidden = false;
}
const closeSheet = () => { const s = $('sheet'); if (s) s.hidden = true; };

/* ---------- taps ---------- */
const blockAt = el => { const s = el.closest('[data-b]'), k = s.dataset.b; return { el: s, k, b: sectionNow.blocks[+k.split('.')[1]] }; };
function redraw({ el, k, b }, focusKey) {
  // Keep opened hints open when a block is drawn again.
  const open = [...el.querySelectorAll('details')].map(d => d.open);
  const t = document.createElement('div'); t.innerHTML = blockHtml(b, k, record(day.day));
  const fresh = t.firstElementChild;
  if (fresh.querySelectorAll('details').length === open.length) fresh.querySelectorAll('details').forEach((d, i) => { d.open = open[i]; });
  el.replaceWith(fresh);
  if (focusKey) { const q = fresh.querySelector(`[data-k="${focusKey}"]`); if (q) q.focus({ preventScroll: true }); }
  return fresh;
}
function judge(b, key, rec) { // remember wrong answers for "Fix my mistakes"
  const id = `${day.day}|${key}`, it = b.items[+key.split('.')[2]];
  if (isRight(it, rec, key)) delete state.miss[id]; else state.miss[id] = 1;
}
function give(el, value) {
  const q = el.closest('.q'), key = q.dataset.k;
  if (session) {
    session.rec.a[key] = value;
    const x = session.list[session.i];
    if (x.miss && isRight(x.item, session.rec, key)) delete state.miss[x.miss];
    studied(); drawSession(); return;
  }
  const at = blockAt(el), rec = record(day.day);
  rec.a[key] = value;
  if (!isExam(at.b)) judge(at.b, key, rec);
  studied(); redraw(at, key);
}
function lay(b, x, off) { // put a word tile in the answer, or take it out
  const key = b.closest('.q').dataset.k, at = session ? null : blockAt(b), item = itemOf(b), rec = at && isExam(at.b) ? record(day.day) : null;
  const on = laid(item, rec ? rec.a[key] : drafts.get(item));
  if (off) on.splice(on.indexOf(+x), 1); else on.push(+x);
  const v = on.map(i => item.tiles[i]).join(' ');
  if (!rec) drafts.set(item, v); else if (v) rec.a[key] = v; else delete rec.a[key];
  studied(); if (at) redraw(at, key); else drawSession();
}
const itemOf = b => (session ? session.list[session.i].item : blockAt(b).b.items[+b.closest('.q').dataset.k.split('.')[2]]);
const DO = {
  say: (b, x) => say([{ text: x, who: 'F' }], rate(), b),
  slow: (b, x) => say([{ text: x, who: 'F' }], 0.5, b),
  lines: b => say(blockAt(b).b.lines, rate(), b),
  play: (b, x) => {
    const at = blockAt(b), [i, slow] = x.split(',');
    if (!say(at.b.tracks[i].lines, slow ? 0.6 : 0.9, b) || slow) return;
    const n = plays[at.k + i] = (plays[at.k + i] || 0) + 1;
    b.querySelector('span').textContent = n < 2 ? 'Listen (2 of 2)' : 'Listen again';
  },
  trackOf: b => say(session.list[session.i].track.lines, 0.9, b),
  pick: (b, x) => give(b, +x),
  tile: (b, x) => lay(b, x),
  untile: (b, x) => lay(b, x, true),
  built: b => { const it = itemOf(b), v = drafts.get(it); if (!v) return toast('Tap the words first.'); drafts.delete(it); give(b, v); },
  gap: (b, x) => { const at = blockAt(b); aim = `${at.k}.${x}`; delete record(day.day).a[aim]; save(); redraw(at); },
  fill: (b, x) => {
    const at = blockAt(b), rec = record(day.day), free = at.b.items.map((_, i) => `${at.k}.${i}`).filter(key => rec.a[key] === undefined);
    if (!free.length) return toast('Every gap is full. Tap a word in the text to take it out.');
    rec.a[free.includes(aim) ? aim : free[0]] = +x; aim = ''; studied(); redraw(at);
  },
  mine: b => {
    const key = b.closest('.q').dataset.k;
    if (session) { session.rec.o[key] = 1; const m = session.list[session.i].miss; if (m) delete state.miss[m]; save(); return drawSession(); }
    const at = blockAt(b), rec = record(day.day); rec.o[key] = 1; judge(at.b, key, rec); save(); redraw(at, key);
  },
  check: b => {
    const at = blockAt(b), rec = record(day.day), blank = at.b.items.filter((_, i) => rec.a[`${at.k}.${i}`] === undefined).length;
    if (blank && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Check anyway'; return toast(`${plural(blank, 'question')} left blank. A wrong answer costs nothing in the exam, so guess.`); }
    rec.c[at.k] = 1; at.b.items.forEach((_, i) => judge(at.b, `${at.k}.${i}`, rec));
    studied(); redraw(at).scrollIntoView({ block: 'start' });
  },
  again: b => {
    const at = blockAt(b), rec = record(day.day);
    at.b.items.forEach((_, i) => { delete rec.a[`${at.k}.${i}`]; delete rec.o[`${at.k}.${i}`]; }); delete rec.c[at.k];
    save(); redraw(at).scrollIntoView({ block: 'start' });
  },
  copyDay: () => copy(resultsText(), 'Copied. Paste it in your DELE A2 project.'),
  step: (b, x) => { record(day.day).s[sectionNow.id] = 1; studied(); go(`day/${day.day}/${x}`); },
  finish: () => {
    const r = record(day.day);
    if (r.done) { delete r.done; save(); return render(); }
    r.done = dubaiDate(); day.sections.forEach(s => { r.s[s.id] = 1; }); studied(); confetti(); render();
    toast(`¡Muy bien! ${plural(streak(), 'day')} in a row.`);
  },
  keep: (b, x) => {
    const [es, en] = JSON.parse(x);
    if (state.mine[es]) delete state.mine[es]; else state.mine[es] = en;
    save(); const on = !!state.mine[es];
    b.textContent = on ? 'In my word cards (tap to remove)' : 'Add to my word cards'; b.classList.toggle('primary', !on);
    if (on) toast('Added. You will find it in Words.');
  },
  closeSheet,
  browseAll: (b, x) => browseTo({ all: !!x }),
  letter: async (b, x) => { const below = b.classList.contains('wide'); await browseTo({ letter: x }); if (below) $('az').scrollIntoView(); },
  from: (b, x) => browseTo({ from: x }),
  flip: () => { session.open = true; drawSession(); },
  grade: (b, x) => {
    const s = session, w = s.list[s.i], r = state.srs[w.es] || { b: 0 }, again = s.list.indexOf(w) < s.i;
    if (+x) { if (!again) { r.b = Math.min(r.b + 1, 5); s.known++; } r.d = addDays(dubaiDate(), Math.max(1, STEPS[r.b])); } else { r.b = 0; r.d = dubaiDate(); s.list.push(w); }
    state.srs[w.es] = r; s.i++; s.open = false; studied(); drawSession();
  },
  pair: (b, x) => {
    const s = session, at = c => (c[0] === 'l' ? s.left : s.right)[+c.slice(1)];
    if (!s.start) s.start = Date.now();
    if (x[0] === 'l') say([{ text: at(x).say || at(x).es, who: 'F' }], rate());
    if (!s.sel || s.sel[0] === x[0]) { s.sel = x; return drawSession(); }
    const ok = at(s.sel) === at(x), first = s.sel; s.sel = null;
    if (ok) s.got.add(at(x)); else s.slips++;
    studied(); drawSession();
    if (!ok) [first, x].forEach(c => app.querySelector(`[data-x="${c}"]`).classList.add('shake'));
    if (s.got.size === s.left.length) {
      const sec = Math.round((Date.now() - s.start) / 1000), best = state.best.match, record = !best || sec < best;
      if (record) { state.best.match = sec; save(); confetti(); }
      $('session').innerHTML = endCard(record ? '¡Nuevo récord!' : '¡Muy bien!', `${sec} seconds, ${s.slips ? plural(s.slips, 'slip') : 'no slips'}. ${record ? '' : `Your best is ${best} seconds.`}`);
    }
  },
  nextQ: () => { session.i++; hush(); drawSession(); scrollTo(0, 0); },
  key: (b, x) => {
    const el = b.closest('.typed').querySelector('input');
    el.setRangeText(x, el.selectionStart, el.selectionEnd, 'end'); el.focus(); el.dispatchEvent(new Event('input', { bubbles: true }));
  },
  theme: () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; setTheme(); save(); },
  skipName: () => { state.skipName = true; save(); render(); },
  retry: () => (config ? render() : start()),
  answer: (b, x) => {
    const box = b.closest('.q'), q = questions[+box.dataset.q], o = +x, right = o === q.item.answer;
    if (q.picked !== null) return;
    q.picked = o;
    box.querySelectorAll('.opt').forEach(e => { e.disabled = true; if (+e.dataset.x === q.item.answer) e.classList.add('right'); else if (e === b) e.classList.add('wrong'); });
    const why = box.querySelector('.why'); why.hidden = false; why.classList.add(right ? 'good' : 'bad');
    why.innerHTML = `<b>${right ? '¡Correcto!' : 'Not quite.'}</b><p>${esc(q.item.why || '')}</p>`;
    studied(); if (q.group === 'quiz') quizScore();
  },
  shortPlay: (b, x) => { const [i, n, slow] = x.split(','); say(lesson.exam[i].tracks[n].lines, slow ? 0.6 : 0.9, b); },
  shortDone: b => {
    const n = lesson.day; if (state.done[n]) delete state.done[n]; else state.done[n] = dubaiDate();
    save(); const on = !!state.done[n];
    b.textContent = on ? 'Done (tap to undo)' : 'Mark as done'; b.classList.toggle('primary', !on);
    if (on) toast(`¡Muy bien! ${plural(streak(), 'day')} in a row.`);
  },
};
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-do]');
  if (b) { if (DO[b.dataset.do]) DO[b.dataset.do](b, b.dataset.x); return; }
  if (e.target.closest('#sheet, a, button, input, textarea, summary, label')) return;
  closeSheet();
  if (here[0] !== 'day' && here[0] !== 'short' && !session) return;
  const tapped = wordAt(e.clientX, e.clientY); if (!tapped) return;
  const s = e.target.closest('[data-b]'), at = s && blockAt(s);
  if (at && (at.b.exam || at.b.test) && at.b.items && !peek(day.day).c[at.k]) return toast('This is a test. Check your answers first, then tap any word to see its meaning.');
  peekWord(tapped);
});
// Tapping an accent key must not take the keyboard away from the text box.
app.addEventListener('pointerdown', e => { if (e.target.closest('.keys')) e.preventDefault(); });
app.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target;
  if (f.dataset.do === 'type') {
    const v = f.querySelector('input').value.trim(); if (!v) return toast('Type your answer first.');
    const key = f.closest('.q').dataset.k; give(f, v);
    const done = app.querySelector(`[data-k="${key}"]`), next = done && done.nextElementSibling && done.nextElementSibling.querySelector('input[type=text]');
    if (next) next.focus({ preventScroll: true });
  } else if (f.dataset.do === 'who') {
    state.name = f.elements.name.value.trim();
    state.city = f.elements.city.value.trim(); if (f.elements.slow) state.slow = f.elements.slow.checked;
    save(); days.clear(); toast('Saved on this phone.'); render();
  }
});
let askTimer;
app.addEventListener('input', async e => {
  const el = e.target, k = el.dataset.do;
  if (k === 'answer') { const r = record(day.day), q = el.closest('.q').dataset.k, v = el.value.trim(); if (v) r.a[q] = v; else delete r.a[q]; save(); }
  else if (k === 'ask') {
    asked = el.value; clearTimeout(askTimer);
    askTimer = setTimeout(async () => { const q = asked, d = await openDict(), h = await searchHtml(d, q); if (q === asked && $('found')) $('found').innerHTML = h; }, 150);
  }
  else if (k === 'find') { const v = el.value, ws = await pool(); if ($('book')) $('book').innerHTML = bookHtml(ws, v); }
});
addEventListener('hashchange', () => config && render());
// iPhones keep the app in memory: when it is reopened on a new day, refresh the Today screen.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return hush();
  if (config && !here.length && openedOn !== dubaiDate()) start();
});

/* ---------- start ---------- */
// Saves everything on this phone. Lessons are fetched again once a day, so a corrected lesson replaces the old copy.
const offline = { have: 0, total: 0, failed: false };
const offlineText = () => (offline.total && offline.have === offline.total ? '✓ Everything is saved on this phone.'
  : offline.failed ? 'Not everything is saved for offline use yet. Open the app with internet to finish.' : `Saving the app for offline use: ${offline.have} of ${offline.total || '…'} files. Keep it open for a moment.`);
function tellOffline() { const p = $('offline'); if (p) p.textContent = offlineText(); }
async function saveOffline() {
  const c = await savedCache(); if (!c) return;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  const stamp = `${dubaiDate()} ${config.daysReady} ${config.version}`, fresh = state.fresh !== stamp;
  const files = ['./', 'main.css', 'main.js', 'config.json', 'curriculum.json', 'plan.json', 'manifest.json'];
  for (let n = 1; n <= config.daysReady; n++) files.push(dayUrl(n));
  for (let n = 1; n <= config.lessonsReady; n++) files.push(lessonUrl(n));
  const ready = await c.match(DICT_READY); let index = ready && await ready.json(), newest = index;
  try { newest = await getJson('dict/index.json'); } catch (e) { /* offline: keep what is saved */ }
  const parts = newest ? [...newest.entries, newest.verbs, ...Object.values(newest.forms)].map(f => 'dict/' + f) : ['dict/index.json'];
  Object.assign(offline, { have: 0, total: files.length + parts.length, failed: false });
  const keep = async (url, again) => {
    const hit = await c.match(url);
    if (!hit || again) try { const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error(url); await c.put(url, r); } catch (e) { if (!hit) { offline.failed = true; return; } }
    offline.have++; tellOffline();
  };
  for (const f of files) {
    await keep(f, fresh && /^(days|lessons)/.test(f));
    if (f.startsWith('days/')) try { // pictures of the day
      const pics = []; eachBlock(await getDay(+f.slice(9, 12)), b => { if (b.image) pics.push(b.image.src); });
      offline.total += pics.length; for (const p of pics) await keep(p, fresh);
    } catch (e) { offline.failed = true; }
  }
  for (const f of parts) await keep(f);
  tellOffline();
  if (offline.have < offline.total) return;
  if (navigator.onLine) { state.fresh = stamp; save(); }
  const v = JSON.stringify(newest);
  if (JSON.stringify(index) !== v) { // the new dictionary is complete: use it and drop the old one
    await c.put(DICT_READY, new Response(v)); dictLoad = null; dictTexts.clear();
    for (const r of await c.keys()) { const f = new URL(r.url).pathname.split('/dict/')[1]; if (f && f.endsWith('.txt') && !parts.includes('dict/' + f)) await c.delete(r); }
  }
}
// config.json is newer than this script: fetch the new script and open the app again, once, so nobody has to open it twice.
async function newVersion() {
  try {
    if (!config.version || config.version <= VERSION || sessionStorage.getItem('version') === String(config.version)) return false;
    sessionStorage.setItem('version', config.version);
    const c = await savedCache();
    for (const f of ['main.js', 'main.css', './']) { const r = await fetch(f, { cache: 'reload' }); if (!r.ok) return false; if (c) await c.put(f, r); }
    location.reload(); return true;
  } catch (e) { return false; }
}
async function start() {
  setTheme();
  try {
    [config, plan, curriculum] = await Promise.all(['config.json', 'plan.json', 'curriculum.json'].map(getJson));
  } catch (e) {
    app.innerHTML = '<div class="notice"><p>Could not load the lessons. Check your internet connection.</p><button type="button" class="primary" data-do="retry">Try again</button></div>';
    return;
  }
  if (await newVersion()) return;
  lessons.clear(); days.clear();
  if (!$('sheet')) document.body.insertAdjacentHTML('beforeend', '<aside id="sheet" role="dialog" aria-label="Meaning" hidden></aside>');
  await render();
  saveOffline().catch(() => { offline.failed = true; tellOffline(); });
}
if ('serviceWorker' in navigator) {
  // A new version arrived while the app was opening: show it now, unless the learner is already busy.
  let busy = !navigator.serviceWorker.controller; addEventListener('pointerdown', () => { busy = true; }, { once: true });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!busy) { busy = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
start();
