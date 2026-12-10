// The critical flows through the site.
import { expect, test } from "@playwright/test";
import { collectErrors } from "./support.mjs";

const heading = (page, name) => page.getByRole("heading", { level: 1, name });
// A click before VitePress has hydrated the page does nothing.
const open = (page, url) => page.goto(url, { waitUntil: "networkidle" });

test("from the home page to the guide, a component and its gallery", async ({ page }) => {
  const errors = collectErrors(page);
  const nav = page.getByRole("navigation", { name: "Main Navigation" });
  await open(page, "/");

  await page.getByRole("link", { name: "Get started" }).click();
  await expect(heading(page, "Getting started")).toBeVisible();

  await nav.getByRole("link", { name: "Components" }).click();
  await expect(heading(page, "Components")).toBeVisible();

  await page.getByRole("main").getByRole("link", { name: "Button", exact: true }).click();
  await expect(heading(page, "Button")).toBeVisible();

  await page.locator(".ghost-gallery-links").getByRole("link", { name: "ghost" }).click();
  await expect(page).toHaveURL(/\/gallery\/ghost\/button\.html$/);
  await expect(heading(page, "Button")).toBeVisible();
  await expect(page.locator("[data-case]").first()).toBeVisible();

  expect(errors).toEqual([]);
});

test("search finds a page and opens it", async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, "/");
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("searchbox").fill("Architecture");
  await page
    .getByRole("option", { name: /Architecture/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/guide\/architecture/);
  await expect(heading(page, "Architecture")).toBeVisible();

  expect(errors).toEqual([]);
});

test("the appearance toggle switches the colors of the page and the demos", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page, "/components/button");
  const root = page.locator("html");
  const demo = page.locator(".ghost-demo");
  const background = () => demo.evaluate((e) => getComputedStyle(e).backgroundColor);
  await expect(root).toHaveAttribute("data-mode", "light");
  const light = await background();

  await page.getByRole("switch").first().click();
  await expect(root).toHaveAttribute("data-mode", "dark");
  await expect.poll(background).not.toBe(light);
});
