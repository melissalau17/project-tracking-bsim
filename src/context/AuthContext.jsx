import React, { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

const DEFAULT_USER = {
  name: 'Amil Erawan',
  shortName: 'Amil E',
  initials: 'AE',
  email: 'amil.erawan@bsimaslahat.or.id',
  role: 'Admin HCD • Profil & Cuti'
};

export function AuthProvider({ children }) {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return sessionStorage.getItem('bsim_authenticated') === 'true';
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

  function updatePrefillEmail(email) {
    const cleaned = (email || '').trim();
    setPrefillEmail(cleaned);
    if (cleaned) {
      sessionStorage.setItem('bsim_prefill_email', cleaned);
    }
  }

  function login(email, rememberSession = true) {
    const cleanedEmail = (email || DEFAULT_USER.email).trim();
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
      name: derivedName || DEFAULT_USER.name,
      shortName: shortName || DEFAULT_USER.shortName,
      initials: initials || DEFAULT_USER.initials,
      email: cleanedEmail,
      role: DEFAULT_USER.role,
      rememberSession
    };

    setUser(nextUser);
    setIsAuthenticated(true);
    setAuthNotice(null);
    updatePrefillEmail(cleanedEmail);
    sessionStorage.setItem('bsim_authenticated', 'true');
    sessionStorage.setItem('bsim_user', JSON.stringify(nextUser));
  }

  function loginWithSSO() {
    login(prefillEmail || DEFAULT_USER.email, true);
  }

  function logout(reason = null) {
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
