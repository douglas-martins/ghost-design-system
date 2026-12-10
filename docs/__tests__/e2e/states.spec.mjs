// Hover, focus and pressed, entered with a real mouse and keyboard, then axe on the component: the
// static pages can't show what only appears while someone is using it. Covers every enabled case of
// the gallery that isn't a preview of a state, in every brand and mode.
import { expect, test } from "@playwright/test";
import { audit, expectVisibleFocus, gallery, open, settle, specs } from "./support.mjs";

const { brands, modes, cases } = gallery();

/** Moves the mouse to the middle of the element. */
async function pointAt(page, element) {
  await element.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await element.boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2);
}

/** Tabs forward until the element has focus. */
async function tabTo(page, element) {
  const limit = await page.locator("*").count();
  for (let presses = 0; presses < limit; presses++) {
    await page.keyboard.press("Tab");
    if (await element.evaluate((node) => node === document.activeElement)) return;
  }
}

// How a person gets a component into each interaction state of a spec.
const INPUTS = {
  hover: {
    pseudoClass: ":hover",
    enter: pointAt,
    leave: (page) => page.mouse.move(0, 0),
  },
  "focus-visible": {
    pseudoClass: ":focus-visible",
    enter: tabTo,
    leave: () => {},
  },
  pressed: {
    pseudoClass: ":active",
    enter: async (page, element) => {
      await pointAt(page, element);
      await page.mouse.down();
    },
    // Released away from the component, so nothing is activated.
    leave: async (page) => {
      await page.mouse.move(0, 0);
      await page.mouse.up();
    },
  },
};

const interactive = specs()
  .map((spec) => ({
    spec,
    states: (spec.states ?? []).filter((s) => s.trigger === "interaction").map((s) => s.name),
  }))
  .filter(({ spec, states }) => states.length && cases.some((c) => c.component === spec.name));
// Without this, a gallery with nothing to interact with would pass with no tests.
if (!interactive.length) throw new Error("The gallery has no component with an interaction state.");

for (const { spec, states } of interactive) {
  const hasText = spec.slots?.some((slot) => slot.accepts === "text");

  for (const brand of brands) {
    for (const mode of modes) {
      test(`${spec.name}, ${brand} ${mode}: no violations in ${states.join(", ")}`, async ({
        page,
      }) => {
        // A case with states is a still picture of one. Disabled components are exempt from contrast;
        // that they show keyboard focus is checked in keyboard.spec.mjs.
        const targets = cases.filter(
          (c) =>
            c.component === spec.name &&
            c.brand === brand &&
            c.mode === mode &&
            !c.states.length &&
            !c.options.isDisabled,
        );
        expect(targets.length).toBeGreaterThan(0);
        // One axe run for every case and state.
        test.setTimeout(targets.length * states.length * 3000);
        await open(page, `/gallery${targets[0].page}`);

        // One state at a time, in page order, so each Tab starts where the last one ended.
        for (const state of states) {
          const input = INPUTS[state];
          expect(input, `an input that enters "${state}" is known`).toBeDefined();

          for (const { id } of targets) {
            await test.step(`${id} ${state}`, async () => {
              const selector = `[data-case="${id}"]`;
              const element = page.locator(`${selector} > .ghost-${spec.name}`);
              await input.enter(page, element);
              expect(
                await element.evaluate((node, pseudo) => node.matches(pseudo), input.pseudoClass),
                `${id} is in ${state}`,
              ).toBe(true);
              if (state === "focus-visible") await expectVisibleFocus(element, id);
              await settle(page);

              const { violations, passed } = await audit(page, selector);
              expect.soft(violations, `${id} in ${state}`).toEqual([]);
              expect(passed.length, `axe checked ${id}`).toBeGreaterThan(0);
              if (hasText)
                expect(passed.concat(violations.map((v) => v.id))).toContain("color-contrast");
              await input.leave(page);
            });
          }
        }
      });
    }
  }
}
