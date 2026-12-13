// axe on every built page, in light and dark. No rule is disabled: if one ever has to be, write
// the reason next to it.
import { expect, test } from "@playwright/test";
import { accessibilityViolations, sitePages } from "./support.mjs";

for (const colorScheme of ["light", "dark"]) {
  test.describe(colorScheme, () => {
    // Reduced motion: a color caught halfway through a transition has the wrong contrast.
    test.use({ colorScheme, contextOptions: { reducedMotion: "reduce" } });

    for (const url of sitePages()) {
      test(`${url} has no accessibility violations`, async ({ page }) => {
        await page.goto(url, { waitUntil: "networkidle" });
        // A docs page that stopped following the system would be checked twice in light. The
        // gallery's pages show both modes side by side.
        if (!url.startsWith("/gallery/"))
          await expect(page.locator("html")).toHaveAttribute("data-mode", colorScheme);
        expect(await accessibilityViolations(page)).toEqual([]);
      });
    }
  });
}
