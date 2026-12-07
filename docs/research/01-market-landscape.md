# 01. Market landscape

Round 1 findings (9 searches). Mostly React-focused.

## Layers of a design system

1. **Tokens**: color, type, space, radius, motion as named values.
2. **Primitives**: unstyled behavior (focus, keyboard, ARIA, positioning). Radix, Base UI, React Aria, Ark UI.
3. **Components**: styled blocks. MUI, Ant Design, Chakra, shadcn/ui.
4. **Patterns**: forms, filters, empty states, navigation shells.
5. **Docs and tooling**: docs site, Figma kit, changelog, contribution process, machine-readable access for AI agents.

Layer names are my synthesis.

## Popular libraries (React)

| Library    | Layer                | Notes                                                                                                                                                                                               | Confidence |
| ---------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| MUI        | Components           | Most adopted. 4M to 6.7M weekly npm downloads, 95k to 98k stars (sources conflict). Data grid, date pickers.                                                                                        | likely     |
| shadcn/ui  | Copied-in components | Fastest growing. Source copied into your repo. One source: adoption 20% to 42% (State of React 2024). Stars 75k to 114k. Base UI became default for new projects 2026-07-03, Radix still supported. | likely     |
| Radix UI   | Primitives           | React-only. One source says WorkOS maintains it and development slowed.                                                                                                                             | likely     |
| Base UI    | Primitives           | From the MUI team, original Radix creators involved. 1.0 stable late 2025.                                                                                                                          | likely     |
| React Aria | Primitives           | Adobe. Rated strictest on accessibility, unstyled. Ratings subjective, not audits.                                                                                                                  | likely     |
| Ark UI     | Primitives           | Built on Zag.js. React, Solid, Vue, Svelte. 35+ React components.                                                                                                                                   | likely     |
| Ant Design | Components           | Enterprise and data-heavy UI, strong in Asia.                                                                                                                                                       | likely     |
| Chakra UI  | Components           | Well documented. About 700k weekly downloads (one source).                                                                                                                                          | weak       |

Not covered: Mantine, HeroUI, Park UI details, Panda CSS.

## Reference systems from large organisations

- **IBM Carbon**: Apache 2.0. React, Angular, Vue, Svelte, web components. Accessibility-first charts. Public contribution process.
- **Shopify Polaris**: powers Shopify admin, POS, mobile. Weak fit outside Shopify-adjacent work.
- **Material 3 Expressive**: announced I/O May 2025. Spring-based motion, Google Sans Flex Rounded, new containers, search bar, floating toolbar. Android 16 and Wear OS 6.
- **Microsoft Fluent 2**: shared tokens, per-platform code. Credited for cross-platform coherence.
- **GitHub Primer**: model for versioning and changelog discipline.
- **Atlassian, Adobe Spectrum**: tokens and code published (Atlassian). No governance detail found for either.

Common advice: copy the practices, not the system. Build your own token layer on headless primitives.

## Standards and foundations

- **DTCG token format 2025.10** (firm): published 2025-10-28 by the W3C Design Tokens Community Group. Community Group report, not a formal W3C Recommendation. Style Dictionary v4 supports it. Penpot, Sketch, Framer, zeroheight reported to implement it. Tokens Studio support unverified.
- **Tailwind CSS v4** (likely): CSS-first. Tokens in an `@theme` block as CSS variables, each generating utilities. Default palette moved to OKLCH. Codemod `npx @tailwindcss/upgrade` covers part of a v3 migration (sources disagree how much).
- **Token adoption** (likely): zeroheight survey (about 300 people), via a secondary blog: 84% of teams use tokens, up from 56%. Verify against the report.

## Trends

- Ownership over dependency: shadcn model plus a registry spec any team can host privately (likely).
- Systems being read by agents: shadcn/ui official MCP server over any spec-following registry, skills, CLI v4 (March 2026). Anthropic lists a shadcn/ui connector. Serendie pairs React and Figma components via Code Connect (likely).
- AI readiness gap: July 2026 field study of 20 open-source systems found almost none ship `llms.txt`, Code Connect or agent instruction files. MUI and shadcn/ui are exceptions (weak, single secondary source).
- AI use among system teams: zeroheight says 56% use AI, 15% say it lives up to the hype. A 906-designer survey says 91% use AI weekly. Promotional or self-selected samples (weak).
- Investment priority: Spring 2026 prototyping survey: AI-assisted coding 64.0%, agent workflows 46.3%, design systems 40.2% (likely).
- "Headless is the 2026 direction": one source claims it, others do not support it. The Base UI default change is stronger evidence (weak).

## Use case mapping (my judgment)

| Use case                        | Needs                                   | Typical choice                                             |
| ------------------------------- | --------------------------------------- | ---------------------------------------------------------- |
| Internal admin and data tools   | Tables, filters, forms, speed           | Ant Design or MUI                                          |
| Branded SaaS product            | Distinct look, full control             | Tailwind tokens, Base UI or Radix, shadcn-style components |
| Accessibility-regulated product | Strict ARIA and keyboard                | React Aria                                                 |
| Multi-framework organisation    | Same system in React, Vue, Angular      | Carbon-style web components, or Ark UI                     |
| Commerce platform               | Domain patterns                         | Polaris-style domain system                                |
| Cross-platform consumer app     | Shared tokens, native code per platform | Fluent or Material-style token pipeline                    |
