# 02. Framework-agnostic design system

Round 2 findings (12 searches), shaped by the project goal: one foundation for Vue, Nuxt, React, Next, React Native and other multiplatform frameworks.

## Core conclusion

No single component codebase reaches every target cleanly. Web components cover web frameworks but not React Native (no DOM). Tokens are the one layer that is truly universal. "Not tied to a framework" is achievable for tokens, component specs and behavior contracts. It is not achievable for rendered components that must be native on React Native and server-rendered in Next and Nuxt.

## What reaches which target

| Approach                                 | Vue / Nuxt                                           | React / Next                                 | React Native                                     | Other                                |
| ---------------------------------------- | ---------------------------------------------------- | -------------------------------------------- | ------------------------------------------------ | ------------------------------------ |
| Tokens only (DTCG)                       | yes (firm)                                           | yes (firm)                                   | yes, Style Dictionary has an RN example (likely) | any platform (firm)                  |
| Web components (Lit, Stencil)            | client yes (likely), SSR via community module (weak) | client yes (likely), SSR needs plugin (weak) | no, webview only (firm)                          | Angular, Svelte, plain HTML (likely) |
| Headless machines (Zag.js, Ark UI)       | yes (likely)                                         | yes (likely)                                 | not listed in sources                            | Solid, Svelte (likely)               |
| Compile from one source (Mitosis)        | target exists (weak)                                 | target exists (weak)                         | unconfirmed                                      | Angular, Svelte, Solid, Qwik (weak)  |
| Universal React kit (Tamagui, Unistyles) | no                                                   | yes (likely)                                 | yes (likely)                                     | React only                           |

## Architecture options

Pattern names are mine. They can be combined.

- **A. Spec plus per-target builds.** Shared tokens and written component specs (anatomy, props, states, accessibility). Each framework gets its own implementation. Most code to maintain; every target feels native, SSR and RN first-class. Matches the described Fluent 2 approach.
- **B. Web components plus native package.** One Lit or Stencil library for web, separate React Native package, shared tokens. Cost: SSR integration for Next and Nuxt, wrapper typing, forms. Carbon and Spectrum are named as having web component versions.
- **C. Shared headless logic, thin skins.** Zag.js machines for behavior and ARIA; per-framework components bind markup and token styles. RN needs its own behavior layer.
- **D. Compile from one source.** Mitosis or similar. Compiler dependency of unverified 2026 maturity; debugging through generated code.

A common shape: A for the contract, C for web behavior, a separate native package.

## Token pipeline

- **Format** (firm): DTCG 2025.10, JSON with types, aliases, groups.
- **Build tools** (firm): Style Dictionary v4 (native DTCG, async transforms, parse/transform/format). Terrazzo (formerly Cobalt UI) reads DTCG JSON, generates code for any platform, runs in CI or manually. Terrazzo adds custom types Link, Boolean, String.
- **Design tool sync** (likely): Tokens Studio exports from Figma, syncs to GitHub; `@tokens-studio/sd-transforms` bridges to Style Dictionary.
- **Outputs** (likely): CSS custom properties for web, JS objects or platform files for native. Style Dictionary documents a React Native example (create-react-native-app). No source found on StyleSheet-specific output or on how Tamagui and Unistyles consume tokens.
- **Tailwind v4** (likely): `@theme` is plain CSS variables, so it can be generated from DTCG tokens.

## Web components in practice

| Question               | Finding                                                                                                                                                                             | Confidence |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Run in Vue and React?  | Lit (about 5 KB) works in React, Vue, Angular, Svelte, plain HTML. React custom element support improved after React 19.                                                            | likely     |
| Seamless?              | One 2026 article: properties, custom events, forms, TypeScript typing and SSR still feel different per framework.                                                                   | weak       |
| Next.js SSR            | Without `@lit-labs/nextjs`, server HTML has only the outer tag and attributes, no shadow DOM. A community proposal says the plugin needs webpack and does not work under Turbopack. | likely     |
| Nuxt SSR               | Community module `nuxt-ssr-lit`. Open issue: `delegatesFocus` lost in server markup, so `focus()` does nothing on those elements.                                                   | likely     |
| Stencil                | Generates framework wrappers. Ionic team says SSR now works in React and Vue environments, and warns traditional framework components may win for many apps.                        | likely     |
| Declarative shadow DOM | Native in modern browsers, small polyfill for the rest. Lit hydrates server-rendered LitElements automatically.                                                                     | likely     |
| Ready-made libraries   | Web Awesome is renamed Shoelace; v3 beta was latest seen, stable unconfirmed. Status of Spectrum, Carbon, Fluent web components not found.                                          | weak       |

## React Native and multiplatform

- Web components do not render in plain RN (firm). Expo DOM components (`'use dom'`) wrap web code in a webview (`@expo/dom-webview` by default in SDK 56 and later). Custom elements inside them is my inference only.
- **Tamagui** (likely): universal RN and web, optimizing compiler, more setup than NativeWind or twrnc with Expo.
- **gluestack UI** (likely): current versions copy-in and NativeWind-based, on headless `@gluestack-ui/*` packages. Older docs describe a pre-v3 structure.
- **NativeWind** (likely): Tailwind classes for RN. v4 stable, v5 (Tailwind v4 based) preview-only in sources.
- **Unistyles** (likely): styling only, no component kit, universal RN and web.
- Performance (weak): a 250-view benchmark put Tamagui, Unistyles, NativeWind within about 4%, but it is about three years old.
- Common 2026 stack named by one guide: NativeWind plus React Native Reusables or gluestack plus Reanimated.
- Not covered: Flutter, Kotlin Multiplatform, Compose, Lynx, Capacitor.

## Shared headless logic

- **Zag.js** (likely): framework-agnostic state machines. Keyboard, focus, ARIA, unstyled. One npm package per component. Adapters `@zag-js/react`, `vue`, `solid`, `svelte`. Project docs say it uses its own API, not SCXML; a third-party article claims XState, which conflicts, trust the project docs.
- **Ark UI** (likely): headless library on Zag, React, Solid, Vue, Svelte.
- **Reka UI** (likely): Vue-native headless library, formerly Radix Vue; default base of shadcn-vue (v2). Legacy path `shadcn-vue@radix`; do not mix. Radix UI itself is React-only.
- Not covered: Nuxt UI, Bits UI, React Aria beyond React, RN headless sets beyond the LogRocket list.

## Repository layout (placeholder names)

```
ghost/
  packages/
    tokens/   DTCG JSON source + generated css, js, native outputs
    specs/    component contracts: anatomy, props, states, a11y notes
    core/     shared logic, headless behavior, utilities
    web/      web components (if option B)
    vue/      Vue + Nuxt bindings or components
    react/    React + Next bindings or components
    native/   React Native components
    icons/
  apps/
    docs/     documentation site and playground
  .changeset/
```

- Common stack (likely): pnpm workspaces, Turborepo, Changesets (release PR, automatic patch bumps for dependents).
- One guide (weak): React patterns carry to Vue 3 (Vitest with `@vue/test-utils`, `defineProps` generics, provide/inject for context). No guide found on splitting platform code between web and native.

## Suggested direction (judgment, not a decision)

Make tokens and component specs the product. Treat every framework package as a target generated from, or written against, them. Start with tokens (DTCG plus Style Dictionary or Terrazzo), then specs, then choose the web implementation after the spikes in file 03.

## AI access as a differentiator

shadcn/ui exposes registries through MCP and skills; few other systems ship `llms.txt`, Code Connect or agent instructions (weak). Ghost could publish tokens, specs and an MCP endpoint from the start.
