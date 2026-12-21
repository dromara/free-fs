# Free FS 3.0 Design System

## Mode & Philosophy
- **Surface Mode**: `Operate` (desktop cloud file management, team workspace, high-frequency file operations).
- **Aesthetic Anchor (Style A)**: Inspired by **Aliyun Drive / Quark Drive / macOS Finder** — bright, airy, high-density desktop clarity where files and thumbnails lead, paired with **Kubai Two-tone (`kubai-icons-react/duotone`)** icons as the unmistakable signature element.

## Icon System
- **Primary Visual Icons**: `kubai-icons-react/duotone` (`variant="soft"` for default/resting state, `variant="color"` for active/primary actions, `trigger="parent"` for subtle hover micro-motion). Covers sidebar navigation, dashboard category tiles, storage card, search bar, file manager toolbar, and floating bulk selection bar.
- **Utility Glyphs**: `lucide-react` reserved strictly for micro directional/status glyphs (`ChevronRight`, `RefreshCw`, `Loader2`, `X`, `ArrowUpRight`).
- **Retired**: `@remixicon/react` is being phased out of layout chrome.

## Typography
- **Root size**: `14px` (`html { font-size: 14px; }`) — crisp desktop productivity density for Chinese + Latin interfaces.
- **UI Sans**: `'Inter Variable'` (self-hosted via `@fontsource-variable/inter`, OpenType `cv02/cv03/cv04/cv11`) + `'PingFang SC', 'HarmonyOS Sans SC', 'MiSans', 'Hiragino Sans GB', 'Microsoft YaHei UI', sans-serif`
- **Data / Code Mono**: `'JetBrains Mono', 'SF Mono', ui-monospace, SFMono-Regular, Menlo, monospace`
- **Scale** (tight 1.125–1.2 Operate ratio):
  - Page title: `18px–20px` / `600` (`-0.02em`)
  - Section title: `15px` / `600` (`-0.01em`)
  - Body / Filename: `13px–14px` / `400–500`
  - Metadata / Table header / Badge: `12px` / `400–500` (`tabular-nums` for all sizes, dates, speeds, counts)

## Color Tokens (`fs-web/src/styles/theme.css`)
| Role | Light | Dark | Usage |
| :--- | :--- | :--- | :--- |
| `--background` | `#ffffff` | `#111214` | Primary workspace canvas |
| `--sidebar` | `#f7f8fa` | `#151619` | Secondary neutral chrome layer |
| `--card` | `#ffffff` | `#18191c` | Elevated containers & tables |
| `--foreground` | `#111827` | `#f3f4f6` | Primary text (> 14:1 contrast) |
| `--muted-foreground` | `#6b7280` | `#9ca3af` | Secondary labels & metadata (>= 4.5:1) |
| `--primary` | `#2563eb` | `#3b82f6` | Primary CTA, active nav, focus ring, chart |
| `--border` | `rgba(15,23,42,0.09)` | `rgba(255,255,255,0.085)` | Crisp 1px structural dividers |

## Spacing, Elevation & Motion
- **Topbar**: `48px` (`h-12`), hairline bottom border, subtle blur only on sticky toolbar chrome.
- **Table rows**: `42px` desktop density, neutral hover tint (`hover:bg-muted/50`), hover-revealed inline actions.
- **Radii**: `8px` (`--radius`) controls, `12px` (`rounded-xl`) cards/tables, `10px` icon tiles.
- **Motion**: `100ms–150ms` state transitions, full `prefers-reduced-motion` support.
- **Browser Surfaces**: Palette-tinted `::selection`, `caret-color: var(--primary)`, subtle thin scrollbars.
