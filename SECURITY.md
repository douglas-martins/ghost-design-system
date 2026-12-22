# Security policy

## Supported versions

Ghost is not published yet: no `@ghost-ds/*` package is on npm, so only `main` is supported (delete this line at the first release, [#62](https://github.com/douglas-martins/ghost-design-system/issues/62)).

After the first release, security fixes go to the latest release and to the latest pre-release on `beta` or `alpha`. All `@ghost-ds/*` packages share one version.

## Reporting a vulnerability

Please don't open a public issue. Use [private vulnerability reporting](https://github.com/douglas-martins/ghost-design-system/security/advisories/new) and include the package and version, what happens, and steps to reproduce.

We aim to acknowledge a report within 7 days and to update you every 14 days until it is resolved. If it is accepted, we aim to publish a fix and a GitHub security advisory within 90 days. If it is declined, we explain why. A public issue filed by mistake is moved to a private advisory or closed.

## Scope

In scope: the published packages, the generated CSS and runtime code, and the CI and release workflows.

Out of scope: the docs site demos, `docs/research/`, and vulnerabilities in dependencies (report those upstream; Dependabot covers known advisories).
