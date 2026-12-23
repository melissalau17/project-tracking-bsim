# Direksi berkas

Overrides Master only where this queue needs extra rules.

- Row primary action is Putuskan on tahap 8 or Kirim ke tahap 10 on tahap 9. Detail or Riwayat stays secondary and last.
- Keputusan direksi starts unselected. Nominal appears only for Setujui. Alasan penolakan appears only for Tolak.
- Nominal accepts digits, spaces, and thousand separators. The parsed Rupiah value is shown before confirm.
- Empty required fields are reported on submit. Filled nominal and reject note validate on blur. Failed submit keeps every entered value and shows a focusable summary.
- Setujui, tunda, kembalikan, tolak, and kirim ke tahap 10 open `ConfirmDialog` that names the berkas, amount, and outcome. Cancel is focused. Escape closes. Values stay.
- Dirty decision dialogs ask before discarding unsaved isian.
- Tolak and kembalikan use danger styling. Other decisions stay primary.
- Only the active row locks while a request runs. Other rows stay usable.
- Empty queue without tahap 8 or 9 letters offers Muat ulang. Reset appears only after a filter is applied on a non-empty queue.
- Status pairs color with Tahap or Ditolak. SLA keeps a text badge.
