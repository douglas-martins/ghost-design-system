# @ghost-ds/specs

Ghost component contracts: framework-neutral JSON for options, slots, anatomy, states, accessibility and behavior rules. Every platform implements a component from its spec.

```ts
import button from "@ghost-ds/specs/components/button.spec.json" with { type: "json" };
import type { ButtonOptions } from "@ghost-ds/specs/types/button";
```

Also: `schema/component.schema.json` and generated docs in `docs/<name>.md`.

Each entry in a spec's `accessibility.wcag` list says how the criterion is verified: `checks` (automated: `contrast`, `focus-ring`, `target-size`, `keyboard-model`, `keyboard-flow`, `axe`), `manual` (what a person must do), or both. See the [accessibility statement](https://douglas-martins.github.io/ghost-design-system/guide/accessibility#check-names-on-component-pages).

## Develop

```sh
vp run build   # schema and rules GS-01 to GS-10, then types (.d.ts) and docs
```

Format: `docs/research/06-component-spec-format.md`.
