import { readdirSync, existsSync } from "node:fs";
import { defineConfig } from "vitepress";

const base = process.env.DOCS_BASE ?? "/";
const generated = new URL("../components/", import.meta.url);
const components = existsSync(generated)
  ? readdirSync(generated)
      .filter((f) => f.endsWith(".md") && f !== "index.md")
      .map((f) => f.replace(".md", ""))
      .sort()
  : [];
const title = (name: string) =>
  name.replace(/(^|-)([a-z])/g, (_, __, c: string) => c.toUpperCase());

// Plain DOM, run in every page's <head>:
// - VitePress's appearance toggle sets the `dark` class; Ghost's tokens switch on `data-mode`.
// - VitePress's home and 404 layouts render no `main` landmark and have no slot to wrap them in one.
// The observer covers elements parsed later and client-side navigation.
const pageAttributes = `{
  const root = document.documentElement;
  const sync = () => {
    root.dataset.mode = root.classList.contains("dark") ? "dark" : "light";
    document.querySelectorAll(".VPHome, .NotFound").forEach((el) => el.setAttribute("role", "main"));
  };
  new MutationObserver(sync).observe(root, {
    subtree: true,
    childList: true,
    attributeFilter: ["class"],
  });
  sync();
}`;

// Syntax highlighting without green (Ghost never uses it): every green and cyan of the two themes
// becomes the accent color, text as text and backgrounds as backgrounds. A theme's entry here
// replaces VitePress's own, so its contrast fixes for the other colors are repeated.
const accent = (colors: string[]) =>
  Object.fromEntries(colors.map((color) => [color, "var(--color-accent-fg)"]));
const accentBackground = (colors: string[]) =>
  Object.fromEntries(colors.map((color) => [color, "var(--color-accent-subtle)"]));
const colorReplacements = {
  "github-light": {
    "#959da5": "#6c676f",
    "#b08800": "#846312",
    "#e36209": "#c13617",
    "#d73a49": "#c62739",
    "#6a737d": "#62687b",
    "#0366d6": "#0663d0",
    "#cb2431": "#c82430",
    ...accent([
      "#138934",
      "#159739",
      "#1b7c83",
      "#22863a",
      "#24943e",
      "#28a745",
      "#3192aa",
      "#34d058",
    ]),
    ...accentBackground(["#f0fff4"]),
  },
  "github-dark": {
    // VitePress turns this gray into a cyan.
    "#586069": "#818e99",
    "#6a737d": "#818e99",
    "#ea4a5a": "#ef5564",
    "#2188ff": "#268bf9",
    ...accent([
      "#17e5e6",
      "#22863a",
      "#28a745",
      "#34d058",
      "#39c5cf",
      "#56d4dd",
      "#85e89d",
      "#dcffe4",
    ]),
    ...accentBackground(["#144620", "#176f2c", "#2b6a30"]),
  },
};

export default defineConfig({
  lang: "en",
  title: "Ghost",
  description:
    "A framework-agnostic design system: neutral sources, generated web and React Native outputs.",
  base,
  cleanUrls: true,
  head: [["script", {}, pageAttributes]],
  markdown: { colorReplacements },
  lastUpdated: true,
  // Research notes stay in the repo; they are not part of the published site (yet).
  srcExclude: ["research/**", "**/README.md"],
  themeConfig: {
    nav: [
      { text: "Guide", link: "/guide/getting-started", activeMatch: "/guide/" },
      { text: "Components", link: "/components/", activeMatch: "/components/" },
      { text: "Gallery", link: `${base}gallery/index.html`, target: "_self" },
    ],
    sidebar: {
      "/guide/": [
        {
          text: "Guide",
          items: [
            { text: "Getting started", link: "/guide/getting-started" },
            { text: "Architecture", link: "/guide/architecture" },
            { text: "Tokens", link: "/guide/tokens" },
            { text: "Visual identity", link: "/guide/identity" },
            { text: "Icons", link: "/guide/icons" },
            { text: "Accessibility", link: "/guide/accessibility" },
          ],
        },
      ],
      "/components/": [
        {
          text: "Components",
          items: [
            { text: "Overview", link: "/components/" },
            ...components.map((c) => ({ text: title(c), link: `/components/${c}` })),
          ],
        },
      ],
    },
    search: { provider: "local" },
    outline: [2, 3],
    // The default label ("go to home") doesn't contain the link's text, which voice control needs.
    notFound: { linkLabel: "Take me home" },
  },
});
