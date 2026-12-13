// A small made-up component ("thing") added next to the real ones, so tests of the generators and
// validators don't depend on what Button or Dialog happen to contain.
import { join } from "node:path";
import { pathFrom, writeJson } from "./script.mjs";

const PACKAGES = pathFrom(import.meta.url, "../../packages/");

export const SPEC_DIR = join(PACKAGES, "specs/components");
export const TOKENS_DIR = join(PACKAGES, "tokens/tokens");

export const thingSpec = (changes = {}) => ({
  name: "thing",
  displayName: "Thing",
  description: "A thing.",
  specVersion: "0.2",
  status: "draft",
  tier: "full",
  options: {
    variant: { type: "enum", values: ["plain", { value: "loud" }], default: "plain" },
    isDisabled: { type: "boolean", default: false },
    text: { type: "string", required: true },
  },
  anatomy: [
    { name: "container", contains: ["label", "close"] },
    { name: "label" },
    { name: "close", component: "button" },
  ],
  states: [
    { name: "hover", trigger: "interaction", precedence: 50 },
    { name: "pressed", trigger: "interaction", precedence: 70 },
    { name: "disabled", trigger: "prop" },
  ],
  accessibility: {
    role: "button",
    keyboard: [{ key: "Enter", action: "Go." }],
    attributes: [{ name: "aria-disabled", value: "true", when: { states: ["disabled"] } }],
  },
  behavior: {
    events: [{ name: "press" }, { name: "change", payload: { isOn: "boolean" } }],
    rules: [{ id: "THG-01", text: "A rule." }],
  },
  ...changes,
});

export const writeSpec = (spec, name = spec.name) =>
  writeJson(join(SPEC_DIR, `${name}.spec.json`), spec);

export const writeThingTokens = () =>
  writeJson(join(TOKENS_DIR, "component/thing.tokens.json"), {
    thing: {
      bg: { $type: "color", $value: "#ffffff" },
      gap: { $type: "dimension", $value: "{thing.size}" },
      size: { $type: "dimension", $value: "4px" },
    },
  });
