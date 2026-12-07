# Exercise checking

## Current rules

### `single-choice`

- user answer is an index
- answer is correct when the selected index points to the correct answer

### `text-input`

- user answer is a string
- comparison is case-insensitive
- leading and trailing spaces are ignored
- answer is correct if it matches at least one item from `correctAnswers`

### Sentence Assembly («Собери перевод»)

The source contract is separate from the legacy `Exercise` union: exactly eight
exercise fields and a package containing `subtopic_id`, `part` (1–3), and
`exercises`. Types live in `webapp/src/types/sentence-assembly.ts`; strict Zod
schemas live in `webapp/src/schemas/sentence-assembly.ts`.

The schemas reject unknown fields, blank strings, out-of-range word/distractor
counts, invalid single-word tiles, normalized duplicate answers/distractors,
unconstructible alternatives, and duplicate IDs/senses within a part. Partial
nonempty packages are supported. Registry identity, cross-part completeness,
English contractions policy, and linguistic equivalence require additional
content checks; schema acceptance does not certify publication readiness.
An extra occurrence of a canonical word is allowed as a deliberate repetition
distractor, as specified by the content policy.

`buildSentenceAssemblyRuntimeQuestion` creates a shuffled bank from the canonical
answer plus distractors. Each occurrence has a separate stable ID. The runtime
question contains only ID, Russian prompt, and tiles, not answers or correctness
flags. Build it once per question and retain the bank for the whole attempt;
remove/add selected IDs in UI state, without rebuilding or reshuffling the bank.

`checkSentenceAssemblyAnswer(exercise, tiles, selectedTileIds)` uses the original
bank to resolve the ordered selection. It rejects empty answers, unknown IDs,
repeated use of an ID, and duplicate bank IDs. Different occurrences of the same
word are interchangeable. Unused distractors are allowed. The resulting answer
must match the canonical sentence or a listed alternative after normalization.
No free-form translation assessment or live model call is performed.

`sentence-assembly-text.ts` is shared by schemas, runtime creation, content tests,
and answer checking. It ignores case, whitespace and sentence punctuation while
preserving word boundaries and internal apostrophes/hyphens, normalizing their
typographic variants. Tile labels use those normalized lowercase word tokens;
source sentences retain their original punctuation for later feedback.

Core checking helpers do not fetch content or write statistics. English and
Greek use the same mechanics.

### Sentence Assembly attempt/session state

`useSentenceAssemblyPracticeState(exercises, resetKey?)` owns the session and
answer state. Pass a stable array of schema-validated exercises; changing its
reference or the language/part `resetKey` starts a fresh session. An empty array
supports loading and empty catalogs. Old selections/feedback are hidden
immediately during a collection change, before effect synchronization.

The shared index shuffler creates exercise order once per session, as in the
existing practice modes. Each question's bank is prepared once when it opens;
selecting, returning, checking, and parent rerenders do not rebuild or shuffle
it. Next cycles through the existing exercise order, including reopening a
one-exercise part as a fresh attempt. A pure session reducer handles edits and
checks; randomized preparation happens outside reduction.

The hook exposes `question`, `bankSlots` (stable slot order plus `isSelected`),
`selectedTiles`, `selectedTileIds`, `answerText`, `currentIndex`, `exerciseCount`,
`hasItems`, `canCheck`, `hasChecked`, `isCorrect`, `canNext`, and `correctAnswer`.
Before checking, `isCorrect` and `correctAnswer` are null. A nonempty partial
answer can be checked. Editing and repeat checks are blocked after checking;
feedback and selection clear on next. Unknown/duplicate selections and late
handlers from prior questions are ignored. Double next clicks prepare and
advance only once. Returning a tile restores its existing bank slot, while
selecting it again appends it to the answer.

The state hook is connected to `SentenceAssemblyPracticeScreen` and the shared
`SentenceAssemblyExerciseCard`. Answer buttons append/return tiles; selected bank
buttons are hidden and disabled while their slots retain their dimensions. The
check button accepts any nonempty answer and becomes a next button after
checking. Selected answer text is green on success and red on error. After every
check, the canonical translation appears in green below the user's answer, even
when a correct alternative was assembled. There is no visible correction heading
or success/error explanation. The answer retains an accessible label and polite
live announcement. The next button uses success colors or light danger
background/red text. Repeated checks are no-ops, including late saved handlers;
next clears the result and correction.
Checked results are persisted by the hook through `recordPracticeAnswer`, using
the existing shared storage key and serialized write queue. A per-instance
WeakSet of runtime question objects marks each attempt before starting storage:
effect replay, rerenders, double checks and stale callbacks do not enqueue a
second write. New visits to the same source exercise have new runtime objects and
count as new attempts. Empty, unchecked and abandoned answers are not counted.
Language/part changes reset only training state; pending writes continue without
modifying the new attempt. Storage failures are logged, do not block next, and
are not automatically retried because the remote write may already have applied.
The profile's `loadPracticeStats` waits for queued writes/resets; internal queue
operations use a non-waiting private read to avoid a self-deadlock.

The UI displays no test-material notices. Audio, hints, dragging and reporting
unlisted answers remain out of scope. Mounted
hook tests use React 18's matching dev-only `react-test-renderer`; no production
dependency or DOM emulation was added.

## Note

Current `single-choice` checking assumes the option order used for validation matches the option order shown in UI.
If the UI starts shuffling answer options, keep that order in runtime state and validate against it.
