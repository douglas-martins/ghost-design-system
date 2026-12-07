import { rmSync } from "node:fs";
import { join } from "node:path";
import { TOKENS_DIR as FIXTURE_DIR } from "../../../__tests__/support/fixtures.mjs";
import { writeJson } from "../../../__tests__/support/script.mjs";
import { TOKENS_DIR, TOKENS_DIST, loadTokenTypes } from "../scripts/tokens.mjs";

test("finds the token package by name", () => {
  expect(join(TOKENS_DIR)).toBe(join(FIXTURE_DIR, "/"));
  expect(join(TOKENS_DIST)).toBe(join(FIXTURE_DIR, "../dist/"));
});

test("resolves types from groups and alias chains", () => {
  writeJson(join(TOKENS_DIR, "component/thing.tokens.json"), {
    thing: {
      $type: "color",
      $description: "A group with a type.",
      note: null,
      label: "not a token",
      $extensions: { hidden: { $value: 1 } },
      own: { $value: "#fff" },
      other: { $type: "number", $value: 1 },
    },
    alias: {
      one: { $value: "{alias.two}" },
      two: { $value: "{thing.other}" },
      loop: { $value: "{alias.loop}" },
      lost: { $value: "{alias.nowhere}" },
      raw: { $value: 4 },
      before: { $value: "x{thing.other}" },
      after: { $value: "{thing.other}x" },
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
  expect(types.has("thing.$extensions.hidden")).toBe(false);
  expect(types.get("alias.before")).toBeUndefined();
  expect(types.get("alias.after")).toBeUndefined();
});

test("reads every tier, one brand and the light mode", () => {
  const brand = join(TOKENS_DIR, "brand");
  rmSync(brand, { recursive: true, force: true });
  writeJson(join(brand, "notes.json"), { fromNotes: { $value: 1 } });
  writeJson(join(brand, "a.tokens.json"), { fromBrand: { $type: "number", $value: 1 } });
  for (const [tier, name] of [
    ["foundation", "fromFoundation"],
    ["semantic", "fromSemantic"],
  ])
    writeJson(join(TOKENS_DIR, tier, "x.tokens.json"), { [name]: { $type: "number", $value: 1 } });
  const types = loadTokenTypes();
  for (const name of ["fromBrand", "fromFoundation", "fromSemantic"])
    expect(types.get(name)).toBe("number");
  expect(types.has("fromNotes")).toBe(false);
});
