// Shared by the specs. The pages and components come from the build output, so a new one is
// tested without new code.
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";

const DIST = fileURLToPath(new URL("../../.vitepress/dist/", import.meta.url));

// WCAG 2.0, 2.1 and 2.2, levels A and AA, plus axe's best practices.
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

/** The URL VitePress serves an HTML file at. The gallery's pages are copied as they are. */
function urlOf(file) {
  if (file.startsWith("gallery/")) return `/${file}`;
  const path = file.slice(0, -".html".length);
  return `/${path === "index" || path.endsWith("/index") ? path.slice(0, -"index".length) : path}`;
}

/** Every page of the built site, as URLs. */
export function sitePages() {
  const pages = readdirSync(DIST, { recursive: true })
    .filter((file) => file.endsWith(".html"))
    .map(urlOf)
    .sort((a, b) => a.localeCompare(b));
  // Without this, a missing build would pass with no tests.
  if (!pages.length) throw new Error(`No pages in ${DIST}. Build the docs first.`);
  return pages;
}

/** The names of the component pages. */
export const componentPages = () =>
  sitePages()
    .filter((url) => url.startsWith("/components/") && url !== "/components/")
    .map((url) => url.slice("/components/".length));

/** The components that have something to show: those the gallery renders. Specs alone don't. */
export const demoedComponents = () =>
  new Set(
    JSON.parse(readFileSync(`${DIST}gallery/cases.json`, "utf8")).pages.map((p) => p.component),
  );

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

/** Fails on any accessibility violation axe finds, naming the rule and the elements. */
export async function expectNoAccessibilityViolations(page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(
    violations.map(({ id, help, nodes }) => ({
      id,
      help,
      elements: nodes.map((node) => node.target.join(" ")),
    })),
  ).toEqual([]);
}
