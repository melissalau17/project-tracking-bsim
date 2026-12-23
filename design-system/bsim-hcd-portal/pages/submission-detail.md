# Submission detail

Overrides Master only where this record needs extra rules.

- Header primary is Tindakan Tahap N. Edit stays secondary. Tolak and Hapus stay danger outline and last.
- Stage, reject, reopen, edit, override, and delete forms keep submit enabled until click. Empty required fields are reported on submit with a focusable summary and inline errors inside the open dialog.
- Reject reason starts unselected. Stage 6 and 8 reject require a chosen reason code; the first code is never sent silently.
- Terima, reject, reopen, edit, override, delete, draft submit, VERIFY_DOCS, and MARK_DISBURSED open `ConfirmDialog` that names the berkas, amount, and outcome. Cancel is focused. Escape closes. Values stay.
- Dirty reject, reopen, edit, override, and delete dialogs ask before discarding unsaved isian.
- Amounts show the parsed Rupiah value before confirm. Upload over 15 MB names the file and the limit.
- Loading, not-found, and empty notes or documents use `UiStateCards`. Errors stay as `InlineAlert`. Success uses toast only.
- Status pairs color with a text label. Mobile header actions and the Kembali link keep a 44px target.
