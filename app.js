'use strict';
const CACHE = 'dele-a2';
const $ = id => document.getElementById(id);
const app = $('app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NAMES = { reading: 'Reading', listening: 'Listening', writing: 'Writing', speaking: 'Speaking' };

let config, curriculum, lesson, questions = [], openedOn;
const lessons = new Map();

/* ---------- saved progress (stays on this phone) ---------- */
const KEY = 'dele-a2-progress';
let state = { done: {}, scores: {}, texts: {}, theme: 'dark' };
try { state = Object.assign(state, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* start fresh */ }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { toast('Could not save on this phone.'); }
}

/* ---------- dates: everything uses Dubai time (UTC+4, no clock changes) ---------- */
const dubaiDate = (t = Date.now()) => new Date(t + 4 * 3600e3).toISOString().slice(0, 10);
const dayDiff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const todayNumber = () => dayDiff(config.startDate, dubaiDate()) + 1;
const niceDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

function streak() {
  const dates = new Set(Object.values(state.done));
  let t = Date.now(), n = 0;
  if (!dates.has(dubaiDate(t))) t -= 864e5;
  while (dates.has(dubaiDate(t))) { n++; t -= 864e5; }
  return n;
}

/* ---------- loading ---------- */
async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return r.json();
}
const lessonUrl = n => 'lessons/day-' + String(n).padStart(3, '0') + '.json';
async function getLesson(n) {
  if (!lessons.has(n)) lessons.set(n, await getJson(lessonUrl(n)));
  return lessons.get(n);
}

/* ---------- Spanish voice ---------- */
const synth = window.speechSynthesis;
let voices = [], speaking = [];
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
function say(lines, rate) {
  if (!synth) return toast('This browser has no built-in voice.');
  loadVoices();
  synth.cancel();
  // Keep references: iOS Safari can drop utterances that are garbage collected.
  speaking = lines.map(l => {
    const u = new SpeechSynthesisUtterance(l.text.replace(/ \/ /g, ', ')); // do not read "/" aloud
    const v = voiceFor(l.who);
    u.lang = 'es-ES'; u.rate = rate;
    if (v) u.voice = v;
    if (l.who === 'M' && (!v || v === voiceFor('F'))) u.pitch = 0.7;
    return u;
  });
  speaking.forEach(u => synth.speak(u));
  if (synth.getVoices().length && !voices.length) toast('No Spain Spanish voice found. Add "Spanish (Spain)" in iPhone Settings > Accessibility, in the spoken voices section.');
}

let toastTimer;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 5000);
}

/* ---------- questions ---------- */
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function question(item, group, fixed) {
  const order = item.options.map((_, i) => i);
  if (!fixed) shuffle(order);
  const id = questions.push({ item, group, order, picked: null }) - 1;
  const big = item.options.every(o => [...o].length <= 3 && /\p{Extended_Pictographic}/u.test(o));
  return `<div class="q" data-q="${id}"><p>${esc(item.q)}</p>` +
    order.map((o, i) => `<button type="button" class="opt${big ? ' big' : ''}" data-o="${o}">${'ABCDEFGHIJK'[i]}) ${esc(item.options[o])}</button>`).join('') +
    `<p class="why" hidden></p></div>`;
}
function answer(btn) {
  const box = btn.closest('.q'), q = questions[+box.dataset.q], o = +btn.dataset.o;
  if (q.picked !== null) return;
  q.picked = o;
  box.querySelectorAll('.opt').forEach(b => {
    b.disabled = true;
    if (+b.dataset.o === q.item.answer) b.classList.add('right');
    else if (b === btn) b.classList.add('wrong');
  });
  const why = box.querySelector('.why');
  why.textContent = (o === q.item.answer ? '✓ Correct. ' : '✗ Not quite. ') + (q.item.why || '');
  why.hidden = false;
  if (q.group === 'quiz') quizScore();
}
function quizScore() {
  const qs = questions.filter(q => q.group === 'quiz');
  const got = qs.filter(q => q.picked === q.item.answer).length, left = qs.filter(q => q.picked === null).length;
  $('score').textContent = left ? `${got} correct, ${left} to go` : `Your score: ${got} / ${qs.length}`;
  if (!left) { state.scores[lesson.day] = { got, total: qs.length }; save(); }
}

/* ---------- sections ---------- */
const sayBtn = (text, label) => `<button type="button" class="say" data-say="${esc(text)}" aria-label="Hear ${esc(label || text)}">🔊</button>`;
const card = (title, body, open) => `<details class="card"${open ? ' open' : ''}><summary><h2>${title}</h2></summary><div class="body">${body}</div></details>`;
const pair = x => `<div class="word"><div><div class="es" lang="es">${esc(x.es)}</div><div>${esc(x.en)}</div></div>${sayBtn(x.es)}</div>`;

const vocabHtml = v => v.map(w => `<div class="word"><div>
  <div class="es" lang="es">${esc(w.es)}</div><div>${esc(w.en)}</div>
  <div class="small" lang="es">${esc(w.ex)}</div><div class="small soft">${esc(w.exEn)}</div>
  ${w.tl ? `<div class="tl">🇵🇭 ${esc(w.tl)}</div>` : ''}</div>${sayBtn(w.es + '. ' + w.ex, w.es)}</div>`).join('');

function grammarHtml(g) {
  const t = g.table;
  return `<h3>${esc(g.title)}</h3>` + g.explain.map(p => `<p>${esc(p)}</p>`).join('') +
    (t ? `<div class="scroll"><table><thead><tr>${t.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '') +
    '<h3>Examples</h3>' + g.examples.map(pair).join('') +
    '<h3>Common mistakes</h3>' + g.mistakes.map(m => `<p><span class="no">${esc(m.wrong)}</span> → <span class="yes">${esc(m.right)}</span><br><span class="small soft">${esc(m.why)}</span></p>`).join('');
}

function examHtml(t, i) {
  let h = `<section class="task"><h3>${NAMES[t.test]} · ${esc(t.task)}</h3><p lang="es">${esc(t.instructions)}</p><p class="small soft">${esc(t.instructionsEn)}</p>`;
  if (t.note) h += `<p class="small soft">${esc(t.note)}</p>`;
  if (t.test === 'reading') h += t.texts.map(x => `<div class="text" lang="es">${x.title ? `<b>${esc(x.title)}</b>` : ''}${esc(x.text)}</div>`).join('');
  if (t.test === 'listening') h += t.tracks.map((x, n) => `<div class="text track"><b>${esc(x.label)}</b>
    <div class="row"><button type="button" class="primary" data-play="${i},${n}">▶ Play</button><button type="button" data-play="${i},${n},slow">Slow</button><button type="button" data-stop>■ Stop</button></div>
    <button type="button" data-reveal>Show transcript</button><div lang="es" hidden>${x.lines.map(l => esc((l.name ? l.name + ': ' : '') + l.text)).join('\n')}</div></div>`).join('');
  if (t.items) return h + t.items.map(q => question(q, 'exam', t.fixed)).join('') + '</section>';
  if (t.scene) h += `<div class="scene" role="img" aria-label="${esc(t.sceneEn)}">${esc(t.scene)}</div><p class="small soft">${esc(t.sceneEn)}</p>`;
  h += `<ul>${t.bullets.map(b => `<li lang="es">${esc(b)}</li>`).join('')}</ul>`;
  if (t.test === 'writing') h += `<p><b>${t.words[0]}–${t.words[1]} words</b></p>
    <textarea data-text="${i}" aria-label="Your text" lang="es" placeholder="Escribe aquí…">${esc(state.texts[lesson.day + '-' + i] || '')}</textarea><p class="small soft" data-count="${i}"></p>
    <h3>Check your text</h3><ul>${t.checklist.map(c => `<li>${esc(c)}</li>`).join('')}</ul>`;
  else h += `<div class="row"><button type="button" data-timer="${t.prep * 60}">⏱ Prepare: ${t.prep} min</button><button type="button" data-timer="${t.talk * 60}">🎤 Speak: ${t.talk} min</button></div>`;
  return h + `<button type="button" data-reveal>Show model answer</button><div hidden><div class="text" lang="es">${esc(t.model)}</div>
    <button type="button" data-say="${esc(t.model)}">🔊 Hear it</button><p class="small soft">${esc(t.modelEn)}</p></div></section>`;
}

async function reviewHtml(l) {
  let h = '';
  for (const back of l.review.daysBack) {
    const n = l.day - back;
    if (n < 1) continue;
    let old; try { old = await getLesson(n); } catch (e) { continue; }
    const v = old.vocab, start = (l.day * 3) % v.length;
    h += `<h3>From day ${n} (${back} day${back > 1 ? 's' : ''} ago)</h3>`;
    for (let k = 0; k < 3; k++) {
      const w = v[(start + k) % v.length], toEn = k % 2 === 0, f = toEn ? 'en' : 'es';
      const others = shuffle(v.filter(x => x[f] !== w[f])).slice(0, 2).map(x => x[f]);
      h += question({ q: toEn ? `What does “${w.es}” mean?` : `How do you say “${w.en}”?`, options: [w[f], ...others], answer: 0, why: `${w.es} = ${w.en}. ${w.ex}` }, 'review');
    }
  }
  return h || '<p>Nothing to review yet. From tomorrow, words from earlier days come back here 1, 3, 7 and 14 days later.</p>';
}

/* ---------- screens ---------- */
let renderId = 0;
async function show(n, notice) {
  const id = ++renderId;
  stopAll();
  let l;
  try { l = await getLesson(n); } catch (e) {
    app.innerHTML = '<div class="notice"><p>This lesson is not saved on your phone yet. Connect to the internet once and try again.</p><button type="button" class="primary" data-retry>Try again</button></div>';
    return;
  }
  if (id !== renderId) return;
  lesson = l; questions = [];
  const left = dayDiff(dubaiDate(), config.examDate), s = streak(), sc = state.scores[n];
  const review = await reviewHtml(l);
  if (id !== renderId) return;
  app.innerHTML = `<div class="top"><span class="soft">🔥 ${s} day${s === 1 ? '' : 's'} in a row${left > 0 ? ` · ${left} days to exam` : ''}</span><button type="button" id="theme" aria-label="Switch light or dark mode">◐</button></div>
    ${notice ? `<div class="notice">${esc(notice)}</div>` : ''}
    <p class="soft">Day ${l.day} · ${niceDate(l.date)}</p><h1>${esc(l.theme)}${state.done[n] ? ' ✅' : ''}</h1>
    <p>${esc(l.goal)}</p><p class="soft">About ${l.minutes} minutes · Exam: ${l.tests.map(t => NAMES[t]).join(', ')}</p>` +
    card('1. Words', vocabHtml(l.vocab), true) +
    card('2. Grammar', grammarHtml(l.grammar)) +
    card('3. Useful phrases', `<p>${esc(l.phrases.situation)}</p>` + l.phrases.items.map(pair).join('')) +
    card('4. Exam practice', l.exam.map(examHtml).join('')) +
    card('5. Quick quiz', `<p id="score" class="soft">${sc ? `Last score: ${sc.got} / ${sc.total}` : `${l.quiz.length} questions`}</p>` + l.quiz.map(q => question(q, 'quiz')).join('')) +
    card('6. Remember these?', review) +
    `<button type="button" class="done ${state.done[n] ? '' : 'primary'}" id="done">${state.done[n] ? '✅ Done (tap to undo)' : 'Mark as done'}</button>`;
  app.querySelectorAll('textarea').forEach(countWords);
  $('prev').disabled = n <= 1; $('next').disabled = n >= config.lessonsReady;
  scrollTo(0, 0);
}
function showToday() {
  openedOn = dubaiDate();
  const t = todayNumber(), last = config.lessonsReady;
  if (t < 1) return show(1, 'Your plan has not started yet. Here is day 1.');
  if (openedOn === config.examDate) return show(last, '¡Mucha suerte! Today is your exam day.');
  if (t > last) return show(last, `Day ${t} is not written yet, so this is the latest lesson (day ${last}). Open Claude Code and say “add the next 14 days”.`);
  return show(t);
}
function showList() {
  renderId++; stopAll();
  const t = todayNumber();
  app.innerHTML = '<h1>All days</h1><p class="soft">✅ = completed</p>' + curriculum.days.map(d => {
    const ready = d.day <= config.lessonsReady, sc = state.scores[d.day];
    return `<button type="button" class="day${d.day === t ? ' now' : ''}" data-day="${d.day}"${ready ? '' : ' disabled'}><span>${d.day}. ${esc(d.theme)}</span><span class="small">${state.done[d.day] ? '✅' : ''}${sc ? ` ${sc.got}/${sc.total}` : ''}${ready ? '' : 'soon'}</span></button>`;
  }).join('');
  $('prev').disabled = $('next').disabled = true;
  const now = app.querySelector('.now'); if (now) now.scrollIntoView({ block: 'center' });
}

/* ---------- small tools ---------- */
function countWords(el) {
  const i = el.dataset.text, n = (el.value.match(/\S+/g) || []).length;
  app.querySelector(`[data-count="${i}"]`).textContent = `${n} word${n === 1 ? '' : 's'}`;
}
let ticking, timerBtn;
function stopTimer() {
  clearInterval(ticking);
  if (timerBtn) timerBtn.textContent = timerBtn.dataset.label;
  timerBtn = null;
}
function stopAll() { stopTimer(); if (synth) synth.cancel(); }
function timer(btn) {
  const same = btn === timerBtn;
  stopTimer();
  if (same) return;
  timerBtn = btn; btn.dataset.label = btn.textContent;
  const end = Date.now() + btn.dataset.timer * 1000;
  const tick = () => {
    const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    btn.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · tap to stop`;
    if (!s) { stopTimer(); toast('Time is up.'); }
  };
  tick(); ticking = setInterval(tick, 250);
}
function setTheme() {
  document.documentElement.dataset.theme = state.theme;
  document.querySelector('meta[name=theme-color]').content = state.theme === 'dark' ? '#14171c' : '#f5f4f0';
}

/* ---------- taps ---------- */
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (b.classList.contains('opt')) answer(b);
  else if (d.say) say([{ text: d.say, who: 'F' }], 0.85);
  else if (d.play) { const [i, n, slow] = d.play.split(','); say(lesson.exam[i].tracks[n].lines, slow ? 0.6 : 0.9); }
  else if ('stop' in d) { if (synth) synth.cancel(); }
  else if ('reveal' in d) {
    const x = b.nextElementSibling; x.hidden = !x.hidden;
    b.textContent = b.textContent.replace(/^(Show|Hide)/, x.hidden ? 'Show' : 'Hide');
  }
  else if (d.timer) timer(b);
  else if (d.day) show(+d.day);
  else if ('retry' in d) start();
  else if (b.id === 'theme') { state.theme = state.theme === 'dark' ? 'light' : 'dark'; setTheme(); save(); }
  else if (b.id === 'done') {
    if (state.done[lesson.day]) delete state.done[lesson.day]; else state.done[lesson.day] = dubaiDate();
    save();
    const on = !!state.done[lesson.day], s = streak();
    b.textContent = on ? '✅ Done (tap to undo)' : 'Mark as done'; b.classList.toggle('primary', !on);
    if (on) toast(`¡Muy bien! ${s} day${s === 1 ? '' : 's'} in a row.`);
  }
});
app.addEventListener('input', e => {
  if (!e.target.dataset.text) return;
  countWords(e.target); state.texts[lesson.day + '-' + e.target.dataset.text] = e.target.value; save();
});
$('prev').onclick = () => lesson && show(lesson.day - 1);
$('next').onclick = () => lesson && show(lesson.day + 1);
$('today').onclick = () => config && showToday();
$('list').onclick = () => config && showList();
// iPhones keep the app in memory: when it is reopened on a new day, jump to the new lesson.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && config && openedOn !== dubaiDate()) start();
});

/* ---------- start ---------- */
async function saveOffline() {
  if (!('caches' in window)) return;
  const c = await caches.open(CACHE);
  for (let n = 1; n <= config.lessonsReady; n++) if (!(await c.match(lessonUrl(n)))) await c.add(lessonUrl(n));
}
async function start() {
  setTheme();
  try {
    [config, curriculum] = await Promise.all([getJson('config.json'), getJson('curriculum.json')]);
  } catch (e) {
    app.innerHTML = '<div class="notice"><p>Could not load the lessons. Check your internet connection.</p><button type="button" class="primary" data-retry>Try again</button></div>';
    return;
  }
  lessons.clear();
  await showToday();
  saveOffline().catch(() => {});
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
start();
