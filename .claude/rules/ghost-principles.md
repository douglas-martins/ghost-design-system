# Ghost design system principles

Ghost is a design system for the owner's own apps, and later possibly their own companies. It must serve any frontend framework, or none, on web and mobile (Vue, Nuxt, React, Next, React Native, plain HTML).

## The abstraction rule

- A piece belongs in Ghost only when its **source is platform-neutral**: DTCG token JSON, JSON component specs, style recipes as data, behavior contracts, SVG icons.
- Platform outputs (CSS, TypeScript, React Native objects) are **generated** from that source. Never hand-edit generated output.
- Do **not** add Vue, React, React Native, Svelte or web-component code to this project. If a request needs it, say so and propose the neutral source plus a generated output instead.
- A component is built here only when its look is tokens plus recipe data, its behavior can be described without DOM or framework APIs, and both web and native outputs come from the same source. Otherwise it is spec-only or out of scope (see `docs/research/04-decisions-and-direction.md`).

## Color policy: no green

- Ghost **never uses green or any variant of it**: lime, mint, emerald, teal, cyan, olive, sage and similar. In numbers: no color whose HSL hue is 70°–195°, unless it is a near-gray (saturation under 8%).
- This applies everywhere: tokens of every tier and brand, generated output, the gallery's page chrome, docs examples, and any new brand.
- Success uses the brand's primary color, not green. Do not reintroduce a green status palette.
- Enforced by `packages/tokens/scripts/color-policy.mjs` through the token lint. Never widen the exception or skip it; if a request needs green, say it conflicts with this policy.

## Where things are

- Repository guide (layout, commands, conventions, adding a component): `AGENTS.md`.
- Packages: `packages/{tokens,specs,recipes,behaviors,icons}` (published as `@ghost-ds/*`), `tools/gallery`, `docs` (VitePress). The docs site uses no Vue code of ours: demos are plain HTML with Ghost CSS.

- Research, decisions and their reasons: `docs/research/` (start at `README.md`; decisions in 04, token architecture in 05).
- Token work: use the `design-tokens` skill. Token rules load automatically when token files are touched.
- Prefer the docs over memory: if a decision in `docs/research/` and these rules disagree, flag it to the user instead of choosing silently.

## Visual identity: the anchored corner

Every surface has one tight corner at the bottom end and three round ones. Not yet applied to components or the recipe format. Rules in `.claude/rules/visual-identity.md`; decision in `docs/research/14-visual-identity.md`. When look, color or motion is open, propose several distinct directions before settling.
