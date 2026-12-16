/**
 * Authentication switch + temporary QA login bypass.
 *
 * AUTH_ENABLED
 *   Driven by `VITE_AUTH_ENABLED` in `.env`. Currently `false`: the login wall
 *   is removed, the app boots straight into the dashboard as a generic staff
 *   account, and every route is reachable without credentials. Set it to
 *   `true` and restart `npm run dev` to bring the login flow back.
 *
 * DEV_BYPASS_AUTH
 *   Only ever true when auth is enabled, `VITE_BYPASS_AUTH=true` is set, AND
 *   the dev server is running. `vite.config.js` resolves the flag to a literal
 *   boolean at build time (`__HCD_DEV_BYPASS__`), so production bundles compile
 *   this down to "off" and strip the dev credentials entirely.
 */

export const AUTH_ENABLED =
  String(import.meta.env.VITE_AUTH_ENABLED || '').toLowerCase() === 'true';

// eslint-disable-next-line no-undef
export const DEV_BYPASS_AUTH = AUTH_ENABLED && __HCD_DEV_BYPASS__;

// eslint-disable-next-line no-undef
export const DEV_BYPASS_ACCOUNT = AUTH_ENABLED && __HCD_DEV_BYPASS__
  ? {
      email: String(import.meta.env.VITE_BYPASS_EMAIL || 'catur.prasetyaw@gmail.com').trim(),
      password: String(import.meta.env.VITE_BYPASS_PASSWORD || 'change-me-now')
    }
  : { email: '', password: '' };
