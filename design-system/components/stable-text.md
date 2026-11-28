---
sourcesHash: 70bb5cbe58c4cc7c0506c764d929fa4ffae6b7ff796340911016b905b3064f1d
id: stable-text
description: >-
  Swap a short label between a few known values (Copy / Copied / Failed, a
  template name) without the text after it moving, by reserving the width of
  the widest value.
status: discoverable
sources:
  - src/lab/ui/StableText.tsx
---

# Stable text

## When to use

- A button label that flips to a result for a moment: the Design Panel's Copy and
  Share.
- A label that cycles through a known set: the perf strip's scope ("this tab" /
  "this tab, excl. iframes") and the active template name.

## When not to use

- Free text or numbers with no fixed set of values: reserve width with
  `tabular-nums` and a `min-width` in `ch` instead (the perf strip's cells).
- Announcing a result to screen readers: the swap is visual. Pair it with a
  `role="status"` node, as the Design Panel actions do.

## Public API

| Prop | Meaning |
| --- | --- |
| `options` | Every value the label can show |
| `show` | The value to show; must be one of `options` |
| `className` | Text styles for the label |

## Behaviour and states

All options are stacked in one grid cell; the shown one is visible, the rest are
`invisible`, so the box is always as wide as the widest option.

## Accessibility

Hidden options are `aria-hidden`, so only the shown value is part of the accessible
name.
