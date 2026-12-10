// Every component page: it loads without errors, its demo is styled by Ghost's CSS, and a screen
// reader gets what the committed ARIA snapshot (__snapshots__/) says.
import { expect, test } from "@playwright/test";
import { collectErrors, componentPages, demoedComponents } from "./support.mjs";

const demoed = demoedComponents();

/**
 * The Ghost components in the demo that look the same without their class, which means their CSS
 * didn't apply. Also returns how many were compared. The copies are compared outside the demo,
 * where the docs' own styles (such as the color of the icons in the grid) don't reach them.
 */
const compareWithUnstyled = (demo) =>
  demo.evaluate((element) => {
    const isComponent = (name) =>
      name.startsWith("ghost-") &&
      !name.includes("__") &&
      !name.startsWith("ghost-demo") &&
      !name.startsWith("ghost-icon-grid");
    const look = (node) => {
      const style = getComputedStyle(node);
      return Array.from(style, (property) => style.getPropertyValue(property)).join(";");
    };
    const components = [...element.querySelectorAll("[class]")].filter((node) =>
      [...node.classList].some(isComponent),
    );
    const unstyled = components.filter((node) => {
      const styled = node.cloneNode(true);
      const bare = node.cloneNode(true);
      bare.removeAttribute("class");
      document.body.append(styled, bare);
      const same = look(styled) === look(bare);
      styled.remove();
      bare.remove();
      return same;
    });
    return { compared: components.length, unstyled: unstyled.map((node) => node.outerHTML) };
  });

for (const name of componentPages()) {
  test(`the ${name} page`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(`/components/${name}`, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    if (demoed.has(name)) {
      const demo = page.locator(".ghost-demo");
      await expect(demo).toMatchAriaSnapshot({ name: `components-${name}.aria.yml` });
      const { compared, unstyled } = await compareWithUnstyled(demo);
      expect(compared).toBeGreaterThan(0);
      expect(unstyled).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}
