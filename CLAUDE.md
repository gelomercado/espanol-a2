# Español A2: daily DELE A2 study app

A static web app (no build step, no dependencies) for studying one full day of the 105-day DELE A2 plan at a time. It is published with GitHub Pages and used from an iPhone home screen. This repository is public: never put personal details in it. In day files write `{name}` and `{city}`; the app fills them in from settings kept only on the phone.

## The learner

- Started from zero on 18 December 2026. Exam: DELE A2, 2 April 2027. Moving to Spain.
- Native Tagalog speaker, fluent in English. Explain in simple English.
- Studies after 7pm Dubai time. A normal day is 1.5–2 hours, a long day (1, 8, 15…) 2.5–3 hours.
- Asks for each new day when ready, so days follow each other and are never tied to the calendar.

## Files

- `config.json`: start, exam and registration dates, `daysReady` (files in `days/`), `lessonsReady` (files in `lessons/`)
- `plan.json`: the 105 days. `topic`, `focus`, `type` and the exam `tasks` of each day
- `days/day-NNN.json`: the full daily reviewers. This is what the app is built around
- `images/`: drawings used by the days
- `lessons/day-NNN.json`, `curriculum.json`: the first 14 short lessons, kept as extra practice with their saved scores. Finished: add new content to `days/`. Only the first 14 entries of `curriculum.json` are used
- `docs/exam-facts.md`: official exam format, scoring, dates, sources, and what is unconfirmed
- `index.html`, `main.js`, `main.css`, `sw.js`, `manifest.json`, `icons/`: the app
- `tools/validate.mjs`: the checker (`node tools/validate.mjs`). `tools/serve.ps1`: local preview at http://localhost:8123

## “Add the next reviewer to the app”

1. Take the next reviewer (the Markdown file, if there is one) and the last two files in `days/` for format, tone and level.
2. Write `days/day-NNN.json` with everything in the reviewer. Rebuild exercises as real questions; never paste an answer key as text. Replace the learner's name and city with `{name}` and `{city}`.
3. Raise `daysReady` in `config.json`.
4. Run `node tools/validate.mjs` and fix everything it reports.
5. Reread every sentence and solve every question again. The script cannot judge Spanish.
6. Preview the day at iPhone size, then commit. GitHub Pages updates a few minutes after the change reaches `main`.

Do not rename a section `id` or reorder blocks in a published day: saved answers are stored by section id, block position and question position.

## Day format

Top level: `day`, `topic` (Spanish), `topicEn`, `minutes`, `goals[]`, `sections[]`. A section has `id` (lower-case letters), `title`, `minutes` and `blocks[]`. The usual sections are `recall`, `words`, `grammar`, `read`, `listen`, `write`, `exam`, `practice`. Words from the `words` section join the learner's cards and games once that step is finished.

Block types:

- `text` (`md`), `tip` (`md`). Formatting: `**bold**`, `*italic*`, `~~wrong~~`, lists, tables, a line that is only `**bold**` becomes a heading
- `words`: `items[]` with `es`, `en`, optional `tl` (Tagalog cognate), `note`, `say` (what the voice reads). `compact: true` folds the list and leaves it out of the cards
- `grid`: `items[]` of `[big, Spanish]` to tap, for letters and numbers. Titles that start with “Num” join the cards
- `table`: `head`, `rows`, `say` (the column that can be tapped to hear)
- `examples`: `items[]` of `[Spanish, English]`. `repeat`: `items[]` of `es`, optional `tip`
- `dialogue`: `lines[]` with `who` (M or F), `name`, `text`
- `quiz`: `items[]`, optional `texts[]` and `skill` (`reading`). Each answer is checked at once
- `listen`: `tracks[]` with `label`, `lines[]`, optional `gloss`; `items[]`. Transcripts stay hidden until the answers are checked. With one track per question, each question shows under its track
- `write`: `points`, `models[]` (`level` 0, 2 or 3), optional `words` [min, max], `source`, `bank`, `template`, `mistakes`
- `speak`: `examiner[]` of `[question, English]`, optional `points`, `bank`, `image`, `prep` and `talk` in seconds, `cards`, `model`

Exam tasks add `exam` (R1, L1, W1, S1…), `instructions` in Spanish, `instructionsEn` and a `note` with the real size. An exam quiz shows its answers only after the whole task.

Questions: `q`, `why`, and either `options` + `answer` (position from 0) or `accept[]` (typed; the first one is shown as the answer). Typed answers ignore capitals and punctuation, and a missing accent is accepted with a reminder. `strict: true` requires the right accents, capitals and marks. `loose: true` lets the learner count an answer that means the same. Options keep their order, so spread the right answers. Never mention option letters in `why`.

## Quality rules

- Spain Spanish only: vosotros, móvil, ordenador, piso, zumo, coche, billete, conducir.
- Teach only what the plan has reached. Grammar from later days appears only as a fixed phrase with its meaning.
- Only real Tagalog cognates. If unsure, leave `tl` out. Point out differences in meaning.
- Every question has exactly one defensible answer, proved by the text. Wrong options should be tempting, and `why` explains the trap.
- All exam practice is original. Never copy official exam texts.
- Early tasks are shortened. They grow to full length by weeks 9–12.
- Check accents, gender, agreement and verb forms in every sentence, including the options.
- Check official sources before changing exam facts. Say what could not be confirmed.

## App rules

- Saved progress lives in `localStorage` under `dele-a2-progress`. Never rename or drop a key the app already uses.
- `sw.js` can pair files from two versions on a slow connection. If `index.html` and the script must change together, give the script a new file name.
