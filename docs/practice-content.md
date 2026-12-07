# Practice content structure

Practice content is stored in JSON files under:

- `webapp/public/content/el/practice/`

The Greek language package lives in `webapp/public/content/el/`, with `theory/`
and `practice/` subdirectories. Its runtime configuration is
`webapp/src/config/language-packs/el.ts`: content URLs, input topic metadata,
and speech locale. The existing `config/theory.ts` and `config/practice-topics.ts`
retain Greek defaults. Runtime practice catalogs come from the selected package
through `LanguageProvider`; exercise screens and mechanics are shared.

English configuration lives in `webapp/src/config/language-packs/en.ts`, with
practice indexes under `webapp/public/content/en/`. Legacy modes are still empty;
Sentence Assembly has a pilot catalog tracked in internal metadata. Add topics to these
indexes as content becomes available; register input topics in `inputTopicList`.
English theory is intentionally unavailable and displays a placeholder.
The validator checks both languages' indexed practice; Greek generators still
target only `content/el/`.

The profile stores the selected language as `learning_language` using Telegram
CloudStorage, or localStorage outside Telegram. Missing/unknown values default
to Greek. Failed saves are reported without changing the active language.
Language changes remount the content/session subtree and cancel speech,
including speech still waiting for voices to load. Existing practice statistics
remain shared under `practice_stats`; switching languages does not reset them.

Speech uses `el-GR` for Greek and `en-US` for English, preferring an exact voice
and then another voice of the same language. Listening TTS can specify `el-GR`,
`en-US`, or `en-GB`; use `audio-to-target` for target-language answers in new
content. Legacy `audio-to-greek` remains supported. Voice availability depends
on the browser/device; verify playback in Telegram on target devices.

One file contains a collection of exercises for one topic or set.

## Sentence Assembly catalog and navigation

Each language config exposes `practice.sentenceAssembly` with `indexUrl` and
`baseUrl`, targeting `content/<language>/practice/sentence_assembly/`.
The strict catalog is separate from the eight-field exercise contract:
`{ status: "pilot" | "ready", entries: [...] }`. Nested entries preserve the
curriculum hierarchy: domain → block → group → topic → subtopic → part.
Sections contain `id`, `kind`, Russian `title`/`subtitle`, and `children`.
Parts contain `subtopic_id`, `part`, a relative JSON `fileName`, `status`,
`exercise_count`, and `expected_exercise_count` alongside their display fields.
Do not add catalog metadata to exercise packages.

The shared content service validates catalogs, package schemas, and agreement
of subtopic, part number, and exercise count. Unsafe relative paths, duplicate
IDs/files/part numbers, invalid hierarchy and incomplete parts labelled ready
are rejected. Catalog and public/source parity checks run in `npm run test`;
the legacy standalone JSON validator continues to cover the existing modes.

English currently exposes `daily_life.habits` (18 senses, 54 exercises),
`daily_life.routines` (14 senses, 42 exercises), `daily_life.morning_evening`
(16 senses, 48 exercises), and `daily_life.time_management` (18 senses, 54 exercises).
Each subtopic has three complete parts, for 198
available exercises in total. Both catalog and leaves are
marked `pilot` in metadata; this is explicitly requested preview availability,
not a finished or independently language-reviewed publication. The UI shows
ordinary descriptions and available exercise counts, without pilot/test badges
or incomplete-content notices. Greek has an empty catalog
and uses the same screen's placeholder.

After editing pilot source packages, run from the repository root:

```bash
node webapp/scripts/sync-sentence-assembly-pilot.mjs
npm run test --prefix webapp
```

This synchronization script is deliberately limited to the explicitly connected
habits, routines, morning/evening, and time management inventories (198 exercises)
and updates catalog counts together with public packages. It validates all twelve
source packages before copying files;
other subtopics and draft batches are not automatically published. The additional
39 habits exercises were merged using `node webapp/scripts/merge-habits-drafts.mjs`;
this command is idempotent and rejects conflicting revisions. Expanding the
inventory requires reviewing source, catalog counts and completeness metadata together. Do not edit the generated public copies independently.

The practice card opens `#/practice/sentence-assembly` directly to a flat list of
all eight logical groups from both Thematic Vocabulary and Functional & Core
Vocabulary. Domain/block remain in the data and URLs, but are not extra UI steps.
Groups without content are visible and open the shared empty-state placeholder.
Descendant hashes contain the URI-encoded full catalog path, so reload and browser
back/forward restore selections. Old domain/block links show the same flat group
list. The in-app back action from a group returns straight to that list; below
the group it returns to the parent. Unknown or obsolete paths offer a return to
the catalog. Language changes remount the mode with the selected
language's catalog. Selecting a part now opens `SentenceAssemblyPracticeScreen`
with the Russian prompt, assembled answer, stable word-bank slots, and a check
button. Clicking an answer tile returns it to its original bank slot. Any nonempty
answer can be checked; checked attempts lock editing and show a next button.
Correct user answers are green; incorrect answers are red. After every check,
the canonical translation is displayed in green directly below, including for
accepted alternatives, without a visible heading or success/error explanation.
The next button uses the existing success or light danger palette. Repeated checks preserve the same
result; next clears feedback. Checked attempts are recorded once in the existing
shared `practice_stats` key, including accepted alternatives and incomplete
incorrect answers. Unchecked or abandoned answers are not counted. Reopening an
exercise creates a new attempt; changing part or language clears the training
state without clearing totals. Each part uses its own independently shuffled
session order through the shared session index shuffler. The profile waits for
pending queued writes before reading totals, so an immediate exit does not show
stale statistics. Storage failures are logged without blocking further practice;
there is no automatic retry that could duplicate an ambiguously applied write.
Canonical answers and target expressions are not exposed
during assembly. Loading, error/retry and empty states remain supported, and stale
packages are hidden while another part loads.

Full browser QA, known legacy issues, and the remaining real-Telegram checklist
are documented in [sentence-assembly-qa.md](sentence-assembly-qa.md).
Run the isolated Chrome scenarios with `npm run test:browser --prefix webapp`.

## Single-choice topic index

`webapp/public/content/el/practice/single_choice/index.json` stores topic metadata:

```json
[
  {
    "id": "base-greek",
    "title": "Базовые фразы",
    "subtitle": "Выберите правильный перевод",
    "fileName": "base-greek.json"
  }
]
```

Notes:

- `id` must be unique within the index.
- `fileName` must point to an existing JSON file in the same folder.
- Topic files still contain full exercise collections.

## Verb levels (A1 / A2)

The single-choice menu exposes **Глаголы A1** and **Глаголы A2** instead of the
old **Глаголы** group. Each level retains the non-empty thematic subgroups.

- `webapp/content-source/verbs/levels.json` is the explicit lemma-to-level map.
- `webapp/content-source/verbs/practice/` holds the complete, editable exercise
  collections and their thematic index (formerly the public `verbs/` directory).
- `webapp/public/content/el/practice/single_choice/verbs-a1/` and `verbs-a2/` are
  generated public collections; do not edit these copies directly.

The classification is an editorial teaching estimate, not an official CEFR
word list. A1 prioritizes basic needs, personal information, everyday routines,
shopping, travel and elementary classroom language. A2 contains the extended
vocabulary of actions, communication, emotions and abstract reasoning. Some
less frequent verbs are retained in the extended A2 set rather than discarded.
Only the target verb in `correctAnswer` determines the level: every person,
number and sense of a lemma stays in one level. The alternative spellings
`παραγγέλλω` / `παραγγέλνω` share the same level.

A separate editorial pass reviewed all 824 A1 sentences and simplified clearly
advanced non-target vocabulary in 146 exercises (for example, `υδραυλικό` →
`γιατρό`, `αποσκευές` → `βαλίτσες`). The original target verb and its exact form
are preserved, including when its surrounding sentence is rewritten. Russian
prompts, word-by-word hints and distractor sentence frames are updated together.
The A2 collections are unchanged. This is a vocabulary pass, not a grammar or
verb-sense normalization; secondary verbs and the distractor verbs are not
reclassified. `verbs-a1-vocabulary.test.ts` guards the reviewed replacements and
the source verb forms.

The editable `practice/` files contain these revisions. Legacy template
regeneration can overwrite them and is not part of the normal level-splitting
workflow.

After editing source exercises or the level map, run:

```bash
npm run generate:verb-levels --prefix webapp
npm run validate:content --prefix webapp
npm run test --prefix webapp
```

The splitter preserves every item and its ID, prompt, correct answer,
distractors and hint. Source rows (`<theme>.tmp.txt`) identify the target verb
and person; do not reorder the source collections independently of these rows.
Empty thematic subgroups are omitted. Topic/group IDs include the level to
avoid navigation collisions; exercise IDs remain unchanged.

Legacy generation/hint tools now write to `content-source/verbs/practice/`.
When regenerating the original templates, run
`node webapp/scripts/repair-verb-distractors.mjs` before splitting by level to
restore the verb-only distractor rule.

## Noun/adjective levels (A1 / A2)

The former `adjectives-nouns/` menu is replaced with
**Существительные и прилагательные A1** and
**Существительные и прилагательные A2**, retaining thematic groups and subtopics.
The editable collections now live in
`webapp/content-source/nouns-adjectives/practice/`; the explicit form-level map is
`webapp/content-source/nouns-adjectives/practice-levels.json`.

Only the noun and adjective/determiner in `correctAnswer` determine the level:
both must be A1 for an A1 exercise. Otherwise the exercise is A2. Existing item
content and IDs are unchanged; wrong answers do not influence classification.
This is an editorial estimate, not an official CEFR certification.

Regenerate with `npm run generate:nouns-adjectives-levels --prefix webapp`.
See [the source README](../webapp/content-source/nouns-adjectives/README.md) for
compound expressions, pronouns, noun-only answers and maintenance instructions.

## File shape

```json
{
  "title": "Topic title",
  "items": []
}
```

## Supported exercise types

### `single-choice`

```json
{
  "id": "exercise-id",
  "type": "single-choice",
  "prompt": "Question text",
  "correctAnswer": "Correct option",
  "wrongAnswers": ["Wrong 1", "Wrong 2", "Wrong 3"],
  "translation": "Optional translation",
  "explanation": "Optional explanation"
}
```

### `input`

```json
{
  "id": "alpha-type-verb-conjugation-input-001",
  "type": "input",
  "prompt": "уходят",
  "correctAnswer": "φεύγουν",
  "context": "уезжают, покидают"
}
```

## Notes

- `id` must be unique within the file.
- `single-choice` must always have exactly 3 wrong answers.
- `input` stores one expected answer in `correctAnswer`.
- `context` is optional and helps disambiguate the meaning of the target Greek word.
- `translation` and `explanation` are optional.

## Runtime model for `single-choice`

Before rendering in UI, `single-choice` content should be converted into a runtime question shape:

```ts
{
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  translation?: string;
  explanation?: string;
}
```

Where:

- `options` is a shuffled array built from `correctAnswer` and `wrongAnswers`
- `correctIndex` points to the correct answer inside shuffled `options`
