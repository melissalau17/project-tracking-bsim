# Visual Parity Progress

Master: [design-system/bsi-hcd/MASTER.md](bsi-hcd/MASTER.md)
Mockups: workspace `UI/`. Check a box only after the batch is implemented and visually compared.

## Batch 1 — Global Tokens and Typography
- [x] `src/styles/base.css` canvas, teal, type scale, tabular data, flat cards
- [x] `index.html` Plus Jakarta Sans
- [x] Shared `.ui-table` header 11px uppercase

## Batch 2 — AppShell
- [x] `src/components/AppShell.jsx` topbar 64px, search, bell badge, user pill
- [x] `src/components/Sidebar.jsx` mint active item, footer user, logout
- [x] Shell footer `Portal Penyaluran HCD | BSI Maslahat`
- [x] `src/styles/dashboard.css` shell rules

## Batch 3 — Shared Primitives and Web 08
- [x] `src/components/Button.jsx`, `Modal.jsx`, `ConfirmDialog.jsx` (`Batal (Esc)`)
- [x] `src/components/UiStateCards.jsx`, `InlineAlert.jsx`, `StatusBadge.jsx`
- [x] `src/styles/ui-states.css`, `src/styles/modal.css`
- [x] Empty / loading / error / correction-reason modal match Web 08

## Batch 4 — Auth and Session
- [x] `UI/Web 00 - Login Staff BSIM (1440px).png` → `src/pages/LoginPage.jsx` (`/login`)
- [x] `UI/Web 00B - Reset Password & Session Timeout (1440px).png` → `src/pages/ResetPasswordPage.jsx` (`/reset-password`)
- [x] Signed-out wall `src/pages/SignedOutPage.jsx` inherits Web 00

## Batch 5 — Mocked Pages
- [x] Web 01 Dashboard → `src/pages/DashboardPage.jsx` (`/dashboard`)
- [x] Web 02 Detail & Riwayat Pengajuan → `src/pages/SubmissionDetailPage.jsx` (`/pengajuan`, `/pengajuan/:slug`)
- [x] Web 03 Disposisi → `src/pages/DisposisiDbgPage.jsx` (`/disposisi-dbg`)
- [x] Web 04 Input Surat → `src/pages/CatatSuratPage.jsx` (`/catat-surat`)
- [x] Web 05 Review Berkas T10 → `src/pages/ReviewFsgPage.jsx` (`/review-fsg`)
- [x] Web 06 Unit CAG/CRG → `src/pages/UnitCagCrgPage.jsx` (`/unit-cag-crg`)
- [x] Web 07 Direksi and Berkas → `src/pages/DireksiBerkasPage.jsx` (`/direksi-berkas`)
- [x] Web 08 states/modals → shared primitives (Batch 3), not a route
- [x] Web 09 User, RBAC, SLA setup → `src/pages/UserManagementPage.jsx` (`/users`)
  - [x] Part 1 of 2: top half only — PageHeader, 4 KPI cards, Daftar Akun Pengguna Portal, Matriks Hak Akses Role (RBAC), Konfigurasi SLA & Batas PIC callout
  - [x] Part 2 of 2: Konfigurasi Target SLA 10 Tahap and Kalender Libur
- [x] Web 10 Audit Log → `src/pages/AuditLogPage.jsx` (`/audit-log`)
- [x] Web 11 Asesmen T5/T6 → `src/pages/AsesmenReviewPage.jsx` (`/asesmen`)
- [x] Web 12 Laporan Eksekutif → `src/pages/LaporanPage.jsx` (`/laporan`)
- [x] Web 13 Notifikasi → `src/pages/NotifikasiPage.jsx` (`/notifikasi`)
- [x] Web 13B Profil → `src/pages/ProfilPage.jsx` (`/profil`)
- [x] Web 14 Review Risiko → `src/pages/ReviewRisikoPage.jsx` (`/review-risiko`)
- [x] Web 15 Error pages → `src/pages/ErrorPagesPage.jsx` (`/403`, `/404`, `/session-timeout`)

## Batch 6 — Unmocked Routes
Inherit layout from the closest mockup. Do not invent a new page chrome.
- [x] `/` redirect → inherit Web 01 Dashboard
- [x] `/tugas` `TugasArsipPage.jsx` → inherit Web 01 table and filter bar
- [x] `/risiko-direksi` alias of DireksiBerkas → inherit Web 07
- [x] `/sla-email` `SlaEmailPage.jsx` → inherit Web 09 admin setup
- [x] `/pengiriman-notifikasi` `NotificationDeliveryPage.jsx` → inherit Web 13 list
- [x] `/error-pages` catalog → inherit Web 15
- [x] `/portal-publik` `PortalPublikPage.jsx` → inherit Web 00 public/auth frame
- [x] `*` → `/404` inherit Web 15

## Final Visual QA and Token Compliance
- [x] Token sweep: hardcoded colors mapped to MASTER tokens; login photo overlays and Microsoft logo artwork kept
- [x] Elevation, gradients, emoji, `window.alert` / `window.confirm`, and icon-only `aria-label` checks
- [x] Tabular-nums / mono on HCD numbers, Rp amounts, WIB timestamps, and IP addresses
- [x] Dense tables on Dashboard, Disposisi, Review Berkas, Manajemen User, and Audit Log scroll inside containers at 1280px and 1024px; no page overflow or 1440px text clipping
- [x] Playwright Chromium suite, production build, and IDE lint green

