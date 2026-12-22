# 👻 Ghost Design System

[![Quality gate](https://sonarcloud.io/api/project_badges/measure?project=douglas-martins_ghost-design-system&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=douglas-martins_ghost-design-system)
[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=douglas-martins_ghost-design-system&metric=coverage)](https://sonarcloud.io/summary/new_code?id=douglas-martins_ghost-design-system)
[![Mutation score](https://img.shields.io/endpoint?style=flat&url=https%3A%2F%2Fbadge-api.stryker-mutator.io%2Fgithub.com%2Fdouglas-martins%2Fghost-design-system%2Fmain)](https://dashboard.stryker-mutator.io/reports/github.com/douglas-martins/ghost-design-system/main)

[![Maintainability](https://sonarcloud.io/api/project_badges/measure?project=douglas-martins_ghost-design-system&metric=sqale_rating)](https://sonarcloud.io/summary/new_code?id=douglas-martins_ghost-design-system)
[![Reliability](https://sonarcloud.io/api/project_badges/measure?project=douglas-martins_ghost-design-system&metric=reliability_rating)](https://sonarcloud.io/summary/new_code?id=douglas-martins_ghost-design-system)
[![Security](https://sonarcloud.io/api/project_badges/measure?project=douglas-martins_ghost-design-system&metric=security_rating)](https://sonarcloud.io/summary/new_code?id=douglas-martins_ghost-design-system)

[![Lines of code](https://sonarcloud.io/api/project_badges/measure?project=douglas-martins_ghost-design-system&metric=ncloc)](https://sonarcloud.io/summary/new_code?id=douglas-martins_ghost-design-system)
[![Duplicated lines](https://sonarcloud.io/api/project_badges/measure?project=douglas-martins_ghost-design-system&metric=duplicated_lines_density)](https://sonarcloud.io/summary/new_code?id=douglas-martins_ghost-design-system)
[![Technical debt](https://sonarcloud.io/api/project_badges/measure?project=douglas-martins_ghost-design-system&metric=sqale_index)](https://sonarcloud.io/summary/new_code?id=douglas-martins_ghost-design-system)

[![Pipeline](https://github.com/douglas-martins/ghost-design-system/actions/workflows/cd.yml/badge.svg?branch=main)](https://github.com/douglas-martins/ghost-design-system/actions/workflows/cd.yml)
[![Docs](https://img.shields.io/badge/docs-GitHub%20Pages-blue?logo=github)](https://douglas-martins.github.io/ghost-design-system/)
[![semantic-release: conventional commits](https://img.shields.io/badge/semantic--release-conventional%20commits-e10079?logo=semantic-release)](https://github.com/semantic-release/semantic-release)

A design system for any frontend framework, or none, on web and mobile. Tokens, component contracts, style recipes and behaviors are kept as neutral data; CSS, TypeScript and React Native outputs are generated from them and tested to agree.

| Package                                     |                                                           | Version                                                                                                              |
| ------------------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| [`@ghost-ds/tokens`](packages/tokens)       | Design tokens (DTCG 2025.10), brands and light/dark modes | [![npm](https://img.shields.io/npm/v/@ghost-ds/tokens?label=)](https://www.npmjs.com/package/@ghost-ds/tokens)       |
| [`@ghost-ds/specs`](packages/specs)         | Component contracts                                       | [![npm](https://img.shields.io/npm/v/@ghost-ds/specs?label=)](https://www.npmjs.com/package/@ghost-ds/specs)         |
| [`@ghost-ds/recipes`](packages/recipes)     | CSS classes and React Native styles per component         | [![npm](https://img.shields.io/npm/v/@ghost-ds/recipes?label=)](https://www.npmjs.com/package/@ghost-ds/recipes)     |
| [`@ghost-ds/behaviors`](packages/behaviors) | DOM-free behavior runtime for web and React Native        | [![npm](https://img.shields.io/npm/v/@ghost-ds/behaviors?label=)](https://www.npmjs.com/package/@ghost-ds/behaviors) |
| [`@ghost-ds/icons`](packages/icons)         | Curated Lucide subset and own icons, as SVG and data      | [![npm](https://img.shields.io/npm/v/@ghost-ds/icons?label=)](https://www.npmjs.com/package/@ghost-ds/icons)         |

Accessibility: Ghost conforms to WCAG 2.2 level AA; the [accessibility statement](docs/guide/accessibility.md) says what that covers and what stays with the app. React Native accessibility on devices is not yet verified by hand.

Docs: the VitePress site in [`docs/`](docs) (`vp run --filter @ghost-ds/docs dev`). Research and decisions: [`docs/research/`](docs/research/README.md).

## Develop

Requires [Vite+](https://viteplus.dev) and Node 24, or open the repo in its devcontainer.

```sh
vp install
vp check
vp run -r test
```

See [AGENTS.md](AGENTS.md) for layout, commands and conventions, and [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow.

## Security

Report vulnerabilities privately, as [SECURITY.md](SECURITY.md) describes.

## License

[MIT](LICENSE)
