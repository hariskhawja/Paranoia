---
name: Paranoia
description: A private C++ study workspace with technical drawings and interactive examples.
colors:
  orange: "#ff8048"
  orange-hover: "#ff9969"
  on-orange: "#211209"
  active: "#ff905d"
  active-surface: "#36251f"
  success: "#7edbb5"
  failure: "#ffaba7"
  bg: "#101113"
  surface: "#18191c"
  line: "#2d2e32"
  hover: "#212225"
  ink: "#f3f3f4"
  muted: "#a2a4ae"
  count: "#b5b6bf"
  count-surface: "#26272b"
typography:
  headline:
    fontFamily: "Inter Variable, sans-serif"
    fontSize: "32px"
    fontWeight: 630
    lineHeight: 1.22
    letterSpacing: "-0.032em"
  title:
    fontFamily: "Inter Variable, sans-serif"
    fontSize: "21px"
    fontWeight: 630
    lineHeight: 1.22
    letterSpacing: "-0.032em"
  body:
    fontFamily: "Inter Variable, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter Variable, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.5
  action:
    fontFamily: "Inter Variable, sans-serif"
    fontSize: "14px"
    fontWeight: 640
    lineHeight: 1.5
  code:
    fontFamily: "JetBrains Mono Variable, monospace"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.7
rounded:
  count: "6px"
  icon: "7px"
  control: "8px"
  option: "10px"
  panel: "12px"
  list: "13px"
  dialog: "14px"
  feature: "15px"
spacing:
  tight: "6px"
  small: "12px"
  medium: "18px"
  large: "24px"
  section: "36px"
components:
  button-primary:
    backgroundColor: "{colors.orange}"
    textColor: "{colors.on-orange}"
    typography: "{typography.action}"
    rounded: "{rounded.control}"
    padding: "0 19px"
    height: "43px"
  button-primary-hover:
    backgroundColor: "{colors.orange-hover}"
    textColor: "#170c07"
  button-subtle:
    textColor: "{colors.muted}"
    typography: "{typography.label}"
  button-icon:
    size: "34px"
    rounded: "{rounded.icon}"
    textColor: "{colors.muted}"
  nav-current:
    backgroundColor: "{colors.active-surface}"
    textColor: "{colors.active}"
    rounded: "{rounded.control}"
    padding: "12px 15px"
  search-line:
    backgroundColor: "{colors.surface}"
    padding: "12px 18px"
  count:
    backgroundColor: "{colors.count-surface}"
    textColor: "{colors.count}"
    typography: "{typography.label}"
    rounded: "{rounded.count}"
    padding: "3px 8px"
  result:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.panel}"
    padding: "20px"
  module-row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    padding: "19px 24px"
  module-row-hover:
    backgroundColor: "{colors.hover}"
  quiz-option:
    backgroundColor: "#1a1b1e"
    textColor: "{colors.ink}"
    rounded: "{rounded.option}"
    padding: "15px"
---

# Paranoia

## Overview

**Creative North Star: "An engineer's desk"**

A graphite surface keeps the code, lesson text and diagrams in view together. Fine lines divide the work into short steps. Bright orange draws the eye to the next action.

The illustrations use the same visual language as the exercises. An exploded stack of memory layers introduces the byte positions that the reader can rearrange in a lesson.

**Key Characteristics**

- White headings and muted supporting text
- Technical drawings with labeled measurements
- Compact rows with aligned progress counts

## Colors

**Primary.** Signal orange marks the main action, keyboard focus, progress and current step. A lighter orange on warm brown marks the current navigation link.

**Secondary.** Mint marks successful checks and coral flags failures. Each module has a distinct line icon on a tint of its own color (12%).

**Neutral.** Graphite panels sit one shade above the canvas. Fine gray dividers separate rows. Muted text carries durations, totals and secondary actions.

## Typography

Inter Variable carries the interface. Headings share a compact rhythm and balanced wrapping. Lesson paragraphs use more space (16px at 1.8 line height) and a reading width of up to 70ch.

**The Measurement Rule.** Use JetBrains Mono Variable for source, byte offsets and module counts. Keep tabular numerals throughout the interface.

## Layout

The workspace uses 90% of the available width up to 1080px. Reading narrows to 820px. The fixed rail shrinks from 236px to 208px at 1100px and becomes a drawer at 920px.

At 680px and below, keep numeric progress visible as the bars disappear. The drawing sits beside the title with the description below both. Tighten control padding at 400px and hide row metadata at 360px.

## Elevation & Depth

Borders and changes in tone separate surfaces without drop shadows. A warm radial gradient behind the memory drawing picks out the orange layer. A dark scrim sets the drawer and search dialog apart from the workspace.

## Shapes

Small rounded corners distinguish controls from the softer outer edges of panels. Joined rows share one outline. The narrow progress tracks have fully rounded ends.

## Components

- **Actions.** A solid orange button advances the task. Text and icon buttons brighten on hover. Color changes take 160ms and stop under reduced motion.
- **Focus.** Use a 2px orange outline with a 3px offset. Move it inside clipped rows. The editor uses an inset 1px outline.
- **Navigation and search.** The active study tab has an orange underline. Search uses a borderless field with an orange caret above the results.
- **Modules.** The entire row expands. Its chevron turns and the lessons appear on a darker inset surface.
- **Quiz and drill.** A warm border marks the selected option. Pair feedback colors with explicit results and explanations.

## Do's and Don'ts

- Do keep progress counts aligned when module titles wrap.
- Do place technical labels next to the bytes or layers they describe.
- Don't hide numeric progress when removing bars on a phone.
- Don't clip keyboard focus at list boundaries.
