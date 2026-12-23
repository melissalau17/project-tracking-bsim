# Catat surat

Overrides Master only where this intake form needs extra rules.

- Primary action is Simpan dan kirim ke Tim DBG. After Tahap 1 reject is checked, the primary control becomes Tolak dan arsipkan with danger styling.
- Simpan draft stays secondary. Batal dan kembali ke beranda is a text link, not a primary button.
- Reject reason and notes stay collapsed until the Tahap 1 reject checkbox is checked.
- Send and reject open `ConfirmDialog` that names the applicant, amount, and outcome. Cancel is focused. Escape closes. Values stay.
- Empty required fields are reported on submit. Filled email, phone, amount, and dates validate on blur. Letter date cannot be after received date.
- Amounts accept digits, spaces, and thousand separators. The parsed Rupiah value is shown before submit.
- Failed submit keeps every entered value and shows a focusable summary with links to each field.
- Dirty leave, cancel, and in-app links open a leave dialog. Browser draft text is kept. Unuploaded files are discarded.
- File drop always has a visible picker. Files over 15 MB or the wrong type are rejected with the file name and the limit.
- Unit load failure shows `InlineAlert` with Muat ulang. Submit stays locked while a request runs.
