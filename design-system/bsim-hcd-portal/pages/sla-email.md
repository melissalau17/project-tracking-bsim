# SLA email

Overrides Master only where this admin page needs extra rules.

- Title, SLA context, required legend, then Simpan SLA, then the 10-stage table or mobile cards, then holidays, settings, and templates.
- One primary action on the SLA block: Simpan SLA. Settings save, holiday Tambah, and row Uji kirim stay secondary. Template save stays primary in the template editor.
- Target and warning are required integers 1 to 365. Warning cannot exceed target. PIC warning cannot exceed PIC max. Session is 1 to 24 hours.
- Failed SLA, settings, holiday, or template submit keeps values, shows a focusable summary, and keeps inline errors. Fixing a field clears that summary item.
- Simpan SLA, Simpan pengaturan, Tambah hari libur, Hapus hari libur, Simpan template, and Kirim uji open `ConfirmDialog`. Cancel is focused. Escape closes. Values stay.
- Test send names the event and the signed-in Super Admin email, and uses the saved server template.
- Unsaved SLA, settings, holiday, or template edits are guarded on page leave, holiday close, and template event switch.
- Template Aktif or Nonaktif uses `StatusBadge` with a text label.
- Desktop SLA and template tables stay. Mobile cards show every stage and event. Targets stay at least 44px.
