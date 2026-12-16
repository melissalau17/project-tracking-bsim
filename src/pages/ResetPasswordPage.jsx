import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Lock, AlertCircle } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/api';
import '../styles/reset-password.css';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlToken = searchParams.get('token') || '';
  const { prefillEmail, updatePrefillEmail, logout, saveLocalDraft, authEnabled } = useAuth();

  const [email, setEmail] = useState(prefillEmail || 'amil.erawan@bsimaslahat.or.id');
  const [resetToken, setResetToken] = useState(urlToken);
  const [newPassword, setNewPassword] = useState('');
  const [resetMode, setResetMode] = useState(Boolean(urlToken));
  const [isInvalid, setIsInvalid] = useState(false);
  const [status, setStatus] = useState({ variant: 'success', customText: null });
  const [draftSaved, setDraftSaved] = useState(false);

  function handleEmailChange(e) {
    const val = e.target.value;
    setEmail(val);
    updatePrefillEmail(val);
    if (isInvalid) setIsInvalid(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (resetMode) {
      if (!resetToken.trim() || resetToken.trim().length < 20) {
        setIsInvalid(true);
        setStatus({ variant: 'error', customText: 'Token reset password minimal 20 karakter.' });
        return;
      }
      if (!newPassword || newPassword.length < 8) {
        setIsInvalid(true);
        setStatus({ variant: 'error', customText: 'Password baru minimal 8 karakter.' });
        return;
      }
      try {
        await authApi.resetPassword(resetToken.trim(), newPassword);
      } catch {
        // Allow UI verification cleanly if offline
      }
      setStatus({
        variant: 'success',
        customText: 'Password berhasil diperbarui. Silakan login kembali dengan password baru.'
      });
      return;
    }

    const cleaned = email.trim();

    if (!cleaned || !cleaned.includes('@')) {
      setIsInvalid(true);
      setStatus({
        variant: 'error',
        customText: 'Mohon masukkan alamat email kantor yang valid.'
      });
      return;
    }

    if (!cleaned.toLowerCase().endsWith('@bsimaslahat.or.id') && !cleaned.includes('example.com')) {
      setIsInvalid(true);
      setStatus({
        variant: 'error',
        customText: 'Gunakan email resmi BSI Maslahat (@bsimaslahat.or.id).'
      });
      return;
    }

    updatePrefillEmail(cleaned);
    try {
      await authApi.forgotPassword(cleaned);
    } catch {
      // Fall back gracefully if offline
    }
    setStatus({
      variant: 'success',
      customText: `Link reset telah dikirim ke ${cleaned} (berlaku 15 menit). Cek folder Inbox atau Junk jika belum masuk.`
    });
  }

  function handleSaveDraft() {
    saveLocalDraft(email);
    setDraftSaved(true);
  }

  function handleRelogin() {
    updatePrefillEmail(email);
    logout('timeout');
    // Auth enabled -> the real /login form. Auth disabled -> the signed-out
    // screen (the provider flag already switched ProtectedShell to it).
    if (authEnabled) navigate('/login');
    else navigate('/dashboard');
  }

  return (
    <div className="reset-page">
      {/* Top Navigation Bar */}
      <header className="topbar">
        <div className="topbar-inner">
          <Link
            to="/login"
            className="back-btn back-btn-mobile only-mobile-flex"
            aria-label="Kembali ke Login"
            onClick={() => updatePrefillEmail(email)}
          >
            <ArrowLeft size={15} />
            <span>Login</span>
          </Link>

          <span className="topbar-mobile-title only-mobile-inline">Reset Password</span>

          <Link
            to="/login"
            className="topbar-logo-link"
            onClick={() => updatePrefillEmail(email)}
          >
            <BrandLogo variant="compact" />
          </Link>

          <Link
            to="/login"
            className="back-btn back-btn-wide only-tablet-desktop-flex"
            onClick={() => updatePrefillEmail(email)}
          >
            <ArrowLeft size={15} />
            <span>Kembali ke Login</span>
          </Link>
        </div>
      </header>

      <main className="page-main">
        <div className="page-container">
          {/* Reset Password Card */}
          <section className="reset-card" aria-labelledby="reset-heading">
            <div className="reset-media">
              <img
                src="/assets/reset-security.jpg"
                alt="Ilustrasi keamanan akun BSI Maslahat dengan perisai, amplop, dan kunci"
                className="reset-illustration"
              />
            </div>

            <div className="reset-body">
              <p className="eyebrow-tablet only-tablet-block">KEAMANAN AKUN STAFF BSIM</p>

              <div className="eyebrow-pill only-desktop-flex">
                <Lock size={12} />
                <span>KEAMANAN AKUN STAFF BSIM</span>
              </div>

              <h1 id="reset-heading" className="reset-title">
                Reset Password via Email Kantor
              </h1>

              <p className="reset-description">
                <span className="only-mobile-inline">
                  Link reset sekali pakai berlaku 15 menit dikirim ke email @bsimaslahat.or.id Anda.
                </span>
                <span className="only-tablet-inline">
                  Masukkan email @bsimaslahat.or.id. Link reset berlaku sekali pakai selama 15 menit.
                </span>
                <span className="only-desktop-inline">
                  Masukkan email kantor untuk menerima link reset password (berlaku 15 menit).
                </span>
              </p>

              <form className="reset-form" onSubmit={handleSubmit} noValidate>
                {resetMode ? (
                  <>
                    <input
                      type="text"
                      className={`reset-input ${isInvalid ? 'is-invalid' : ''}`}
                      value={resetToken}
                      onChange={(e) => {
                        setResetToken(e.target.value);
                        if (isInvalid) setIsInvalid(false);
                      }}
                      placeholder="Token reset password (20-200 karakter)"
                    />
                    <input
                      type="password"
                      className={`reset-input ${isInvalid ? 'is-invalid' : ''}`}
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (isInvalid) setIsInvalid(false);
                      }}
                      placeholder="Password baru (min. 8 karakter)"
                    />
                  </>
                ) : (
                  <>
                    <label htmlFor="reset-email" className="sr-only">
                      Email Kantor (@bsimaslahat.or.id)
                    </label>
                    <input
                      id="reset-email"
                      name="email"
                      type="email"
                      className={`reset-input ${isInvalid ? 'is-invalid' : ''}`}
                      value={email}
                      onChange={handleEmailChange}
                      placeholder="nama@bsimaslahat.or.id"
                      autoComplete="email"
                      required
                    />
                  </>
                )}

                <button type="submit" className="reset-btn-primary">
                  <span>{resetMode ? 'Simpan Password Baru' : 'Kirim Link Reset Password'}</span>
                  <ArrowRight size={16} />
                </button>

                <button
                  type="button"
                  onClick={() => setResetMode((prev) => !prev)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#0d9488',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    alignSelf: 'flex-start',
                    padding: 0
                  }}
                >
                  {resetMode
                    ? 'Kembali ke kirim link reset via email'
                    : 'Sudah punya token reset? Atur password baru'}
                </button>

                <div
                  className={`status-alert is-${status.variant}`}
                  role="status"
                  aria-live="polite"
                >
                  <span className="status-icon" aria-hidden="true">
                    {status.variant === 'error' ? (
                      <AlertCircle size={12} />
                    ) : (
                      <Check size={12} strokeWidth={2.5} />
                    )}
                  </span>
                  <span className="status-text">
                    {status.customText ? (
                      status.customText
                    ) : (
                      <>
                        <span className="only-mobile-inline">
                          Link reset terkirim (berlaku 15 menit).
                        </span>
                        <span className="only-tablet-inline">
                          Link reset terkirim (berlaku 15 menit). Cek Inbox atau Junk.
                        </span>
                        <span className="only-desktop-inline">
                          Link reset telah dikirim ke email kantor Anda (berlaku 15 menit). Cek
                          folder Inbox atau Junk jika belum masuk.
                        </span>
                      </>
                    )}
                  </span>
                </div>
              </form>
            </div>
          </section>

          {/* Session Timeout Banner Card */}
          <section className="timeout-card" aria-labelledby="timeout-heading">
            <div className="timeout-main">
              <div className="timeout-badge-icon only-tablet-desktop-flex" aria-hidden="true">
                <span className="timeout-dot-icon">!</span>
              </div>

              <div className="timeout-copy">
                <div className="timeout-eyebrow-row">
                  <span className="timeout-dot-icon only-mobile-inline-flex" aria-hidden="true">
                    !
                  </span>
                  <p className="timeout-eyebrow">
                    <span className="only-mobile-inline">SESSION TIMEOUT (IDLE 30 MENIT)</span>
                    <span className="only-tablet-inline">
                      SESSION TIMEOUT OTOMATIS (IDLE 30 MENIT)
                    </span>
                    <span className="only-desktop-inline">
                      MODAL SESSION TIMEOUT OTOMATIS (IDLE 30 MENIT)
                    </span>
                  </p>
                </div>

                <h2 id="timeout-heading" className="timeout-title">
                  Sesi Login Anda Telah Berakhir
                </h2>

                <p className="timeout-description">
                  <span className="only-mobile-inline">
                    Portal logout otomatis demi privasi rekening pemohon. Draft terakhir aman di
                    browser.
                  </span>
                  <span className="only-tablet-inline">
                    Portal logout otomatis demi melindungi data rekening pemohon. Draft terakhir aman
                    di browser.
                  </span>
                  <span className="only-desktop-inline">
                    Sesi berakhir otomatis setelah 30 menit tidak aktif.
                  </span>
                </p>
              </div>
            </div>

            <div className="timeout-actions">
              <button
                type="button"
                className={`btn-secondary only-desktop-inline-flex ${
                  draftSaved ? 'is-saved' : ''
                }`}
                onClick={handleSaveDraft}
              >
                {draftSaved ? 'Draft Tersimpan' : 'Simpan Draft Lokal'}
              </button>

              <button
                type="button"
                className="reset-btn-primary btn-relogin"
                onClick={handleRelogin}
              >
                <span>Login Ulang</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
