// Visual regression for the gallery. Screenshots every [data-section] of every page and compares
// it with baselines/ using pixelmatch. Also checks that each page renders every case in cases.json.
//   node __tests__/visual.mjs            compare (missing baselines are created and reported)
//   node __tests__/visual.mjs --update   rewrite all baselines (after an intended visual change)
// Chrome path: CHROME_PATH env, default /usr/sbin/google-chrome-stable.
import { chromium } from "playwright-core";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const UPDATE = process.argv.includes("--update");
const THRESHOLD = 0.1; // per-pixel color distance (pixelmatch)
const MAX_DIFF_PIXELS = 0; // same machine, same Chrome: expect exact matches
const cases = JSON.parse(readFileSync("dist/cases.json", "utf8"));

rmSync("dist/screens", { recursive: true, force: true });
rmSync("dist/diffs", { recursive: true, force: true });
for (const d of ["dist/screens", "dist/diffs", "baselines"]) mkdirSync(d, { recursive: true });

const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    (existsSync("/usr/sbin/google-chrome-stable") ? "/usr/sbin/google-chrome-stable" : undefined),
});
const page = await browser.newPage({
  viewport: { width: 1280, height: 900 },
  deviceScaleFactor: 1,
});
const problems = [];
let compared = 0,
  created = 0,
  updated = 0;

for (const { page: p } of cases.pages) {
  await page.goto(pathToFileURL(resolve("dist", "." + p)).href);
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({
    content:
      "*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}",
  });

  // Every case listed for this page must be on it, once.
  const expected = cases.cases
    .filter((c) => c.page === p)
    .map((c) => c.id)
    .sort();
  const rendered = (
    await page.$$eval("[data-case]", (els) => els.map((e) => e.dataset.case))
  ).sort();
  if (JSON.stringify(expected) !== JSON.stringify(rendered))
    problems.push(`${p}: ${rendered.length} cases rendered, ${expected.length} in cases.json`);

  for (const section of await page.$$("[data-section]")) {
    const name = `${p
      .replace(/^\//, "")
      .replace(/\.html$/, "")
      .replaceAll("/", "__")}__${await section.getAttribute("data-section")}.png`;
    const shot = await section.screenshot();
    writeFileSync(`dist/screens/${name}`, shot);
    const base = `baselines/${name}`;
    if (UPDATE || !existsSync(base)) {
      writeFileSync(base, shot);
      if (UPDATE) updated++;
      else {
        created++;
        console.log(`new baseline ${base}`);
      }
      continue;
    }
    const a = PNG.sync.read(readFileSync(base));
    const b = PNG.sync.read(shot);
    compared++;
    if (a.width !== b.width || a.height !== b.height) {
      problems.push(`${name}: size ${b.width}x${b.height}, baseline ${a.width}x${a.height}`);
      continue;
    }
    const diff = new PNG({ width: a.width, height: a.height });
    const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: THRESHOLD });
    if (n > MAX_DIFF_PIXELS) {
      writeFileSync(`dist/diffs/${name}`, PNG.sync.write(diff));
      problems.push(`${name}: ${n} pixels differ (see dist/diffs/${name})`);
    }
  }
}
await browser.close();

console.log(
  `Visual: ${cases.pages.length} page(s), ${cases.cases.length} case(s); ${compared} compared, ${created} new, ${updated} updated.`,
);
if (problems.length) {
  console.error(problems.map((x) => `FAIL ${x}`).join("\n"));
  console.error(
    "Intended change? Review dist/screens and run `node __tests__/visual.mjs --update`.",
  );
  process.exit(1);
}
