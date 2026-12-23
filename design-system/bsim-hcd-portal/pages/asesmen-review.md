# Asesmen review

Overrides Master only where this queue needs extra rules.

- Row primary action is Terima tugas, Input hasil, Review asesmen, or Teruskan ke direksi. Buka kembali stays secondary. Detail stays last.
- Keputusan, skor, and alasan penolakan start unselected. Skor is not prefilled.
- Empty required fields are reported on submit. Failed submit keeps every entered value and shows a focusable summary.
- Terima tugas, kirim hasil, setujui, revisi, tolak, teruskan ke direksi, and buka kembali open `ConfirmDialog` that names the berkas, amount, and outcome. Cancel is focused. Escape closes. Values stay.
- Dirty action dialogs ask before discarding unsaved isian.
- Revisi and tolak use danger styling. Other saves stay primary.
- Only the active row locks while a request runs. Other rows stay usable.
- Empty queue without tahap 4–6 letters offers Muat ulang. Reset appears only after a filter is applied on a non-empty queue.
- Status pairs color with Menunggu, Asesmen, Review, Lolos, or Ditolak. SLA keeps a text badge.
