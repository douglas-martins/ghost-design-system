# 03. Open questions, spikes and sources

## Still unverified

- Mitosis: current maintenance, release cadence, named production design systems. Old snapshot marked React, Qwik, Vue as Beta.
- Stencil: current output targets and wrapper quality.
- Zag.js on React Native.
- Custom elements inside Expo DOM components.
- Style Dictionary or Terrazzo output for React Native StyleSheet; how Tamagui and Unistyles consume tokens.
- Web Awesome 3 stable status; Spectrum, Carbon, Fluent web component status.
- Nuxt UI, Bits UI, Storybook for multiple frameworks, Figma Code Connect for Vue.
- Flutter, Kotlin Multiplatform, Lynx, Capacitor and other "multiplatform frameworks".
- Re-test three GitHub-sourced claims: Turbopack incompatibility of `@lit-labs/nextjs`, the `delegatesFocus` bug in `nuxt-ssr-lit`, and the tag name (`shadowroot` in old lit.dev page vs `shadowrootmode` in the README).
- Atlassian, Spectrum 2, Primer governance details; full zeroheight 2026 report; direct npm and GitHub figures.
- The Vuetify MCP server failed to connect (endpoint not found) in the session, so nothing was read from it.

## Open decisions for the user

- Which other multiplatform targets are required at launch (decides whether to research them or go straight to spikes).
- Scope: one product, a product family, or public use (sets governance, versioning, docs depth).
- Which components come first, and who contributes.

## Proposed spikes

1. **Web components in Next and Nuxt.** Build Button and Dialog in Lit. Test SSR, hydration, focus, forms, Turbopack. Settles option B.
2. **Shared headless.** Same two components on Zag.js with React and Vue skins. Compare code size and SSR behavior with spike 1.
3. **Native.** Generate RN tokens, build the same two components in Unistyles or Tamagui. Check web and native visuals match from tokens alone.

## Sources

Round 1 (market):

- https://www.uxpin.com/studio/blog/top-react-component-libraries/
- https://www.builder.io/blog/react-component-libraries-2026
- https://dualite.dev/blogs/best-ui-component-libraries
- https://www.pkgpulse.com/guides/top-react-component-libraries
- https://designrevision.com/blog/best-react-component-libraries
- https://w3c.github.io/cg-reports/design-tokens/CG-FINAL-format-20251028/
- https://zeroheight.com/blog/whats-new-in-the-design-tokens-spec/
- https://www.digitalapplied.com/blog/design-systems-2026-scale-ui-without-chaos-methodology
- https://www.uxpin.com/studio/blog/best-design-system-examples/
- https://www.aidesign.guide/compare/polaris-vs-carbon/
- https://www.pencilandpaper.io/articles/anatomy-design-system
- https://report.zeroheight.com/2027
- https://blog.mean.ceo/design-system-adoption-statistics/
- https://stateofaidesign.com/chapters/tools
- https://survey.uxtools.co/spring-2026
- https://daily.dev/posts/3j4gtroxk
- https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default
- https://byteiota.com/shadcn-ui-base-ui-default-what-react-devs-must-know-now/
- https://dev.to/mashuktamim/is-your-shadcn-ui-project-at-risk-a-deep-dive-into-radixs-future-45ei
- https://9to5google.com/2025/09/27/google-material-3-expressive-redesign/
- https://androidauthority.com/material-design-expressive-google-io-3545058/
- https://dev.to/akaranjkar08/tailwind-css-v4-everything-that-changed-and-how-to-migrate-2026-guide-3h49
- https://21st.dev/blog/shadcn-tailwind-v4-migration
- https://designrevision.com/alternatives/radix-ui
- https://www.pkgpulse.com/guides/react-aria-vs-radix-primitives-2026
- https://www.greatfrontend.com/zh-CN/blog/top-headless-ui-libraries-for-react-in-2026
- https://ui.shadcn.com/docs/mcp
- https://serendie.design/en/ai/mcp-server
- https://codex.danielvaughan.com/2026/05/21/codex-cli-shadcn-ui-design-system-mcp-skills-component-workflows/

Round 2 (framework-agnostic):

- https://www.pkgpulse.com/guides/lit-vs-fast-vs-stencil-web-component-frameworks-2026
- https://ionic.io/blog/the-quest-for-ssr-with-web-components-a-stencil-developers-journey
- https://medium.com/@andriipap/web-components-in-2026-what-the-browser-already-gives-you-8151f0fb4533
- https://github.com/lit/lit/blob/main/packages/labs/ssr/README.md
- https://github.com/lit/lit/tree/main/packages/labs/nextjs
- https://github.com/lit/lit/blob/main/dev-docs/design/ssr-react.md
- https://lit.dev/docs/ssr/client-usage/
- https://nuxt.com/modules/ssr-lit
- https://github.com/prashantpalikhe/nuxt-ssr-lit/issues/190
- https://docs.expo.dev/guides/dom-components/
- https://expo.dev/blog/the-magic-of-expo-dom-components
- https://zagjs.com/overview/introduction
- https://github.com/BuilderIO/mitosis
- https://www.builder.io/blog/mitosis-get-started
- https://blog.openreplay.com/ru/ui-без-фреймворков-web-awesome/
- https://terrazzo.app/docs
- https://terrazzo.app/docs/guides/dtcg/
- https://app.unpkg.com/style-dictionary@5.0.1/files/examples/README.md
- https://app.unpkg.com/@tokens-studio/sd-transforms@2.0.0/files/README.md
- https://www.uxpin.com/studio/blog/what-are-design-tokens/
- https://blog.logrocket.com/best-react-native-ui-component-libraries/
- https://www.pkgpulse.com/guides/nativewind-vs-tamagui-vs-twrnc-react-native-styling-2026
- https://www.pkgpulse.com/guides/gluestack-ui-vs-react-native-paper-vs-unistyles-react-2026
- https://github.com/efstathiosntonas/react-native-style-libraries-benchmark
- https://tech-insider.org/?p=19561
- https://www.freecodecamp.org/news/how-to-build-a-scalable-design-system-in-a-monorepo/
- https://vercel.com/templates/next.js/turborepo-design-system
