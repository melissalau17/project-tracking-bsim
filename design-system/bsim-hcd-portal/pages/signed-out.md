# Signed out

Overrides Master only where this re-entry form needs extra rules.

- Keep the photo split. Form header stays left aligned. One primary action: Masuk kembali.
- Email and password have visible labels, `*`, and helper text. Password manager, paste, and autocomplete stay allowed.
- Empty required fields are reported on submit. A filled email or short password validates on blur. Untouched empty fields stay quiet.
- Failed submit keeps every entered value and shows a focusable summary with links to each field.
- Masuk kembali stays enabled until click, then locks with a pending label while the request runs.
- Auth errors stay in an `InlineAlert` above the fields. Recovery tells the staff member to check email and password.
- Lupa password stays a text link. It is not a primary button.
- Password visibility toggle has an accessible name and pressed state.
- Mobile targets stay at least 44px.
