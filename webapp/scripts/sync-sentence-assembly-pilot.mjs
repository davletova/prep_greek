import { mkdir, readFile, copyFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const publicRoot = resolve(root, "public/content/en/practice/sentence_assembly");
// Explicitly approved publication scope. Never auto-publish drafts or new subtopics.
const inventories = new Map([
  ["daily_life.habits", 18],
  ["daily_life.routines", 14],
  ["daily_life.morning_evening", 16],
  ["daily_life.time_management", 18],
]);
const catalogPath = resolve(publicRoot, "index.json");
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const copies = [];
const seenParts = new Set();
const seenIds = new Set();
const seenSubtopics = new Set();
async function prepare(entries) {
  for (const entry of entries) {
    if (entry.kind === "subtopic" && inventories.has(entry.id)) {
      const count = inventories.get(entry.id);
      const total = count * 3;
      const noun = { one: "задание", few: "задания", many: "заданий", other: "задания" }[
        new Intl.PluralRules("ru").select(total)
      ];
      entry.subtitle = `${count} значений · ${total} ${noun} в трёх частях`;
      seenSubtopics.add(entry.id);
    }
    if (entry.kind === "part") {
      const count = inventories.get(entry.subtopic_id);
      const fileName = `${entry.subtopic_id}/parts/${entry.part}.json`;
      const identity = `${entry.subtopic_id}.p${entry.part}`;
      if (
        !count ||
        ![1, 2, 3].includes(entry.part) ||
        entry.fileName !== fileName ||
        seenParts.has(identity)
      ) {
        throw new Error(`Unexpected catalog part: ${entry.id}`);
      }
      const source = resolve(root, "content-source/general-english/subtopics", fileName);
      const content = JSON.parse(await readFile(source, "utf8"));
      if (
        content.subtopic_id !== entry.subtopic_id ||
        content.part !== entry.part ||
        content.exercises.length !== count
      ) {
        throw new Error(`Unexpected source package: ${entry.id}`);
      }
      for (const exercise of content.exercises) {
        if (seenIds.has(exercise.id)) throw new Error(`Duplicate ID: ${exercise.id}`);
        seenIds.add(exercise.id);
      }
      seenParts.add(identity);
      entry.exercise_count = count;
      entry.expected_exercise_count = count;
      entry.subtitle = `${count} заданий`;
      copies.push({ source, destination: resolve(publicRoot, fileName) });
    }
    if (entry.children) await prepare(entry.children);
  }
}
await prepare(catalog.entries);
if (seenSubtopics.size !== inventories.size || seenParts.size !== inventories.size * 3) {
  throw new Error("Catalog must include all three parts of each approved subtopic");
}
// Check the entire publication scope before modifying public packages.
for (const { source, destination } of copies) {
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(source, destination);
}
await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
console.log(
  `Synced ${seenIds.size} Sentence Assembly exercises. Run content tests before deploying.`
);
