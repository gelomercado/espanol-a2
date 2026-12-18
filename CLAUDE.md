# Daily DELE A2 reviewer

A static web app (no build step, no dependencies) that opens on today's Spanish lesson. It is published with GitHub Pages and used from an iPhone home screen. This repository is public: never put personal details in it.

## The learner

- Started from zero on 18 December 2026. Exam: DELE A2, 22 May 2027. Moving to Spain.
- Native Tagalog speaker, fluent in English. Explain in simple English.
- Studies after 7pm Dubai time: about 30 minutes, 60–75 on Fridays.

## Files

- `config.json`: start date, exam date, `lessonsReady` (how many lessons exist)
- `curriculum.json`: the plan for all 156 days. `theme`, `minutes`, `date` and `exam` must match each lesson
- `lessons/day-NNN.json`: one lesson per day
- `docs/exam-facts.md`: official exam format, scoring, dates, sources, and what is unconfirmed
- `index.html`, `app.js`, `style.css`, `sw.js`, `manifest.json`, `icons/`: the app
- `tools/validate.ps1`: lesson checker. `tools/serve.ps1`: local preview at http://localhost:8123

## “Add the next 14 days”

1. Read `docs/exam-facts.md`, the next 14 entries in `curriculum.json`, and the last 3 lessons for tone and level.
2. Write the lessons in the same format. `day-008.json` shows all four tests, `day-009.json` a photo description, `day-011.json` a matching task.
3. Raise `lessonsReady` in `config.json`.
4. Run `powershell -ExecutionPolicy Bypass -File tools/validate.ps1` and fix everything it reports.
5. Reread every lesson against the quality rules below. The script cannot judge Spanish.
6. Preview a few lessons, then commit and push. GitHub Pages updates by itself in a few minutes.

If the learner reports weak points or quiz scores, give those more practice.

## Lesson format

- `vocab`: 10–15 new entries, never repeated from an earlier day. `es`, `en`, `ex`, `exEn`, optional `tl` (Tagalog cognate).
- `grammar`: one point. `title`, `explain[]`, optional `table`, `examples[]`, `mistakes[]`.
- `phrases`: `situation` and `items[]` for real life in Spain.
- `exam[]`: tasks in the order given by the curriculum codes (R1 = reading, Tarea 1).
  - reading: `texts[]`, `items[]`
  - listening: `tracks[]` with `lines[]` (`who` is M or F, optional `name`), `items[]`
  - writing: `bullets`, `words` [min, max], `model`, `modelEn`, `checklist`
  - speaking: `bullets`, `prep` and `talk` in minutes, `model`, `modelEn`. Tarea 2 also needs `scene` (emoji) and `sceneEn`
- `quiz`: 8–10 questions. Review days mix in earlier topics.
- `review.daysBack`: always `[1, 3, 7, 14]`. The app builds this section itself.
- `answer` is the position of the correct option, starting at 0. The app shuffles options, so never mention letters in `why`. Set `"fixed": true` on a task to stop shuffling (matching tasks: reading 3, listening 3 and 4).
- Days marked `exam` in the curriculum have no lesson.

## Quality rules

- Spain Spanish only: vosotros, móvil, ordenador, piso, zumo, coche, billete, conducir.
- Nothing above A2. No subjunctive, no conditional except fixed polite forms (me gustaría, ¿podría…?), no pluperfect. “¡Que aproveche!” style set phrases are fine.
- In texts and model answers, use only grammar already taught, or make the meaning clear from context.
- Only real Tagalog cognates. If unsure, leave `tl` out. Point out differences in meaning.
- Every question has exactly one defensible answer, proved by the text. Wrong options should be tempting.
- All exam practice is original. Never copy official exam texts.
- Early tasks are shortened, with a `note` that states the real exam size. Grow to full length by about day 60: writing 60–70 and 70–80 words, speaking 2–3 minutes.
- Check accents, gender, agreement and verb forms in every sentence, including the options.
- Check official sources before changing exam facts. Say what could not be confirmed.
