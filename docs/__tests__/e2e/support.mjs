// Shared by the specs. The pages and components come from the build output, so a new one is
// tested without new code.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";

const DIST = fileURLToPath(new URL("../../.vitepress/dist/", import.meta.url));

// WCAG 2.0, 2.1 and 2.2, levels A and AA, plus axe's best practices.
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
// Experimental, so the tags leave it out: the accessible name contains the visible text, which is
// what people using voice control say (WCAG 2.5.3).
const RULES = { "label-content-name-mismatch": { enabled: true } };

/** Folder of a workspace or installed package, found through its package name. */
const pkgDir = (name) => dirname(fileURLToPath(import.meta.resolve(`${name}/package.json`)));
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

/** The URL VitePress serves an HTML file at. The gallery's pages are copied as they are. */
function urlOf(file) {
  if (file.startsWith("gallery/")) return `/${file}`;
  const path = file.slice(0, -".html".length);
  return `/${path === "index" || path.endsWith("/index") ? path.slice(0, -"index".length) : path}`;
}

/** Every page of the built site: its URL and its HTML file. */
function siteFiles() {
  const pages = readdirSync(DIST, { recursive: true })
    .filter((file) => file.endsWith(".html"))
    .map((file) => ({ url: urlOf(file), file: join(DIST, file) }))
    .sort((a, b) => a.url.localeCompare(b.url));
  // Without this, a missing build would pass with no tests.
  if (!pages.length) throw new Error(`No pages in ${DIST}. Build the docs first.`);
  return pages;
}

/** Every page of the built site, as URLs. */
export const sitePages = () => siteFiles().map((page) => page.url);

/** The pages whose HTML renders the component. Code samples are escaped, so they don't count. */
export function pagesRendering(name) {
  const rendered = new RegExp(`class="ghost-${name}[ "]`);
  return siteFiles()
    .filter((page) => rendered.test(readFileSync(page.file, "utf8")))
    .map((page) => page.url);
}

/** The names of the component pages. */
export const componentPages = () =>
  sitePages()
    .filter((url) => url.startsWith("/components/") && url !== "/components/")
    .map((url) => url.slice("/components/".length));

/** What the built gallery renders: its brands, modes, pages and cases. */
export const gallery = () => readJson(`${DIST}gallery/cases.json`);

/** The components that have something to show: those the gallery renders. Specs alone don't. */
export const demoedComponents = () => new Set(gallery().pages.map((p) => p.component));

/** Every component spec. */
export function specs() {
  const folder = join(pkgDir("@ghost-ds/specs"), "components");
  return readdirSync(folder)
    .filter((file) => file.endsWith(".spec.json"))
    .map((file) => readJson(join(folder, file)));
}

/** The component's behavior, or undefined when it has none. */
export function behaviorOf(name) {
  const folder = join(pkgDir("@ghost-ds/behaviors"), "behaviors");
  const file = `${name}.behavior.json`;
  return readdirSync(folder).includes(file) ? readJson(join(folder, file)) : undefined;
}

/** Opens a page and waits for it. A click before VitePress has hydrated the page does nothing. */
export const open = (page, url) => page.goto(url, { waitUntil: "networkidle" });

/** The page's title. */
export const heading = (page, name) => page.getByRole("heading", { level: 1, name });

/**
 * Waits for the running transitions to end: a color caught halfway has the wrong contrast. Reduced
 * motion doesn't help, because the recipes' transitions ignore it.
 */
export const settle = (page) =>
  page.evaluate(async () => {
    const ending = document
      .getAnimations()
      .filter((a) => a.effect.getComputedTiming().endTime !== Infinity);
    // A transition replaced by another rejects, which is fine here.
    await Promise.allSettled(ending.map((a) => a.finished));
  });

/**
 * Expects the element to have keyboard focus and to show it with an outline that can be seen: a
 * style, a width and a color that isn't transparent.
 */
export async function expectVisibleFocus(element, name) {
  await expect(element, `${name} is focused`).toBeFocused();
  await settle(element.page());
  const focus = await element.evaluate((node) => {
    const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(node);
    // Painting the color and reading it back gives its alpha, in whatever notation it is written.
    const context = document.createElement("canvas").getContext("2d");
    context.fillStyle = outlineColor;
    context.fillRect(0, 0, 1, 1);
    return {
      focusVisible: node.matches(":focus-visible"),
      outlineStyle,
      width: Number.parseFloat(outlineWidth),
      alpha: context.getImageData(0, 0, 1, 1).data[3],
    };
  });
  expect(focus.focusVisible, `${name} matches :focus-visible`).toBe(true);
  expect(focus.outlineStyle, `${name} has an outline style`).not.toBe("none");
  expect(focus.width, `${name} has an outline width`).toBeGreaterThan(0);
  expect(focus.alpha, `${name} has an outline color that isn't transparent`).toBeGreaterThan(0);
}

/** Collects script errors, console errors and failed requests from now on. */
export function collectErrors(page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("requestfailed", (request) => {
    // VitePress prefetches the pages in view, and leaving the page cancels what hasn't arrived.
    if (request.failure()?.errorText !== "net::ERR_ABORTED")
      errors.push(`failed: ${request.url()}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(`${response.status()}: ${response.url()}`);
  });
  return errors;
}

/**
 * Runs axe on the page, or only on what `selector` matches. Returns the violations, each with its
 * rule and elements, and the ids of the rules that passed.
 */
export async function audit(page, selector) {
  const axe = new AxeBuilder({ page }).options({
    runOnly: { type: "tag", values: TAGS },
    rules: RULES,
  });
  if (selector) axe.include(selector);
  const { violations, passes } = await axe.analyze();
  return {
    violations: violations.map(({ id, help, nodes }) => ({
      id,
      help,
      elements: nodes.map((node) => node.target.join(" ")),
    })),
    passed: passes.map((rule) => rule.id),
  };
}

/** The accessibility violations axe finds on the page. */
export const accessibilityViolations = async (page) => (await audit(page)).violations;
