// Installs the packages the way an app would (`vp run test:consumer`, which builds them first):
// packs each one, installs the tarballs into an empty project outside the workspace, imports and
// type-checks every export, and loads the published CSS in Chrome. Each package is also installed
// with only the peers it declares, so a missing one shows.
// Chrome: CHROME_PATH, else /usr/sbin/google-chrome-stable, else Playwright's Chromium.
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import {
  classesWithoutStyle,
  componentClasses,
  unsetVariables,
  variablesWithoutValue,
} from "./consumer/css.mjs";
import { entryPoints } from "./consumer/exports.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const TSC = join(ROOT, "node_modules/typescript/bin/tsc");
const SYSTEM_CHROME = "/usr/sbin/google-chrome-stable";

// Stryker disable next-line StringLiteral: without an encoding, JSON.parse reads the buffer the same.
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

const packages = readdirSync(join(ROOT, "packages"))
  .sort((a, b) => a.localeCompare(b))
  .map((folder) => join(ROOT, "packages", folder))
  .filter((dir) => existsSync(join(dir, "package.json")))
  .map((dir) => ({ dir, manifest: readJson(join(dir, "package.json")) }))
  .filter(({ manifest }) => !manifest.private);
const byName = new Map(packages.map((p) => [p.manifest.name, p]));

/** A package and, through its peer dependencies, every package an app must install with it. */
function withPeers(pkg, found = new Set()) {
  found.add(pkg);
  for (const name of Object.keys(pkg.manifest.peerDependencies ?? {})) {
    const peer = byName.get(name);
    if (peer && !found.has(peer)) withPeers(peer, found);
  }
  return [...found];
}

/** The name `pnpm pack` gives a package's tarball. */
const tarball = ({ manifest }) =>
  `${manifest.name.replace("@", "").replace("/", "-")}-${manifest.version}.tgz`;

const errors = [];

/** Runs a command and records its output when it fails. */
function run(label, command, args, cwd) {
  try {
    execFileSync(command, args, { cwd, stdio: "pipe" });
    return true;
  } catch (error) {
    // The message has what the command wrote to stderr; tsc writes its errors to stdout.
    errors.push([label, error.message, error.stdout].filter(Boolean).join("\n"));
    return false;
  }
}

// Imports each entry as an app would. Written into the project, so names resolve from there.
const IMPORTS = `import { accessSync, readFileSync } from "node:fs";
const failures = [];
for (const { specifier, kind } of JSON.parse(readFileSync("entries.json", "utf8"))) {
  try {
    if (kind === "module") await import(specifier);
    if (kind === "json") await import(specifier, { with: { type: "json" } });
    if (kind === "file") accessSync(new URL(import.meta.resolve(specifier)));
  } catch (error) {
    failures.push(specifier + ": " + error.message);
  }
}
if (failures.length) {
  console.error(failures.join("\\n"));
  process.exit(1);
}
`;

const TSCONFIG = {
  compilerOptions: {
    strict: true,
    noEmit: true,
    target: "es2022",
    module: "nodenext",
    lib: ["es2022"],
    types: [],
    skipLibCheck: false,
  },
  files: ["types.ts"],
};

/** Installs `installed` into an empty project in `app` and checks the exports of `checked`. */
function checkProject(label, app, tarballs, installed, checked) {
  mkdirSync(app, { recursive: true });
  const write = (file, content) => writeFileSync(join(app, file), content);
  write("package.json", JSON.stringify({ name: "consumer", private: true, type: "module" }));
  const files = installed.map((p) => join(tarballs, tarball(p)));
  const install = ["install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", ...files];
  if (!run(`${label}: install failed`, "npm", install, app)) return false;

  const entries = checked.flatMap((p) => {
    const { entries: found, empty } = entryPoints(p.manifest, p.dir);
    errors.push(...empty.map((problem) => `${label}: ${problem}`));
    return found;
  });
  write("entries.json", JSON.stringify(entries));
  write("imports.mjs", IMPORTS);
  run(`${label}: imports failed`, process.execPath, ["imports.mjs"], app);

  const typed = entries.filter(({ kind }) => kind === "module" || kind === "types");
  if (typed.length) {
    write(
      "types.ts",
      typed.map(({ specifier }, i) => `import type * as m${i} from "${specifier}";\n`).join(""),
    );
    write("tsconfig.json", JSON.stringify(TSCONFIG));
    run(`${label}: type check failed`, process.execPath, [TSC, "-p", "tsconfig.json"], app);
  }

  const unset = unsetVariables(installed.flatMap((p) => stylesheets(app, p.manifest.name)));
  if (unset.length)
    errors.push(
      `${label}: CSS uses variables nothing installed sets (is a peer dependency missing?): ${unset.join(", ")}`,
    );
  return true;
}

/** The paths of a package's published CSS files, as installed in `app`. */
function cssFiles(app, name) {
  const dir = join(app, "node_modules", name, "dist/css");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => file.endsWith(".css"))
    .sort((a, b) => a.localeCompare(b))
    .map((file) => join(dir, file));
}

const read = (path) => readFileSync(path, "utf8");
const stylesheets = (app, name) => cssFiles(app, name).map(read);

/**
 * A plain HTML page per brand with the published CSS. Every component class must change how an
 * element looks, and every variable the components take from the tokens must have a value.
 */
async function checkInChrome(app) {
  const css = (name) => cssFiles(app, name).filter((file) => !file.endsWith(".preview.css"));
  const brands = css("@ghost-ds/tokens");
  const components = [...css("@ghost-ds/recipes"), ...css("@ghost-ds/icons")];
  const styles = components.map(read);
  const classes = componentClasses(styles);
  // What the components use and don't set themselves.
  const fromTokens = unsetVariables(styles);
  if (!brands.length || !classes.length) {
    errors.push("Chrome: no brand or no component class in the published CSS");
    return;
  }

  const browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH || (existsSync(SYSTEM_CHROME) ? SYSTEM_CHROME : undefined),
  });
  try {
    const page = await browser.newPage();
    for (const brand of brands) {
      const links = [brand, ...components]
        .map((path) => `<link rel="stylesheet" href="${pathToFileURL(path).href}">`)
        .join("");
      const html = join(app, "index.html");
      writeFileSync(
        html,
        `<!doctype html><html lang="en"><head>${links}</head><body></body></html>`,
      );
      await page.goto(pathToFileURL(html).href);
      for (const name of await page.evaluate(classesWithoutStyle, classes))
        errors.push(`Chrome: .${name} has no style with ${basename(brand)}`);
      for (const name of await page.evaluate(variablesWithoutValue, fromTokens))
        errors.push(`Chrome: ${name} has no value with ${basename(brand)}`);
    }
  } finally {
    await browser.close();
  }
}

const temp = mkdtempSync(join(tmpdir(), "ghost-consumer-"));
try {
  const tarballs = join(temp, "tarballs");
  for (const { dir } of packages)
    // A script for developers and CI, which use the pnpm on their PATH.
    execFileSync("pnpm", ["pack", "--pack-destination", tarballs], { cwd: dir, stdio: "pipe" }); // NOSONAR

  // One app with everything, then one per package with only what it asks for.
  const everything = join(temp, "all");
  if (checkProject("all packages", everything, tarballs, packages, packages))
    await checkInChrome(everything);
  for (const pkg of packages) {
    const { name } = pkg.manifest;
    const app = join(temp, "alone", name.replace("/", "-"));
    checkProject(`${name} alone`, app, tarballs, withPeers(pkg), [pkg]);
  }
} finally {
  rmSync(temp, { recursive: true });
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`✔ ${packages.length} packages install and work, together and alone`);
