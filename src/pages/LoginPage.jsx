import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Eye, EyeOff } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import '../styles/login.css';

export default function LoginPage() {
  const navigate = useNavigate();
  const {
    prefillEmail,
    authNotice,
    setAuthNotice,
    updatePrefillEmail,
    login,
    loginWithSSO
  } = useAuth();

  const [email, setEmail] = useState(prefillEmail || 'amil.erawan@bsimaslahat.or.id');
  const [password, setPassword] = useState('bsim-staff-2026');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [invalidField, setInvalidField] = useState(null);
  const [feedback, setFeedback] = useState(authNotice);

  function handleEmailChange(e) {
    const val = e.target.value;
    setEmail(val);
    updatePrefillEmail(val);
    if (invalidField === 'email') setInvalidField(null);
    if (feedback) {
      setFeedback(null);
      setAuthNotice(null);
    }
  }

  function handlePasswordChange(e) {
    setPassword(e.target.value);
    if (invalidField === 'password') setInvalidField(null);
    if (feedback) {
      setFeedback(null);
      setAuthNotice(null);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const cleaned = email.trim();

    if (!cleaned || !cleaned.includes('@')) {
      setInvalidField('email');
      setFeedback({
        variant: 'error',
        text: 'Mohon masukkan alamat email kantor BSI Maslahat yang valid.'
      });
      return;
    }

    if (!cleaned.toLowerCase().endsWith('@bsimaslahat.or.id')) {
      setInvalidField('email');
      setFeedback({
        variant: 'error',
        text: 'Gunakan email resmi dengan domain @bsimaslahat.or.id.'
      });
      return;
    }

    if (!password) {
      setInvalidField('password');
      setFeedback({
        variant: 'error',
        text: 'Password tidak boleh kosong.'
      });
      return;
    }

    login(cleaned, rememberSession);
    navigate('/dashboard');
  }

  function handleSSO() {
    loginWithSSO();
    navigate('/dashboard');
  }

  function handleForgotClick() {
    updatePrefillEmail(email);
  }

  return (
    <main className="login-page auth-layout">
      {/* Left / Top Hero Panel */}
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
              Sistem internal BSI Maslahat hingga Tahap 10 review berkas pencairan sebelum serah
              terima FSG.
            </span>
            <span className="only-tablet">
              Sistem internal BSI Maslahat untuk mencatat surat masuk hingga Tahap 10 review berkas
              pencairan sebelum ke FSG.
            </span>
            <span className="only-desktop">
              Sistem internal BSI Maslahat untuk mencatat surat masuk, memantau asesmen, review
              risiko DBG, persetujuan Direksi, hingga Tahap 10 review berkas pencairan sebelum
              diserahkan ke FSG.
            </span>
          </p>

          <p className="hero-access">
            <span className="only-tablet">Khusus pegawai BSI Maslahat</span>
            <span className="only-desktop">
              Akses khusus pegawai BSI Maslahat (Admin BSIM, Tim DBG, Unit CAG/CRG &amp; Direksi)
            </span>
          </p>
        </div>
      </section>

      {/* Right / Bottom Login Form Panel */}
      <section className="form-panel" aria-label="Form Login Akun Staff BSIM">
        <div className="form-container">
          <header className="form-header">
            <BrandLogo />

            <h1 className="form-title">Login Akun Staff BSIM</h1>

            <p className="form-subtitle">
              <span className="only-mobile">
                Gunakan email kantor atau akun Microsoft 365 SSO Anda.
              </span>
              <span className="only-tablet">Masuk dengan email kantor atau Microsoft 365 SSO.</span>
              <span className="only-desktop">
                Masuk menggunakan email kantor atau akun Microsoft 365 SSO Anda.
              </span>
            </p>
          </header>

          <form className="login-form" onSubmit={handleSubmit} noValidate>
            {/* Email Field */}
            <div className="field-group">
              <label htmlFor="email" className="field-label">
                Email Kantor (@bsimaslahat.or.id)
              </label>
              <input
                id="email"
                name="email"
                type="email"
                className={`field-input ${invalidField === 'email' ? 'is-invalid' : ''}`}
                value={email}
                onChange={handleEmailChange}
                placeholder="nama@bsimaslahat.or.id"
                autoComplete="email"
                required
              />
            </div>

            {/* Password Field */}
            <div className="field-group">
              <div className="field-label-row">
                <label htmlFor="password" className="field-label">
                  Password
                </label>
                <Link
                  to="/reset-password"
                  className="forgot-link"
                  onClick={handleForgotClick}
                >
                  Lupa Password?
                </Link>
              </div>
              <div className="password-wrapper">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  className={`field-input field-input-password ${
                    invalidField === 'password' ? 'is-invalid' : ''
                  }`}
                  value={password}
                  onChange={handlePasswordChange}
                  placeholder="Masukkan password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            {/* Remember Session Checkbox */}
            <label className="remember-row" htmlFor="remember-session">
              <input
                id="remember-session"
                name="remember"
                type="checkbox"
                className="remember-checkbox-native"
                checked={rememberSession}
                onChange={(e) => setRememberSession(e.target.checked)}
              />
              <span className="remember-checkbox-box" aria-hidden="true">
                {rememberSession ? <Check size={12} color="#ffffff" strokeWidth={2.5} /> : null}
              </span>
              <span className="remember-text">
                <span className="only-mobile">Ingat sesi login 8 jam di browser ini</span>
                <span className="only-tablet-desktop">
                  Ingat sesi login selama 8 jam di browser ini
                </span>
              </span>
            </label>

            {/* Primary Login Button */}
            <button type="submit" className="login-btn-primary">
              <span>Login ke Dashboard</span>
              <ArrowRight size={17} />
            </button>

            {/* Divider (Desktop Only) */}
            <div className="sso-divider" aria-hidden="true">
              <span>atau login dengan SSO kantor</span>
            </div>

            {/* Microsoft 365 SSO Button */}
            <button type="button" className="btn-sso" onClick={handleSSO}>
              <svg width="18" height="18" viewBox="0 0 21 21" fill="none" aria-hidden="true">
                <rect x="1" y="1" width="9" height="9" fill="#F25022" />
                <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
                <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
                <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
              </svg>
              <span>
                <span className="only-mobile-tablet">Login Microsoft 365 SSO</span>
                <span className="only-desktop">Login dengan Microsoft 365 SSO</span>
              </span>
            </button>

            {/* Public Portal Card */}
            <Link to="/portal-publik" className="public-card">
              <span className="public-card-label">
                <span className="only-mobile">Cek status pemohon (Publik)</span>
                <span className="only-tablet">Cek status bantuan pemohon?</span>
                <span className="only-desktop">Pemohon ingin cek status bantuan?</span>
              </span>
              <span className="public-card-action">
                <span className="only-tablet-desktop">Portal Publik</span>
                <ArrowRight size={16} />
              </span>
            </Link>

            {feedback ? (
              <div className={`form-feedback is-${feedback.variant}`} role="status" aria-live="polite">
                {feedback.text}
              </div>
            ) : null}
          </form>
        </div>
      </section>
    </main>
  );
}
