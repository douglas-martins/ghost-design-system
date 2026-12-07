// The Terrazzo packages are replaced, so the config's own decisions are what is tested.
import config from "../terrazzo/terrazzo.config.mjs";

vi.mock("@terrazzo/cli", () => ({ defineConfig: (c) => c }));
vi.mock("@terrazzo/plugin-css", () => ({ default: (options) => ({ name: "css", options }) }));

const cssPlugins = config.plugins.filter((p) => p.name === "css");
const platforms = config.plugins.find((p) => p.name === "ghost-platforms");

test("builds one CSS file per brand, with light on :root and dark scoped", () => {
  expect(cssPlugins.map((p) => p.options.filename)).toEqual(["css/ghost.css", "css/nova.css"]);
  const [light, dark] = cssPlugins[0].options.permutations;
  expect(light.prepare("--a: 1;")).toBe(":root {\n  color-scheme: light;\n  --a: 1;\n}");
  const css = dark.prepare("--a: 2;");
  expect(css).toContain("@media (prefers-color-scheme: dark)");
  expect(css).toContain('[data-mode="dark"] {');
});

test("writes web, native and JSON outputs for every brand and mode", () => {
  const files = {};
  platforms.build({
    resolver: {
      apply: ({ mode }) => ({
        gap: { id: "space.sm", $type: "dimension", $value: { value: mode.length, unit: "px" } },
      }),
    },
    outputFile: (name, content) => (files[name] = content),
  });
  expect(Object.keys(files).sort((a, b) => a.localeCompare(b))).toEqual([
    "json/ghost-dark.json",
    "json/ghost-light.json",
    "json/nova-dark.json",
    "json/nova-light.json",
    "native/ghost.ts",
    "native/nova.ts",
    "ts/ghost.ts",
    "ts/nova.ts",
  ]);
  expect(JSON.parse(files["json/ghost-light.json"])).toEqual({ space: { sm: "5px" } });
  expect(files["native/nova.ts"]).toContain('"sm": 4');
});
