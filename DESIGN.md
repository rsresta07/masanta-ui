# DESIGN.md — Budget Predictor Design System

Design source of truth for `budget-predictor-next`. Derives color tokens from `src/app/globals.css`. All other principles (layout, typography, spacing, radii, interaction) are project-specific and must be preserved.

---

## 1. DESIGN PHILOSOPHY

**The default is no container.** Content, headings, forms, metrics, and lists sit directly on `bg-background`. A boxed surface (`bg-card`) is only justified when the user interacts with it as a distinct unit.

- **Never nest boxes.** No card inside a card, no bordered panel inside a bordered panel.
- **One container level per screen region.** A region has one box or none.
- **Group with space, not borders.** Use `gap-1`/`gap-2` inside a group and `gap-6`/`gap-8` between groups. A hairline `border-b border-border` is added only when spacing alone is insufficient.
- **Count test:** more than 2–3 bordered or filled rectangles at the same visual level in one viewport fails the layout. Justify every container in one line — which distinct object is it?
- **Hierarchy comes from typography, spacing, and contrast** before borders, shadows, or fills.
- **Metrics:** inline large `tabular-nums` figure + muted caption in a flow or row. No row of identical stat cards.
- **Lists and tables:** whitespace or hairlines between rows. A row becomes a card only when it is rich and interactive (media, actions, status).
- **Settings and forms:** sections separated by spacing. No `Card` per field group.

---

## 2. COLOR SYSTEM

Colors are defined entirely via CSS custom properties in `src/app/globals.css` and consumed in components exclusively through semantic Tailwind utility classes. **Never hardcode hex, rgb, or raw oklch values in components.**

### Semantic Token Usage

| Use case | Tailwind class |
|---|---|
| Page canvas | `bg-background` / `text-foreground` |
| Permitted card surfaces | `bg-card` / `text-card-foreground` |
| Popovers, modals, dropdowns | `bg-popover` / `text-popover-foreground` |
| Primary action | `bg-primary` / `text-primary-foreground` |
| Secondary / subtle fill | `bg-secondary` / `text-secondary-foreground` |
| Disabled, inactive fill | `bg-muted` / `text-muted-foreground` |
| Hover state / chip | `bg-accent` / `text-accent-foreground` |
| Errors, deletions | `bg-destructive` / `text-destructive-foreground` |
| Dividers, input borders | `border-border` / `border-input` |
| Focus rings | `outline-ring` / `ring` |
| Charts | `var(--chart-1)` through `var(--chart-5)` |
| Sidebar | `bg-sidebar`, `text-sidebar-foreground`, etc. |

> **Rule:** Add a color to `globals.css` as a CSS variable first; then reference it via Tailwind token. Never reach past the token layer.

### Permitted `globals.css` Modifications

- Add new semantic tokens in both `:root` and `.dark` blocks.
- Adjust chart tokens to match palette intent.
- Do not add one-off color values that are not reused by at least two components.

---

## 3. TYPOGRAPHY

| Token | Value | Usage |
|---|---|---|
| `--font-sans` | `Inter, sans-serif` | All body, UI text, headings |
| `--font-mono` | `'JetBrains Mono', monospace` | Numbers, amounts, code, timestamps |
| `--font-serif` | `Georgia, serif` | Long-form prose only (rarely used) |
| `--tracking-normal` | `-0.01em` | Applied to `body` globally |

**Scale guidance:**
- Headings: `text-lg font-semibold` (section), `text-base font-medium` (sub-section).
- Body: `text-sm` for most UI content, `text-xs` for labels and captions.
- Monetary amounts: `font-mono tabular-nums font-semibold`.
- Muted / supporting text: `text-muted-foreground text-xs`.

---

## 4. SPACING & LAYOUT

- **Base unit:** `--spacing: 0.25rem` (4px). All spacing is a multiple of this.
- **Preferred gaps:** `gap-2` (8px) inside components, `gap-4` (16px) between component groups, `gap-6`/`gap-8` between page sections.
- **Page padding:** `p-6` on containers, `px-4 md:px-6 lg:px-8` on page-level wrappers.
- **Grid:** 1 column mobile-first, `md:grid-cols-2`, `lg:grid-cols-3` or `lg:grid-cols-4` for stat rows, `lg:grid-cols-2` for chart pairs.
- **Max content width:** `max-w-7xl mx-auto`.

---

## 5. RADII & SHADOWS

| Token | Computed value | Intended use |
|---|---|---|
| `--radius-sm` | `calc(0.5rem - 4px)` = 4px | Tags, badges, chips |
| `--radius-md` | `calc(0.5rem - 2px)` = 6px | Inputs, small buttons |
| `--radius-lg` | `0.5rem` = 8px | Cards, panels (default) |
| `--radius-xl` | `calc(0.5rem + 4px)` = 12px | Modals, large surfaces |

Shadows use the scale `--shadow-2xs` → `--shadow-2xl`:
- Light mode: soft `0px 2px 10px` with low opacity (0.03–0.13).
- Dark mode: deeper `0px 4px 15px` with higher opacity (0.15–0.75).
- Use `shadow-sm` for cards, `shadow-md` for popovers, `shadow-lg` for modals. Avoid shadow on flat content areas.

---

## 6. COMPONENTS & INTERACTION

### Interactive states
- **Hover:** `bg-accent` fill or `opacity-80` on the element. Never a harsh border change alone.
- **Focus:** `outline-ring/50` applied globally via `@layer base`. Do not override with `outline-none` without an accessible replacement.
- **Active / pressed:** `scale-95` or `opacity-70` for touch feedback.
- **Disabled:** `opacity-50 cursor-not-allowed pointer-events-none`.
- **Loading:** Skeleton with `bg-muted animate-pulse` or a spinner inline with the triggering element.

### Buttons
- **Primary:** `bg-primary text-primary-foreground rounded-md` — used for the single most important action per region.
- **Secondary / ghost:** `bg-secondary` or transparent with `hover:bg-accent` — supporting actions.
- **Destructive:** `bg-destructive text-destructive-foreground` — only for irreversible actions, always with confirmation.
- Minimum touch target: `h-9` (36px). Preferred: `h-10` (40px).

### Forms & Inputs
- All inputs: `bg-background border border-input rounded-md px-3 py-2 text-sm`.
- Labels: `text-xs text-muted-foreground mb-1` above the input.
- Error state: `border-destructive` + `text-destructive text-xs mt-1`.
- Group related fields under a heading, separated by spacing — not individual card wrappers.

### Charts (`recharts`)
- Always fill chart container with `<ResponsiveContainer width="100%" height="100%">`.
- Use `var(--chart-1)` through `var(--chart-5)` for series colors. Never hardcode hex in chart props.
- Charts live inside a `bg-card border border-border rounded-lg p-5` container.
- Include `<Tooltip />` and `<Legend />` on all multi-series charts.

---

## 7. DATA DISPLAY (Budget Domain)

| Data | Presentation |
|---|---|
| Monetary amounts | `font-mono tabular-nums` prefixed with `NPR` |
| Bucket percentages | Inline progress bar `h-1.5 rounded-full bg-muted` / `bg-primary` fill |
| Savings progress | Named bar: `name · collected / target (pct%)` |
| Month date range | `D MMM YYYY → D MMM YYYY` (real Nepali month, e.g. `17 Nov 2026 → 15 Dec 2026`) plus `N-day month · M days left` |
| Trend indicator | `TrendingUp` (rose) / `TrendingDown` (primary) / `Minus` (muted) from `lucide-react` |
| Bank balances | Grid of `account / amount` pairs, total shown as a header badge |


---

## Core Design Principles & Rules

1. **Delete filler badges:** Badges denote genuine, actionable state (sync status, import error, expired token). No "New"/"Beta" decoration.
2. **Drop redundant labels:** No "Status: Active" or "Date: Nov 22". Let hierarchy, icons, and context carry the data.
3. **Unitalicize random words:** No decorative italics. Emphasis via `font-medium` / `font-bold` and semantic contrast tokens.
4. **Mono only where needed:** `JetBrains Mono` (`font-mono`) for timestamps, amounts, IDs, and tabular metrics only.
5. **Use a design system:** Semantic tokens from `globals.css`, standard spacing. No one-off hex values.
6. **Show the actual product:** Real monthly budgets, category expenses, bank balances, and predictions. No abstract illustrations.
7. **Enlarge the main feature:** The primary budget/prediction workspace claims the main focus on the dashboard.
8. **Group with spacing:** `gap-1`/`gap-2` within a group, `gap-6`/`gap-8` between groups. Spacing before dividers; dividers before boxes.
9. **Make headlines specific:** "Nepali Monthly Budget Workbook", not "Welcome Back".
10. **Emphasize the CTA:** Exactly one `bg-primary` button per viewport or modal. Others are `outline`, `secondary`, or `ghost`.
11. **Add an accent colour:** Semantic `primary` / `accent` tokens strictly for live signals, active states, and primary navigation.
12. **Keep icons consistent:** `lucide-react`, `size-4` inline, `size-5` primary nav.
13. **Remove embellishments:** No extra gradients, colored underlines, particles, or decorative glows. Typography and spacing carry the interface.
14. **Inner radius = outer − padding:** `r_inner = r_outer - padding`.
15. **Improve text contrast:** Body on `text-foreground`, metadata on `text-muted-foreground`.
16. **Wrap headlines properly:** `text-balance` on headings and card titles.
17. **Align by eye, not pixels:** Optically center icons, status dots, tracked uppercase, chevrons.
18. **Use tabular nums:** `tabular-nums` on counters, timestamps, badge counts, metrics.
19. **Add loading states:** Skeletons for feeds/tables, spinners on buttons, disabled during requests.
20. **Animate useful feedback:** Toasts, drawers, modal fades, hover micro-lift `translateY(-2px)` on interactive items. No idle loops.
21. **No box-box-box UI:** Default to no container. Never nest boxes. One container level per region. Max 2-3 same-level bordered/filled rectangles per viewport. Every container justified as a distinct object.

---

## Do's and Don'ts

### Do

- Anchor colors to CSS variables / OKLCH tokens in `globals.css`.
- Lay out content directly on the canvas (`bg-background`); structure with spacing, headings, and hairline dividers.
- Use `Inter` for text/headings and `JetBrains Mono` for amounts, timestamps, counters, code.
- Use `lucide-react` at `size-4` / `size-5`.
- Style with semantic tokens or `.dark` variants for dark-mode compatibility.
- Use `font-medium` or `font-bold` only (no `font-semibold`).

### Don't

- Do not install or import `@radix-ui/*`.
- Do not add `tailwind.config.js`.
- Do not use raw hex colors in component classes.
- Do not wrap sections, forms, headers, or page regions in cards or bordered boxes.
- Do not nest boxes (card in card, muted block in card, panel in panel).
- Do not render each list row, setting, or stat as its own card by default.
- Do not use `Card` or `bg-muted` blocks to fill space or fake structure.
- Do not use `font-semibold`.

---

## Layout

Use the spacing scale (`--spacing: 0.25rem`), `--radius` (`0.5rem`), and open canvas layout as the baseline. Desktop: collapsible sidebar (64px/240px) + sticky topbar. Mobile: responsive sheet + bottom navigation strip (`h-14` / 56px). Surfaces appear only for permitted distinct objects.

---

## Adaptive Design: Mobile Is a Native App

Adaptive, not merely responsive. Below `lg` (1024px) the product is an installed mobile application (PWA).

### Breakpoints

| Name | Width | Layout |
|---|---|---|
| mobile (base) | < 768px | Native-app layout: bottom nav, compact top bar, full-bleed lists, sheets |
| tablet (`md:`) | 768px–1023px | Mobile structure with more generous gutters and two-column lists where useful |
| desktop (`lg:`) | ≥ 1024px | Sidebar + topbar, dashboard grid, dialogs and popovers |

Write base classes for mobile; add `md:` and `lg:` upward.

### Mobile Component Specs

**Bottom nav**
- `h-14` (56px) + `pb-[env(safe-area-inset-bottom)]`, `bg-background/80 backdrop-blur-md`, `border-t border-border`
- Max 5 items, each at least 44px wide hit area, `size-5` icon with caption label beneath
- Active: `text-primary`; inactive: `text-muted-foreground`; pressed: `active:bg-muted/50`

**Mobile top bar**
- `h-14` + `pt-[env(safe-area-inset-top)]`, `bg-background/80 backdrop-blur-md`, `border-b border-border`
- Left: back button on pushed screens. Center or left: screen title. Right: at most 2 icon actions

**Bottom sheet (replaces dialog and popover on mobile)**
- `bg-popover text-popover-foreground rounded-t-xl`, drag handle (`h-1 w-9 rounded-full bg-muted-foreground/30`), `max-h-[90dvh]`, scrollable body, `pb-[env(safe-area-inset-bottom)]`
- Overlay: `bg-black/30 backdrop-blur-xs`. Enter/exit: slide up/down, 200ms or less
- Contents are unboxed (no cards inside)

**Pushed screen (replaces modal for long flows on mobile)**
- Full-screen, `min-h-dvh`, top bar with back button, sticky bottom action bar for the single primary action

**Sticky action bar**
- Sits above the bottom nav, `px-4 py-3`, safe-area aware, one full-width `bg-primary` button `h-11`

**List rows**
- Full-width, `min-h-14`, `px-4`, hairline `border-b border-border`, `active:bg-muted/50`, no per-row card

### Touch & Type

- Tap targets at least 44x44px (`min-h-11 min-w-11`); controls `h-11` on mobile, `h-8` at `lg:`
- Inputs `text-base` on mobile, `text-sm` at `lg:`
- Page gutter `px-4`; spacing between adjacent tap targets at least 8px
- Minimum text size 11px; body 14px or larger

### Data on Mobile

- Tables: stacked rows or key-value rows. No horizontal scroll
- Dashboard: one column, primary workspace first, quick actions after it or as a floating action button

### Don'ts (Mobile)

- Do not center a max-width card on mobile
- Do not use hover-only menus or tooltips for essential actions
- Do not use `100vh`; use `dvh` / `svh`
- Do not place content under the notch or home indicator; apply safe-area insets
- Do not render modals as centered dialogs on mobile; use sheets or pushed screens
- Do not render the sidebar on mobile or the bottom nav on desktop
- Do not ship a UI change without a mobile layout
