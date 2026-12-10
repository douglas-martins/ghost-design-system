// The VitePress config and theme. VitePress itself and the CSS files are replaced.
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathFrom } from "../../__tests__/support/script.mjs";

vi.mock("vitepress", () => ({ defineConfig: (c) => c }));
vi.mock("vitepress/theme", () => ({ default: { name: "default-theme" } }));
vi.mock("@ghost-ds/tokens/css/ghost.css", () => ({}));
vi.mock("../.vitepress/theme/theme.css", () => ({}));
vi.mock("../.vitepress/theme/demo.css", () => ({}));

const COMPONENTS = pathFrom(import.meta.url, "../components/");

async function loadConfig() {
  vi.resetModules();
  return (await import("../.vitepress/config.ts")).default;
}
const items = (config) => config.themeConfig.sidebar["/components/"][0].items;

test("lists the generated component pages in order", async () => {
  vi.stubEnv("DOCS_BASE", "/ghost/");
  rmSync(COMPONENTS, { recursive: true, force: true });
  for (const file of ["index.md", "text-field.md", "button.md", "note.txt"])
    writeFileSync(join(COMPONENTS, file), "");
  const config = await loadConfig();
  expect(config.base).toBe("/ghost/");
  expect(config.themeConfig.nav[2].link).toBe("/ghost/gallery/index.html");
  expect(items(config)).toEqual([
    { text: "Overview", link: "/components/" },
    { text: "Button", link: "/components/button" },
    { text: "TextField", link: "/components/text-field" },
  ]);
});

test("works before the pages are generated", async () => {
  vi.stubEnv("DOCS_BASE", undefined);
  rmSync(COMPONENTS, { recursive: true, force: true });
  const config = await loadConfig();
  expect(config.base).toBe("/");
  expect(items(config)).toHaveLength(1);
  // The rest of the site: navigation, sidebar and what is left out of it.
  expect(config).toMatchSnapshot();
});

/** Runs the script of <head> against a made-up page. */
async function runPageScript(classes) {
  const [[tag, , script]] = (await loadConfig()).head;
  expect(tag).toBe("script");
  const attributes = [];
  const landmarks = [];
  const root = { dataset: {}, classList: { contains: (name) => classes.has(name) } };
  const document = {
    documentElement: root,
    querySelectorAll: (selector) => {
      expect(selector).toBe(".VPHome, .NotFound");
      return landmarks;
    },
  };
  let changed;
  class MutationObserver {
    constructor(callback) {
      changed = callback;
    }
    observe(target, options) {
      expect(target).toBe(root);
      expect(options).toEqual({ subtree: true, childList: true, attributeFilter: ["class"] });
    }
  }
  new Function("document", "MutationObserver", script)(document, MutationObserver);
  const addLandmark = () => landmarks.push({ setAttribute: (...args) => attributes.push(args) });
  return { root, attributes, addLandmark, changed };
}

test("the page follows the appearance toggle with Ghost's data-mode", async () => {
  const classes = new Set();
  const { root, changed } = await runPageScript(classes);
  expect(root.dataset.mode).toBe("light");
  classes.add("dark");
  changed();
  expect(root.dataset.mode).toBe("dark");
});

test("the home and 404 layouts get a main landmark when they appear", async () => {
  const { attributes, addLandmark, changed } = await runPageScript(new Set());
  expect(attributes).toEqual([]);
  addLandmark();
  changed();
  expect(attributes).toEqual([["role", "main"]]);
});

test("the theme is VitePress's default plus Ghost CSS", async () => {
  const theme = await import("../.vitepress/theme/index.ts");
  expect(theme.default).toEqual({ name: "default-theme" });
});
