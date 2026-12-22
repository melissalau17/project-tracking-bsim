# Portal Tracking Penyaluran HCD — BSI Maslahat

Web app for tracking HCD (Human Capital Development) fund disbursement letters through a
10-stage workflow: intake, unit routing, assessment, risk review, board decision, document
verification, and FSG hand-off.

- **Stack:** React 19 + Vite 6, `react-router-dom` v7, `lucide-react`, plain CSS per page
- **Backend:** live REST API (`/api/v1`) — this is not a mock; every screen reads and writes real data
- **Responsive:** three breakpoints — mobile (≤767px), tablet (768–1023px), desktop (≥1024px)

---

## 1. Prerequisites

| Tool    | Version                                     | Check           |
| ------- | ------------------------------------------- | --------------- |
| Node.js | **20 or 22 LTS** (repo pins 22 in `.nvmrc`) | `node -v`       |
| npm     | 10+                                         | `npm -v`        |
| Git     | any recent                                  | `git --version` |

Optional but recommended: [nvm](https://github.com/nvm-sh/nvm) (macOS/Linux) or
[nvm-windows](https://github.com/coreybutler/nvm-windows) to match the pinned Node version.

> Vite 6 requires Node 18+. Node 20/22 LTS is what this project is tested on.

---

## 2. Quick start (5 steps)

```bash
# 1. Clone
git clone https://github.com/melissalau17/project-tracking-bsim.git
cd project-tracking-bsim

# 2. Use the pinned Node version (skip if you already run Node 20/22)
nvm use            # reads .nvmrc

# 3. Install dependencies (exact versions from package-lock.json)
npm ci

# 4. Create your local env file
cp .env.example .env

# 5. Start the dev server
npm run dev
```

Open <http://localhost:5173>. You should see the login screen (or the dashboard, if the QA
bypass is on — see §6).

If `npm ci` fails on an old npm, use `npm install` instead.

---

## 3. Environment variables

All variables are read at build time and **must** be prefixed with `VITE_`. They live in `.env`
(never committed). Start from `.env.example`.

| Variable               | Required | Default                                  | Purpose                                                                                                       |
| ---------------------- | -------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL`    | yes      | `https://hcd-dev.hearme-foundation.org/` | Backend base URL (no `/api/v1` suffix; the app appends it)                                                    |
| `VITE_USE_PROXY`       | yes      | `true`                                   | In dev, route `/api/*` through the Vite proxy to avoid CORS and make the httpOnly `refresh_token` cookie work |
| `VITE_BYPASS_AUTH`     | no       | `false`                                  | **Local QA only.** Skips the login form (see §6). Ignored by production builds                                |
| `VITE_BYPASS_EMAIL`    | no       | —                                        | Account used by the QA bypass                                                                                 |
| `VITE_BYPASS_PASSWORD` | no       | —                                        | Password used by the QA bypass                                                                                |

### Environments

| Env              | File                         | Notes                                                                                                                           |
| ---------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Local dev        | `.env`                       | Uses the dev API through the proxy                                                                                              |
| Production build | `.env.production` (optional) | If absent, the defaults in `vite.config.js` apply. Set `VITE_USE_PROXY=false` so the browser calls `VITE_API_BASE_URL` directly |

---

## 4. Available scripts

| Command           | What it does                                                                                       |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| `npm run dev`     | Dev server with HMR on `http://localhost:5173` (also exposed on your LAN IP)                       |
| `npm run build`   | Production build into `dist/`                                                                      |
| `npm run preview` | Serve the built `dist/` on `http://localhost:4173` — use this to verify a production build locally |

There is no lint or test script configured yet.

---

## 5. Running on another device

### 5.1 Same Wi-Fi (phone / tablet)

The dev server already binds to all interfaces (`server.host: true`).

1. Find your computer's LAN IP:
   - macOS: `ipconfig getifaddr en0`
   - Linux: `hostname -I | awk '{print $1}'`
   - Windows: `ipconfig` → _IPv4 Address_
2. Start the server: `npm run dev`
3. On the phone, open `http://<LAN-IP>:5173` (e.g. `http://192.168.1.24:5173`)

Both devices must be on the same network. If it does not load, allow Node through your OS
firewall for private networks.

### 5.2 Another laptop / a different machine

```bash
git clone https://github.com/melissalau17/project-tracking-bsim.git
cd project-tracking-bsim
nvm use && npm ci
cp .env.example .env
npm run dev
```

Nothing machine-specific is stored in the repo: the API URL comes from `.env`, and login tokens
live in `sessionStorage` / `localStorage` on the browser, not on disk.

### 5.3 Build once, share the `dist/` folder

```bash
npm run build
npm run preview        # verify at http://localhost:4173
```

`dist/` is a static bundle — host it on any static host (Nginx, S3 + CloudFront, Netlify,
Vercel, GitHub Pages). Requirements:

- **SPA fallback:** rewrite unknown paths to `index.html`, otherwise deep links like
  `/pengajuan/HCD-2026-0397` return 404 on refresh.
  - Nginx: `try_files $uri $uri/ /index.html;`
  - Netlify: add `/* /index.html 200` to `_redirects`
  - Vercel: add a rewrite of `/(.*)` → `/index.html`
- **CORS:** the backend must allow the deployed origin, and the `refresh_token` cookie must be
  issued for that domain. If you cannot change backend CORS, keep serving the app from the same
  origin as the API (reverse-proxy `/api` to the backend, same as the dev proxy does).

---

## 6. QA login bypass (temporary)

For layout QA without typing credentials, `.env` can auto-sign-in on boot:

```env
VITE_BYPASS_AUTH=true
VITE_BYPASS_EMAIL=you@bsimaslahat.or.id
VITE_BYPASS_PASSWORD=your-password
```

How it works: `vite.config.js` resolves the flag to a literal boolean at build time
(`__HCD_DEV_BYPASS__`). It is only ever `true` when the mode is `development`, so
`npm run build` dead-code-eliminates the bypass **and the credentials** from `dist/`.

**To restore the normal login screen**, set `VITE_BYPASS_AUTH=false` (or delete the block) and
restart `npm run dev` — env changes are not hot-reloaded.

Never commit a `.env` containing real credentials; `.env` is gitignored.

---

## 7. Authentication model

- `POST /auth/login` returns an `accessToken`; the `refresh_token` is an httpOnly cookie.
- The access token is kept in `sessionStorage` by default, or `localStorage` when the user ticks
  "remember me" (survives a browser restart).
- Any `401` triggers one refresh-and-retry; if the refresh also fails, the session is cleared and
  the user is sent back to `/login` with a "session ended" notice.
- Idle timeout is enforced client-side (default 8 hours, from the backend `settings`).

Roles: `SUPER_ADMIN`, `ADMIN_BSIM`, `DBG_OFFICER`, `ASMEN`, `PIC_ASESMEN`, `DIREKSI`,
`FSG_OFFICER`, `EXECUTIVE_VIEWER`. `SUPER_ADMIN` passes every role check.

---

## 8. Project structure

```
src/
├── App.jsx                 Routes + protected shell
├── main.jsx                Entry point
├── components/             AppShell, Sidebar, MobileBottomNav, Modal, BrandLogo, UiStateCards
├── context/
│   ├── AuthContext.jsx     Session, login/logout, idle timer, QA bypass
│   └── HcdContext.jsx      Live data provider (applications, users, units, SLA, audit, ...)
├── lib/
│   ├── hcd.js              Domain model: stages, roles, formatting, DTO mapping
│   └── devAuth.js          QA bypass flag (stripped from production builds)
├── pages/                  One file per screen (see §9)
├── services/api.js         Single API client, grouped by domain
└── styles/                 base.css + one stylesheet per page
```

`HcdContext` is the only place that talks to the API for business data; pages read from it and
call its actions. `src/services/api.js` holds every endpoint, grouped as `authApi`, `adminApi`,
`applicationsApi`, `publicApi`, `financeApi`, `wbsStaffApi`, `reportsApi`, `auditApi`,
`notificationsApi`, `healthApi`.

---

## 9. Routes

| Route                                              | Page                 | Purpose                                               |
| -------------------------------------------------- | -------------------- | ----------------------------------------------------- |
| `/login`                                           | LoginPage            | Email/password + Microsoft SSO                        |
| `/reset-password`                                  | ResetPasswordPage    | Forgot / reset password                               |
| `/dashboard`                                       | DashboardPage        | KPIs, task queue, recent letters                      |
| `/pengajuan`, `/pengajuan/:slug`                   | SubmissionDetailPage | Detail, timeline, per-stage actions, notes, documents |
| `/tugas`                                           | TugasArsipPage       | Task queue + archive, filtered by stage               |
| `/catat-surat`                                     | CatatSuratPage       | Record an incoming letter                             |
| `/disposisi-dbg`                                   | DisposisiDbgPage     | DBG disposition                                       |
| `/unit-cag-crg`                                    | UnitCagCrgPage       | Unit CAG/CRG view                                     |
| `/asesmen`                                         | AsesmenReviewPage    | T4–T6 assessment & review                             |
| `/review-risiko`                                   | ReviewRisikoPage     | T7 risk review                                        |
| `/direksi-berkas`                                  | DireksiBerkasPage    | T8 board decision + T9/T10 documents                  |
| `/review-fsg`                                      | ReviewFsgPage        | FSG hand-off                                          |
| `/laporan`                                         | LaporanPage          | Executive report + export                             |
| `/notifikasi`                                      | NotifikasiPage       | Notification center                                   |
| `/profil`                                          | ProfilPage           | Staff profile, leave, delegate                        |
| `/users`                                           | UserManagementPage   | Users, RBAC matrix, SLA setup                         |
| `/audit-log`                                       | AuditLogPage         | Audit trail                                           |
| `/sla-email`                                       | SlaEmailPage         | SLA configs, holidays, notification templates         |
| `/error-pages`, `/403`, `/404`, `/session-timeout` | ErrorPagesPage       | Error states                                          |
| `/portal-publik`                                   | PortalPublikPage     | **Public** tracking lookup — no login required        |

---

## 10. Workflow reference

Ten stages, in order. The current stage decides which action a user may submit.

| #   | Stage code                 | Action                                                                                                                         | Who         |
| --- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| 1   | `STAGE_01_LETTER_INTAKE`   | `RECEIVE_UNIT`                                                                                                                 | Admin BSIM  |
| 2   | `STAGE_02_UNIT_ROUTING`    | `ROUTE_UNIT` (`unitId`)                                                                                                        | Admin BSIM  |
| 3   | `STAGE_03_PIC_ASSIGNMENT`  | `ASSIGN_PIC` (`picUserId`)                                                                                                     | Asmen Unit  |
| 4   | `STAGE_04_UNIT_ASSESSMENT` | `SUBMIT_ASSESSMENT` (**no score**)                                                                                             | PIC Asesmen |
| 5   | `STAGE_05_ASMEN_REVIEW`    | `SUBMIT_ASSESSMENT` (score 0–100 + `programCategoryId`)                                                                        | Asmen Unit  |
| 6   | `STAGE_06_DBG_ASSESSMENT`  | `REVIEW_ASSESSMENT` → `APPROVED` (+ `disbursementNo`) / `REVISION` / `REJECTED`; or `FORWARD_TO_BOARD` when risk review passed | DBG Officer |
| 7   | `STAGE_07_RISK_REVIEW`     | `REVIEW_RISK` → `PASSED` / `RETURNED` (returns to stage 6)                                                                     | Risk        |
| 8   | `STAGE_08_BOARD_DECISION`  | `BOARD_DECIDE` → `APPROVED` (+ `approvedAmount`) / `DEFERRED` / `RETURNED` / `REJECTED`                                        | Direksi     |
| 9   | `STAGE_09_DOC_UPLOAD`      | `UPLOAD_DOCS`, then `VERIFY_DOCS` (T10→T9)                                                                                     | Admin BSIM  |
| 10  | `STAGE_10_DOC_REVIEW`      | `HAND_OFF_FSG` (stage stays 10, `financeStatus` → `HANDED_OFF`), then `MARK_DISBURSED`                                         | FSG         |

Other transitions: `REJECT` (only at T1/T6/T8) and `POST /applications/:id/reopen`
(always reopens at stage 5).

All transitions go through `POST /applications/:id/transitions` with `{ action, payload }`.

---

## 11. Troubleshooting

| Symptom                               | Fix                                                                                                        |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `npm ci` fails                        | Use `npm install`; confirm `node -v` is 20/22                                                              |
| Blank page after `npm run dev`        | Check the terminal for a Vite error; open `/login` directly                                                |
| Login returns 401                     | Verify the account exists on the dev API; try `curl -X POST <API>/api/v1/auth/login`                       |
| API calls fail with CORS              | Keep `VITE_USE_PROXY=true` in dev. In production, allow your origin on the backend or reverse-proxy `/api` |
| Session drops immediately after login | The `refresh_token` cookie needs a same-site origin — use the proxy in dev, same-origin in prod            |
| Deep link 404 on a static host        | Add the SPA fallback rewrite to `index.html` (see §5.3)                                                    |
| Phone cannot reach the dev server     | Same Wi-Fi, correct LAN IP, and allow Node in the OS firewall                                              |
| Env change has no effect              | Restart `npm run dev`; `VITE_*` values are baked at startup                                                |
| Login screen never appears            | `VITE_BYPASS_AUTH=true` is set — see §6                                                                    |

---

## 12. Contributing

1. Branch from `main`: `git checkout -b feat/your-change`
2. Keep the existing structure: one page file, one stylesheet, data via `HcdContext`, endpoints in
   `services/api.js`
3. Run `npm run build` before opening a PR — it must pass
4. Do not commit `.env`, `dist/`, or `node_modules/`
