// Renders every option × state combination of each recipe in headless Chrome,
// forces hover/focus-visible/active with DevTools, and checks:
//   A. the browser's computed CSS equals the recipe resolution (all properties, web-only included)
//   B. the generated React Native styles equal the browser's computed CSS (shared properties)
//   C. a recipe with minTouchTarget reaches it on both platforms: minHeight plus hitSlop in React
//      Native; in Chrome with a touch screen, a bigger clickable area and the same pixels
//   D. a disabled component doesn't change on hover or press, and still shows keyboard focus
//   E. long text wraps inside a 320px wide page instead of widening it (WCAG 1.4.10)
//   F. in forced colors, disabled is still told apart and focus still shows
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
  // No style key: it comes back as `hitSlop`, next to the parts (checked below).
  minTouchTarget: [],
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

// Every box on the page: a touch screen must not move or resize any of them.
const boxes = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("body *")].map((e) => JSON.stringify(e.getBoundingClientRect())),
  );

/**
 * The same buttons with a mouse and on a touch screen (`pointer: coarse`). Each is also rendered
 * empty, which makes it narrower than the target.
 */
async function checkTouchTargets({ label, html, selector, targets }) {
  const open = async (options) => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    await page.setContent(html);
    return { context, page };
  };
  const mouse = await open({});
  const touch = await open({ hasTouch: true });
  let pageFails = 0;
  const check = (ok, msg) => {
    checks++;
    if (ok) return;
    failures++;
    if (pageFails++ < 5) console.log(`  FAIL ${label} ${msg}`);
  };

  check(
    await touch.page.evaluate(() => matchMedia("(pointer: coarse)").matches),
    "the touch page has no coarse pointer",
  );
  const added = await mouse.page.evaluate(
    (selector) =>
      [...document.querySelectorAll(selector)].map((e) => getComputedStyle(e, "::after").content),
    selector,
  );
  added.forEach((content, i) => check(content === "none", `#${i} has an ::after with a mouse`));
  const [before, after] = [await boxes(mouse.page), await boxes(touch.page)];
  check(before.join() === after.join(), "a touch screen changes the layout");
  const [looks, touchLooks] = [
    await mouse.page.screenshot({ fullPage: true }),
    await touch.page.screenshot({ fullPage: true }),
  ];
  check(looks.equals(touchLooks), "a touch screen changes how the page looks");

  const hits = await touch.page.evaluate(
    ({ selector, targets }) =>
      [...document.querySelectorAll(selector)].map((el, i) => {
        el.scrollIntoView({ block: "center" });
        const box = el.getBoundingClientRect();
        const x = box.x + box.width / 2;
        const y = box.y + box.height / 2;
        const hit = (dx, dy) => el.contains(document.elementFromPoint(x + dx, y + dy));
        // The corners, edges and center of the target square, half a pixel inside it.
        const half = targets[i] / 2 - 0.5;
        const missed = [-half, 0, half].flatMap((dx) =>
          [-half, 0, half].filter((dy) => !hit(dx, dy)).map((dy) => `${dx},${dy}`),
        );
        // Past the target and past the box, nothing of the button responds.
        const w = Math.max(box.width, targets[i]) / 2 + 2;
        const h = Math.max(box.height, targets[i]) / 2 + 2;
        const spills = [
          [w, 0],
          [-w, 0],
          [0, h],
          [0, -h],
        ].filter(([dx, dy]) => hit(dx, dy)).length;
        return { missed, spills, width: box.width, height: box.height };
      }),
    { selector, targets },
  );
  hits.forEach((h, i) => {
    const size = `#${i} (${h.width}x${h.height}, target ${targets[i]})`;
    check(targets[i] >= 44, `${size} target is under 44px`);
    check(h.missed.length === 0, `${size} does not respond at ${h.missed.join(" ")}`);
    check(h.spills === 0, `${size} responds beyond its target`);
  });

  // A real click and a real tap, outside what the smallest button draws.
  const smallest = hits.reduce(
    (best, h, i) => (h.width * h.height < hits[best].width * hits[best].height ? i : best),
    0,
  );
  const button = touch.page.locator(selector).nth(smallest);
  await button.evaluate((el) => {
    el.scrollIntoView({ block: "center" });
    el.addEventListener("click", () => (el.dataset.clicks = 1 + Number(el.dataset.clicks ?? 0)));
  });
  const box = await button.boundingBox();
  const outside = [box.x + box.width / 2, box.y - (targets[smallest] - box.height) / 2 + 1];
  check(outside[1] < box.y, "the smallest button is not smaller than its target");
  await touch.page.mouse.click(...outside);
  await touch.page.touchscreen.tap(...outside);
  const clicks = await button.getAttribute("data-clicks");
  check(clicks === "2", `a click and a tap above the button reached it ${clicks ?? 0} time(s)`);

  console.log(`${pageFails ? "FAIL" : "ok  "} ${label}: ${hits.length} touch targets`);
  await mouse.context.close();
  await touch.context.close();
}

/** A page of buttons and a `check` that counts into the totals, printing the first failures. */
async function openChecked(label, html, options = {}) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.setContent(html);
  let pageFails = 0;
  const check = (ok, msg) => {
    checks++;
    if (ok) return;
    failures++;
    if (pageFails++ < 5) console.log(`  FAIL ${label} ${msg}`);
  };
  const done = async (summary) => {
    console.log(`${pageFails ? "FAIL" : "ok  "} ${label}: ${summary}`);
    await context.close();
  };
  return { page, check, done };
}

// Text longer than the page is wide: words that can wrap, and one that has to be broken.
const LONG_TEXTS = [
  "Permanently delete this project and all of its files",
  "Pneumonoultramicroscopicsilicovolcanoconiosisandthensomemoreofit",
];
// Where an app might put a component. Each sizes its children in its own way.
const HOSTS = [
  "display:block",
  "display:flex",
  "display:flex;flex-direction:column;align-items:center",
  "display:grid;grid-template-columns:minmax(0,1fr);justify-items:start",
];

/** E. In a 320px wide page, long text wraps and the component grows to hold it. */
async function checkReflow({ label, html, selector, textParts }) {
  const { page, check, done } = await openChecked(label, html, {
    viewport: { width: 320, height: 800 },
  });
  const found = await page.evaluate(
    ({ selector, textParts }) =>
      [...document.querySelectorAll(selector)].map((el) => {
        const box = el.getBoundingClientRect();
        const host = el.parentElement.getBoundingClientRect();
        const inside = (a, b) =>
          a.left >= b.left - 0.5 &&
          a.right <= b.right + 0.5 &&
          a.top >= b.top - 0.5 &&
          a.bottom <= b.bottom + 0.5;
        return {
          fits: box.left >= host.left - 0.5 && box.right <= host.right + 0.5,
          holds: [...el.children].every((c) => inside(c.getBoundingClientRect(), box)),
          // A part with a set size keeps it, however little room there is.
          squeezed: [...el.children].filter((c) => {
            const part = c.className.split("__")[1];
            const { width, height } = c.getBoundingClientRect();
            return !textParts.includes(part) && Math.abs(width - height) > 0.5;
          }).length,
          lines: textParts.map((part) => {
            const text = el.querySelector(`[class$="__${part}"]`);
            return {
              overflows: text.scrollWidth > text.clientWidth + 1,
              count: Math.round(
                text.getBoundingClientRect().height /
                  Number.parseFloat(getComputedStyle(text).lineHeight),
              ),
            };
          }),
          long: el.parentElement.dataset.long === "true",
        };
      }),
    { selector, textParts },
  );
  found.forEach((f, i) => {
    check(f.fits, `#${i} is wider than what holds it`);
    check(f.holds, `#${i} does not grow to hold its parts`);
    check(f.squeezed === 0, `#${i} squeezes a part that has a size`);
    for (const line of f.lines) {
      check(!line.overflows, `#${i} text overflows`);
      // Long text takes several lines; a short word is never broken.
      check(f.long ? line.count > 1 : line.count === 1, `#${i} text is on ${line.count} line(s)`);
    }
  });
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  check(width <= 320, `the page scrolls sideways: ${width}px wide`);
  await done(`${found.length} reflowed`);
}

/** F. Windows contrast themes replace the recipe's colors. */
async function checkForcedColors({ label, html, selector, disabled, mode, hasFocus }) {
  const { page, check, done } = await openChecked(label, html);
  await page.emulateMedia({ forcedColors: "active", colorScheme: mode });
  if (hasFocus) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
    const { nodeIds } = await cdp.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector });
    for (const nodeId of nodeIds)
      await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["focus-visible"] });
  }
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
  const { gray, canvas, found } = await page.evaluate((selector) => {
    const probe = document.body.appendChild(document.createElement("div"));
    probe.style.cssText = "color:GrayText;background-color:Canvas";
    const { color: gray, backgroundColor: canvas } = getComputedStyle(probe);
    return {
      gray,
      canvas,
      found: [...document.querySelectorAll(selector)].map((el) => {
        const s = getComputedStyle(el);
        return {
          // The border, the text of every part, and what drawings paint with currentColor.
          colors: [
            s.borderTopColor,
            ...[...el.children].map((c) => getComputedStyle(c).color),
            ...[...el.querySelectorAll("circle")].map((c) => getComputedStyle(c).fill),
          ],
          ring: { style: s.outlineStyle, width: s.outlineWidth, color: s.outlineColor },
        };
      }),
    };
  }, selector);
  found.forEach(({ colors, ring }, i) => {
    const grayed = colors.filter((c) => c === gray).length;
    if (disabled[i])
      check(grayed === colors.length, `#${i} disabled, but not all GrayText: ${colors}`);
    else check(grayed === 0, `#${i} enabled, but looks disabled: ${colors}`);
    if (hasFocus)
      check(
        ring.style === "solid" && Number.parseFloat(ring.width) > 0 && ring.color !== canvas,
        `#${i} focus ring is not visible: ${ring.style} ${ring.width} ${ring.color} on ${canvas}`,
      );
  });
  await done(`${found.length} in forced colors`);
}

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
  // Parts that show the app's text, from the spec: the ones that must wrap.
  const textParts = spec.anatomy
    .filter((p) => {
      const slot = spec.slots?.find((s) => s.name === p.slot);
      return p.name !== "container" && !p.component && ["text", "content"].includes(slot?.accepts);
    })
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

  // Written apart from the generator: what makes a component react to the user.
  const interactive =
    spec.states?.some((s) => s.trigger === "interaction") ||
    spec.accessibility?.keyboard?.length > 0 ||
    spec.accessibility?.focus?.focusable === true;
  const hasDisabled = spec.states?.some((s) => s.name === "disabled");
  // A static component isn't a control, and a button carries the browser's own border.
  const tag = interactive ? "button" : "span";
  // `text` fills the text parts; `glyph` the others.
  const element = (c, { empty = false, text = "Save", glyph = "" } = {}) => {
    const content = empty
      ? ""
      : parts
          .map(
            (p) =>
              `<span class="ghost-${name}__${p}">${textParts.includes(p) ? text : glyph}</span>`,
          )
          .join("");
    const attrs = Object.entries(c.opts)
      .filter(([k, v]) =>
        options[k].type === "boolean" ? v : !(c.omitDefaults && v === options[k].default),
      )
      .map(([k, v]) => (options[k].type === "boolean" ? attrFor(k) : `${attrFor(k)}="${v}"`))
      .join(" ");
    return `<${tag} class="ghost-${name}" ${attrs}>${content}</${tag}>`;
  };
  const markup = (c, content) => `<div class="cell">${element(c, content)}</div>`;
  const hasTouchTarget = compiled.rules.some((r) => r.parts.container?.minTouchTarget);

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
        <div ${mode === "dark" ? 'data-mode="dark"' : 'data-mode="light"'}>${cases.map((c) => markup(c)).join("")}</div>`);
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
                  "cursor",
                  "flexShrink",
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

      // Every look of a component except its focus ring.
      const withoutRing = (look) =>
        JSON.stringify(look, (key, value) => (key.startsWith("outline") ? undefined : value));
      const sets = subsets(compiled.interactionStates).length;

      cases.forEach((c, i) => {
        const neutral = resolveRecipe(compiled, c.opts, c.inter);

        // D. Compared with the same options and no interaction (the first of each set of cases),
        // without asking the runtime which states disabled cancels.
        if (c.opts.isDisabled) {
          const focused = c.inter.includes("focus-visible");
          checks += 2;
          if (withoutRing(computed[i]) !== withoutRing(computed[i - (i % sets)]))
            fail(c, "disabled, but hover or press changes how it looks");
          if ((computed[i].container.outlineStyle === "solid") !== focused)
            fail(c, `disabled: focus ring ${focused ? "missing" : "shown without focus"}`);
        }
        const native = toNativeStyles(neutral, nativeTokens[mode], nativeMap);

        // C. What the published function returns: the same styles, text parts allowed to shrink,
        // plus hitSlop.
        const { hitSlop, ...published } = mod[`${name}Styles`](nativeTokens[mode], c.opts, c.inter);
        const checkNative = (ok, msg) => {
          checks++;
          if (!ok) fail(c, msg);
        };
        const shrinking = { ...native };
        for (const part of textParts) shrinking[part] = { ...native[part], flexShrink: 1 };
        checkNative(
          JSON.stringify(published) === JSON.stringify(shrinking),
          `${name}Styles() differs from the resolved styles`,
        );
        for (const part of parts) {
          const shrinks = textParts.includes(part);
          checkNative(
            computed[i][part].flexShrink === (shrinks ? "1" : "0"),
            `${part}: flex-shrink ${computed[i][part].flexShrink}`,
          );
          // React Native's default is 0, so only the text parts set it.
          checkNative(
            published[part]?.flexShrink === (shrinks ? 1 : undefined),
            `${part}: native flexShrink ${published[part]?.flexShrink}`,
          );
        }
        const touchTarget = neutral.container?.minTouchTarget;
        if (touchTarget) {
          const target = px(lookup(web, touchTarget));
          const height = native.container.minHeight;
          const side = Math.max(0, (target - height) / 2);
          checkNative(
            ["top", "bottom", "left", "right"].every((edge) => hitSlop?.[edge] === side),
            `hitSlop ${JSON.stringify(hitSlop)}, expected ${side} on every side`,
          );
          checkNative(
            height + hitSlop?.top + hitSlop?.bottom >= 44,
            `minHeight ${height} plus hitSlop is under 44`,
          );
        } else checkNative(hitSlop === undefined, `unexpected hitSlop ${JSON.stringify(hitSlop)}`);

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
            // The base rule gives a component only what its recipe and spec use: no border from
            // the default width, no transition and no pointer cursor for a static one.
            else check(ms(got.transitionDuration) === 0, `transition ${got.transitionDuration}`);
            if (!want.borderWidth && !want.borderColor)
              check(got.borderTopWidth === "0px", `unexpected border ${got.borderTopWidth}`);
            const disabledNow = hasDisabled && c.opts.isDisabled;
            check(
              disabledNow
                ? got.cursor === "not-allowed"
                : interactive === (got.cursor === "pointer"),
              `cursor ${got.cursor}`,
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

      if (hasTouchTarget) {
        const plain = combos.flatMap((opts) => {
          const c = { opts, inter: [] };
          return [
            { c, empty: false },
            { c, empty: true },
          ];
        });
        await checkTouchTargets({
          label: `${name} ${brand}/${mode}`,
          // Cells far enough apart that no button's target covers its neighbor's.
          html: `<!doctype html><style>${tokenCss}\n${css}\nbody{margin:0}.cell{width:240px;padding:24px}</style>
            <div data-mode="${mode}">${plain.map(({ c, empty }) => markup(c, { empty })).join("")}</div>`,
          selector: `.ghost-${name}`,
          targets: plain.map(({ c }) =>
            px(lookup(web, resolveRecipe(compiled, c.opts).container.minTouchTarget)),
          ),
        });
      }

      const documentOf = (body, style = "") =>
        `<!doctype html><style>${tokenCss}\n${css}\nbody{margin:0}${style}</style><div data-mode="${mode}">${body}</div>`;
      const glyph =
        '<svg viewBox="0 0 16 16" width="100%" height="100%"><circle cx="8" cy="8" r="5" fill="currentColor"/></svg>';

      if (textParts.length) {
        const enabled = combos.filter((opts) => !opts.isDisabled);
        const body = HOSTS.flatMap((host) =>
          [...LONG_TEXTS, "Save"].flatMap((text) =>
            enabled.map(
              (opts) =>
                `<div class="host" style="${host}" data-long="${text !== "Save"}">${element({ opts, inter: [] }, { text, glyph })}</div>`,
            ),
          ),
        ).join("");
        await checkReflow({
          label: `${name} ${brand}/${mode}`,
          html: documentOf(body, ".host{width:288px;margin:16px}"),
          selector: `.ghost-${name}`,
          textParts,
        });
      }

      if (spec.states?.some((s) => s.name === "disabled")) {
        await checkForcedColors({
          label: `${name} ${brand}/${mode}`,
          html: documentOf(combos.map((opts) => markup({ opts, inter: [] }, { glyph })).join("")),
          selector: `.ghost-${name}`,
          disabled: combos.map((opts) => Boolean(opts.isDisabled)),
          mode,
          hasFocus: compiled.interactionStates.includes("focus-visible"),
        });
      }
    }
  }
}

await browser.close();
console.log(
  failures ? `\n${failures} failed check(s) of ${checks}` : `\nAll ${checks} checks passed`,
);
process.exit(failures ? 1 : 0);
