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
- `dict/`: the offline dictionary. Generated, never edit by hand. `tools/dictionary/build.py` makes it, `tools/dictionary/main-meanings.json` holds the checked short meanings (see “Dictionary”)
- `index.html`, `main.js`, `main.css`, `sw.js`, `manifest.json`, `icons/`: the app
- `tools/faces.py`, `tools/rooms.py`: small drawings for picture questions (people and moods; furniture, kitchen, cat, street, street map). A question's `pics[]` holds one emoji or inline SVG per option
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
- `examples`: `items[]` of `[Spanish, English]`, optional `title`. `repeat`: `items[]` of `es`, optional `tip`
- `dialogue`: `lines[]` with `who` (M or F), `name`, `text`
- `quiz`: `items[]`, optional `texts[]` and `skill` (`reading`). Each answer is checked at once
- `listen`: `tracks[]` with `label`, `lines[]`, optional `gloss`; `items[]`. Transcripts stay hidden until the answers are checked. With one track per question, each question shows under its track
- `write`: builds a finished text by tapping. `points`, `items[]` and `models[]` (the complete text to read aloud, with a `note`; shown after the questions), optional `words` [min, max] of the exam, `source`, `bank`, `texts[]`, `mistakes`. Use either a word box (below) or `texts[]` with numbered gaps `(1) ____` and one question for each gap, plus “which point is missing?” questions
- `speak`: `examiner[]` of `[question, English]` to answer aloud, or `items[]` with `say` (what the examiner says, to hear and answer by choosing), optional `points`, `bank`, `image`, `model` (to read aloud) and `cards` (note card). When the learner chooses a topic, `options[]` holds `title`, `points`, `cards`, `model` and `gloss` of each one
- Word box, in a `quiz` or `write`: `box[]` (words or whole sentences), `gaps` (the text with one `____` per question) and `items[]` with `q`, `answer` (position in the box) and `why`. Each `q` must also make sense alone, because missed questions come back in “Fix my mistakes”. Sentences to put in order are a box with one `____` per line

Exam tasks add `exam` (R1, L1, W1, S1…), `items[]`, `instructions` in Spanish, `instructionsEn` and a `note` with the real size. An exam quiz shows its answers only after the whole task. `test: true` on a quiz (the weekly tests) does the same without counting as an exam task, and allows typed answers.

Questions: `q`, `why`, and either `options` + `answer` (position from 0) or `accept[]` (typed; the first one is shown as the answer). Typed answers ignore capitals and punctuation, and a missing accent is accepted with a reminder. `strict: true` requires the right accents, capitals and marks. `tiles[]` turns a typed answer into words to tap in order: the right words plus tempting wrong ones, lower case except names (the app mixes them). Needed for every answer longer than two words. `loose: true` lets the learner count an answer that means the same. Options keep their order, so spread the right answers. Never mention option letters in `why`.

## Dictionary

Spanish to English and back, about 121,000 entries, for any word the learner meets. Meanings come from the English Wiktionary and are not rewritten. When there is no entry the app says so; it must never guess.

- `main-meanings.json` is the only text written for the app: the short meaning shown first for everyday words, plus fixed phrases and “se” verbs without a Wiktionary page. When a new day teaches a word, look it up in the app; if the first meaning is not the one a beginner needs, add it here and rebuild. Check each one in a real dictionary, and prefer Spain Spanish.
- A plural or feminine with a rare page of its own (“manzanas” = butterfingers, “barata” = cockroach in Chile) shows its usual word first: `formWins` in `main.js`. If the form itself needs another first meaning, add the form to `main-meanings.json`.
- `not-everyday.json` lists names, abbreviations and foreign words that are common in films and news but only confuse a beginner. They stay searchable, but not in the everyday list. The first meaning of every word in that list was read once by Claude, not by a teacher; words without a line in `main-meanings.json` show Wiktionary's own first meaning.
- To rebuild: download the Spanish JSONL from [kaikki.org](https://kaikki.org/dictionary/Spanish/) and `freq.json` from the npm package `@langle/es`, then run `python3 -I tools/dictionary/build.py es.jsonl.gz freq.json` and `node tools/validate.mjs`. Never commit the downloads.
- Every file name in `dict/index.json` contains its version, so phones download only what changed. `keyOf` in `main.js` and `bare` in `build.py` must stay the same.
- Licence: Wiktionary text and the word list are CC BY-SA 4.0. Keep `dict/LICENCE.md` and the source line on the dictionary pages.

## Quality rules

- Spain Spanish only: vosotros, móvil, ordenador, piso, zumo, coche, billete, conducir.
- Teach only what the plan has reached. Grammar from later days appears only as a fixed phrase with its meaning.
- Only real Tagalog cognates. If unsure, leave `tl` out. Point out differences in meaning.
- Every question has exactly one defensible answer, proved by the text. Wrong options should be tempting, and `why` explains the trap.
- No recording and no long typing, in any lesson: the learner asked for this. Typed answers have one or two words. Writing and speaking are practised by choosing, tapping and ordering, and then reading a finished text aloud. Say plainly that the real exam still asks the learner to write and speak alone.
- All exam practice is original. Never copy official exam texts.
- Early tasks are shortened. They grow to full length by weeks 9–12.
- Check accents, gender, agreement and verb forms in every sentence, including the options.
- Check official sources before changing exam facts. Say what could not be confirmed.

## App rules

- Saved progress lives in `localStorage` under `dele-a2-progress`. Never rename or drop a key the app already uses.
- When `main.js` or `main.css` changes, raise `VERSION` in `main.js` and `version` in `config.json` together. Phones then load the new app at the first opening. A new day needs only `daysReady`.
- Everything must work without internet. `saveOffline()` in `main.js` saves the whole app after each opening; a new kind of file must be added there. The Dictionary page shows whether it is complete.
- `sw.js` can pair files from two versions on a slow connection. If `index.html` and the script must change together, give the script a new file name.
