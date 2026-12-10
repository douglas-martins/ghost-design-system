---
name: component-specs
description: Create, change or review Ghost component specs (JSON contracts for options, slots, anatomy, states, accessibility and behavior), validate them and generate types and docs.
when_to_use: Use when the user wants to spec a new component, add or change an option, state, part, slot, event or accessibility detail in a spec, decide whether a component fits Ghost, review a spec, or change the spec schema or validator.
---

# Ghost component specs

## Where specs live

Spec package: `packages/specs/`.

- Specs: `components/<name>.spec.json`
- Schema: `schema/component.schema.json` (format version 0.2)
- Validator (schema plus rules GS-01 to GS-10): `scripts/validate.mjs`
- Generator (types and docs into `dist/`): `scripts/generate.mjs`

Content rules are in `.claude/rules/component-specs.md` and load when spec files are touched. Field reference, standard states and accessibility checklist: [reference.md](reference.md). Starting point: [template.spec.json](template.spec.json).

## Workflow for a new component

1. **Check it belongs in Ghost.** Apply the component test in `docs/research/04-decisions-and-direction.md`:
   - Look is tokens plus recipe data, behavior needs no DOM or framework API, web and native come from one source → `tier: "full"`.
   - Visuals fit, but positioning, portals or focus trapping are platform code → `tier: "spec-only"`.
   - Tied to a platform or library (data grid, date picker, rich text, charts) → out of scope. Tell the user; do not write a spec.
2. **Research the pattern** before writing. Use the WAI-ARIA Authoring Practices pattern for the role, keyboard and attributes when one exists. If you could not check it, say so in your report.
3. **Copy the template** to `components/<name>.spec.json` and fill every section. Delete template text; never leave placeholder wording.
4. **Model in this order:** options → slots → anatomy → states → accessibility → behavior → guidelines → platform notes. Later sections reference earlier ones.
5. **Validate and generate** from `packages/specs/`:
   ```bash
   vp run build
   ```
   All specs must print `ok`. Warnings about components without a spec are allowed; list them in your report.
6. **Read the generated docs** at `dist/docs/<name>.md` as a reviewer would. If a sentence reads wrong there, fix the spec wording.
7. **Report** the tier and why, options, states, behavior rules, which pattern you followed, the build result, and open questions.

## Recipes

### Add an option

camelCase name. Enum options list `values` (add a `description` per value when the meaning is not obvious) and a `default`. Booleans start with `is` or `has` and default to `false` unless the safe default is `true`. Check every place that could depend on it: `presentWhen`, role `when`, keyboard `when`.

### Add a state

Use a standard name from reference.md with its standard trigger and precedence. A prop state also needs its boolean option (`selected` → `isSelected`). A custom state needs a description and a reason in your report.

### Add a conditional part

Give it `presentWhen` with options and/or states, and do not mark it `required`. Add it to its parent's `contains`.

### Use another component inside

Set `component` on the part (and on the slot if the user provides it). The validator warns until that component has a spec; mention it as follow-up work.

### Change the schema or a rule

This changes the format for every spec. Ask the user first. Then update `schema/component.schema.json` and `scripts/validate.mjs` together, bump `specVersion` if existing specs break, fix all specs, rebuild, and update `docs/research/06-component-spec-format.md`. Known pending change: an option `constraints` field (see the gaps in file 06).

## Do not

- Do not put colors, sizes, token references or CSS in a spec. That is the recipe's job.
- Do not write framework code or name framework APIs. Platform differences go in `platformNotes` as prose.
- Do not weaken a validator rule to make a spec pass.
- Do not hand-edit `dist/`.
