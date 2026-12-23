# Disposisi DBG

Overrides Master only where this queue needs extra rules.

- Row primary action is Disposisi unit on tahap 2. Edit data stays secondary. Detail stays last.
- Unit tujuan starts unselected. The first unit is never sent silently.
- Empty required fields are reported on submit. Failed submit keeps every entered value and shows a focusable summary.
- Disposisi and simpan koreksi open `ConfirmDialog` that names the berkas, amount, unit, and outcome. Cancel is focused. Escape closes. Values stay.
- Dirty dispatch and edit dialogs ask before discarding unsaved isian.
- Only the active row locks while a request runs. Other rows stay usable.
- Empty queue without tahap 2 letters offers Muat ulang. Reset appears only after a filter is applied on a non-empty queue.
- Status pairs color with Draft, Menunggu disposisi, Sudah didisposisi, or Ditolak. SLA keeps a text badge.
