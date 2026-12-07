import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { preview } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const artifacts =
  process.env.BROWSER_TEST_ARTIFACTS_DIR ??
  (await mkdtemp(resolve(tmpdir(), "prep-greek-browser-")));
await mkdir(artifacts, { recursive: true });
const catalog = JSON.parse(
  await readFile(resolve(root, "public/content/en/practice/sentence_assembly/index.json"), "utf8")
);
function parts(entries, path = []) {
  return entries.flatMap((entry) =>
    entry.kind === "part"
      ? [{ ...entry, path: [...path, entry.id] }]
      : parts(entry.children, [...path, entry.id])
  );
}
const definitions = parts(catalog.entries);
const packages = new Map();
for (const part of definitions) {
  packages.set(
    part.id,
    JSON.parse(
      await readFile(
        resolve(root, "public/content/en/practice/sentence_assembly", part.fileName),
        "utf8"
      )
    )
  );
}
const exerciseCount = [...packages.values()].reduce((sum, pack) => sum + pack.exercises.length, 0);
// Browser input driver, not a second answer checker. All pilot words use whitespace boundaries.
const words = (text) =>
  text
    .toLowerCase()
    .split(/\s+/u)
    .map((word) => word.replace(/^[.,!?;:"()]+|[.,!?;:"()]+$/gu, ""))
    .filter(Boolean);
const report = {
  browser: "Google Chrome headless",
  scenarios: [],
  knownIssues: [],
  realTelegramClient: "not tested; requires manual verification",
  artifacts,
};
const server = await preview({
  root,
  configFile: resolve(root, "vite.config.js"),
  preview: { host: "127.0.0.1", port: 0, open: false },
});
const address = server.httpServer.address();
assert(address && typeof address !== "string");
const origin = `http://127.0.0.1:${address.port}`;
const base = `${origin}${server.config.base}`;
let browser;

async function installEnvironment(context, telegram) {
  await context.route("https://telegram.org/js/telegram-web-app.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: "/* Isolated QA SDK fixture; not a real Telegram client. */",
    })
  );
  await context.route(/https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com)\//, (route) =>
    route.abort()
  );
  await context.addInitScript(
    ({ telegram }) => {
      if (!localStorage.getItem("__qa_initialized")) {
        localStorage.setItem("learning_language", "en");
        localStorage.setItem("__qa_cloud", JSON.stringify({ learning_language: "en" }));
        localStorage.setItem("__qa_initialized", "1");
      }
      const listeners = new Set();
      window.Telegram = {
        WebApp: {
          initData: telegram ? "qa_simulation=1" : "",
          ready() {},
          onEvent(name, fn) {
            if (name === "themeChanged") listeners.add(fn);
          },
          offEvent(name, fn) {
            if (name === "themeChanged") listeners.delete(fn);
          },
          CloudStorage: Object.fromEntries(
            ["getItem", "setItem", "removeItem"].map((method) => [
              method,
              (...args) => {
                if (!telegram) throw new Error("CloudStorage must not be used outside Telegram");
                const callback = args.at(-1);
                setTimeout(() => {
                  const cloud = JSON.parse(localStorage.getItem("__qa_cloud") ?? "{}");
                  const [key, value] = args;
                  if (method === "getItem") callback(null, cloud[key] ?? null);
                  else {
                    if (method === "setItem") cloud[key] = value;
                    else delete cloud[key];
                    localStorage.setItem("__qa_cloud", JSON.stringify(cloud));
                    callback(null, true);
                  }
                }, 5);
              },
            ])
          ),
        },
      };
      window.__qaSetTheme = (theme) => {
        window.Telegram.WebApp.colorScheme = theme;
        for (const listener of listeners) listener();
      };
    },
    { telegram }
  );
}
async function openPart(page, part) {
  await page.goto(
    `${base}#/practice/sentence-assembly/${part.path.map(encodeURIComponent).join("/")}`
  );
  await page.locator(".sentence-assembly-card__prompt .practice-card__question").waitFor();
}
async function stats(page, telegram) {
  return page.evaluate((telegram) => {
    const store = telegram ? JSON.parse(localStorage.getItem("__qa_cloud") ?? "{}") : null;
    const raw = telegram ? store.practice_stats : localStorage.getItem("practice_stats");
    const data = raw ? JSON.parse(raw) : { days: {} };
    return Object.values(data.days).reduce(
      (sum, day) => ({ success: sum.success + day.success, fail: sum.fail + day.fail }),
      { success: 0, fail: 0 }
    );
  }, telegram);
}
async function waitStats(page, telegram, expected) {
  for (let i = 0; i < 100; i++) {
    if (JSON.stringify(await stats(page, telegram)) === JSON.stringify(expected)) return;
    await page.waitForTimeout(20);
  }
  assert.deepEqual(await stats(page, telegram), expected);
}
async function fill(page, sentence) {
  for (const word of words(sentence)) {
    await page
      .getByRole("button", { name: `Добавить слово «${word}» в ответ`, exact: true })
      .filter({ visible: true })
      .first()
      .click();
  }
}
async function verifyLayout(page) {
  const problems = await page.evaluate(() => {
    const failures = [];
    if (document.documentElement.scrollWidth > innerWidth + 1)
      failures.push("horizontal page overflow");
    for (const element of document.querySelectorAll(
      ".sentence-assembly-tile:not(.sentence-assembly-tile--hidden)"
    )) {
      const rect = element.getBoundingClientRect();
      if (rect.left < -1 || rect.right > innerWidth + 1)
        failures.push("word tile outside viewport width");
      if (rect.height < 43) failures.push("word tile below minimum touch height");
      if (element.scrollWidth > element.clientWidth + 1) failures.push("clipped word text");
    }
    return failures;
  });
  assert.deepEqual(problems, []);
  const action = page.locator(".sentence-assembly-flow__actions button");
  await action.scrollIntoViewIfNeeded();
  assert(
    await action.evaluate((element) => {
      const r = element.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return (
        r.top >= 0 && r.bottom <= innerHeight + 1 && (hit === element || element.contains(hit))
      );
    }),
    "Check/next action is not reachable"
  );
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  assert(
    await page.evaluate(() => {
      const bank = document.querySelector('[aria-label="Банк слов"]').getBoundingClientRect();
      const actions = document
        .querySelector(".sentence-assembly-flow__actions")
        .getBoundingClientRect();
      return bank.bottom <= actions.top + 1;
    }),
    "Bank words remain covered by the action footer at the end of the page"
  );
}
async function bankGeometry(page) {
  return page.locator('[aria-label="Банк слов"]').evaluate((bank) => {
    const bounds = bank.getBoundingClientRect();
    return [...bank.children].map((slot) => {
      const r = slot.getBoundingClientRect();
      return [r.left - bounds.left, r.top - bounds.top, r.width, r.height].map(Math.round);
    });
  });
}
async function clickCard(page, title) {
  await page
    .getByRole("button")
    .filter({ has: page.getByText(title, { exact: true }) })
    .click();
}
async function home(page, tab = "Практика") {
  await page.goto(`${base}#/`);
  await page.getByRole("button", { name: tab, exact: true }).click();
}
async function checkResult(page, answer, expectedCorrect) {
  await fill(page, answer);
  const check = page.getByRole("button", { name: "Проверить", exact: true });
  assert(await check.isEnabled());
  // Two real DOM clicks in the same task exercise the batched-event guard.
  await check.evaluate((button) => {
    button.click();
    button.click();
  });
  await page
    .locator(`.sentence-assembly-card__answer--${expectedCorrect ? "correct" : "wrong"}`)
    .waitFor();
  assert.equal(await page.locator(".sentence-assembly-card__correct-answer").count(), 1);
  assert(
    await page
      .locator(`.sentence-assembly-flow__next--${expectedCorrect ? "correct" : "wrong"}`)
      .isVisible()
  );
  assert.equal(
    await page
      .getByRole("button", { name: /^Убрать слово/ })
      .filter({ visible: true })
      .evaluateAll((buttons) => buttons.every((button) => button.disabled)),
    true
  );
  const colorsMatch = await page.evaluate((correct) => {
    const palette = getComputedStyle(document.documentElement);
    const resolveColor = (name, background = false) => {
      const probe = document.createElement("span");
      probe.style[background ? "backgroundColor" : "color"] = palette.getPropertyValue(name);
      document.body.append(probe);
      const value = getComputedStyle(probe)[background ? "backgroundColor" : "color"];
      probe.remove();
      return value;
    };
    const userAnswer = document.querySelector(
      ".sentence-assembly-card__answer .sentence-assembly-tile"
    );
    const canonical = document.querySelector(".sentence-assembly-card__correct-answer");
    const next = document.querySelector(".sentence-assembly-flow__actions button");
    const expectedText = resolveColor(
      correct ? "--color-success-text" : "--color-danger-answer-text"
    );
    const expectedBackground = resolveColor(
      correct ? "--color-success-bg" : "--color-danger-answer-bg",
      true
    );
    return (
      getComputedStyle(userAnswer).color === expectedText &&
      getComputedStyle(canonical).color === resolveColor("--color-success-text") &&
      getComputedStyle(next).color === expectedText &&
      getComputedStyle(next).backgroundColor === expectedBackground
    );
  }, expectedCorrect);
  assert(colorsMatch, "Rendered answer/button colors do not match the result palette");
  const body = await page.locator("body").innerText();
  assert(
    !body.includes("Тестовый набор") &&
      !body.includes("Верно!") &&
      !body.includes("Правильный перевод показан") &&
      !body.includes("Правильный перевод\n")
  );
}

try {
  browser = await chromium.launch({
    ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
      : { channel: "chrome" }),
    headless: true,
  });
  report.browserVersion = browser.version();
  for (const telegram of [false, true]) {
    const name = telegram ? "telegram-api-mock" : "browser";
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
    });
    await installEnvironment(context, telegram);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const expected = { success: 0, fail: 0 };
    let alternativeCount = 0;
    let repeatedWordCount = 0;
    const visited = new Set();
    for (const part of definitions) {
      const items = packages.get(part.id).exercises;
      for (const variant of ["canonical", "incorrect", "alternative"]) {
        await openPart(page, part);
        const round = new Set();
        for (let i = 0; i < items.length; i++) {
          const prompt = await page
            .locator(".sentence-assembly-card__prompt .practice-card__question")
            .innerText();
          const item = items.find((item) => item.example_ru === prompt);
          assert(item, `Unknown prompt: ${prompt}`);
          assert(!round.has(item.id), "Question repeated before the part completed");
          round.add(item.id);
          visited.add(item.id);
          assert(await page.getByRole("button", { name: "Проверить", exact: true }).isDisabled());
          const geometry = await bankGeometry(page);
          const answer =
            variant === "incorrect"
              ? words(item.example)[0]
              : variant === "alternative" && item.alternative_examples.length
                ? item.alternative_examples[0]
                : item.example;
          if (variant === "alternative" && item.alternative_examples.length) alternativeCount++;
          if (new Set(words(item.example)).size < words(item.example).length) repeatedWordCount++;
          await checkResult(page, answer, variant !== "incorrect");
          assert.deepEqual(await bankGeometry(page), geometry, "Bank slots moved after selection");
          assert.equal(
            await page.locator(".sentence-assembly-card__correct-answer").innerText(),
            item.example
          );
          expected[variant === "incorrect" ? "fail" : "success"]++;
          await waitStats(page, telegram, expected);
          await verifyLayout(page);
          if (variant === "incorrect" && i === 0) {
            await page.screenshot({
              path: resolve(artifacts, `${name}-incorrect-part-${part.part}.png`),
              fullPage: true,
            });
          }
          await page.getByRole("button", { name: "Дальше", exact: true }).click();
          await page.getByRole("button", { name: "Проверить", exact: true }).waitFor();
          assert.equal(await page.locator('[aria-label="Собранный ответ"]').count(), 0);
          assert.equal(await page.locator(".sentence-assembly-card__correct-answer").count(), 0);
        }
      }
    }
    assert.equal(visited.size, exerciseCount);
    report.scenarios.push({
      name,
      exercises: visited.size,
      attempts: exerciseCount * 3,
      alternativeAnswers: alternativeCount,
      repeatedWordAttempts: repeatedWordCount,
      statistics: { ...expected },
    });
    console.log(
      `${name}: all ${exerciseCount} exercises, ${exerciseCount * 3} attempts, totals ${JSON.stringify(expected)}`
    );

    // Verify native keyboard interaction without relying on pointer clicks.
    await openPart(page, definitions[0]);
    const keyboardPrompt = await page
      .locator(".sentence-assembly-card__prompt .practice-card__question")
      .innerText();
    const keyboardItem = packages
      .get(definitions[0].id)
      .exercises.find((item) => item.example_ru === keyboardPrompt);
    await page
      .getByRole("button", { name: /^Добавить слово/ })
      .first()
      .focus();
    await page.keyboard.press("Enter");
    assert.equal(await page.getByRole("button", { name: /^Убрать слово/ }).count(), 1);
    await page.getByRole("button", { name: /^Убрать слово/ }).focus();
    await page.keyboard.press("Enter");
    assert(await page.getByRole("button", { name: "Проверить", exact: true }).isDisabled());
    await fill(page, keyboardItem.example);
    await page.getByRole("button", { name: "Проверить", exact: true }).focus();
    await page.keyboard.press("Enter");
    await page.locator(".sentence-assembly-card__answer--correct").waitFor();
    expected.success++;
    await waitStats(page, telegram, expected);
    await page.getByRole("button", { name: "Дальше", exact: true }).focus();
    await page.keyboard.press("Enter");
    assert.equal(await page.locator('[aria-label="Собранный ответ"]').count(), 0);
    report.scenarios.push({ name: `${name}-keyboard`, selectReturnCheckNext: true });

    // Exercise every long prompt at narrow sizes in light and dark themes.
    for (const theme of ["light", "dark"]) {
      await page.evaluate((theme) => window.__qaSetTheme(theme), theme);
      for (const size of [
        { width: 320, height: 568 },
        { width: 375, height: 667 },
        { width: 390, height: 844 },
        { width: 768, height: 1024 },
        { width: 1440, height: 900 },
      ]) {
        await page.setViewportSize(size);
        const part = definitions.find((part) => part.part === 3);
        await openPart(page, part);
        await page.evaluate((theme) => window.__qaSetTheme(theme), theme);
        for (let i = 0; i < 5; i++) {
          const prompt = await page
            .locator(".sentence-assembly-card__prompt .practice-card__question")
            .innerText();
          const item = packages.get(part.id).exercises.find((item) => item.example_ru === prompt);
          await verifyLayout(page);
          await checkResult(page, item.example, true);
          await verifyLayout(page);
          expected.success++;
          await waitStats(page, telegram, expected);
          if (i === 0)
            await page.screenshot({
              path: resolve(artifacts, `${name}-${theme}-${size.width}.png`),
              fullPage: true,
            });
          await page.getByRole("button", { name: "Дальше", exact: true }).click();
        }
      }
    }
    report.scenarios.push({
      name: `${name}-responsive`,
      viewports: 5,
      themes: 2,
      longSentenceAttempts: 50,
      passed: true,
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await home(page, "Профиль");
    await page.locator(".stats-card__details").first().waitFor();
    const profileCounts = (await page.locator(".stats-card__details").first().innerText())
      .match(/\d+/g)
      .map(Number);
    assert.deepEqual(profileCounts, [expected.success, expected.fail]);
    await page.getByLabel("Изучаемый язык").selectOption("el");
    await page.waitForFunction(() => document.querySelector("#learning-language")?.value === "el");
    await waitStats(page, telegram, expected);
    await page.reload();
    await page.getByRole("button", { name: "Профиль", exact: true }).click();
    assert.equal(await page.getByLabel("Изучаемый язык").inputValue(), "el");
    await page.getByRole("button", { name: "Практика", exact: true }).click();
    await clickCard(page, "Собери перевод");
    await page.getByText("Материалы скоро появятся", { exact: true }).waitFor();

    // Legacy Greek theory, single-choice, input and listening entry points.
    await home(page, "Теория");
    await clickCard(page, "Греческий алфавит");
    await page.locator(".alphabet-card").first().waitFor();
    await home(page);
    await clickCard(page, "Тесты");
    await clickCard(page, "Базовые фразы");
    await page.locator(".practice-card__answer").first().waitFor();
    await page.locator(".practice-card__answer").first().click();
    await page.locator(".practice-card__answer--correct").waitFor();
    expected.fail += (await page.locator(".practice-card__answer--wrong").count()) ? 1 : 0;
    expected.success += (await page.locator(".practice-card__answer--wrong").count()) ? 0 : 1;
    await waitStats(page, telegram, expected);
    await home(page);
    await clickCard(page, "Напиши на греческом");
    await clickCard(page, "Семья и друзья");
    await page.locator(".input-practice-card").waitFor();
    await home(page);
    await clickCard(page, "Аудирование");
    await page.locator(".card-button").first().click();
    await page.locator(".practice-card--listening").waitFor();
    await home(page);
    await clickCard(page, "Напиши на греческом");
    const aboutResponse = page.waitForResponse((response) =>
      response.url().endsWith("/practice/input/about-myself.json")
    );
    await clickCard(page, "О себе");
    const response = await aboutResponse;
    let hasExerciseJson = false;
    try {
      const payload = await response.json();
      hasExerciseJson = response.ok() && (Array.isArray(payload) || Array.isArray(payload.items));
    } catch {
      /* Missing static files may return the preview's HTML fallback. */
    }
    if (!hasExerciseJson) {
      await page.getByText("Не удалось загрузить упражнения", { exact: true }).waitFor();
      const observedError = await page.locator(".content-state__text").innerText();
      assert(
        /Unexpected token|HTTP 404/.test(observedError),
        `Unexpected legacy error: ${observedError}`
      );
      report.knownIssues.push({
        environment: name,
        mode: "legacy Greek input / О себе",
        issue:
          "about-myself.json is absent; the preview returns fallback HTML instead of exercise JSON",
        observedError,
        introducedBySentenceAssembly: false,
      });
    } else await page.locator(".input-practice-card").waitFor();

    await home(page, "Профиль");
    await page.getByLabel("Изучаемый язык").selectOption("en");
    await page.waitForFunction(() => document.querySelector("#learning-language")?.value === "en");
    await page.getByRole("button", { name: "Практика", exact: true }).click();
    await clickCard(page, "Собери перевод");
    await page.getByText("Повседневная жизнь", { exact: true }).waitFor();
    assert.equal(await page.locator(".card-button").count(), 8);
    await clickCard(page, "Повседневная жизнь");
    await clickCard(page, "Повседневные дела и распорядок");
    await page.goBack();
    await page.getByRole("heading", { name: "Повседневная жизнь", exact: true }).waitFor();
    await page.goForward();
    await page
      .getByRole("heading", { name: "Повседневные дела и распорядок", exact: true })
      .waitFor();
    await clickCard(page, "Привычки");
    await clickCard(page, "Часть 1 · Знакомство");
    await page.locator('[aria-label="Банк слов"]').waitFor();
    assert.equal(await page.locator('[aria-label="Собранный ответ"]').count(), 0);
    await page
      .getByRole("button", { name: /^Добавить слово/ })
      .first()
      .click();
    await page.reload();
    await page.locator('[aria-label="Банк слов"]').waitFor();
    assert.equal(await page.locator('[aria-label="Собранный ответ"]').count(), 0);
    await waitStats(page, telegram, expected);
    assert.deepEqual(errors, [], "Browser runtime errors");
    if (telegram)
      assert.equal(
        await page.evaluate(() => localStorage.getItem("practice_stats")),
        null,
        "Telegram results must use CloudStorage, not local fallback"
      );
    report.scenarios.push({
      name: `${name}-navigation-and-legacy`,
      languagePersistence: true,
      sharedStatistics: true,
      finalStatistics: await stats(page, telegram),
      legacyModesLoaded: ["alphabet", "single-choice", "family input", "listening"],
      runtimeErrors: errors,
    });
    await context.close();
  }
  report.status = report.knownIssues.length
    ? "passed_with_known_legacy_issue_and_manual_telegram_pending"
    : "passed_with_manual_telegram_pending";
} catch (error) {
  report.status = "failed";
  report.error = error.stack ?? String(error);
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
  await writeFile(resolve(artifacts, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  for (const issue of new Set(report.knownIssues.map((issue) => `${issue.mode}: ${issue.issue}`)))
    console.warn(`Known legacy issue: ${issue}`);
  console.log(
    "Real Telegram client verification remains manual; the CloudStorage scenario uses an isolated SDK fixture."
  );
  console.log(`Browser QA report and screenshots: ${artifacts}`);
}
