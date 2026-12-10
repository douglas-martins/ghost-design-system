// The package install test, with a made-up workspace. npm, pnpm, tsc and Chrome are replaced:
// the fake `npm install` writes what each package would put in node_modules.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";
import { pathFrom, runScript, writeJson } from "./support/script.mjs";

const mocks = vi.hoisted(() => ({ execFileSync: vi.fn(), launch: vi.fn() }));
vi.mock("node:child_process", () => ({ execFileSync: mocks.execFileSync }));
vi.mock("playwright-core", () => ({ chromium: { launch: mocks.launch } }));

const ROOT = pathFrom(import.meta.url, "../");
const TEMP = join(tmpdir(), "ghost-consumer-virtual");
const ALL = join(TEMP, "all");
const SYSTEM_CHROME = "/usr/sbin/google-chrome-stable";
const SUCCESS = "✔ 3 packages install and work, together and alone";

const run = () => runScript(() => import("../scripts/consumer-test.mjs"));

/** What each package puts in node_modules, by tarball name. */
let published;
/** What the commands saw: their arguments and the files of their project. */
let calls;
/** Commands that must fail, as "<command> <folder of the project>". */
let failing;
let withoutStyle;
let withoutValue;
let browser;
let page;
let pages;

function workspacePackage(folder, manifest, files) {
  const dir = join(ROOT, "packages", folder);
  writeJson(join(dir, "package.json"), { version: "1.2.3", ...manifest });
  for (const file of files) writeFileSync(join(dir, file), "");
}

beforeEach(() => {
  rmSync(join(ROOT, "packages"), { recursive: true, force: true });
  workspacePackage("tokens", { name: "@ghost-ds/tokens", exports: { "./css/*": "./dist/css/*" } }, [
    "dist/css/ghost.css",
    "dist/css/nova.css",
  ]);
  workspacePackage(
    "recipes",
    {
      name: "@ghost-ds/recipes",
      exports: { "./native/*": { types: "./dist/*.d.ts", default: "./dist/*.js" } },
      peerDependencies: { "@ghost-ds/tokens": "^1", react: "*" },
    },
    ["dist/button.js"],
  );
  workspacePackage(
    "icons",
    {
      name: "@ghost-ds/icons",
      exports: { "./types": { types: "./dist/types.d.ts" } },
      // A cycle, which must not loop.
      peerDependencies: { "@ghost-ds/recipes": "^1" },
    },
    ["dist/types.d.ts"],
  );
  workspacePackage("secret", { name: "@ghost-ds/secret", private: true }, []);
  writeFileSync(join(ROOT, "packages/notes/readme.md"), "");

  published = {
    "ghost-ds-tokens-1.2.3.tgz": {
      name: "@ghost-ds/tokens",
      // Listed out of order: the checks sort them.
      css: { "nova.css": ":root{--a:2}", "ghost.css": ":root{--a:1}" },
    },
    "ghost-ds-recipes-1.2.3.tgz": {
      name: "@ghost-ds/recipes",
      css: {
        "button.css": ".ghost-button{width:var(--a)}",
        "button.preview.css": ".ghost-preview{}",
        "README.md": "",
      },
    },
    "ghost-ds-icons-1.2.3.tgz": {
      name: "@ghost-ds/icons",
      css: { "icons.css": ".ghost-icon{width:var(--a)}" },
    },
  };
  calls = [];
  failing = new Set();
  withoutStyle = [];
  withoutValue = [];
  pages = [];

  mocks.execFileSync.mockReset().mockImplementation((command, args, options) => {
    const project = basename(options.cwd);
    const read = (file) =>
      existsSync(join(options.cwd, file)) ? readFileSync(join(options.cwd, file), "utf8") : null;
    calls.push({
      command,
      args,
      options,
      files: Object.fromEntries(
        ["package.json", "entries.json", "imports.mjs", "types.ts", "tsconfig.json"].map((f) => [
          f,
          read(f),
        ]),
      ),
    });
    const kind = command === process.execPath ? basename(args[0]) : command;
    if (failing.has(`${kind} ${project}`))
      throw Object.assign(new Error(`${kind} failed`), { stdout: Buffer.from(`${kind} output`) });
    if (command !== "npm") return;
    for (const tarball of args.filter((a) => a.endsWith(".tgz"))) {
      const { name, css } = published[basename(tarball)];
      const dir = join(options.cwd, "node_modules", name, "dist/css");
      // A package without CSS has no folder for it.
      if (!css) continue;
      mkdirSync(dir, { recursive: true });
      for (const [file, text] of Object.entries(css)) writeFileSync(join(dir, file), text);
    }
  });

  page = {
    goto: vi.fn(async (url) => {
      pages.push({ url, html: readFileSync(join(ALL, "index.html"), "utf8") });
    }),
    // The variables are asked about by their names, which start with "--"; the rest are classes.
    evaluate: vi.fn(async (_, names) => (names[0]?.startsWith("--") ? withoutValue : withoutStyle)),
  };
  browser = { newPage: vi.fn(async () => page), close: vi.fn() };
  mocks.launch.mockReset().mockResolvedValue(browser);
});

const commands = (name) => calls.filter((c) => c.command === name);
const installedIn = (project) =>
  commands("npm")
    .find((c) => basename(c.options.cwd) === project)
    .args.filter((a) => a.endsWith(".tgz"))
    .map((a) => basename(a));

test("packs every published package and uses it, together and alone", async () => {
  vi.stubEnv("CHROME_PATH", "/my/chrome");
  expect(await run()).toEqual({ code: 0, output: SUCCESS });

  expect(commands("pnpm").map((c) => [c.args, c.options])).toEqual(
    ["icons", "recipes", "tokens"].map((folder) => [
      ["pack", "--pack-destination", join(TEMP, "tarballs")],
      { cwd: join(ROOT, "packages", folder), stdio: "pipe" },
    ]),
  );
  expect(commands("npm").map((c) => c.options.cwd)).toEqual([
    ALL,
    join(TEMP, "alone/@ghost-ds-icons"),
    join(TEMP, "alone/@ghost-ds-recipes"),
    join(TEMP, "alone/@ghost-ds-tokens"),
  ]);
  expect(commands("npm")[0].args).toEqual([
    "install",
    "--offline",
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
    ...["icons", "recipes", "tokens"].map((n) => join(TEMP, "tarballs", `ghost-ds-${n}-1.2.3.tgz`)),
  ]);
  // Alone means with its peers, and theirs, and nothing else.
  expect(installedIn("@ghost-ds-icons")).toEqual([
    "ghost-ds-icons-1.2.3.tgz",
    "ghost-ds-recipes-1.2.3.tgz",
    "ghost-ds-tokens-1.2.3.tgz",
  ]);
  expect(installedIn("@ghost-ds-recipes")).toEqual([
    "ghost-ds-recipes-1.2.3.tgz",
    "ghost-ds-tokens-1.2.3.tgz",
  ]);
  expect(installedIn("@ghost-ds-tokens")).toEqual(["ghost-ds-tokens-1.2.3.tgz"]);
  // Nothing is left behind.
  expect(existsSync(join(ALL, "package.json"))).toBe(false);
});

test("imports every export and type-checks the code from inside the project", async () => {
  await run();
  const [imports, types] = calls.filter((c) => c.command === process.execPath);
  expect(imports.args).toEqual(["imports.mjs"]);
  expect(imports.options).toEqual({ cwd: ALL, stdio: "pipe" });
  expect(imports.files["imports.mjs"]).toMatchSnapshot("imports script");
  expect(JSON.parse(imports.files["package.json"])).toEqual({
    name: "consumer",
    private: true,
    type: "module",
  });
  expect(JSON.parse(imports.files["entries.json"])).toEqual([
    { specifier: "@ghost-ds/icons/types", kind: "types" },
    { specifier: "@ghost-ds/recipes/native/button", kind: "module" },
    { specifier: "@ghost-ds/tokens/css/ghost.css", kind: "file" },
    { specifier: "@ghost-ds/tokens/css/nova.css", kind: "file" },
  ]);
  expect(types.args).toEqual([
    join(ROOT, "node_modules/typescript/bin/tsc"),
    "-p",
    "tsconfig.json",
  ]);
  expect(types.files["types.ts"]).toBe(
    'import type * as m0 from "@ghost-ds/icons/types";\n' +
      'import type * as m1 from "@ghost-ds/recipes/native/button";\n',
  );
  expect(JSON.parse(types.files["tsconfig.json"])).toEqual({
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
  });
  // A package with no code has nothing to type-check.
  const tokensOnly = calls.filter((c) => basename(c.options.cwd) === "@ghost-ds-tokens");
  expect(tokensOnly.map((c) => c.args[0])).toEqual(["install", "imports.mjs"]);
});

test("loads each brand's CSS with the components' in Chrome", async () => {
  vi.stubEnv("CHROME_PATH", "/my/chrome");
  await run();
  expect(mocks.launch).toHaveBeenCalledWith({ executablePath: "/my/chrome" });
  const css = (name, file) =>
    `<link rel="stylesheet" href="${pathToFileURL(join(ALL, "node_modules/@ghost-ds", name, "dist/css", file)).href}">`;
  expect(pages).toEqual(
    ["ghost.css", "nova.css"].map((brand) => ({
      url: pathToFileURL(join(ALL, "index.html")).href,
      html: `<!doctype html><html lang="en"><head>${css("tokens", brand)}${css("recipes", "button.css")}${css("icons", "icons.css")}</head><body></body></html>`,
    })),
  );
  // The classes, and the variables the components don't set themselves.
  expect(page.evaluate.mock.calls.slice(0, 2).map(([, names]) => names)).toEqual([
    ["ghost-button", "ghost-icon"],
    ["--a"],
  ]);
  expect(browser.close).toHaveBeenCalledOnce();
});

test.each([
  ["the system's Chrome when it is there", true, SYSTEM_CHROME],
  ["Playwright's Chromium otherwise", false, undefined],
])("without CHROME_PATH uses %s", async (_, installed, executablePath) => {
  vi.stubEnv("CHROME_PATH", "");
  rmSync(SYSTEM_CHROME, { force: true });
  if (installed) writeFileSync(SYSTEM_CHROME, "");
  await run();
  expect(mocks.launch).toHaveBeenCalledWith({ executablePath });
});

test("a class with no style fails, naming the brand", async () => {
  withoutStyle = ["ghost-button"];
  expect(await run()).toEqual({
    code: 1,
    output: [
      "Chrome: .ghost-button has no style with ghost.css",
      "Chrome: .ghost-button has no style with nova.css",
    ].join("\n"),
  });
});

test("a token variable with no value in a brand fails", async () => {
  withoutValue = ["--a"];
  expect(await run()).toEqual({
    code: 1,
    output: "Chrome: --a has no value with ghost.css\nChrome: --a has no value with nova.css",
  });
});

test("closes Chrome when the page fails", async () => {
  page.goto.mockRejectedValue(new Error("no page"));
  await expect(run()).rejects.toThrow("no page");
  expect(browser.close).toHaveBeenCalledOnce();
  expect(existsSync(join(ALL, "package.json"))).toBe(false);
});

test.each([
  ["brand", "ghost-ds-tokens-1.2.3.tgz"],
  ["component class", "ghost-ds-recipes-1.2.3.tgz"],
])("published CSS without any %s fails", async (_, tarball) => {
  delete published[tarball].css;
  delete published["ghost-ds-icons-1.2.3.tgz"].css;
  const { code, output } = await run();
  expect(code).toBe(1);
  expect(output).toContain("Chrome: no brand or no component class in the published CSS");
  expect(mocks.launch).not.toHaveBeenCalled();
});

test("a variable that nothing installed sets fails: a peer dependency is missing", async () => {
  published["ghost-ds-icons-1.2.3.tgz"].css["icons.css"] =
    ".ghost-icon{width:var(--b);height:var(--c)}";
  const { code, output } = await run();
  expect(code).toBe(1);
  expect(output.split("\n")).toEqual([
    "all packages: CSS uses variables nothing installed sets (is a peer dependency missing?): --b, --c",
    "@ghost-ds/icons alone: CSS uses variables nothing installed sets (is a peer dependency missing?): --b, --c",
  ]);
});

test("a failed import or type check is reported with its output, and the rest still runs", async () => {
  failing = new Set(["imports.mjs all", "tsc @ghost-ds-recipes"]);
  expect(await run()).toEqual({
    code: 1,
    output: [
      "all packages: imports failed\nimports.mjs failed\nimports.mjs output",
      "@ghost-ds/recipes alone: type check failed\ntsc failed\ntsc output",
    ].join("\n"),
  });
  expect(mocks.launch).toHaveBeenCalled();
});

test("a failed install skips what needs it", async () => {
  failing = new Set(["npm all"]);
  expect(await run()).toEqual({
    code: 1,
    output: "all packages: install failed\nnpm failed\nnpm output",
  });
  expect(calls.filter((c) => c.options.cwd === ALL).map((c) => c.command)).toEqual(["npm"]);
  expect(mocks.launch).not.toHaveBeenCalled();
});

test("a command that can't start is reported by its error alone", async () => {
  const succeed = mocks.execFileSync.getMockImplementation();
  mocks.execFileSync.mockImplementation((command, args, options) => {
    if (command === "npm" && options.cwd === ALL) throw new Error("spawn npm ENOENT");
    return succeed(command, args, options);
  });
  expect(await run()).toEqual({
    code: 1,
    output: "all packages: install failed\nspawn npm ENOENT",
  });
});

test("an export that matches no file fails", async () => {
  rmSync(join(ROOT, "packages/icons/dist"), { recursive: true });
  const { code, output } = await run();
  expect(code).toBe(1);
  expect(output.split("\n")).toEqual([
    'all packages: @ghost-ds/icons: export "./types" matches no file',
    '@ghost-ds/icons alone: @ghost-ds/icons: export "./types" matches no file',
  ]);
});
