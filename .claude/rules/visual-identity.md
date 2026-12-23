---
paths:
  - "**/tokens/**/*.json"
  - "**/*.recipe.json"
  - "**/*.spec.json"
  - "tools/gallery/**"
---

# Visual identity rules: the anchored corner

Every Ghost surface has one tight corner at the **bottom end** and three round ones. Decision and reasons: `docs/research/14-visual-identity.md` (section 9). Public guide: `docs/guide/identity.md`.

**Not applied yet.** Button, Badge and their tokens still have four equal corners, and the recipe vocabulary has no per-corner radius. #110 (format) and #111 (restyle) change that. Until the format supports it, don't imitate the shape with workarounds, and don't report today's components as broken.

**New components wait** for that format change. Order: format, then the Button and Badge restyle, then new components. Don't build one with four equal corners in the meantime. Apps adopt the shape once Ghost ships it, so docs don't tell them to apply it before.

## Fixed (every brand)

- The tight corner is at the bottom end. Use the logical corner (`border-end-end-radius`, `borderEndEndRadius`), so it mirrors in right to left.
- The tight corner is 2px at every size.
- The outline never changes with variant or state. The focus ring follows it.
- A painted or bordered component shows its shape: a fill or border that separates it from the surface behind it. Forced colors replace fills, so it needs a border there (a transparent one is enough).

## By component

| Component                            | Shape                                                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------------------------- |
| Controls (Button, Badge and similar) | Round corners are 40% of the height, in whole px: 13, 16, 19 at 32, 40, 48; 8 and 10 at 20 and 24 |
| Containers (Card and similar)        | One larger rounding not tied to height (24px in ghost), plus the tight corner                     |
| Avatar                               | A circle with the tight corner                                                                    |
| Divider and other lines              | A plain line. The pattern applies only to things with corners                                     |

## Brands

A brand may set the round corners of controls between 30% and 50% of the height. It can't move or resize the tight corner. Color and font stay free, within the color policy.

## Don't

- Four equal corners, or a plain pill, on a new component.
- The 9999px pill token on the round corners: CSS scales all four radii down together, and the tight corner turns sharp.
- A second tight corner, or a tight corner anywhere but the bottom end.
- Cut corners, inset lines, shapes that morph on state.

## Open

Joined controls (groups, split buttons), corners nested in a container's tight corner, and container limits per brand have no rule yet. Ask the requester; don't invent one.

## Principles beyond shape

Exact values belong to their own issues.

- Color: flat fills, no gradients. Color tells variants apart, never shape.
- Type: start-aligned headings and body text.
- Icons: soft joins, at most one hard corner.
- Depth: separate layers by fill and border before shadow.
- Motion: short and calm. Shapes don't morph; a surface may grow from its anchored corner (mirrored in right to left, and not under reduced motion).

The generic traits to avoid are the ten yes/no questions in section 4 of `docs/research/14-visual-identity.md`.

## Deciding look, color and motion

When an issue leaves look, color or motion open, propose two or three clearly different directions that keep this shape, show them on the same cases, and let the requester choose. Name the generic default you avoided.
