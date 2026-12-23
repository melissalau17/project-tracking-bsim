# Reset password

Overrides Master only where this staff recovery form needs extra rules.

- Keep the security illustration. One primary action: Kirim token reset, or Simpan password baru in token mode. Mode toggle and back stay secondary.
- Email, token, and new password have visible labels, `*`, and helper text. Password manager, paste, and autocomplete stay allowed.
- Empty required fields are reported on submit. A filled email, short token, or short password validates on blur. Untouched empty fields stay quiet.
- Failed submit keeps every entered value and shows a focusable summary with links to each field.
- Send and save open `ConfirmDialog` that names the email or the password change. Cancel is focused. Escape closes.
- Dirty back or logo asks before leaving. Tetap di halaman is focused. Skip the guard when nothing changed.
- Submit stays enabled until click, then locks with a pending label while the request runs.
- Auth errors stay in an `InlineAlert` above the fields. Recovery tells the staff member to check the email or request a new token.
- Mobile targets stay at least 44px, including the logo link.
