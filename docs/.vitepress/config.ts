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

export default defineConfig({
  lang: "en",
  title: "Ghost",
  description:
    "A framework-agnostic design system: neutral sources, generated web and React Native outputs.",
  base,
  cleanUrls: true,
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
            { text: "Icons", link: "/guide/icons" },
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
  },
});
