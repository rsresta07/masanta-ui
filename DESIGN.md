# DESIGN.md — Masanta Design System

Design source of truth for `masanta-ui`. Derives color tokens from `src/app/globals.css`. All other principles (layout, typography, spacing, radii, interaction) are project-specific and must be preserved.

---

## 1. DESIGN PHILOSOPHY

The look follows Cashew: a softly tinted page, rounded white (or dark grey) cards, round emoji icons for categories, pill buttons. The prediction is the main thing on every screen size.

- **One card per topic.** Things that belong together sit in one `Card` (`src/components/Card.tsx`) on the tinted `bg-background`. A page is a column of cards with `gap-4` / `space-y-4` between them.
- **Never nest cards.** Inside a card, group with space, then a hairline. One `bg-muted` or `bg-secondary` highlight per card is allowed for its key message.
- **No borders or shadows on cards.** The tint separates them.
- **The prediction is biggest.** Home answers in this order: what this month will cost, what next month will cost, what is safe to spend today, where it will go.
- **Plain words.** "You'll likely spend", "Left when the month ends", "Needs / Wants / Savings". No jargon, no internal bucket names.
- **Lists:** rows inside one card, each with its `CategoryIcon`. A row is never its own card.
- **Settings and forms:** one card per section.

---

### Name and logo

The product is **Masanta** (मसान्त), "the end of the month". It is always written "Masanta". Where a stranger meets it for the first time, such as a store, add what it does: "Masanta: Budget Predictor".

The logo is an M whose last stroke stops at a marigold: the last day of the month, and the full stop.

| Part | Color |
|---|---|
| Background | `#14532f` |
| M | `#f4faf5` |
| Marigold, 1st and 3rd ring | `#ee8420` (`--logo-petal`) |
| Marigold, 2nd ring and heart | `#f7b538` (`--logo-petal-light`) |

- The source is `public/icons/logo.svg`, the same file as `assets/icon.svg` in `masanta-app`. The PNGs and `favicon.ico` are made from it: change all of them together, in both projects, and raise `CACHE` in `public/sw.js`.
- Inside the app use `components/Logo.tsx`: the M takes the text color, the flower keeps its own colors. Where only one color is allowed (Android themed icon, notification badge), every second ring is cut out.
- The two marigold colors belong to the logo only. Never use them for a button, a state or a chart.
- The browser tab icon (`favicon.ico`, and `assets/images/favicon.png` in `masanta-app`) is the marigold alone on a transparent background: an M is unreadable that small. Everywhere else, never draw the M without its flower, tilt it, or put it on a photo.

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
| Lent or borrowed money still open; grey once settled | `text-loan` |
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
| `--font-sans` | `Inter`, then the device's own font | Everything |
| `--font-mono` | same family | Amounts; the class adds tabular figures |

**Scale guidance:**
- Headings: `text-lg font-bold` (page), `text-base font-bold` (card).
- The predicted amount: `text-4xl lg:text-5xl font-bold tracking-tight`.
- Body: `text-sm` for most UI content, `text-xs` for labels and captions.
- Monetary amounts: `font-mono tabular-nums font-bold`.
- Muted / supporting text: `text-muted-foreground text-xs`.

---

## 4. SPACING & LAYOUT

- **Base unit:** `--spacing: 0.25rem` (4px). All spacing is a multiple of this.
- **Preferred gaps:** `gap-2` (8px) inside components, `gap-4` (16px) between component groups, `gap-4` between cards.
- **Padding:** `p-5` inside a card, `px-4 md:px-6 lg:px-8` on the page (done by `AppShell`).
- **Grid:** 1 column mobile-first, `md:grid-cols-2`, `lg:grid-cols-3` or `lg:grid-cols-4` for stat rows, `lg:grid-cols-2` for chart pairs.
- **Max content width:** `max-w-7xl mx-auto`.

---

## 5. RADII & SHADOWS

`--radius` is `0.875rem` (14px).

| Class | Value | Use |
|---|---|---|
| `rounded-sm` | 10px | Small marks |
| `rounded-md` | 12px | Inputs, selects, icon buttons |
| `rounded-2xl` | 26px | Cards |
| `rounded-t-3xl` | 32px | Sheets |
| `rounded-full` | pill | Buttons, tabs, chips, category icons, bars |

Shadows use the scale `--shadow-2xs` → `--shadow-2xl`:
- Light mode: soft `0px 2px 10px` with low opacity (0.03–0.13).
- Dark mode: deeper `0px 4px 15px` with higher opacity (0.15–0.75).
- No shadow on cards. `shadow-md` for popovers, `shadow-lg` for the + button and sheets.

Scrollbars are thin and in the primary green (`globals.css`). Below `lg` they are hidden.

---

## 6. COMPONENTS & INTERACTION

### Interactive states
- **Hover:** `bg-accent` fill or `opacity-80` on the element. Never a harsh border change alone.
- **Focus:** `outline-ring/50` applied globally via `@layer base`. Do not override with `outline-none` without an accessible replacement.
- **Active / pressed:** `scale-95` or `opacity-70` for touch feedback.
- **Disabled:** `opacity-50 cursor-not-allowed pointer-events-none`.
- **Loading:** Skeleton with `bg-muted animate-pulse` or a spinner inline with the triggering element.

### Buttons
- **Primary:** `bg-primary text-primary-foreground rounded-full` — used for the single most important action per region.
- **Secondary / ghost:** `bg-secondary` or transparent with `hover:bg-accent` — supporting actions.
- **Destructive:** `bg-destructive text-destructive-foreground` — only for irreversible actions, always confirmed with `askConfirm`.
- Minimum touch target: `h-9` (36px). Preferred: `h-10` (40px).

### Forms & Inputs
- All inputs: `bg-background border border-input rounded-md px-3 py-2 text-sm`.
- Labels: `text-xs text-muted-foreground mb-1` above the input.
- Error state: `border-destructive` + `text-destructive text-xs mt-1`.
- Group related fields under a heading, separated by spacing.
- Pick one of several: `ChipRow`, small chips in one row to scroll, with the chosen one kept in sight. An account or goal has its amount on a second line. Not a dropdown. Categories (`CategoryPicker`) also have a field that opens a sheet with all of them as small tiles, a search, and *New*.
- Sections that fold: `Fold` inside `Folds` (`components/Fold.tsx`). The figure stands on the right, so a closed section still says its answer; the one people came for starts open. Each folds by itself. Do not build another accordion.
- A long form keeps Cancel and Save in a bar that stays in sight, above the tab bar on phones.
- A form with many lines shows them to read; a click opens one in a `Sheet` to change or remove (`MonthEditor`). Never a page full of fields.
- The entry form has no boxes: inside `plain-fields` each field marked `field-box` is only a line under its value, green while in use (`globals.css`). For a long form in a sheet; other forms keep the box.
- Titles: `TitleField`, with titles used before in a list under it while typing.
- Dates: `DateField`, a calendar of the budget's months that opens in the form under its field, on a row of its own.

### Category icons
- `CategoryIcon`: the category's emoji on a soft circle in its own color. These colors are user data and are the only ones allowed outside the tokens.

### Hidden amounts
- Hidden amounts read `XXXX`, everywhere, charts included. Never blur.
- The eye button sits beside the big predicted amount at every width. On phones other pages have it in the top bar.

### Adding on a laptop
- The add panel opens in the corner just above the + button and fits without a scrollbar.

### Charts (`recharts`)
- Always fill chart container with `<ResponsiveContainer width="100%" height="100%">`.
- Use `var(--chart-1)` through `var(--chart-5)` for series colors. Never hardcode hex in chart props.
- A chart sits in a `Card` with a title, a one-line note and a "See the numbers" table.
- Include `<Tooltip />` and `<Legend />` on all multi-series charts.

---

## 7. DATA DISPLAY (Budget Domain)

| Data | Presentation |
|---|---|
| Monetary amounts | `font-mono tabular-nums` prefixed with `NPR` |
| Bucket percentages | Inline progress bar `h-1.5 rounded-full bg-muted` / `bg-primary` fill |
| Savings progress | Named bar: `name · collected / target (pct%)` |
| Month date range | `D MMM YYYY → D MMM YYYY` (real calendar month, Nepali or English, e.g. `17 Nov 2026 → 15 Dec 2026`) plus `N-day month · M days left` |
| Trend indicator | `TrendingUp` (rose) / `TrendingDown` (primary) / `Minus` (muted) from `lucide-react` |
| Prediction | Big amount, then a bar with the low to high range, the likely mark, what is spent and the budget line |
| Account balances | The total first in the primary color, then a tile for every account, empty ones too. On phones the tiles are one row to swipe, without a scrollbar |
| Safe to spend a day | `DailySpend`: two figures side by side, from the accounts and from the budget, each with what is left |


---

## Core Design Principles & Rules

1. **Delete filler badges:** Badges denote genuine, actionable state (sync status, import error, expired token). No "New"/"Beta" decoration.
2. **Drop redundant labels:** No "Status: Active" or "Date: Nov 22". Let hierarchy, icons, and context carry the data.
3. **Unitalicize random words:** No decorative italics. Emphasis via `font-medium` / `font-bold` and semantic contrast tokens.
4. **Tabular figures for amounts:** `font-mono` for amounts, dates in tables and metrics only.
5. **Use a design system:** Semantic tokens from `globals.css`, standard spacing. No one-off hex values.
6. **Show the actual product:** Real monthly budgets, category expenses, bank balances, and predictions. No abstract illustrations.
7. **Enlarge the main feature:** The primary budget/prediction workspace claims the main focus on the dashboard.
8. **Group with spacing:** `gap-1`/`gap-2` within a group, `gap-4` between cards. Spacing before dividers.
9. **Make headlines specific:** "What this month will cost", not "Welcome Back".
10. **Emphasize the CTA:** At most one `bg-primary` button per viewport or modal. Others are `outline`, `secondary`, or `ghost`.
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
21. **One card level:** a card per topic, never a card in a card, never a card per list row.

---

## Do's and Don'ts

### Do

- Anchor colors to CSS variables / OKLCH tokens in `globals.css`.
- Put each topic in one `Card`; structure inside it with spacing, headings and hairlines.
- Use `lucide-react` at `size-4` / `size-5`.
- Style with semantic tokens or `.dark` variants for dark-mode compatibility.
- Use `font-medium` or `font-bold` only (no `font-semibold`).

### Don't

- Do not install or import `@radix-ui/*`.
- Do not add `tailwind.config.js`.
- Do not use raw hex colors in component classes.
- Do not add borders or shadows to cards.
- Do not nest cards.
- Do not render each list row or setting as its own card.
- Do not use `font-semibold`.

---

## Layout

Desktop: collapsible sidebar (64px/240px) + sticky topbar, + button in the bottom right corner. Mobile: top bar, bottom navigation with + in the middle, sheets. Theme and sign out are in Settings only.

---

## Adaptive Design: Mobile Is a Native App

Adaptive, not merely responsive. Below `lg` (1024px) the product is an installed mobile application (PWA). Binding for every screen, new or changed.

1. **The prediction comes first.** On Home it is on the first screen without scrolling, as two tiles: this month and next month.
2. **Everything that opens comes from below** as a `Sheet`: add, edit, filters, confirmations. No centered dialog, no dropdown panel. More is the exception: it is a page, because the list was too cramped in a sheet.
3. **Back closes.** The phone's Back button or gesture closes the top sheet first and only then leaves the page. No extra history steps are left behind.
4. **Swipe down closes** a sheet, as do a tap outside and the X.
5. **No browser furniture:** no `confirm` or `alert`, no visible scrollbars, no blue tap flash, no text selection on buttons and bars, no zoom on focusing a field (16px inputs), no rubber-band past the page.
6. **The main button stays in reach:** pinned at the bottom of the sheet, full width, above the keyboard and home indicator.
7. **Pressing answers at once** (`active:scale-95` or a tint). Pages and sheets move in under 250 ms, and not at all with `prefers-reduced-motion`.
8. **Nothing scrolls sideways** except `Tabs`, the accounts on Home and a `ChipRow` in a form. Tiles wrap into two columns at 320px and up.
9. **Check at 320, 390 and 768px, light and dark,** before calling a screen done.

### Breakpoints

| Name | Width | Layout |
|---|---|---|
| mobile (base) | < 768px | Native-app layout: bottom nav, compact top bar, full-bleed lists, sheets |
| tablet (`md:`) | 768px–1023px | Mobile structure with more generous gutters and two-column lists where useful |
| desktop (`lg:`) | ≥ 1024px | Sidebar + topbar, dashboard grid, dialogs and popovers |

Write base classes for mobile; add `md:` and `lg:` upward.

### Mobile Component Specs

**Bottom nav**
- `h-16` + `pb-[env(safe-area-inset-bottom)]`: Home, Transactions, + (raised circle), Budget, More
- 5 items, each at least 44px wide hit area, `size-5` icon with caption label beneath. More is a page with everything else in three cards: roomy rows (`min-h-17`) with icon, name and description
- Active: `text-primary`; inactive: `text-muted-foreground`; pressed: `active:bg-muted/50`

**Mobile top bar**
- `h-14` + `pt-[env(safe-area-inset-top)]`, `bg-background/85 backdrop-blur-md`, no border
- Left: back button on pushed screens. Center or left: screen title. Right: at most 2 icon actions

**Bottom sheet (replaces dialog and popover on mobile)**
- `bg-popover text-popover-foreground rounded-t-3xl`, drag handle (`h-1 w-9 rounded-full bg-muted-foreground/30`), `max-h-[94dvh]`, scrollable body, `pb-[env(safe-area-inset-bottom)]`
- Overlay: `bg-black/30 backdrop-blur-xs`. Enter/exit: slide up/down, 200ms or less
- Contents are unboxed (no cards inside)

**Pushed screen (replaces modal for long flows on mobile)**
- Full-screen, `min-h-dvh`, top bar with back button, sticky bottom action bar for the single primary action

**Sticky action bar**
- Sits above the bottom nav, `px-4 py-3`, safe-area aware, one full-width `bg-primary` button `h-11`

**List rows**
- Inside one card, `min-h-14`, `active:bg-muted/50`, no per-row card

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
