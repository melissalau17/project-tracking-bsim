# Profil

Overrides Master only where this staff page needs extra rules.

- Title, leave context, required legend, then identity, then the attendance form.
- One primary action: Simpan status kehadiran. Reset and Ubah kata sandi stay secondary. Logout stays destructive and apart from save.
- Status is required. Cuti requires Cuti sampai. Delegasi is optional and starts at Tanpa delegasi.
- Failed save keeps values, shows a focusable summary, and keeps inline errors. Filling the date clears that summary item.
- Simpan status, Logout, Reset if dirty, and page leave open `ConfirmDialog`. Cancel is focused. Escape closes. Values stay.
- Save confirm names the staff member, leave date or return to aktif, and whether a delegate is set.
- Unsaved attendance edits are guarded on page leave, password change, and dirty reset.
- Saved and draft attendance pair color with `StatusBadge` text.
- Mobile targets stay at least 44px. Identity and the attendance form stack without horizontal overflow.
