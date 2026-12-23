# Unslop progress

Read `.unslop/DIRECTION.md` before each session. Mark a line `[x]` only after the screen is verified in the browser.

## Batch A (Global Tokens & Shared UI Primitives)

- [x] Tokens and brand type — `src/styles/base.css`, `index.html`
- [x] Brand logo — `src/components/BrandLogo.jsx`
- [x] App shell, topbar — `src/components/AppShell.jsx`, `src/styles/dashboard.css`
- [x] Sidebar — `src/components/Sidebar.jsx`
- [x] Mobile bottom nav — `src/components/MobileBottomNav.jsx`
- [x] Modal — `src/components/Modal.jsx`, `src/styles/modal.css`
- [x] Empty and loading states — `src/components/UiStateCards.jsx`, `src/styles/ui-states.css`
- [x] Placeholder select — `src/components/PlaceholderSelect.jsx`

## Batch B (Application Screens/Modules)

- [x] Login — `src/pages/LoginPage.jsx`, `src/styles/login.css`. `login.css` also styles Signed out.
- [x] Signed out — `src/pages/SignedOutPage.jsx`
- [x] Reset password — `src/pages/ResetPasswordPage.jsx`, `src/styles/reset-password.css`
- [x] Dashboard — `src/pages/DashboardPage.jsx`, `src/styles/dashboard.css`
- [x] Submission detail — `src/pages/SubmissionDetailPage.jsx`, `src/styles/detail.css`
- [x] Tugas arsip — `src/pages/TugasArsipPage.jsx`, `src/styles/tugas.css`
- [x] Catat surat — `src/pages/CatatSuratPage.jsx`, `src/styles/catat.css`
- [x] Disposisi DBG — `src/pages/DisposisiDbgPage.jsx`, `src/styles/ops-pages.css`
- [x] Unit CAG CRG — `src/pages/UnitCagCrgPage.jsx`
- [x] Asesmen review — `src/pages/AsesmenReviewPage.jsx`, `src/styles/asesmen.css`
- [x] Review risiko — `src/pages/ReviewRisikoPage.jsx`, `src/styles/risiko-direksi.css`
- [x] Direksi berkas — `src/pages/DireksiBerkasPage.jsx`, `src/styles/risiko-direksi.css`
- [x] Review FSG — `src/pages/ReviewFsgPage.jsx`, `src/styles/review-fsg.css`
- [x] Laporan — `src/pages/LaporanPage.jsx`, `src/styles/laporan.css`
- [x] Notifikasi — `src/pages/NotifikasiPage.jsx`
- [x] Profil — `src/pages/ProfilPage.jsx`
- [x] User management — `src/pages/UserManagementPage.jsx`, `src/styles/users.css`
- [x] Audit log — `src/pages/AuditLogPage.jsx`, `src/styles/audit-log.css`
- [x] SLA email — `src/pages/SlaEmailPage.jsx`, `src/styles/sla-email.css`
- [x] Notification delivery — `src/pages/NotificationDeliveryPage.jsx`
- [ ] Portal publik — `src/pages/PortalPublikPage.jsx`, `src/styles/portal-publik.css`
- [ ] Error pages — `src/pages/ErrorPagesPage.jsx`, `src/styles/error-pages.css`

Ops pages that share `src/styles/ops-pages.css` get that file in the same pass as the first ops screen.
