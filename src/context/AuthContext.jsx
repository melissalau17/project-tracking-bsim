import React, { createContext, useContext, useEffect, useState } from 'react';
import { authApi, getAccessToken, registerUnauthorizedHandler, setAccessToken } from '../services/api';

const AuthContext = createContext(null);

const DEFAULT_USER = {
  id: 'demo-user-1',
  name: 'Amil Erawan',
  shortName: 'Amil E',
  initials: 'AE',
  email: 'amil.erawan@bsimaslahat.or.id',
  role: 'Admin HCD • Profil & Cuti',
  roleCodes: ['ASMEN'],
  unit: { id: 'cag-demo', code: 'CRG', name: 'Unit CRG' },
  demoMode: true
};

function buildUserFromProfile(meData, fallbackEmail = DEFAULT_USER.email) {
  const fullName = meData?.fullName || DEFAULT_USER.name;
  const parts = fullName.split(/\s+/).filter(Boolean);
  const shortName = parts.length > 1 ? `${parts[0]} ${parts[1].charAt(0)}` : fullName;
  const initials = parts
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');
  const primaryRole = Array.isArray(meData?.roleCodes) && meData.roleCodes[0]
    ? meData.roleCodes[0]
    : 'STAFF';
  return {
    id: meData?.id || DEFAULT_USER.id,
    name: fullName,
    shortName: shortName || DEFAULT_USER.shortName,
    initials: initials || DEFAULT_USER.initials,
    email: meData?.email || fallbackEmail,
    role: `${primaryRole}${meData?.unit?.code ? ` (${meData.unit.code})` : ''} • Profil & Cuti`,
    roleCodes: meData?.roleCodes || ['ASMEN'],
    unit: meData?.unit || null,
    demoMode: false
  };
}

export function AuthProvider({ children }) {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return sessionStorage.getItem('bsim_authenticated') === 'true' || Boolean(getAccessToken());
  });

  const [user, setUser] = useState(() => {
    const saved = sessionStorage.getItem('bsim_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return DEFAULT_USER;
      }
    }
    return DEFAULT_USER;
  });

  const [prefillEmail, setPrefillEmail] = useState(() => {
    return sessionStorage.getItem('bsim_prefill_email') || 'amil.erawan@bsimaslahat.or.id';
  });

  const [authNotice, setAuthNotice] = useState(null);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setIsAuthenticated(false);
      sessionStorage.removeItem('bsim_authenticated');
      sessionStorage.removeItem('bsim_user');
      setAuthNotice({
        variant: 'info',
        text: 'Sesi token akses berakhir (401). Silakan login ulang.'
      });
    });
  }, []);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;
    let active = true;
    authApi
      .me()
      .then((me) => {
        if (!active || !me) return;
        const hydrated = buildUserFromProfile(me, prefillEmail);
        setUser(hydrated);
        setIsAuthenticated(true);
        sessionStorage.setItem('bsim_authenticated', 'true');
        sessionStorage.setItem('bsim_user', JSON.stringify(hydrated));
      })
      .catch(() => {
        // Keep current session fallback cleanly if offline
      });
    return () => {
      active = false;
    };
  }, [prefillEmail]);

  function updatePrefillEmail(email) {
    const cleaned = (email || '').trim();
    setPrefillEmail(cleaned);
    if (cleaned) {
      sessionStorage.setItem('bsim_prefill_email', cleaned);
    }
  }

  function applyDemoLogin(cleanedEmail, rememberSession) {
    const localPart = cleanedEmail.split('@')[0] || 'amil.erawan';
    const derivedName = localPart
      .split(/[._-]/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
    const nameParts = derivedName.split(' ');
    const shortName =
      nameParts.length > 1 ? `${nameParts[0]} ${nameParts[1].charAt(0)}` : derivedName;
    const initials = nameParts
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('');

    const nextUser = {
      ...DEFAULT_USER,
      name: derivedName || DEFAULT_USER.name,
      shortName: shortName || DEFAULT_USER.shortName,
      initials: initials || DEFAULT_USER.initials,
      email: cleanedEmail,
      rememberSession,
      demoMode: true
    };
    setUser(nextUser);
    setIsAuthenticated(true);
    setAuthNotice(null);
    updatePrefillEmail(cleanedEmail);
    sessionStorage.setItem('bsim_authenticated', 'true');
    sessionStorage.setItem('bsim_user', JSON.stringify(nextUser));
    return { user: nextUser, live: false };
  }

  async function login(email, passwordOrRemember = true, maybeRemember = true) {
    const cleanedEmail = (email || DEFAULT_USER.email).trim();
    const isPasswordProvided = typeof passwordOrRemember === 'string';
    const password = isPasswordProvided ? passwordOrRemember : '';
    const rememberSession = isPasswordProvided ? maybeRemember : Boolean(passwordOrRemember);

    if (isPasswordProvided && password && password !== 'bsim-staff-2026') {
      try {
        await authApi.login(cleanedEmail, password);
        const me = await authApi.me();
        const nextUser = { ...buildUserFromProfile(me, cleanedEmail), rememberSession };
        setUser(nextUser);
        setIsAuthenticated(true);
        setAuthNotice(null);
        updatePrefillEmail(cleanedEmail);
        sessionStorage.setItem('bsim_authenticated', 'true');
        sessionStorage.setItem('bsim_user', JSON.stringify(nextUser));
        return { user: nextUser, live: true };
      } catch (err) {
        // Network error / CORS fallback vs real API credential rejection
        if (err?.statusCode === 401 || err?.statusCode === 400) {
          throw err;
        }
        return applyDemoLogin(cleanedEmail, rememberSession);
      }
    }

    // Attempt live auth with provided password too; fall back smoothly for demo preset
    if (isPasswordProvided && password) {
      try {
        await authApi.login(cleanedEmail, password);
        const me = await authApi.me();
        const nextUser = { ...buildUserFromProfile(me, cleanedEmail), rememberSession };
        setUser(nextUser);
        setIsAuthenticated(true);
        setAuthNotice(null);
        updatePrefillEmail(cleanedEmail);
        sessionStorage.setItem('bsim_authenticated', 'true');
        sessionStorage.setItem('bsim_user', JSON.stringify(nextUser));
        return { user: nextUser, live: true };
      } catch {
        return applyDemoLogin(cleanedEmail, rememberSession);
      }
    }

    return applyDemoLogin(cleanedEmail, rememberSession);
  }

  async function loginWithSSO(assertion = null) {
    if (assertion) {
      await authApi.callbackMicrosoftSso(assertion);
      const me = await authApi.me();
      const nextUser = buildUserFromProfile(me, prefillEmail);
      setUser(nextUser);
      setIsAuthenticated(true);
      setAuthNotice(null);
      sessionStorage.setItem('bsim_authenticated', 'true');
      sessionStorage.setItem('bsim_user', JSON.stringify(nextUser));
      return { user: nextUser, live: true };
    }

    try {
      const sso = await authApi.startMicrosoftSso();
      if (sso?.authorizationUrl) {
        window.location.assign(sso.authorizationUrl);
        return { redirected: true };
      }
    } catch {
      // Fallback to demo session if SSO backend endpoint is unavailable
    }
    return applyDemoLogin(prefillEmail || DEFAULT_USER.email, true);
  }

  async function logout(reason = null) {
    try {
      if (getAccessToken()) {
        await authApi.logout();
      }
    } catch {
      // ignore offline logout failures
    } finally {
      setAccessToken('');
    }

    setIsAuthenticated(false);
    sessionStorage.removeItem('bsim_authenticated');
    sessionStorage.removeItem('bsim_user');
    if (reason === 'timeout') {
      setAuthNotice({
        variant: 'info',
        text: 'Sesi login sebelumnya telah berakhir (idle 30 menit). Silakan login ulang untuk melanjutkan.'
      });
    } else {
      setAuthNotice({
        variant: 'info',
        text: 'Anda telah keluar dari Portal Penyaluran HCD.'
      });
    }
  }

  function saveLocalDraft(email) {
    const payload = {
      email: (email || prefillEmail).trim(),
      savedAt: new Date().toISOString()
    };
    localStorage.setItem('bsim_local_draft', JSON.stringify(payload));
    return payload;
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        prefillEmail,
        authNotice,
        setAuthNotice,
        updatePrefillEmail,
        login,
        loginWithSSO,
        logout,
        saveLocalDraft
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
