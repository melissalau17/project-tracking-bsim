import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Check, Eye, EyeOff } from 'lucide-react';
// import { AlertTriangle, ArrowRight, Check, Eye, EyeOff, LogIn } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import '../styles/login.css';

/**
 * Shown when "Logout" is clicked while authentication is switched off
 * (`VITE_AUTH_ENABLED=false`).
 *
 * Auth is disabled, so there is no real login wall — but logging out must not
 * simply bounce straight back into the dashboard. This screen keeps the staff
 * signed out (persisted in the browser) and offers two ways back in:
 *   1. Sign in with a real backend account (attaches a bearer token so
 *      protected screens read live data).
 *   2. "Masuk sebagai Staf HCD" — continue in the generic QA identity.
 */
export default function SignedOutPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  // const { login, loginWithSSO, continueAsGuest } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    const cleanedEmail = email.trim().toLowerCase();
    if (!cleanedEmail || !cleanedEmail.includes('@')) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    if (!password) {
      setError('Masukkan password Anda.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(cleanedEmail, password, rememberSession);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err?.message || 'Gagal masuk. Periksa email dan password Anda.');
    } finally {
      setBusy(false);
    }
  }

  // async function handleSSO() {
  //   setBusy(true);
  //   setError(null);
  //   try {
  //     const res = await loginWithSSO();
  //     if (!res) {
  //       setError('Microsoft 365 SSO tidak tersedia saat autentikasi dinonaktifkan.');
  //     }
  //   } catch (err) {
  //     setError(err?.message || 'Gagal memulai Microsoft 365 SSO.');
  //   } finally {
  //     setBusy(false);
  //   }
  // }

  // function handleGuest() {
  //   continueAsGuest();
  //   navigate('/dashboard', { replace: true });
  // }

  return (
    <main className="login-page auth-layout">
      <section className="hero-panel" aria-label="Informasi Portal BSI Maslahat">
        <img
          src="/assets/hero-bg.jpg"
          alt="Tim BSI Maslahat meninjau dokumen penyaluran bantuan HCD bersama pemohon"
          className="hero-image"
        />
        <div className="hero-overlay" aria-hidden="true" />

        <div className="hero-content">
          <h2 className="hero-title">
            <span className="only-mobile-tablet">Portal Penyaluran Bantuan HCD</span>
            <span className="only-desktop">Portal Tracking Penyaluran HCD</span>
          </h2>

          <p className="hero-description">
            <span className="only-mobile">
              Sistem internal BSI Maslahat hingga Tahap 10 review berkas dan status pencairan FSG.
            </span>
            <span className="only-tablet">
              Sistem internal BSI Maslahat untuk mencatat surat masuk hingga Tahap 10 review berkas
              pencairan sebelum ke FSG.
            </span>
            <span className="only-desktop">
              Sistem internal BSI Maslahat untuk memantau surat masuk, disposisi unit, asesmen,
              hingga review berkas dan status pencairan FSG.
            </span>
          </p>

          <p className="hero-access">
            <span className="only-tablet">Khusus pegawai BSI Maslahat</span>
            <span className="only-desktop">
              Akses khusus pegawai BSI Maslahat (Admin BSIM, Tim DBG, Unit CAG/CRG dan Direksi)
            </span>
          </p>
        </div>
      </section>

      <section className="form-panel" aria-label="Sesi keluar">
        <div className="form-container">
          <header className="form-header">
            <BrandLogo />
            <h1 className="form-title">Anda telah keluar</h1>
            <p className="form-subtitle">
              Sesi Anda di Portal Penyaluran HCD sudah berakhir. Masuk kembali dengan akun kantor.
            </p>
          </header>

          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <div className="field-group">
              <label htmlFor="signed-out-email" className="field-label">
                Email kantor
              </label>
              <input
                id="signed-out-email"
                name="email"
                type="email"
                className="field-input"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="nama@bsimaslahat.or.id"
                autoComplete="email"
                autoFocus
                disabled={busy}
              />
            </div>

            <div className="field-group">
              <div className="field-label-row">
                <label htmlFor="signed-out-password" className="field-label">
                  Password
                </label>
                <Link to="/reset-password" className="forgot-link">
                  Lupa password
                </Link>
              </div>
              <div className="password-wrapper">
                <input
                  id="signed-out-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  className="field-input field-input-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Masukkan password"
                  autoComplete="current-password"
                  disabled={busy}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff size={16}  strokeWidth={1.5}/> : <Eye size={16}  strokeWidth={1.5}/>}
                </button>
              </div>
            </div>

            <label className="remember-row" htmlFor="signed-out-remember">
              <input
                id="signed-out-remember"
                name="remember"
                type="checkbox"
                className="remember-checkbox-native"
                checked={rememberSession}
                onChange={(e) => setRememberSession(e.target.checked)}
                disabled={busy}
              />
              <span className="remember-checkbox-box" aria-hidden="true">
                {rememberSession ? <Check size={12} strokeWidth={1.5} /> : null}
              </span>
              <span className="remember-text">Ingat sesi login selama 8 jam di browser ini</span>
            </label>

            <button type="submit" className="login-btn-primary" disabled={busy}>
              <span>{busy ? 'Memproses…' : 'Masuk kembali'}</span>
              <ArrowRight size={16} strokeWidth={1.5} />
            </button>

            {error ? (
              <div role="alert" className="form-feedback is-error">
                <AlertTriangle size={16} strokeWidth={1.5} />
                <span>{error}</span>
              </div>
            ) : null}

            {/* Hidden for now: SSO and QA guest entry stay in the file.
            <div className="sso-divider" aria-hidden="true">
              <span>atau</span>
            </div>

            <button type="button" className="btn-sso" onClick={handleSSO} disabled={busy}>
              <svg width="18" height="18" viewBox="0 0 21 21" fill="none" aria-hidden="true">
                <rect x="1" y="1" width="9" height="9" fill="#F25022" />
                <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
                <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
                <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
              </svg>
              <span>Login dengan Microsoft 365 SSO</span>
            </button>

            <div className="sso-divider" aria-hidden="true">
              <span>mode QA (autentikasi dinonaktifkan)</span>
            </div>

            <button type="button" className="btn-sso" onClick={handleGuest} disabled={busy}>
              <LogIn size={16}  strokeWidth={1.5}/>
              <span>Masuk sebagai Staf HCD</span>
            </button>
            */}
          </form>
        </div>
      </section>
    </main>
  );
}
