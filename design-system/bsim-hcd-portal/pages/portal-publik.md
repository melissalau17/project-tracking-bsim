# Portal publik

Overrides Master only where this public tracking page needs extra rules.

- Title, lookup context, required legend, then the two lookup fields, then Cek status.
- Before a record loads, Cek status is the primary action. After a record loads, Unggah berkas pencairan is primary and Cek status stays secondary.
- Nomor pendaftaran and email or telepon have visible labels, `*`, and format helpers. Empty fields are reported on submit. A filled invalid value validates on blur.
- Failed lookup keeps every entered value and shows a focusable summary with links to each field. Lookup errors stay in an `InlineAlert`.
- Empty lookup uses `EmptyStateCard`. Tracking-link failure uses `ErrorStateCard` with retry. Lookup in flight uses `LoadingStateCard`.
- Upload and WBS stay enabled until click. Empty or invalid submit shows a summary. A valid submit opens `ConfirmDialog` that names the file or the report category. Cancel is focused. Escape closes.
- Closing a dirty upload or WBS dialog asks before discarding. Page leave is guarded while a file or report draft remains.
- File drop keeps a visible file picker. Files over 15 MB or outside PDF/JPG/PNG are rejected with the file name and the limit.
- Public steps pair color with Selesai, Berjalan, or Menunggu. The headline status uses `StatusBadge` text.
- Mobile targets stay at least 44px. Lookup fields stack without horizontal overflow.
