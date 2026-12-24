# BSI HCD Portal — Visual Parity Master

Source mockups: `UI/Web 01 - Dashboard Penyaluran HCD.png`, `UI/Web 08 - UI States (Empty, Loading, Error) & Modal Aksi.png`.
Stack: React 19, Vite, plain CSS. No Tailwind. This file overrides earlier portal masters for visual parity.

## Color and surface
- Canvas `#F7F9FA`. Surface `#FFFFFF`. Hairline `#E2E8F0`.
- Primary teal `#006B63`. Hover `#00564E`. Soft mint `#E6F4F1`.
- Amber `#D97706` on `#FFFBEB`. Danger `#DC2626` on `#FEF2F2`.
- Text primary `#111827`. Secondary `#52606D`. Muted `#64748B`.
- Gold `#F2AE24` only in the MASLAHAT wordmark. No teal card borders.

## Typography and data
- Family: Plus Jakarta Sans. Weights 400 and 500. 600 rare.
- Page title 28/500. Section title 16/500. KPI number 24/500 tabular.
- Table header 11px uppercase, tracking 0.04em, muted.
- Cell primary 14/500. Cell caption 12/400 muted.
- Document numbers (`HCD/...`), `Rp` amounts, WIB timestamps, and IP addresses use tabular-nums. Mono stack for IDs and IPs.

## Spacing, radius, elevation
- Desktop artboard 1440. Content inset 24-32. 4px grid.
- Sidebar 256px. Topbar 64px. Card padding 16-20.
- Radius: card 12, input/button 8, pill 999.
- Elevation is flat: hairline only. Overlay shadow only on menus and modals.
- Active nav: mint fill, teal label, no gray border.

## Dashboard pattern (Web 01)
- Title, then amber SLA callout, then 4 KPI cards, then one filter bar, then one table card.
- First KPI value is teal. Filter chips are pills. Overdue chip is danger-tinted.
- Urgent row action is filled teal `Buka Detail`. Other rows use outline `Detail`.
- Table IDs sit in mint pills. Unit sits in a pill. SLA always has text.

## UI states and modals (Web 08)
- Empty, loading, and error are framed cards with a full-width recovery action.
- Loading uses teal hairline and a progress bar. File error uses danger hairline and fill button.
- Action modal: eyebrow, summary chip, required correction reason, `Batal (Esc)` then primary save.

## UX and error-prevention
- One primary action per screen. Destructive actions use danger fill or danger outline and sit apart.
- Lock the trigger while a request runs. Keep entered values after failure.
- Audit and correction modals require a reason before save.
- Cancel label is `Batal (Esc)`. Escape cancels. Backdrop does not confirm. Cancel is focused.
- Status always pairs color with text or icon. Color alone is not enough.
- Icon-only controls have `aria-label`. Decorative icons are `aria-hidden`.
- Keep the 3px teal focus ring. Mobile targets 44px.

## Out of scope for token changes
Do not invent a second palette, font, or confirm pattern. Keep official BSI Maslahat logo artwork.

## Available Shared Parity Primitives
- `PageHeader` — `src/components/PageHeader.jsx`
- `KpiCard` — `src/components/KpiCard.jsx`
- `FilterBarCard` — `src/components/FilterBarCard.jsx`
- `DenseDataTable`, `Pagination`, `TableCell` — `src/components/DenseDataTable.jsx`
- `StatusPill` — `src/components/StatusPill.jsx`
- `StatusBadge` — `src/components/StatusBadge.jsx`
- `StageProgress10Bar` — `src/components/StageProgress10Bar.jsx`
- `EmptyStateCard`, `LoadingStateCard`, `ErrorStateCard` — `src/components/UiStateCards.jsx`
- `ActionModal` — `src/components/ActionModal.jsx`
- `ConfirmDialog` — `src/components/ConfirmDialog.jsx`
- `Modal` — `src/components/Modal.jsx`
- `Button` — `src/components/Button.jsx`
- Styles: `src/styles/primitives.css`, `src/styles/ui-states.css`, `src/styles/modal.css`
