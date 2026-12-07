# @ghost-ds/specs

Ghost component contracts: framework-neutral JSON for options, slots, anatomy, states, accessibility and behavior rules. Every platform implements a component from its spec.

```ts
import button from "@ghost-ds/specs/components/button.spec.json" with { type: "json" };
import type { ButtonOptions } from "@ghost-ds/specs/types/button";
```

Also: `schema/component.schema.json` and generated docs in `docs/<name>.md`.

## Develop

```sh
vp run build   # schema and rules GS-01 to GS-09, then types (.d.ts) and docs
```

Format: `docs/research/06-component-spec-format.md`.
