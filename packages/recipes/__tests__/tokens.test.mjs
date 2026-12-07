import { join } from "node:path";
import { TOKENS_DIR as FIXTURE_DIR } from "../../../__tests__/support/fixtures.mjs";
import { writeJson } from "../../../__tests__/support/script.mjs";
import { TOKENS_DIR, TOKENS_DIST, loadTokenTypes } from "../scripts/tokens.mjs";

test("finds the token package by name", () => {
  expect(join(TOKENS_DIR)).toBe(join(FIXTURE_DIR, "/"));
  expect(TOKENS_DIST.endsWith("/dist/")).toBe(true);
});

test("resolves types from groups and alias chains", () => {
  writeJson(join(TOKENS_DIR, "component/thing.tokens.json"), {
    thing: {
      $type: "color",
      $description: "A group with a type.",
      note: null,
      own: { $value: "#fff" },
      other: { $type: "number", $value: 1 },
    },
    alias: {
      one: { $value: "{alias.two}" },
      two: { $value: "{thing.other}" },
      loop: { $value: "{alias.loop}" },
      lost: { $value: "{alias.nowhere}" },
      raw: { $value: 4 },
    },
  });
  writeJson(join(TOKENS_DIR, "component/notes.json"), { ignored: { $value: 1 } });
  const types = loadTokenTypes();
  expect(types.get("thing.own")).toBe("color");
  expect(types.get("thing.other")).toBe("number");
  expect(types.get("alias.one")).toBe("number");
  expect(types.get("alias.loop")).toBeUndefined();
  expect(types.get("alias.lost")).toBeUndefined();
  expect(types.get("alias.raw")).toBeUndefined();
  expect(types.has("ignored")).toBe(false);
});
