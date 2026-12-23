# Notifikasi

Overrides Master only where this staff inbox needs extra rules.

- Title, inbox context, unread count, then filters, then the notification list, then the summary panel.
- Tandai semua dibaca stays secondary. Buka detail is the row action. Tandai dibaca stays secondary.
- Filter chips have visible counts and `aria-pressed`. The unread count is one contextual `role="status"` phrase.
- Cards are not click targets. Opening a linked notification uses Buka detail.
- Unread and category status pair color with `StatusBadge` text: Belum dibaca, Sudah dibaca, and the category name.
- Tandai dibaca, Tandai semua dibaca, and Buka detail on an unread item open `ConfirmDialog` that names the notification or the unread count. Cancel is focused. Escape closes.
- Mark-read stays disabled while the request runs. A failed mark keeps the previous read state and shows an `InlineAlert`.
- Empty filtered results offer Tampilkan semua. Empty inbox points back to dashboard.
- Mobile targets stay at least 44px. Filter chips wrap without horizontal overflow.
