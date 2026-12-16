import { defineConfig } from "@terrazzo/cli";
import css from "@terrazzo/plugin-css";
import { toNative, toWeb, nest, tsModule } from "../scripts/values.mjs";

const BRANDS = ["ghost", "nova"];
const MODES = ["light", "dark"];

// One CSS file per brand. Light on :root, dark via attribute or OS preference.
const brandCss = (brand) =>
  css({
    filename: `css/${brand}.css`,
    legacyHex: true,
    permutations: [
      {
        input: { brand, mode: "light" },
        prepare: (contents) => `:root {\n  color-scheme: light;\n  ${contents}\n}`,
      },
      {
        input: { brand, mode: "dark" },
        include: ["color.**", "button.**", "badge.**"],
        prepare: (contents) =>
          `@media (prefers-color-scheme: dark) {\n  :root:not([data-mode="light"]) {\n    color-scheme: dark;\n    ${contents}\n  }\n}\n\n` +
          `[data-mode="dark"] {\n  color-scheme: dark;\n  ${contents}\n}`,
      },
    ],
  });

// TS for web, TS for React Native, and resolved JSON, one per brand and mode.
function platforms() {
  return {
    name: "ghost-platforms",
    build({ resolver, outputFile }) {
      for (const brand of BRANDS) {
        const web = {};
        const native = {};
        for (const mode of MODES) {
          const tokens = resolver.apply({ brand, mode });
          const list = Object.values(tokens);
          web[mode] = nest(list.map((t) => [t.id, toWeb(t.$type, t.$value)]));
          native[mode] = nest(list.map((t) => [t.id, toNative(t.$type, t.$value)]));
          outputFile(`json/${brand}-${mode}.json`, JSON.stringify(web[mode], null, 2) + "\n");
        }
        outputFile(`ts/${brand}.ts`, tsModule(brand, web, "Terrazzo"));
        outputFile(`native/${brand}.ts`, tsModule(brand, native, "Terrazzo"));
      }
    },
  };
}

export default defineConfig({
  tokens: ["./tokens/ghost.resolver.json"],
  outDir: "./build/",
  plugins: [...BRANDS.map(brandCss), platforms()],
});
