# Ghost

A design system for any frontend framework, or none, on web and mobile. Tokens, component contracts, style recipes and behaviors are kept as neutral data; CSS, TypeScript and React Native outputs are generated from them and tested to agree.

| Package                                     |                                                           |
| ------------------------------------------- | --------------------------------------------------------- |
| [`@ghost-ds/tokens`](packages/tokens)       | Design tokens (DTCG 2025.10), brands and light/dark modes |
| [`@ghost-ds/specs`](packages/specs)         | Component contracts                                       |
| [`@ghost-ds/recipes`](packages/recipes)     | CSS classes and React Native styles per component         |
| [`@ghost-ds/behaviors`](packages/behaviors) | DOM-free behavior runtime for web and React Native        |
| [`@ghost-ds/icons`](packages/icons)         | Curated Lucide subset and own icons, as SVG and data      |

Accessibility: Ghost conforms to WCAG 2.2 level AA; the [accessibility statement](docs/guide/accessibility.md) says what that covers and what stays with the app. TalkBack on Android and React Native accessibility on devices are not yet verified by hand.

Docs: the VitePress site in [`docs/`](docs) (`vp run --filter @ghost-ds/docs dev`). Research and decisions: [`docs/research/`](docs/research/README.md).

## Develop

Requires [Vite+](https://viteplus.dev) and Node 24, or open the repo in its devcontainer.

```sh
vp install
vp check
vp run -r test
```

See [AGENTS.md](AGENTS.md) for layout, commands and conventions, and [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow.

## License

[MIT](LICENSE)
