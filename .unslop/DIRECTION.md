# Unslop direction

Product. Internal BSI Maslahat portal for staff who track HCD aid from the incoming letter to FSG disbursement.
Character. Exact, operational, calm.
World. A zakat office desk: numbered letters, unit stamps, SLA clocks, a 10-stage berkas.
Moments. The 10-stage bar on a berkas. The login photo of staff reviewing HCD files.
Signature. The 10-segment stage bar. Teal for done. Amber or red only on the current stage when SLA slips.

Keep. Teal #006b61 as the one accent. Gold #f2ae24 only in the MASLAHAT wordmark. Plus Jakarta Sans. Lucide. The login photo. Do not redraw the wordmark.

## Tokens
Neutrals. Page #f8fafc. Card #ffffff. Raised #f1f5f9. Hairline #e2e8f0. Text #111827 / #52606d / #64748b.
Accent. #006b61 for the primary action, current nav, and one key figure. Hover #00564e. Soft fill #e6f4f1.
Semantic. Overdue #dc2626. Warning #d97706. Done #0f766e. Use them on status text and the stage bar, not on card borders.
Type. Plus Jakarta Sans. Weights 400 and 500. 600 only for rare emphasis. No 700 or 800 in UI. Wordmark may stay 600.
Scale. 12 meta, 14 body, 16 section, 20 card figure, 28 page title. Line height 16 / 20 / 22 / 1.15.
Spacing. 4px grid: 4 8 12 16 20 24 32 40 48. Page pad 24 to 32. Card pad 20 to 24. Nav row 32 to 36.
Icons. Lucide 16px, stroke 1.5, muted or secondary color. Gap 8 to label. No emoji.
Radius. Control 8. Card 12. Panel 14. Nested inner = outer minus pad, never below 4.
Hierarchy. One page title. One primary action. KPI row is numbers. The table or the 10-stage bar is the lead block.

## Shared UI
Sidebar 240 to 280. Section labels sentence case, 12px, muted. Active row is a surface step plus hairline.
Buttons. Primary teal fill, white text. Secondary white fill, hairline. Height 36 in chrome, 44 on login.
Inputs. Height 36 to 40. Radius 8. Focus ring from base.css stays.
Tables. Sentence case headers. Tabular figures. Row hover is a surface step. Overdue is text color, not a full red row wash.
Status. Quiet text or a small dot. Counts are mono muted text, not glowing pills.
Login. Keep the photo split. Form header left aligned. One primary and one SSO secondary.

## Hard rules
No hue gradients, gradient avatars, gradient text, glows, or colored shadows.
No uppercase tracked labels. No weight 700 to 900. No italic.
No teal borders on cards. Hairlines only.
No CAG sky or CRG amber badges. Unit is text.
No mint access line. No gold outside the wordmark.
No equal KPI cards with decoration. Label, figure, comparison.
No looping motion. No transition-all. No hover scale on cards.
Do not rename the product. Do not invent features or data.
Credit: unslop by Damir Sokolovsky, CC BY 4.0.

## Available Shared Primitives
Reuse these. Do not invent a second button, card, input, badge, table, or modal style.
Tokens live in `src/styles/base.css`: page, card, raised, hairline, three text roles, teal accent, 4px space, radius 8/12/14.
`.ui-btn-primary` teal fill. `.ui-btn-secondary` white fill and hairline. Height 36. Radius 8.
`.ui-card` white fill, hairline, radius 12, pad 20.
`.ui-input`, `.ui-select`, `.ui-textarea`, and `PlaceholderSelect` height 36 to 40, radius 8.
`.ui-status` plus `.ui-status-dot`. Counts use `.ui-count` mono muted text.
`.ui-table` sentence case headers, tabular figures, row hover as a surface step.
`Modal` uses `.modal-card`, `.modal-field`, `.modal-btn-primary`, `.modal-btn-secondary`.
Empty, loading, and error cards come from `UiStateCards` and `.ui-state-card`.
Shell pieces are `AppShell`, `Sidebar`, `MobileBottomNav`, and `BrandLogo`. Sidebar width is 256.
