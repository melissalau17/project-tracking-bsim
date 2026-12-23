# Laporan

Overrides Master only where this report needs extra rules.

- Title, server-count context, then the primary Unduh action, then labeled filters, then KPI, rekap, and daftar.
- One primary action: Unduh CSV, XLS, or PDF, matching the selected format.
- Reset filter stays secondary and appears only after a filter is applied.
- Unit, tahap, SLA, tanggal, and format have visible labels. Tanggal is optional and uses the local calendar.
- A future tanggal is reported on the field. Unduh does not open confirm until the date is valid.
- Unduh opens `ConfirmDialog` that names format, unit, tahap, SLA, tanggal, and current row count. Cancel is focused. Escape closes. Values stay.
- Export errors stay in an `InlineAlert`. Recovery keeps the selected filters.
- Empty filtered results offer Reset filter. Empty unfiltered results point back to dashboard or catat surat.
- SLA and overdue counts pair color with a text label. Stage bars have a text count and an accessible name.
- Desktop tables stay. Mobile cards show unit rekap and every listed berkas. Letter links stay at least 44px.
- Mobile targets stay at least 44px.
