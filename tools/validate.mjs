// Checks every day, lesson and plan file. Run from the project folder: node tools/validate.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const problems = [];
const bad = (where, msg) => problems.push(`${where}: ${msg}`);
const read = f => { try { return JSON.parse(readFileSync(join(root, f), 'utf8')); } catch (e) { bad(f, e.message); return null; } };
const need = (o, names, where) => names.forEach(n => { const v = o?.[n]; if (v === undefined || v === null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length)) bad(where, `missing '${n}'`); });
const count = s => (s.replace(/\d[\d ]*\d/g, '0').match(/[\p{L}\p{N}@][^\s]*/gu) || []).length;
const latin = /\b(celular|computadora|carro|jugo|departamento|boleto|manejar|platicar|papas)\b/i;
const files = d => (existsSync(join(root, d)) ? readdirSync(join(root, d)).filter(f => /^day-\d{3}\.json$/.test(f)).sort() : []);

function options(q, where, min) {
  need(q, ['q', 'options', 'why'], where);
  const o = q.options || [];
  if (o.length < min) bad(where, `needs at least ${min} options`);
  if (new Set(o).size !== o.length) bad(where, 'repeated option');
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= o.length) bad(where, 'answer is out of range');
}

const config = read('config.json'), plan = read('plan.json'), curriculum = read('curriculum.json');

/* ---------- plan and full days ---------- */
plan.days.forEach((d, i) => { if (d.day !== i + 1) bad('plan.json', `day ${i + 1} has the wrong number`); });
if (plan.weeks.length * 7 !== plan.days.length) bad('plan.json', 'needs 7 days for every week');
const full = files('days');
if (full.length !== config.daysReady) bad('config.json', `daysReady is ${config.daysReady} but there are ${full.length} files in days/`);

const FIELDS = {
  text: ['md'], tip: ['md'], words: ['items'], grid: ['title', 'items'], table: ['head', 'rows'], examples: ['items'], repeat: ['items'],
  dialogue: ['title', 'lines'], quiz: ['title', 'items'], listen: ['title', 'instructionsEn', 'tracks', 'items'],
  write: ['title', 'instructionsEn', 'points', 'models'], speak: ['title', 'instructionsEn', 'examiner'],
};
const lines = (ls, where) => (ls || []).forEach(l => { if (!['M', 'F'].includes(l.who) || !l.text) bad(where, 'each line needs who (M/F) and text'); });
const pairs = (list, where) => (list || []).forEach(p => { if (!Array.isArray(p) || p.length !== 2 || !p[0] || !p[1]) bad(where, `needs [Spanish, English] pairs: ${JSON.stringify(p)}`); });

full.forEach((f, i) => {
  const w = `days/${f}`, d = read(w), n = i + 1;
  if (!d) return;
  if (f !== `day-${String(n).padStart(3, '0')}.json`) bad(w, `expected day ${n}: days must follow each other`);
  if (d.day !== n) bad(w, 'wrong day number');
  need(d, ['topic', 'topicEn', 'minutes', 'goals', 'sections'], w);
  const ids = d.sections.map(s => s.id), tasks = [];
  if (new Set(ids).size !== ids.length) bad(w, 'two sections have the same id');
  for (const id of ids) if (!/^[a-z]+$/.test(id) || id === 'finish') bad(w, `section id '${id}' must be lower-case letters, and not 'finish'`);
  for (const id of ['words', 'practice']) if (!ids.includes(id) && !['test', 'mock'].includes(plan.days[i].type) && n <= 84) bad(w, `no '${id}' section`);
  for (const s of d.sections) {
    need(s, ['title', 'minutes', 'blocks'], `${w} ${s.id}`);
    s.blocks.forEach((b, j) => {
      const at = `${w} ${s.id}.${j} (${b.type})`;
      if (!FIELDS[b.type]) return bad(at, 'unknown block type');
      need(b, FIELDS[b.type], at);
      if (b.exam) { tasks.push(b.exam); need(b, ['instructions', 'instructionsEn'], at); }
      if (b.type === 'words') b.items.forEach(x => need(x, ['es', 'en'], at));
      if (b.type === 'table') b.rows.forEach(r => { if (r.length !== b.head.length) bad(at, 'a row has the wrong number of cells'); });
      if (['grid', 'examples'].includes(b.type)) pairs(b.items, at);
      if (b.type === 'dialogue') lines(b.lines, at);
      if (b.type === 'listen') b.tracks.forEach(t => { need(t, ['label', 'lines'], at); lines(t.lines, at); });
      if (b.type === 'quiz' || b.type === 'listen') b.items.forEach((q, k) => {
        const qa = `${at} question ${k + 1}`;
        if (q.options) options(q, qa, 2); else { need(q, ['q', 'accept', 'why'], qa); if (b.exam || b.type === 'listen') bad(qa, 'exam and listening questions need options'); }
        if (q.pics && q.pics.length !== q.options.length) bad(qa, 'needs one picture per option');
        if (/\b(option|answer) [a-c]\b|\b[a-c]\)/i.test(q.why)) bad(qa, 'explain the words, not the option letter');
      });
      if (b.type === 'write' && b.words) b.models.forEach(m => { const c = count(m.text); if (c < b.words[0] || c > b.words[1]) bad(at, `model answer has ${c} words, should be ${b.words.join('-')}`); });
      if (b.type === 'speak') { pairs(b.examiner, at); if (b.exam) need(b, ['prep', 'talk', 'cards', 'model'], at); if (b.image && !existsSync(join(root, b.image.src))) bad(at, `no file ${b.image.src}`); if (b.image) need(b.image, ['alt'], at); }
      pairs(b.bank, at);
    });
  }
  const want = plan.days[i].tasks;
  if (want && want.join() !== tasks.join()) bad(w, `exam tasks are '${tasks}' but the plan says '${want}'`);
  const raw = readFileSync(join(root, w), 'utf8'), hit = raw.match(latin);
  if (hit) bad(w, `'${hit[0]}' is not Spain Spanish`);
});

/* ---------- short lessons ---------- */
const short = files('lessons'), seen = {};
if (short.length !== config.lessonsReady) bad('config.json', `lessonsReady is ${config.lessonsReady} but there are ${short.length} files in lessons/`);
short.forEach((f, i) => {
  const w = `lessons/${f}`, l = read(w);
  if (!l) return;
  need(l, ['day', 'theme', 'goal', 'tests', 'vocab', 'grammar', 'phrases', 'exam', 'quiz', 'review'], w);
  if (l.day !== i + 1) bad(w, 'wrong lesson number');
  if (l.theme !== curriculum.days[i].theme) bad(w, 'theme does not match curriculum.json');
  for (const v of l.vocab) { need(v, ['es', 'en', 'ex', 'exEn'], `${w} '${v.es}'`); if (seen[v.es]) bad(w, `'${v.es}' was already taught in lesson ${seen[v.es]}`); seen[v.es] = l.day; }
  for (const t of l.exam) (t.items || []).forEach((q, k) => options(q, `${w} ${t.test} question ${k + 1}`, 3));
  l.quiz.forEach((q, k) => options(q, `${w} quiz question ${k + 1}`, 3));
});

if (problems.length) { problems.forEach(p => console.log('X ' + p)); console.log(`${problems.length} problem(s)`); process.exit(1); }
console.log(`OK: ${full.length} full days, ${short.length} short lessons and ${plan.days.length} planned days are valid.`);
