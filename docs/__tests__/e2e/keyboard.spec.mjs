// Everything works with a keyboard alone: every focusable Ghost component, wherever the gallery and
// the docs render it, and the critical flows through the site. Which components are focusable, and
// which keys activate them, comes from their specs and behaviors.
import { expect, test } from "@playwright/test";
import {
  behaviorOf,
  collectErrors,
  demoedComponents,
  expectVisibleFocus,
  gallery,
  heading,
  open,
  pagesRendering,
  specs,
} from "./support.mjs";

/**
 * The keys that activate a component: those of its spec whose behavior says always emit, each with
 * whether that happens when the key goes down or when it is released.
 */
function activationKeys(spec) {
  const invariants = behaviorOf(spec.name)?.invariants ?? [];
  return (spec.accessibility.keyboard ?? []).flatMap(({ key }) => {
    const emits = invariants.find((i) => i.covers === `keyboard:${key}` && i.always?.emit);
    return emits ? [{ key, onRelease: emits.on === "KEY_UP" }] : [];
  });
}

const demoed = demoedComponents();
const focusable = specs()
  .filter((spec) => spec.accessibility.focus?.focusable && demoed.has(spec.name))
  .map((spec) => ({
    name: spec.name,
    states: (spec.states ?? []).map((s) => s.name),
    keys: activationKeys(spec),
    pages: pagesRendering(spec.name),
  }));
// Without these, the tests below could pass without pressing a key.
if (!focusable.length) throw new Error("The gallery has no focusable component.");
if (!focusable.some((c) => c.keys.length)) throw new Error("No component has an activation key.");

test("every focusable component is looked for in the gallery and on its docs page", () => {
  for (const { name, pages } of focusable) {
    const expected = gallery()
      .pages.filter((p) => p.component === name)
      .map((p) => `/gallery${p.page}`);
    expect(pages).toEqual(expect.arrayContaining([...expected, `/components/${name}`]));
  }
});

/** Which of the instances has focus, as an index, or -1. */
const focusedIndex = (instances) =>
  instances.evaluateAll((nodes) => nodes.indexOf(document.activeElement));

/**
 * Presses the key until the instance at `last` has had focus. Calls `onInstance` for each instance
 * on the way. Returns their indexes in the order they got focus.
 */
async function walk(page, instances, key, last, onInstance) {
  const limit = await page.locator("*").count();
  const visited = [];
  for (let presses = 0; presses < limit && visited.at(-1) !== last; presses++) {
    await page.keyboard.press(key);
    const index = await focusedIndex(instances);
    if (index < 0) continue;
    visited.push(index);
    await onInstance?.(index);
  }
  return visited;
}

/** Presses each activation key on the focused element, which a native control turns into a click. */
async function expectActivation(page, element, keys, name) {
  await element.evaluate((node) => {
    node.ghostClicks = 0;
    node.addEventListener("click", () => node.ghostClicks++);
  });
  const clicks = () => element.evaluate((node) => node.ghostClicks);
  let expected = 0;
  for (const { key, onRelease } of keys) {
    await page.keyboard.down(key);
    expect(await clicks(), `${name}: ${key} down`).toBe(expected + (onRelease ? 0 : 1));
    await page.keyboard.up(key);
    expected++;
    expect(await clicks(), `${name}: ${key} released`).toBe(expected);
  }
}

const urls = [...new Set(focusable.flatMap((c) => c.pages))];

// Without one, nothing below would show that disabled components can be focused.
const disables = (c) => c.states.includes("disabled");
const hasDisabledCase = gallery().cases.some((c) => c.options.isDisabled);
if (focusable.some(disables) && !hasDisabledCase)
  throw new Error("The gallery has no disabled case.");

for (const url of urls) {
  test(`${url}: every component is reached and operated by keyboard, with no trap`, async ({
    page,
  }) => {
    test.slow();
    const components = focusable.filter((c) => c.pages.includes(url));
    await open(page, url);
    const instances = page.locator(components.map((c) => `.ghost-${c.name}`).join(", "));
    const found = await instances.evaluateAll(
      (nodes, names) =>
        nodes.map((node) => ({
          component: names.find((name) => node.classList.contains(`ghost-${name}`)),
          enabled: !node.matches(':disabled, [aria-disabled="true"]'),
        })),
      components.map((c) => c.name),
    );
    // Disabled ones keep their place in the Tab order and show focus like any other. Only enabled
    // ones are operated: a disabled button still gets a native click, and holding back its press
    // is the behavior's job, which these static demos don't run.
    const all = [...found.keys()];
    expect(found.some((instance) => instance.enabled)).toBe(true);
    const last = all.at(-1);

    const forward = await walk(page, instances, "Tab", last, async (index) => {
      const { component, enabled } = found[index];
      const name = `${component} ${index + 1} of ${found.length}${enabled ? "" : " (disabled)"}`;
      const element = instances.nth(index);
      await expectVisibleFocus(element, name);
      if (enabled)
        await expectActivation(
          page,
          element,
          components.find((c) => c.name === component).keys,
          name,
        );
    });
    expect(forward, "Tab reaches every one, in order").toEqual(all);

    await page.keyboard.press("Tab");
    expect(await focusedIndex(instances), "Tab gets past the last one").toBe(-1);

    const backward = await walk(page, instances, "Shift+Tab", 0);
    expect(backward, "Shift+Tab goes back through all of them").toEqual(all.toReversed());
  });
}

/** Tabs to the element, checks that its focus can be seen, and leaves it focused. */
async function tabTo(page, element) {
  await expect(element).toBeVisible();
  const limit = await page.locator("*").count();
  for (let presses = 0; presses < limit; presses++) {
    await page.keyboard.press("Tab");
    if (await element.evaluate((node) => node === document.activeElement)) break;
  }
  await expectVisibleFocus(element, String(element));
}

/** Tabs to the element and presses the key on it. */
async function activate(page, element, key = "Enter") {
  await tabTo(page, element);
  await page.keyboard.press(key);
}

test("by keyboard: from the home page to the guide, a component and its gallery", async ({
  page,
}) => {
  const errors = collectErrors(page);
  const nav = page.getByRole("navigation", { name: "Main Navigation" });
  await open(page, "/");

  await activate(page, page.getByRole("link", { name: "Get started" }));
  await expect(heading(page, "Getting started")).toBeVisible();

  await activate(page, nav.getByRole("link", { name: "Components" }));
  await expect(heading(page, "Components")).toBeVisible();

  await activate(page, page.getByRole("main").getByRole("link", { name: "Button", exact: true }));
  await expect(heading(page, "Button")).toBeVisible();

  await activate(page, page.locator(".ghost-gallery-links").getByRole("link", { name: "ghost" }));
  await expect(page).toHaveURL(/\/gallery\/ghost\/button\.html$/);
  await expect(heading(page, "Button")).toBeVisible();

  expect(errors).toEqual([]);
});

test("by keyboard: search finds a page and opens it", async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, "/");
  await activate(page, page.getByRole("button", { name: "Search" }));
  await expect(page.getByRole("searchbox")).toBeFocused();
  await page.keyboard.type("Architecture");

  const results = page.getByRole("option");
  const wanted = results.filter({ hasText: "Architecture" }).first();
  await expect(wanted).toBeVisible();
  const count = await results.count();
  for (let presses = 0; presses < count; presses++) {
    if ((await wanted.getAttribute("aria-selected")) === "true") break;
    await page.keyboard.press("ArrowDown");
  }
  await expect(wanted).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/guide\/architecture/);
  await expect(heading(page, "Architecture")).toBeVisible();

  expect(errors).toEqual([]);
});

test("by keyboard: the appearance toggle switches the colors", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page, "/components/button");
  const root = page.locator("html");
  const toggle = page.getByRole("switch").first();
  await expect(root).toHaveAttribute("data-mode", "light");

  await activate(page, toggle, "Space");
  await expect(root).toHaveAttribute("data-mode", "dark");

  await expect(toggle).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(root).toHaveAttribute("data-mode", "light");
});
