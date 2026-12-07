import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../content-source/general-english/", import.meta.url);
const subtopic = "subtopics/daily_life.habits/";
const read = async (path) => JSON.parse(await readFile(new URL(path, root), "utf8"));
const save = async (path, value) =>
  writeFile(fileURLToPath(new URL(path, root)), `${JSON.stringify(value, null, 2)}\n`);
const inventory = (await read(`${subtopic}vocabulary.json`)).vocabulary;
const batches = await Promise.all(
  [1, 2].map((batch) => read(`${subtopic}drafts/batch-${batch}.json`))
);
const identity = (sense) => `${sense.expression}|${sense.sense_key}`;
const approved = new Map(inventory.map((sense) => [identity(sense), sense]));
const ids = new Set();
const packages = [];
for (const part of [1, 2, 3]) {
  const pack = await read(`${subtopic}parts/${part}.json`);
  for (const batch of batches) {
    const draft = batch.packages.find((entry) => entry.part === part);
    if (!draft || draft.subtopic_id !== pack.subtopic_id) throw new Error("Invalid batch");
    for (const exercise of draft.exercises) {
      const existing = pack.exercises.find((entry) => entry.id === exercise.id);
      if (existing && JSON.stringify(existing) !== JSON.stringify(exercise)) {
        throw new Error(`Conflicting exercise: ${exercise.id}`);
      }
      if (!existing) pack.exercises.push(exercise);
    }
  }
  const senses = new Set();
  for (const exercise of pack.exercises) {
    const sense = approved.get(identity(exercise));
    if (!sense || sense.meaning_ru !== exercise.meaning_ru || ids.has(exercise.id)) {
      throw new Error(`Invalid exercise: ${exercise.id}`);
    }
    if (senses.has(identity(exercise))) throw new Error("Duplicate sense");
    senses.add(identity(exercise));
    ids.add(exercise.id);
  }
  if (senses.size !== inventory.length) throw new Error("Incomplete part");
  packages.push(pack);
}
const registry = await read("registry.json");
registry.exercise_ids = [...new Set([...registry.exercise_ids, ...ids])];
for (const pack of packages) await save(`${subtopic}parts/${pack.part}.json`, pack);
await save("registry.json", registry);
console.log(`Merged ${ids.size} exercises; run content tests and the synchronization script.`);
