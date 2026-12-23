# Dashboard

Overrides Master only where this overview needs extra rules.

- Title, SLA context, KPI figures, then filters, then the table or cards.
- Export stays secondary. Row action is Detail.
- Unit and tahap filters have visible labels. SLA keeps a text badge.
- Export unit starts unselected. Empty unit is reported on submit.
- Unduh laporan opens `ConfirmDialog` that names format, unit, tahap, SLA, and tanggal mulai. Cancel is focused. Escape closes. Values stay.
- A dirty export dialog asks before discarding unsaved filter isian.
- Tanggal mulai defaults to 1 January of the local year, not a UTC-shifted date.
- Loading and error replace the table. Empty list without data offers Muat ulang. Reset appears only after a filter is applied on a non-empty list.
- Mobile cards show every row on the current page. Pagination stays available on mobile.
