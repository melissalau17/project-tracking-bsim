import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ApiError,
  authApi,
  getAccessToken,
  isSessionPersisted,
  registerUnauthorizedHandler,
  setAccessToken
} from '../services/api';
import { AUTH_ENABLED, DEV_BYPASS_ACCOUNT, DEV_BYPASS_AUTH } from '../lib/devAuth';

const AuthContext = createContext(null);

const USER_STORAGE_KEY = 'bsim_user';

// Generic staff identity used while the login wall is switched off
// (`VITE_AUTH_ENABLED=false`). SUPER_ADMIN so every screen renders its full UI.
export const GUEST_USER = {
  id: null,
  name: 'Staf HCD',
  shortName: 'Staf HCD',
  initials: 'SH',
  email: 'staf@bsimaslahat.or.id',
  roleCodes: ['SUPER_ADMIN'],
  unit: null,
  isGuest: true
};

function buildUserFromProfile(me, fallbackEmail = '') {
  const fullName = me?.fullName || me?.email || fallbackEmail || 'Staf HCD';
  const parts = fullName.split(/\s+/).filter(Boolean);
  const shortName = parts.length > 1 ? `${parts[0]} ${parts[1].charAt(0)}` : fullName;
  const initials =
    parts
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('') || 'SH';

  return {
    id: me?.id || null,
    name: fullName,
    shortName,
    initials,
    email: me?.email || fallbackEmail || '',
    roleCodes: Array.isArray(me?.roleCodes) ? me.roleCodes : [],
    unit: me?.unit || null
  };
}

function readStoredUser() {
  try {
    const raw = sessionStorage.getItem(USER_STORAGE_KEY) || localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// Identity badge for staff who signed in with a real account while auth is off.
function buildSessionBadge(profile, fallbackEmail = '') {
  const fullName = profile?.fullName || profile?.name || profile?.email || fallbackEmail || 'Staf HCD';
  const parts = fullName.split(/\s+/).filter(Boolean);
  return {
    id: profile?.id || null,
    name: fullName,
    shortName: parts.length > 1 ? `${parts[0]} ${parts[1].charAt(0)}` : fullName,
    initials:
      parts
        .slice(0, 2)
        .map((p) => p.charAt(0).toUpperCase())
        .join('') || 'SH',
    email: profile?.email || profile?.emailAddress || fallbackEmail || '',
    roleCodes: Array.isArray(profile?.roleCodes) ? profile.roleCodes : [],
    unit: profile?.unit || null
  };
}

// Storage key that remembers "I explicitly signed out" while auth is disabled,
// so a bypass-mode reload does not silently log the user back in.
const SIGNED_OUT_KEY = 'bsim_signed_out';

function writeStoredUser(user, persist) {
  try {
    const raw = JSON.stringify(user);
    if (persist) {
      localStorage.setItem(USER_STORAGE_KEY, raw);
      sessionStorage.removeItem(USER_STORAGE_KEY);
    } else {
      sessionStorage.setItem(USER_STORAGE_KEY, raw);
      localStorage.removeItem(USER_STORAGE_KEY);
    }
  } catch {
    // ignore storage restriction
  }
}

function clearStoredUser() {
  try {
    sessionStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// Auth disabled: no login wall, no token checks, no idle logout.
//
// By default the app boots straight into the dashboard as GUEST_USER. Clicking
// "Logout" (or a real sign-in) flips `signedOut` and persists it, so a reload
// stays on the signed-out screen instead of silently re-entering. The signed-
// out screen offers "Masuk kembali" (real account or guest) again.
// ---------------------------------------------------------------------------
function AuthDisabledProvider({ children }) {
  const [signedOut, setSignedOut] = useState(() => {
    try {
      return localStorage.getItem(SIGNED_OUT_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [sessionUser, setSessionUser] = useState(() => {
    try {
      return readStoredUser();
    } catch {
      return null;
    }
  });
  const [authNotice, setAuthNotice] = useState(null);
  const [prefillEmail, setPrefillEmail] = useState('');
  const [hasToken, setHasToken] = useState(() => Boolean(getAccessToken()));

  const updatePrefillEmail = useCallback((value) => setPrefillEmail(value || ''), []);

  const persistSignedOut = useCallback((flag) => {
    try {
      if (flag) localStorage.setItem(SIGNED_OUT_KEY, '1');
      else localStorage.removeItem(SIGNED_OUT_KEY);
    } catch {
      // ignore storage restriction
    }
  }, []);

  const saveLocalDraft = useCallback((payload) => {
    try {
      localStorage.setItem('bsim_local_draft', JSON.stringify(payload));
    } catch {
      // ignore storage restriction
    }
    return payload;
  }, []);

  // Re-enter the dashboard as the generic staff identity (bypass mode).
  const continueAsGuest = useCallback(() => {
    persistSignedOut(false);
    setSignedOut(false);
    setSessionUser(null);
    setHasToken(Boolean(getAccessToken()));
    setAuthNotice(null);
  }, [persistSignedOut]);

  // Sign in with a real backend account while auth stays off. This attaches a
  // real bearer token so protected screens load live data; the login wall is
  // still bypassed (there is no redirect to /login).
  const login = useCallback(async (email, password, rememberSession = true) => {
    const cleanedEmail = (email || '').trim().toLowerCase();
    const res = await authApi.login(cleanedEmail, password);
    setAccessToken(res.accessToken, rememberSession);
    setHasToken(Boolean(res?.accessToken));
    let me = null;
    try {
      me = await authApi.me();
    } catch {
      // the badge still works from the email if /auth/me is flaky
    }
    const badge = buildSessionBadge(me, cleanedEmail);
    try {
      writeStoredUser(badge, rememberSession);
    } catch {
      // ignore storage restriction
    }
    persistSignedOut(false);
    setSessionUser(badge);
    setSignedOut(false);
    setAuthNotice(null);
    return badge;
  }, [persistSignedOut]);

  // Restore an active real session if a bearer token or refresh_token cookie exists.
  useEffect(() => {
    if (signedOut) return;
    let active = true;
    (async () => {
      try {
        if (getAccessToken()) {
          setHasToken(true);
          const stored = readStoredUser();
          const me = await authApi.me();
          if (!active) return;
          const badge = buildSessionBadge(me, stored?.email || '');
          writeStoredUser(badge, isSessionPersisted());
          setSessionUser(badge);
          return;
        }
        const stored = readStoredUser();
        if (stored) {
          const refreshed = await authApi.refresh();
          if (refreshed && active) {
            setHasToken(true);
            const me = await authApi.me();
            if (!active) return;
            const badge = buildSessionBadge(me, stored.email);
            writeStoredUser(badge, isSessionPersisted());
            setSessionUser(badge);
          } else if (active) {
            clearStoredUser();
            setHasToken(false);
            setSessionUser(null);
          }
        }
      } catch {
        // Keep QA guest fallback gracefully when offline
      }
    })();
    return () => {
      active = false;
    };
  }, [signedOut]);

  const logout = useCallback(async () => {
    try {
      // Always call /auth/logout with credentials: 'include' even if local accessToken
      // already expired/cleared, so the backend revokes the HttpOnly refresh_token cookie.
      await authApi.logout().catch(() => {});
    } finally {
      setAccessToken('');
      setHasToken(false);
      clearStoredUser();
      setSessionUser(null);
      persistSignedOut(true);
      setSignedOut(true);
      setAuthNotice({ variant: 'info', text: 'Anda telah keluar dari Portal Penyaluran HCD.' });
    }
  }, [persistSignedOut]);

  const loginWithSSO = useCallback(async () => null, []);

  const clearSession = useCallback(() => {
    setAccessToken('');
    setHasToken(false);
    clearStoredUser();
    setSessionUser(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      clearSession();
      persistSignedOut(true);
      setSignedOut(true);
      setAuthNotice({
        variant: 'error',
        text: 'Sesi Anda telah berakhir. Silakan masuk kembali untuk melanjutkan.'
      });
    });
  }, [clearSession, persistSignedOut]);

  // Memoised so consumers that list the whole auth object in an effect
  // dependency array do not see a new value on every render.
  const value = useMemo(
    () => ({
      user: signedOut ? null : sessionUser || GUEST_USER,
      // While signed out the provider still counts as "authenticated" so the
      // data layer does not wipe its cache; ProtectedShell renders SignedOutPage.
      isAuthenticated: true,
      hasToken,
      authEnabled: false,
      signedOut,
      booting: false,
      authNotice,
      setAuthNotice,
      login,
      loginWithSSO,
      logout,
      continueAsGuest,
      prefillEmail,
      updatePrefillEmail,
      saveLocalDraft,
      clearSession
    }),
    [
      signedOut,
      sessionUser,
      hasToken,
      authNotice,
      login,
      loginWithSSO,
      logout,
      continueAsGuest,
      prefillEmail,
      updatePrefillEmail,
      saveLocalDraft,
      clearSession
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ---------------------------------------------------------------------------
// Auth enabled: original login / session / idle-timeout flow.
// ---------------------------------------------------------------------------
function AuthEnabledProvider({ children }) {
  const [user, setUser] = useState(() => readStoredUser());
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(getAccessToken()));
  // Boot always resolves session via /auth/me or POST /auth/refresh (HttpOnly cookie)
  // before deciding whether to render the login screen.
  const [booting, setBooting] = useState(true);
  const [authNotice, setAuthNotice] = useState(null);
  const [prefillEmail, setPrefillEmail] = useState("");
  const [signedOut, setSignedOut] = useState(false);
  const idleTimer = useRef(null);
  const updatePrefillEmail = useCallback((value) => setPrefillEmail(value || ""), []);
  const devRetry = useRef(0);

  const applySession = useCallback((nextUser, persist) => {
    setUser(nextUser);
    setIsAuthenticated(true);
    writeStoredUser(nextUser, persist);
  }, []);

  const clearSession = useCallback(() => {
    setAccessToken('');
    clearStoredUser();
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  const devSignIn = useCallback(async () => {
    const res = await authApi.login(DEV_BYPASS_ACCOUNT.email, DEV_BYPASS_ACCOUNT.password);
    setAccessToken(res.accessToken, false);
    const me = await authApi.me();
    const nextUser = buildUserFromProfile(me, DEV_BYPASS_ACCOUNT.email);
    applySession(nextUser, false);
    return nextUser;
  }, [applySession]);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      if (DEV_BYPASS_AUTH && devRetry.current < 2) {
        devRetry.current += 1;
        devSignIn().catch(() => {
          clearSession();
          setAuthNotice({
            variant: 'error',
            text: 'QA bypass aktif tetapi sesi tidak dapat dipulihkan. Muat ulang halaman untuk masuk kembali.'
          });
        });
        return;
      }
      clearSession();
      setSignedOut(true);
      setAuthNotice({
        variant: 'error',
        text: 'Sesi Anda telah berakhir. Silakan masuk kembali untuk melanjutkan.'
      });
    });
  }, [clearSession, devSignIn]);

  useEffect(() => {
    let active = true;

    const restore = async () => {
      try {
        // 1. If we already have a stored accessToken, validate via GET /auth/me.
        //    If it returns 401, apiRequest runs single-flight POST /auth/refresh once.
        if (getAccessToken()) {
          const stored = readStoredUser();
          const me = await authApi.me();
          if (!active) return;
          applySession(buildUserFromProfile(me, stored?.email || ''), isSessionPersisted());
          setAuthNotice(null);
          return;
        }

        // 2. No local accessToken (e.g. tab reopened / cleared): recover via
        //    HttpOnly refresh_token cookie before forcing the user to log in.
        const refreshed = await authApi.refresh();
        if (refreshed && active) {
          const stored = readStoredUser();
          const me = await authApi.me();
          if (!active) return;
          applySession(buildUserFromProfile(me, stored?.email || ''), isSessionPersisted());
          setAuthNotice(null);
          return;
        }
        if (!active) return;
        if (!refreshed) {
          clearSession();
          return;
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.isNetworkError) {
          setAuthNotice({
            variant: 'error',
            text: err.message
          });
          return;
        }
        if (err instanceof ApiError && err.statusCode === 403) {
          setAuthNotice({
            variant: 'error',
            text: err.message
          });
          return;
        }
      }

      if (!active) return;
      clearSession();

      if (!DEV_BYPASS_AUTH) return;

      try {
        await devSignIn();
      } catch {
        if (!active) return;
        setAuthNotice({
          variant: 'error',
          text: 'QA bypass aktif tetapi login otomatis gagal. Masuk manual dengan akun dev, atau periksa VITE_BYPASS_EMAIL / VITE_BYPASS_PASSWORD.'
        });
      }
    };

    restore().finally(() => {
      if (active) setBooting(false);
    });

    return () => {
      active = false;
    };
  }, [applySession, clearSession, devSignIn]);

  const login = useCallback(
    async (email, password, rememberSession = true) => {
      const cleanedEmail = (email || '').trim().toLowerCase();
      try {
        const res = await authApi.login(cleanedEmail, password);
        setAccessToken(res.accessToken, rememberSession);
        const me = await authApi.me();
        const nextUser = buildUserFromProfile(me, cleanedEmail);
        applySession(nextUser, rememberSession);
        setAuthNotice(null);
        setSignedOut(false);
        return nextUser;
      } catch (err) {
        if (err instanceof ApiError) {
          throw err;
        }
        throw new ApiError(
          'Tidak dapat menghubungi server HCD. Periksa koneksi jaringan Anda lalu coba lagi.',
          { statusCode: 0 }
        );
      }
    },
    [applySession]
  );

  const loginWithSSO = useCallback(
    async (assertion = null) => {
      if (assertion) {
        const res = await authApi.callbackMicrosoftSso(assertion);
        setAccessToken(res.accessToken, true);
        const me = await authApi.me();
        const nextUser = buildUserFromProfile(me);
        applySession(nextUser, true);
        setAuthNotice(null);
        return { user: nextUser };
      }

      const sso = await authApi.startMicrosoftSso();
      if (sso?.authorizationUrl) {
        window.location.assign(sso.authorizationUrl);
        return { redirected: true };
      }
      throw new ApiError('Microsoft 365 SSO belum dikonfigurasi pada server ini.', {
        statusCode: 0
      });
    },
    [applySession]
  );

  const logout = useCallback(
    async (reason = null) => {
      try {
        // Always hit /auth/logout with credentials: 'include' even when local accessToken
        // is already empty so the server revokes the session and clears refresh_token.
        await authApi.logout();
      } catch {
        // logging out locally is always allowed, even when the call fails
      } finally {
        clearSession();
        setSignedOut(true);
      }
      setAuthNotice(
        reason === 'timeout'
          ? {
              variant: 'info',
              text: 'Sesi Anda berakhir karena tidak ada aktivitas. Silakan masuk kembali.'
            }
          : { variant: 'info', text: 'Anda telah keluar dari Portal Penyaluran HCD.' }
      );
    },
    [clearSession]
  );

  // Idle logout, driven by the configured staff session window (hours).
  const startIdleTimer = useCallback(
    (hours = 8) => {
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
      const ms = Math.max(1, Number(hours) || 8) * 60 * 60 * 1000;
      idleTimer.current = window.setTimeout(() => {
        logout('timeout');
      }, ms);
    },
    [logout]
  );

  useEffect(() => {
    if (!isAuthenticated) {
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
      return undefined;
    }
    const reset = () => startIdleTimer();
    const events = ['click', 'keydown', 'mousemove', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, reset, { passive: true }));
    reset();
    return () => {
      events.forEach((evt) => window.removeEventListener(evt, reset));
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
    };
  }, [isAuthenticated, startIdleTimer]);

  const saveLocalDraft = useCallback((payload) => {
    localStorage.setItem('bsim_local_draft', JSON.stringify(payload));
    return payload;
  }, []);

  const value = {
    user,
    isAuthenticated,
    hasToken: Boolean(isAuthenticated && getAccessToken()),
    authEnabled: true,
    signedOut,
    booting,
    authNotice,
    setAuthNotice,
    login,
    loginWithSSO,
    logout,
    saveLocalDraft,
    clearSession,
    prefillEmail,
    updatePrefillEmail
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AuthProvider({ children }) {
  if (!AUTH_ENABLED) {
    return <AuthDisabledProvider>{children}</AuthDisabledProvider>;
  }
  return <AuthEnabledProvider>{children}</AuthEnabledProvider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
