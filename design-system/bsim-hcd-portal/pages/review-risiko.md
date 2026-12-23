# Review risiko

Overrides Master only where this queue needs extra rules.

- Row primary action is Tinjau on tahap 7. Lihat hasil and Detail stay secondary. Detail stays last.
- The selected-case card is a summary. Keputusan is saved only from the review dialog.
- Keputusan starts unselected. Catatan revisi is required only after Minta revisi is chosen.
- Empty required fields are reported on submit. Failed submit keeps every entered value and shows a focusable summary.
- Lolos and revisi open `ConfirmDialog` that names the berkas, amount, and outcome. Cancel is focused. Escape closes. Values stay.
- Dirty review dialogs ask before discarding unsaved isian.
- Minta revisi uses danger styling. Lolos stays primary.
- Only the active row locks while a request runs. Other rows stay usable.
- Empty queue without tahap 7 letters offers Muat ulang. Reset appears only after a filter is applied on a non-empty queue.
- Status pairs color with Menunggu, Lolos, or Revisi. SLA keeps a text badge.
