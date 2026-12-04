import { mkdir, readFile, copyFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(root, "content-source/general-english/subtopics/daily_life.habits/parts");
const destination = resolve(
  root,
  "public/content/en/practice/sentence_assembly/daily_life.habits/parts"
);

// Explicit preview only: do not publish other subtopics or label partial parts ready.
for (const part of [1, 2, 3]) {
  const content = JSON.parse(await readFile(resolve(source, `${part}.json`), "utf8"));
  if (
    content.subtopic_id !== "daily_life.habits" ||
    content.part !== part ||
    content.exercises.length !== 5
  ) {
    throw new Error(`Unexpected pilot package ${part}; review catalog metadata before syncing`);
  }
}
await mkdir(destination, { recursive: true });
for (const part of [1, 2, 3]) {
  await copyFile(resolve(source, `${part}.json`), resolve(destination, `${part}.json`));
}
console.log("Synced the 15-exercise Sentence Assembly pilot. Run content tests before deploying.");
