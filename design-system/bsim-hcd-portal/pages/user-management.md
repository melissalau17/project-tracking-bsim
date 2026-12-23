# User management

Overrides Master only where this directory needs extra rules.

- Primary action is Tambah user. Simpan SLA, Simpan batas PIC, and Tambah tanggal stay secondary.
- Create and edit start with peran and unit unselected. DBG, Asmen, and PIC require a CAG or CRG unit. Other roles stay Lintas unit.
- Empty required fields are reported on submit. Filled email validates on blur. Failed submit keeps every entered value and shows a focusable summary.
- Create, role change, leave toggle, and holiday delete open `ConfirmDialog` that names the account or date and the outcome. Cancel is focused. Escape closes. Values stay.
- Dirty create, edit, and holiday dialogs ask before discarding unsaved isian.
- Leave and holiday Hapus use danger styling and sit apart from the primary save action.
- SLA target and warning accept 1 to 365. Invalid values stay marked until corrected. Simpan SLA does not write while a field is invalid.
- Directory load uses `LoadingStateCard`. Load failure uses `ErrorStateCard` with Muat ulang. Search with no match uses `EmptyStateCard` with Reset pencarian.
- Status pairs color with Aktif, Cuti, or Nonaktif. Names and emails truncate with a title tooltip.
