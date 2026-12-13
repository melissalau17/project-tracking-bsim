import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ApiError,
  authApi,
  getAccessToken,
  isSessionPersisted,
  registerUnauthorizedHandler,
  setAccessToken
} from '../services/api';
import { DEV_BYPASS_ACCOUNT, DEV_BYPASS_AUTH } from '../lib/devAuth';

const AuthContext = createContext(null);

const USER_STORAGE_KEY = 'bsim_user';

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

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readStoredUser());
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(getAccessToken()));
  const [booting, setBooting] = useState(
    () => Boolean(getAccessToken()) || DEV_BYPASS_AUTH
  );
  const [authNotice, setAuthNotice] = useState(null);
  const idleTimer = useRef(null);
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

  // QA bypass: obtain a real token from the dev backend so the app can talk to
  // the live API without going through the login form.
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
      setAuthNotice({
        variant: 'error',
        text: 'Sesi Anda telah berakhir. Silakan masuk kembali untuk melanjutkan.'
      });
    });
  }, [clearSession, devSignIn]);


  // Restore the session on boot: the token may still be valid, so ask the
  // server who it belongs to instead of trusting cached local data.
  // With the QA bypass on and no token present, sign in automatically instead.
  useEffect(() => {
    let active = true;

    const restore = async () => {
      if (getAccessToken()) {
        try {
          const me = await authApi.me();
          if (!active) return;
          applySession(buildUserFromProfile(me), isSessionPersisted());
        } catch (err) {
          if (!active) return;
          if (err instanceof ApiError && (err.statusCode === 401 || err.statusCode === 403)) {
            clearSession();
          }
        }
        return;
      }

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
        if (getAccessToken()) {
          await authApi.logout();
        }
      } catch {
        // logging out locally is always allowed, even when the call fails
      } finally {
        clearSession();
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
    booting,
    authNotice,
    setAuthNotice,
    login,
    loginWithSSO,
    logout,
    saveLocalDraft,
    clearSession
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
