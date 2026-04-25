# BharatAuto ColdGuard — Design System

_Single source of truth for UI decisions. Person 2 mirrors these tokens for `InventoryTable` rows, agent log entries, and escalation banner styling. Update this file in the same commit as any visual change._

---

## Color Tokens

### Machine State Colors

| State | Meaning | Tailwind Class | Hex Approx |
|---|---|---|---|
| GREEN | Healthy (anomaly < 0.35, health ≥ 0.75) | `text-green-400`, `bg-green-500`, `ring-green-500/40` | `#4ade80` |
| YELLOW | Degraded (anomaly 0.35–0.64 or health 0.50–0.74) | `text-amber-400`, `bg-amber-400`, `ring-amber-400/40` | `#facc15` |
| RED | Critical (anomaly ≥ 0.65, health < 0.50, or halted) | `text-red-400`, `bg-red-500`, `ring-red-500/60` | `#f87171` |

### Surface Palette

| Token | Tailwind / CSS var | Approx hex | Usage |
|---|---|---|---|
| background | `bg-[#07090f]` | `#07090f` | Page background |
| surface | `bg-[#111827]` | `#111827` | Card / panel background |
| header | `bg-[#0d1117]` | `#0d1117` | Sticky header |
| border | `border-gray-800` | `#1f2937` | Card borders, dividers |
| text-primary | `text-white` / `text-gray-100` | `#f9fafb` | Headings, values |
| text-secondary | `text-gray-400` | `#9ca3af` | Labels, secondary info |
| text-muted | `text-gray-500` / `text-gray-600` | `#6b7280` | Timestamps, placeholders |
| primary-blue | `text-blue-400`, `bg-blue-600` | `#60a5fa` | Active job badge, logo |

---

## Typography

| Role | Family | Size / Weight | Tailwind |
|---|---|---|---|
| Page heading | Geist Sans | 14px / semibold | `text-sm font-semibold` |
| Section label | Geist Sans | 11px / semibold, uppercase, tracked | `text-xs font-semibold uppercase tracking-widest` |
| Card title | Geist Sans | 14px / semibold | `text-sm font-semibold` |
| Body / label | Geist Sans | 12px / normal | `text-xs` |
| Sensor values | Geist Mono | 12px / normal | `text-xs font-mono` |
| Agent log | Geist Mono | 12px / normal | `text-xs font-mono` — Person 2 uses for log entries |
| Timestamps | Geist Mono | 9px / normal | `text-[9px] font-mono` |

---

## Spacing & Layout

| Area | Value | Tailwind |
|---|---|---|
| Page horizontal padding | 24px | `px-6` |
| Page max width | 1600px | `max-w-[1600px]` |
| Section gap | 32px | `space-y-8` |
| Grid gap | 16px | `gap-4` |
| Card padding | 16px | `p-4` |
| Card border radius | 12px | `rounded-xl` |
| Header height | ~48px | `py-3` |

### Grid Breakpoints

| Breakpoint | Columns |
|---|---|
| mobile (< 640px) | 1 |
| sm (≥ 640px) | 2 |
| lg (≥ 1024px) | 3 |
| xl (≥ 1280px) | 4 |

---

## Component Conventions

### MachineCard

- Background: `bg-[#111827]` with `ring-1` in state color
- State badge: pill in top-right, `rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wide`, state-tinted background + border
- Health bar: `h-1.5 rounded-full`, filled with state color, transitions with `duration-700`
- Anomaly bar: same anatomy as health bar
- Sensor row: icon + label left-aligned, monospace value right-aligned
- Active job: blue monospace badge (`bg-blue-500/10 border-blue-500/20`)
- RED state: red glow shadow + animated ring overlay (`animate-pulse`)

### Status Badges (machine status)

| Status | Icon | Color |
|---|---|---|
| running | `Activity` (lucide) | green-400 |
| idle | `CirclePause` (lucide) | gray-400 |
| maintenance | `Wrench` (lucide) | amber-400 |
| halted | `AlertTriangle` (lucide) | red-400 |

### Fleet Summary (header)

Three counters: GREEN / YELLOW / RED with 2×2 dot + label. RED dot has `animate-pulse`.

---

## Animation Patterns

| Pattern | Usage | Tailwind |
|---|---|---|
| `animate-pulse` on RED ring | Critical machine alert overlay | `animate-pulse` |
| `animate-pulse` on header LIVE dot | Live data indicator | `animate-pulse` |
| `duration-700` on health/anomaly bars | Smooth bar updates on WS tick | `transition-all duration-700` |
| Fade-in for new log entries | Person 2: agent log rows | `animate-fade-in` (tw-animate-css) |
| Slide-in for escalation banner | Person 2: escalation banner | `animate-slide-in-from-top` (tw-animate-css) |

---

## Iconography (Lucide)

| Concept | Icon |
|---|---|
| Running machine | `Activity` |
| Idle machine | `CirclePause` |
| Maintenance | `Wrench` |
| Halted / alert | `AlertTriangle` |
| Temperature | `Thermometer` |
| Vibration | `Waves` |
| Torque / power | `Zap` |
| Agent action | `Bot` (Person 2) |
| Escalation | `BellRing` (Person 2) |
| Inventory | `Package` (Person 2) |

---

## Shadcn Components Installed

_(2026-04-26)_ — none installed yet via `npx shadcn add`. Dependencies present in `package.json`: `radix-ui`, `class-variance-authority`, `shadcn`. Add components here as they are installed.

---

_Last updated: 2026-04-26 · Person 1_
