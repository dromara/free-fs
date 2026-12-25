# Free FS 3.0.0 Design System

> **Optical Mist & Restrained Glass.** Cool mist canvas, crisp optical-glass surfaces with top-edge specular highlights, neutral graphite elevation, and 6 curated themes led by **Optical Amethyst (`#5243D6`)**. No rainbow gradients, no neon glows, no boxed active nav items.
>
> Source of truth: `fs-web/src/styles/theme.css`. This file documents those exact values; change both together.

## 1. Color & Multi-Theme System

Free FS 3.0 ships **6 curated Light & Dark themes** sharing one unified optical-glass component language:
`amethyst` (default, 光学星云) · `teal` (矿石青黛) · `indigo` (钢墨靛青) · `terracotta` (暖石赤陶) · `pine` (松林墨绿) · `obsidian` (曜石炭黑).

### Default Theme: Optical Amethyst (`amethyst`)

| Role | Variable | Light | Dark |
|---|---|---|---|
| Canvas | `--canvas` `--background` | `#F6F6FA` | `#0E0F14` |
| Optical glass card | `--surface-glass` `--card` | `rgba(255, 255, 255, 0.88)` | `rgba(23, 24, 33, 0.82)` |
| Control surface | `--surface-control` | `rgba(255, 255, 255, 0.90)` | `rgba(24, 25, 35, 0.86)` |
| Floating (menus, dialogs, topbar) | `--surface-floating` `--popover` | `rgba(255, 255, 255, 0.94)` | `rgba(24, 25, 36, 0.94)` |
| Sidebar rail | `--sidebar` | `rgba(255, 255, 255, 0.92)` | `rgba(17, 18, 24, 0.88)` |
| Primary ink | `--foreground` | `#161822` | `#EDEDF3` |
| Secondary ink | `--muted-foreground` | `#5C6075` | `#969AAF` |
| Precision hairlines | `--stroke-weak` / `--stroke-base` / `--stroke-strong` | `rgba(18, 20, 36, 0.055 / 0.085 / 0.13)` | `rgba(255, 255, 255, 0.065 / 0.095 / 0.14)` |

### Brand & Selection

| Role | Variable · utility | Light (`amethyst`) | Dark (`amethyst`) |
|---|---|---|---|
| Solid & focus ring | `--brand-solid` · `bg-brand` `text-brand` · `--primary` | `#5243D6` | `#7D6EF2` |
| Primary button sheen | `--primary-sheen` | `linear-gradient(180deg, #5D4EE2, #4B3CC9)` | `linear-gradient(180deg, #7466EC, #5E4FD9)` |
| Text (links, selected label) | `--brand-text` · `text-brand-text` | `#4638BF` | `#A99EFF` |
| Soft tint (active nav, selected row) | `--brand-soft` · `bg-brand-soft` | `rgba(82, 67, 214, 0.08)` | `rgba(148, 136, 255, 0.14)` |

- **Selection rule:** active sidebar items, active pagination numbers, and selected rows use **borderless soft tint** (`bg-brand-soft` / `bg-sidebar-accent` + `text-brand-text`). Never wrap soft-tinted nav pills in a hard outline border.
- **Status colors** (`--success-*`, `--warning-*`, `--danger-*`) appear only when carrying real semantic state.

### Restraint Rules (Anti-Slop Floor)
- No raw Tailwind palette classes (`text-red-500`, `bg-purple-50`, `text-slate-400` …) and no hex literals in TSX; use semantic tokens.
- No multi-stop rainbow CTA buttons, no colored neon drop shadows, and no decorative aurora blobs or clip-art SVG rings.
- Elevation shadows stay strictly neutral graphite (`rgba(18, 20, 36, ...)` in light, `rgba(0, 0, 0, ...)` in dark), paired with a subtle `inset 0 1px 0` top-edge specular catch.

## 2. Typography

**Stack:** `'Inter Variable', -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', 'HarmonyOS Sans SC', 'MiSans', 'Noto Sans SC', 'Source Han Sans SC', 'Segoe UI Variable Text', 'Segoe UI', 'Microsoft YaHei UI', 'Microsoft YaHei', sans-serif`

**Scale (6 steps, nothing in between):**

| Step | Utility | Size / line | Use |
|---|---|---|---|
| Caption | `text-xs` | 12 / 16 | badges, table headers, meta, helper text |
| Compact | `text-compact` | 13 / 20 | menus, dense secondary info, search triggers |
| Body | `text-sm` | 14 / 20 | default UI text, table cells, inputs |
| Title | `text-base` | 16 / 24 | card, section and dialog titles |
| Page | `text-xl` | 20 / 28 | page headings |
| Figure | `text-2xl` | 24 / 32 | big numbers, auth titles |

- **Weights:** `400` body · `500` (`font-medium`) controls and labels · `600` (`font-semibold`) headings and active nav labels. No `font-bold`.
- **Numbers:** tables, `time`, badges, and counters use `tabular-nums`.

## 3. Unified Component Geometry & Elevation

All `fs-web/src/components/ui/*` shadcn primitives share one geometry and optical-glass grammar:

- **Radii:**
  - `8px` (`--small-radius`): badges, tags, menu items, tooltips, active tab thumb
  - `10px` (`--radius` / `--field-radius`): buttons, inputs, textareas, selects, toggles, tabs track, sidebar items
  - `14px` (`--popup-radius`): dropdown menus, context menus, popovers, select popups, toasts
  - `16px` (`--surface-radius`): cards, table containers, alerts, empty media plinths
  - `20px` (`--frame-radius`): dialogs, alert dialogs, drawers, auth frames
  - `999px` (`--pill-radius`): status pills, metric capsules
- **Optical Glass & Backdrops:**
  - Cards & controls: `backdrop-blur-md` / `backdrop-blur-sm` + `1px` hairline border + `--cast-card` / `--shadow-field`.
  - Popovers, menus, selects, toasts: `bg-popover backdrop-blur-xl` + `--shadow-menu`.
  - Dialogs, alert dialogs, sheets, drawers: `bg-popover backdrop-blur-2xl` + `--shadow-dialog` over a uniform `bg-black/30 backdrop-blur-[6px]` scrim.
- **Controls & Focus:**
  - Standard control height `34px` (`h-8.5`; sm `h-7.5`, lg `h-9.5`; `40px` hit target on coarse pointers).
  - Unified soft focus ring: `focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/15` (or `/20` on buttons).
  - Motion: `150ms ease-out`; press `scale(0.98)`; disabled `opacity 0.4`; respects `prefers-reduced-motion`.
- **Table Row & Card Actions:**
  - **Detail / preview via row click:** when a table row has a detail or preview view, open it directly by clicking the row or first-column title (with subtle hover highlight on the primary column); do not waste an inline action icon slot on "View / Preview".
  - **≤ 2 actions:** always render inline as crisp `size-8` icon-only buttons with clear semantic icons and `<Tooltip>` labels. Never wrap 1–2 actions inside an overflow menu, and never mix text buttons into table action columns.
  - **> 2 actions:** keep the 1–2 highest-frequency actions inline as `size-8` icon buttons with `<Tooltip>`, and place remaining secondary/destructive actions inside an overflow dropdown menu.
  - **Overflow icon direction:** tables always use **horizontal three dots** (`MoreHorizontal` `⋯`); cards always use **vertical three dots** (`MoreVertical` `⋮`).
