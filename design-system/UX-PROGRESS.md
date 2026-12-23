# UX progress

Read `design-system/bsim-hcd-portal/MASTER.md` and `.unslop/DIRECTION.md` before each session.
Mark a line `[x]` only after the flow is verified in the browser.
Do not change locked brand colors.

## Batch A: Shared Interaction and Safety Primitives

- [x] Form — error summary, keep values, submit lock — `src/components/Form.jsx`, `src/styles/base.css`
- [x] Input — label, helper, blur validation, `aria-invalid` — `src/components/FormField.jsx`, `.ui-input`, `.ui-textarea`
- [x] Select — empty prompt, required, disabled load — `.ui-select`, `src/components/PlaceholderSelect.jsx`
- [x] Button — one primary, danger separated, pending label — `src/components/Button.jsx`, `.ui-btn-primary`, `.ui-btn-secondary`, `.ui-btn-danger`
- [x] ConfirmDialog — irreversible actions, Cancel focused — `src/components/ConfirmDialog.jsx`, `src/components/Modal.jsx`, `src/styles/modal.css`
- [x] Toast/Alert — success toast, persistent error — `src/components/InlineAlert.jsx`, `src/styles/ui-states.css`
- [x] Table — action order, status text, row independence — `.ui-table`, `.ui-table-actions`, `src/components/StatusBadge.jsx`
- [x] EmptyState — retry and reset — `src/components/EmptyState.jsx`, `src/components/UiStateCards.jsx`

## Batch B: Screens sorted by human-error risk

- [x] [HIGH] Review FSG — `src/pages/ReviewFsgPage.jsx`, `src/styles/review-fsg.css` — ConfirmDialog on handoff/T9/PAID/import; live queue had no T10 rows.
- [x] [HIGH] Catat surat — `src/pages/CatatSuratPage.jsx`, `src/styles/catat.css` — ConfirmDialog on send/reject; leave guard; send/reject not confirmed live.
- [x] [HIGH] User management — `src/pages/UserManagementPage.jsx`, `src/styles/users.css` — ConfirmDialog on create/edit/leave/holiday delete; leave guard; create/leave/SLA not confirmed live.
- [x] [HIGH] Direksi berkas — `src/pages/DireksiBerkasPage.jsx`, `src/styles/ops-pages.css`, `src/styles/direksi-berkas.css` — ConfirmDialog on board decide and T10 send; leave guard; live queue had no T8/T9 rows.
- [x] [HIGH] Review risiko — `src/pages/ReviewRisikoPage.jsx`, `src/styles/ops-pages.css`, `src/styles/review-risiko.css` — ConfirmDialog on lolos/revisi; leave guard; live queue had no T7 rows.
- [x] [HIGH] Asesmen review — `src/pages/AsesmenReviewPage.jsx`, `src/styles/ops-pages.css`, `src/styles/asesmen-review.css` — ConfirmDialog on terima/skor/review/forward/reopen; leave guard; live queue had no T4–T6 rows.
- [x] [HIGH] Submission detail — `src/pages/SubmissionDetailPage.jsx`, `src/styles/detail.css` — ConfirmDialog on receive/reject/edit/override/delete; leave guard; live Tahap 1 letter stayed ACTIVE after cancel.
- [x] [HIGH] Disposisi DBG — `src/pages/DisposisiDbgPage.jsx`, `src/styles/ops-pages.css`, `src/styles/disposisi-dbg.css` — ConfirmDialog on dispatch and edit; unit starts unselected; live queue had no T2 rows.
- [x] [HIGH] Unit CAG CRG — `src/pages/UnitCagCrgPage.jsx`, `src/styles/unit-cag-crg.css` — ConfirmDialog on assign; PIC starts unselected; live queue had no T3/T4 rows.
- [x] [MED] Dashboard — `src/pages/DashboardPage.jsx`, `src/styles/dashboard.css` — ConfirmDialog on export; unit starts unselected; live list showed 3 letters; export not confirmed live.
- [x] [MED] Tugas arsip — `src/pages/TugasArsipPage.jsx`, `src/styles/tugas.css` — ConfirmDialog on receive/reject; leave guard; live Tahap 1 letters stayed ACTIVE after cancel.
- [x] [MED] Login — `src/pages/LoginPage.jsx`, `src/styles/login.css` — Empty submit shows summary; live Super Admin session stayed signed in; login not submitted.
- [x] [MED] Reset password — `src/pages/ResetPasswordPage.jsx`, `src/styles/reset-password.css` — ConfirmDialog on send/save; leave guard; token not sent live; Super Admin session stayed signed in.
- [x] [MED] Signed out — `src/pages/SignedOutPage.jsx` — Empty submit shows summary; live Super Admin session stayed signed in; masuk kembali not submitted.
- [x] [MED] Laporan — `src/pages/LaporanPage.jsx`, `src/styles/laporan.css` — ConfirmDialog on export; future date blocked; live list showed 3 letters; export not confirmed live.
- [x] [MED] SLA email — `src/pages/SlaEmailPage.jsx`, `src/styles/sla-email.css` — ConfirmDialog on SLA/settings/holiday/template/test send; leave guard; live 10 stages stayed 1/1 after cancel.
- [x] [MED] Profil — `src/pages/ProfilPage.jsx`, `src/styles/profil.css` — ConfirmDialog on leave save/logout/reset; leave guard; live Super Admin stayed Aktif after cancel.
- [x] [MED] Portal publik — `src/pages/PortalPublikPage.jsx`, `src/styles/portal-publik.css` — ConfirmDialog on upload/WBS; leave guard; live HCD/2026/0001 stayed unuploaded after cancel.
- [x] [LOW] Notifikasi — `src/pages/NotifikasiPage.jsx`, `src/styles/notifikasi.css` — ConfirmDialog on mark-read; live inbox had 2 read notifications and 0 unread; mark-read not confirmed live.
- [ ] [LOW] Audit log — `src/pages/AuditLogPage.jsx`, `src/styles/audit-log.css`
- [ ] [LOW] Notification delivery — `src/pages/NotificationDeliveryPage.jsx`
- [ ] [LOW] Error pages — `src/pages/ErrorPagesPage.jsx`, `src/styles/error-pages.css`
