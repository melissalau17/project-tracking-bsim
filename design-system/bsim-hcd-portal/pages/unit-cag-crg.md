# Unit CAG CRG

Overrides Master only where this queue needs extra rules.

- Header primary filters to Terima unit. It does not open the first waiting letter.
- Row primary action is Tunjuk PIC on tahap 3, or Buka asesmen on tahap 4. Detail stays last.
- PIC starts unselected. The first available PIC is never assigned silently.
- Empty required PIC is reported on submit. Failed submit keeps the choice and shows a focusable summary.
- Tunjuk PIC opens `ConfirmDialog` that names the berkas, amount, PIC, and Tahap 4 outcome. Cancel is focused. Escape closes. Values stay.
- A dirty assign dialog asks before discarding the selected PIC.
- Unavailable or on-leave PIC choices stay disabled.
- Only the active row locks while a request runs. Other rows stay usable.
- Empty queue without tahap 3–4 letters offers Muat ulang. Reset appears only after a filter is applied on a non-empty queue.
- Status pairs color with Terima unit or PIC ditunjuk. SLA keeps a text badge.
