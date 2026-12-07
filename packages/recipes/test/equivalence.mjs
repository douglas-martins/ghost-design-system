// Renders every option × state combination of each recipe in headless Chrome,
// forces hover/focus-visible/active with DevTools, and checks:
//   A. the browser's computed CSS equals the recipe resolution (all properties, web-only included)
//   B. the generated React Native styles equal the browser's computed CSS (shared properties)
// for every brand and mode. Screenshots and visual review live in tools/gallery.
import { chromium } from "playwright-core";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { resolveRecipe, toNativeStyles } from "../dist/native/runtime.js";
import { nativeMap } from "../dist/native/map.js";
import { TOKENS_DIST } from "../scripts/tokens.mjs";
import { dirname as __dirname_of } from "node:path";
import { fileURLToPath as __toPath } from "node:url";
/** Folder of a workspace or installed package, found through its package name. */
const pkgDir = (name) => __dirname_of(__toPath(import.meta.resolve(`${name}/package.json`)));

// Chrome: CHROME_PATH, else the system Chrome at /usr/sbin/google-chrome-stable, else Playwright's own Chromium
// (`vpx playwright-core install chromium`).
const CHROME =
  process.env.CHROME_PATH ||
  (existsSync("/usr/sbin/google-chrome-stable") ? "/usr/sbin/google-chrome-stable" : undefined);
const BRANDS = ["ghost", "nova"];
const MODES = ["light", "dark"];
const SPECS = `${pkgDir("@ghost-ds/specs")}/components/`;
const FORCE = { hover: "hover", "focus-visible": "focus-visible", pressed: "active" };

const kebab = (s) => s.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
const attrFor = (o) => `data-${kebab(o.replace(/^(is|has)(?=[A-Z])/, "")).replace(/^-/, "")}`;
const valuesOf = (o) => (o.values ?? []).map((v) => (typeof v === "string" ? v : v.value));
const lookup = (obj, path) => path.split(".").reduce((n, k) => n?.[k], obj);
const subsets = (arr) => arr.reduce((acc, x) => acc.concat(acc.map((s) => [...s, x])), [[]]);
const rgb = (hex) =>
  `rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
const px = (v) => Number.parseFloat(v);
const ms = (v) => (String(v).endsWith("ms") ? Number.parseFloat(v) : Number.parseFloat(v) * 1000);
const family = (v) => String(v).split(",")[0].replace(/["']/g, "").trim();
const near = (a, b) => Math.abs(a - b) < 0.01;

// React Native keys each recipe property must produce. Written independently of the
// generator's mapping table, so a wrong mapping fails here instead of agreeing with itself.
const NATIVE_KEYS = {
  background: ["backgroundColor"],
  foreground: ["color"],
  borderColor: ["borderColor"],
  borderWidth: ["borderWidth"],
  radius: ["borderRadius"],
  paddingX: ["paddingHorizontal"],
  minHeight: ["minHeight"],
  gap: ["gap"],
  size: ["width", "height"],
  opacity: ["opacity"],
  text: ["fontFamily", "fontSize", "fontWeight", "letterSpacing", "lineHeight"],
  direction: ["flexDirection"],
  alignItems: ["alignItems"],
  justifyContent: ["justifyContent"],
  width: ["alignSelf"],
};

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
let failures = 0;
let checks = 0;

// The published output: compiled JS from vp pack.
for (const file of readdirSync("dist/native").filter(
  (f) => f.endsWith(".js") && !["runtime.js", "map.js"].includes(f),
)) {
  const name = file.replace(".js", "");
  const mod = await import(pathToFileURL(join("dist/native", file)).href);
  const compiled = mod[`${name}Recipe`];
  const spec = JSON.parse(readFileSync(join(SPECS, `${name}.spec.json`), "utf8"));
  const css = readFileSync(`dist/css/${name}.css`, "utf8");
  const options = spec.options ?? {};
  const parts = spec.anatomy
    .filter((p) => p.name !== "container" && !p.component)
    .map((p) => p.name);

  // Every option combination; half render default values as omitted attributes.
  let combos = [{}];
  for (const [opt, def] of Object.entries(options)) {
    const vals = def.type === "boolean" ? [false, true] : valuesOf(def);
    combos = combos.flatMap((c) => vals.map((v) => ({ ...c, [opt]: v })));
  }
  const cases = combos.flatMap((opts, i) =>
    subsets(compiled.interactionStates).map((inter) => ({
      opts,
      inter,
      omitDefaults: i % 2 === 0,
    })),
  );

  const markup = (c) => {
    const attrs = Object.entries(c.opts)
      .filter(([k, v]) =>
        options[k].type === "boolean" ? v : !(c.omitDefaults && v === options[k].default),
      )
      .map(([k, v]) => (options[k].type === "boolean" ? attrFor(k) : `${attrFor(k)}="${v}"`))
      .join(" ");
    return `<div class="cell"><button class="ghost-${name}" ${attrs}>${parts.map((p) => `<span class="ghost-${name}__${p}">${p === "label" ? "Save" : ""}</span>`).join("")}</button></div>`;
  };

  for (const brand of BRANDS) {
    const tokenCss = readFileSync(join(TOKENS_DIST, "css", `${brand}.css`), "utf8");
    const { [brand]: nativeTokens } = await import(
      pathToFileURL(join(TOKENS_DIST, "native", `${brand}.js`)).href
    );
    for (const mode of MODES) {
      const web = JSON.parse(
        readFileSync(join(TOKENS_DIST, "json", `${brand}-${mode}.json`), "utf8"),
      );
      const page = await browser.newPage();
      // Dark is applied on an inner element, which also tests that component variables re-resolve there.
      await page.setContent(`<!doctype html><style>${tokenCss}\n${css}\nbody{margin:0}.cell{width:240px;padding:4px}</style>
        <div ${mode === "dark" ? 'data-mode="dark"' : 'data-mode="light"'}>${cases.map(markup).join("")}</div>`);
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("DOM.enable");
      await cdp.send("CSS.enable");
      const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
      const { nodeIds } = await cdp.send("DOM.querySelectorAll", {
        nodeId: root.nodeId,
        selector: `.ghost-${name}`,
      });
      for (let i = 0; i < cases.length; i++) {
        if (cases[i].inter.length)
          await cdp.send("CSS.forcePseudoState", {
            nodeId: nodeIds[i],
            forcedPseudoClasses: cases[i].inter.map((s) => FORCE[s]),
          });
      }
      // Forcing a state starts the recipe's CSS transitions; read styles only once they have finished,
      // or a slow machine reads colors halfway between two states.
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
      const computed = await page.evaluate(
        ({ name, parts }) =>
          [...document.querySelectorAll(`.ghost-${name}`)].map((el) => {
            const pick = (e) => {
              const s = getComputedStyle(e);
              return Object.fromEntries(
                [
                  "backgroundColor",
                  "color",
                  "borderTopColor",
                  "borderTopWidth",
                  "borderTopLeftRadius",
                  "paddingLeft",
                  "paddingRight",
                  "minHeight",
                  "columnGap",
                  "width",
                  "height",
                  "opacity",
                  "fontFamily",
                  "fontSize",
                  "fontWeight",
                  "letterSpacing",
                  "lineHeight",
                  "outlineColor",
                  "outlineWidth",
                  "outlineStyle",
                  "outlineOffset",
                  "transitionDuration",
                  "flexDirection",
                  "alignItems",
                  "justifyContent",
                  "display",
                ].map((k) => [k, s[k]]),
              );
            };
            return {
              container: pick(el),
              ...Object.fromEntries(
                parts.map((p) => [p, pick(el.querySelector(`.ghost-${name}__${p}`))]),
              ),
            };
          }),
        { name, parts },
      );

      let pageFails = 0;
      const fail = (c, msg) => {
        failures++;
        if (pageFails++ < 5)
          console.log(`  FAIL ${brand}/${mode} ${JSON.stringify(c.opts)} [${c.inter}] ${msg}`);
      };

      cases.forEach((c, i) => {
        const neutral = resolveRecipe(compiled, c.opts, c.inter);
        const native = toNativeStyles(neutral, nativeTokens[mode], nativeMap);
        for (const part of ["container", ...parts]) {
          const got = computed[i][part];
          const want = neutral[part] ?? {};
          const check = (ok, msg) => {
            checks++;
            if (!ok) fail(c, `${part}: ${msg}`);
          };
          const v = (prop) => lookup(web, want[prop]);

          // A. CSS cascade vs recipe resolution.
          if (want.background)
            check(
              got.backgroundColor === rgb(v("background")),
              `background ${got.backgroundColor} vs ${v("background")}`,
            );
          if (want.foreground)
            check(
              got.color === rgb(v("foreground")),
              `foreground ${got.color} vs ${v("foreground")}`,
            );
          if (want.borderColor)
            check(
              got.borderTopColor === rgb(v("borderColor")),
              `borderColor ${got.borderTopColor} vs ${v("borderColor")}`,
            );
          if (want.borderWidth)
            check(got.borderTopWidth === v("borderWidth"), `borderWidth ${got.borderTopWidth}`);
          if (want.radius)
            check(got.borderTopLeftRadius === v("radius"), `radius ${got.borderTopLeftRadius}`);
          if (want.paddingX)
            check(
              got.paddingLeft === v("paddingX") && got.paddingRight === v("paddingX"),
              `paddingX ${got.paddingLeft}`,
            );
          if (want.minHeight)
            check(
              got.minHeight === v("minHeight"),
              `minHeight ${got.minHeight} vs ${v("minHeight")}`,
            );
          if (want.gap) check(got.columnGap === v("gap"), `gap ${got.columnGap}`);
          if (want.size)
            check(
              got.width === v("size") && got.height === v("size"),
              `size ${got.width}x${got.height} vs ${v("size")}`,
            );
          check(near(+got.opacity, want.opacity ? v("opacity") : 1), `opacity ${got.opacity}`);
          if (want.text) {
            const t = v("text");
            check(family(got.fontFamily) === family(t.fontFamily), `fontFamily ${got.fontFamily}`);
            check(
              got.fontSize === t.fontSize && got.fontWeight === String(t.fontWeight),
              `font ${got.fontSize} ${got.fontWeight}`,
            );
            check(
              near(px(got.letterSpacing) || 0, px(t.letterSpacing)),
              `letterSpacing ${got.letterSpacing}`,
            );
            check(
              near(px(got.lineHeight), px(t.fontSize) * t.lineHeight),
              `lineHeight ${got.lineHeight}`,
            );
          }
          if (part === "container") {
            if (want.ringWidth) {
              check(
                got.outlineStyle === "solid" &&
                  got.outlineWidth === v("ringWidth") &&
                  got.outlineColor === rgb(v("ringColor")),
                `ring ${got.outlineStyle} ${got.outlineWidth} ${got.outlineColor}`,
              );
              check(got.outlineOffset === v("ringOffset"), `ringOffset ${got.outlineOffset}`);
            } else check(got.outlineStyle === "none", `unexpected outline ${got.outlineStyle}`);
            if (want.transitionDuration)
              check(
                near(ms(got.transitionDuration), ms(v("transitionDuration"))),
                `transition ${got.transitionDuration}`,
              );
            if (want.direction)
              check(got.flexDirection === want.direction, `direction ${got.flexDirection}`);
            if (want.width)
              check(
                got.display === (want.width === "fill" ? "flex" : "inline-flex"),
                `width ${want.width} display ${got.display}`,
              );
          }

          // B. React Native styles vs the browser's computed CSS.
          const n = native[part] ?? {};
          for (const prop of Object.keys(want)) {
            for (const k of NATIVE_KEYS[prop] ?? [])
              check(n[k] !== undefined, `native is missing ${k} for ${prop}`);
          }
          if (n.backgroundColor)
            check(
              rgb(n.backgroundColor) === got.backgroundColor,
              `native backgroundColor ${n.backgroundColor}`,
            );
          if (n.color) check(rgb(n.color) === got.color, `native color ${n.color}`);
          if (n.borderColor)
            check(rgb(n.borderColor) === got.borderTopColor, `native borderColor ${n.borderColor}`);
          for (const [nk, ck] of [
            ["borderWidth", "borderTopWidth"],
            ["borderRadius", "borderTopLeftRadius"],
            ["paddingHorizontal", "paddingLeft"],
            ["minHeight", "minHeight"],
            ["gap", "columnGap"],
            ["width", "width"],
            ["height", "height"],
            ["fontSize", "fontSize"],
            ["lineHeight", "lineHeight"],
          ]) {
            if (n[nk] !== undefined)
              check(near(n[nk], px(got[ck])), `native ${nk} ${n[nk]} vs ${got[ck]}`);
          }
          if (n.opacity !== undefined)
            check(near(n.opacity, +got.opacity), `native opacity ${n.opacity}`);
          if (n.fontWeight)
            check(n.fontWeight === got.fontWeight, `native fontWeight ${n.fontWeight}`);
          if (n.fontFamily)
            check(n.fontFamily === family(got.fontFamily), `native fontFamily ${n.fontFamily}`);
          if (n.letterSpacing !== undefined)
            check(
              near(n.letterSpacing, px(got.letterSpacing) || 0),
              `native letterSpacing ${n.letterSpacing}`,
            );
          for (const k of ["flexDirection", "alignItems", "justifyContent"])
            if (n[k]) check(n[k] === got[k], `native ${k} ${n[k]} vs ${got[k]}`);
          if (n.alignSelf)
            check(
              (n.alignSelf === "stretch") === (got.display === "flex"),
              `native alignSelf ${n.alignSelf} vs display ${got.display}`,
            );
        }
      });
      console.log(
        `${pageFails ? "FAIL" : "ok  "} ${name} ${brand}/${mode}: ${cases.length} combinations`,
      );
      await page.close();
    }
  }
}

await browser.close();
console.log(
  failures ? `\n${failures} failed check(s) of ${checks}` : `\nAll ${checks} checks passed`,
);
process.exit(failures ? 1 : 0);
