# Design System Master File

Project: BSIM HCD Portal
Stack: React 19, Vite, react-router-dom, lucide-react, plain CSS
Visual identity is locked to `.unslop/DIRECTION.md` and `src/styles/base.css`.
Do not apply generated palettes, Fira fonts, orange CTAs, or hover lift.

## Locked brand
Primary `#006b61`. Hover `#00564e`. Soft `#e6f4f1`. Gold `#f2ae24` only in the MASLAHAT wordmark.
Page `#f8fafc`. Card `#ffffff`. Raised `#f1f5f9`. Hairline `#e2e8f0`. Text `#111827` / `#52606d` / `#64748b`.
Danger `#dc2626`. Warning `#d97706`. Done `#0f766e`.
Type: Plus Jakarta Sans, weights 400 and 500, 600 rare. Scale 12 / 14 / 16 / 20 / 28.
Reuse `.ui-btn-primary`, `.ui-btn-secondary`, `.ui-input`, `.ui-select`, `.ui-table`, `.ui-status`, `Modal`, `UiStateCards`.

## Pattern
App shell: sidebar, filter bar, optional KPI strip, primary table or form, detail.
One page title. One primary action per view. Secondary actions stay outline.
Internal workflow. Scan speed, keyboard, data density. No marketing hero.

## UX and error-prevention contract

### Hierarchy and layout order
1. Page title, then context, then the work surface, then actions.
2. One unambiguous primary action. Destructive actions use danger color and sit apart from primary.
3. Rare options use progressive disclosure. Example: Tahap 1 reject stays collapsed until checked.
4. Group related fields. Keep section headings visible on mobile.
5. Labels wrap. IDs, amounts, and names truncate with a title tooltip. Do not clip the only identifier.
6. Table row actions: primary first, reverse or return second, detail last. Gap at least 8px.
7. Footer links are secondary. They never use the primary button style.

### Human-error prevention
1. Smart defaults stay. Dates default to today. Channel defaults to EMAIL. Empty unit stays unselected.
2. Required fields show `*` and a one-line legend. Helper text sits under complex fields, not only in placeholders.
3. Validate a filled field on blur. Report empty required fields on submit. Do not flag an untouched empty field.
4. After failed submit, keep every entered value. Show a focusable error summary at the top, link each item to its field, and keep inline errors.
5. Amounts accept digits, spaces, and thousand separators. Show the parsed Rupiah value before submit.
6. Phone, email, and letter number get format hints. Letter date cannot be after received date.
7. Disable the triggering control while a request is in flight. Keep other independent rows usable when safe.
8. Keep submit enabled until click. On click, show what to fix. Disable only while the request runs.
9. Guard unsaved form edits on leave, cancel, and modal close. Skip the guard when nothing changed.
10. Confirm irreversible actions in a dialog that names the berkas, amount, and outcome: reject Tahap 1, return to T9, hand off to FSG, mark PAID, commit Baiqcore import, role or account change.
11. Confirm dialogs default focus to Cancel. Backdrop click does not confirm. Escape cancels.
12. Long forms keep the existing local and server draft. Draft save never submits.
13. File drop always has a visible file picker. Reject files over 15 MB with the file name and the limit.
14. Import stays two-step: preview, then commit. Commit stays disabled until preview succeeds.

### Clarity and accessibility
1. Status always pairs color with a text label. Color alone is not enough.
2. Errors stay until fixed. Toasts are for success only, `role="status"`, 3 to 5 seconds, no focus steal.
3. Error copy states cause and recovery. Hide raw API paths from staff.
4. Icon-only buttons have `aria-label`. Decorative icons use `aria-hidden`.
5. Keep the existing 3px teal focus ring. Do not remove it.
6. Touch targets at least 44px on mobile. Desktop chrome may stay 36px. Table actions at least 32px with 8px gap.
7. Modal: focus in on open, trap Tab, Escape closes, return focus to the opener.
8. Empty, loading, and error states use `UiStateCards` with a retry or reset action.
9. Contrast 4.5:1 for text. Respect `prefers-reduced-motion`.
10. Lucide only. No emoji icons.

## Anti-patterns
No generated blue or orange palette. No Fira. No `transition: all`. No hover translate.
No destructive action as a one-click table button. No error-only toast. No submit that also rejects without a confirm.
No placeholder-only labels. No color-only SLA or FSG status.

## Pre-delivery
- [ ] One primary action, destructive actions confirmed and separated
- [ ] Inline errors plus focusable summary, values kept after failure
- [ ] Double-submit lock, unsaved-changes guard, draft preserved
- [ ] Status has text, focus ring visible, targets sized, labels present
- [ ] Brand tokens unchanged

## Available Safety Primitives
`Button` variants `primary` `secondary` `destructive`. `loading` locks double submit and shows a pending label.
`Form` + `FormErrorSummary` keep values, focus the summary, ignore a second submit while `submitting`.
`FormField` wraps a control with label, `*` or `(opsional)`, helper format text, inline error, `aria-invalid`.
`PlaceholderSelect` accepts `id`, `aria-invalid`, `aria-describedby`, `required`. Empty value stays unselected.
`.ui-input` `.ui-select` `.ui-textarea` use the 3px teal focus ring. Invalid state uses danger border plus text.
`ConfirmDialog` names the impact, focuses Cancel, blocks backdrop confirm, confirm label is a verb.
`Modal` traps Tab, Escape closes, restores focus to the opener. Default backdrop close stays for existing callers.
`InlineAlert` and `EmptyStateCard` / `ErrorStateCard` always include recovery guidance and an optional retry.
`StatusBadge` pairs a dot with a text label. `Chip` is text, not color alone.
`IconButton` requires `label` for `aria-label` and `title`. Mobile targets are 44px.
`.ui-table-actions` keeps 8px between row buttons. `.ui-toast` is success-only, `role="status"`.
Reuse these. Do not invent a second confirm, alert, field, or icon-button pattern.
