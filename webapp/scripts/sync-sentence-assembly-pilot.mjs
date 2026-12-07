import { mkdir, readFile, copyFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(root, "content-source/general-english/subtopics/daily_life.habits/parts");
const destination = resolve(
  root,
  "public/content/en/practice/sentence_assembly/daily_life.habits/parts"
);

// Explicit preview only: the full inventory remains pilot pending independent review.
for (const part of [1, 2, 3]) {
  const content = JSON.parse(await readFile(resolve(source, `${part}.json`), "utf8"));
  if (
    content.subtopic_id !== "daily_life.habits" ||
    content.part !== part ||
    content.exercises.length !== 18
  ) {
    throw new Error(`Unexpected pilot package ${part}; review catalog metadata before syncing`);
  }
}
await mkdir(destination, { recursive: true });
for (const part of [1, 2, 3]) {
  await copyFile(resolve(source, `${part}.json`), resolve(destination, `${part}.json`));
}
const catalogPath = resolve(root, "public/content/en/practice/sentence_assembly/index.json");
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
function updateCounts(entries) {
  for (const entry of entries) {
    if (entry.kind === "subtopic" && entry.id === "daily_life.habits") {
      entry.subtitle = "18 значений · 54 задания в трёх частях";
    }
    if (entry.kind === "part" && entry.subtopic_id === "daily_life.habits") {
      entry.exercise_count = 18;
      entry.subtitle = "18 заданий";
    }
    if (entry.children) updateCounts(entry.children);
  }
}
updateCounts(catalog.entries);
await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
console.log("Synced the 54-exercise Sentence Assembly pilot. Run content tests before deploying.");
