/**
 * Temporary QA login bypass.
 *
 * Enabled only when `VITE_BYPASS_AUTH=true` in `.env` AND the dev server is
 * running (`npm run dev`). `vite.config.js` resolves the flag to a literal
 * boolean at build time (`__HCD_DEV_BYPASS__`), so production bundles always
 * compile this module down to "off" and strip the dev credentials entirely.
 *
 * When active, `AuthProvider` signs in automatically with the dev account
 * below instead of showing `/login`. The backend still issues a real bearer
 * token, so every screen keeps reading and writing the live HCD API — this is
 * a shortcut past the login form, not a mock of the API.
 *
 * To restore the normal login flow: set `VITE_BYPASS_AUTH=false` in `.env`
 * (or delete the line) and restart `npm run dev`.
 */

// eslint-disable-next-line no-undef
export const DEV_BYPASS_AUTH = __HCD_DEV_BYPASS__;

// eslint-disable-next-line no-undef
export const DEV_BYPASS_ACCOUNT = __HCD_DEV_BYPASS__
  ? {
      email: String(import.meta.env.VITE_BYPASS_EMAIL || 'catur.prasetyaw@gmail.com').trim(),
      password: String(import.meta.env.VITE_BYPASS_PASSWORD || 'change-me-now')
    }
  : { email: '', password: '' };
