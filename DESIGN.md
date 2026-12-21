# Free FS 3.0.0 Design System

> Aligned with our production platform foundation (**Mist 雾蓝** neutral scale + **Blue `#1068EF`** brand accent, concentric radii, physical hairlines, 32px control rhythm, and disciplined typography).

## 1. Color System (Mist + Blue)

| Role | CSS Variable | Light | Dark |
|---|---|---|---|
| Canvas | `--canvas` / `--background` | `#F7F8F9` | `#15181F` |
| Content Surface | `--surface-base` / `--card` | `#FFFFFF` | `#1B1F28` |
| Sunken / Frame Ground | `--frame-ground` / `--muted` | `#F0F2F5` | `#0F1116` |
| Floating Surface | `--surface-floating` / `--popover` | `#FFFFFF` | `#222732` |
| Primary Ink | `--foreground` | `#20232D` | `#EFF2F6` |
| Muted Ink | `--muted-foreground` | `#505866` | `#C7CFD9` |
| Stroke (Weak / Base / Strong / Stronger) | `--stroke-*` | `#F0F2F5 / #E2E6EC / #C6CCD6 / #838C9C` | `#222732 / #303744 / #424B5B / #748296` |
| Brand (Solid / Text / Soft) | `--brand-*` / `--primary` | `#1068EF / #004FBE / #EAF2FF` | `#1068EF / #63A4FF / #101A32` |
| Success / Warning / Danger | `--success-*`, `--warning-*`, `--danger-*` | `#16804B / #B67E0A / #D13438` | `#76B386 / #D5A85F / #F08E8B` |

## 2. Typography & Tabular Nums
- **Root**: `16px` (`--font-size-base`), **Body**: `14px` (`--body-font-size`, line-height `1.5`), **Compact**: `13px`, **Tag/Badge**: `12px`.
- **Fonts**: `Geist Variable` / `Inter Variable` + `PingFang SC` / `HarmonyOS Sans SC` / `Microsoft YaHei`; monospace `JetBrains Mono` / `Geist Mono`.
- **Rules**: `h1, h2, h3 { text-wrap: balance; }`; all numeric tables, file sizes, timestamps, and counters enforce `tabular-nums`.

## 3. Concentric Border Radius & Elevation
- **Radii**: `4px` (`--small-radius`: checkboxes, badges), `6px` (`--radius`: buttons, inputs, nav/menu items), `8px` (`--surface-radius` / `--popup-radius`: cards, popovers, menus, dialogs), `10px` (`--compact-frame-radius`), `12px` (`--frame-radius`), `999px` (`--pill-radius`).
- **Physical Hairline**: `--hairline` (`1px` @ 1x, `0.5px` @ 2x, `0.333333px` @ 3x).
- **Shadows**: `--sheet-shadow`, `--cast-raised`, `--shadow-menu`, `--shadow-dialog`, `--shadow-well`, `--shadow-field`.

## 4. Controls, Icons & Motion
- **Control Height**: `32px` default (`--control-height`), `28px` sm, `36px` lg; `40px` hit target on coarse pointers.
- **Icons**: Sidebar & feature anchors use **Kubai Two-tone** (`kubai-icons-react/duotone`); buttons, toolbars, menus, and row actions use crisp **Line** icons (`lucide-react`); page navigation links use `ExternalLink` (never `ArrowUpRight`).
- **Motion**: `140ms ease-out`, button press `scale(0.96)`, `disabled:opacity-40`, 6px floating pill scrollbar.
