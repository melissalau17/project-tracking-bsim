import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Check, Clock } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/api';
import '../styles/reset-password.css';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlToken = searchParams.get('token') || '';
  const { user, prefillEmail, updatePrefillEmail, logout, saveLocalDraft, authEnabled } = useAuth();

  const [email, setEmail] = useState(prefillEmail || user?.email || '');
  const [resetToken, setResetToken] = useState(urlToken);
  const [newPassword, setNewPassword] = useState('');
  const [resetMode, setResetMode] = useState(Boolean(urlToken));
  const [isInvalid, setIsInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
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
    if (busy) return;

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
      setBusy(true);
      try {
        await authApi.resetPassword(resetToken.trim(), newPassword);
        setStatus({
          variant: 'success',
          customText: 'Password berhasil diperbarui. Silakan login kembali dengan password baru.'
        });
      } catch (err) {
        setIsInvalid(true);
        setStatus({
          variant: 'error',
          customText:
            err?.statusCode === 401
              ? 'Token reset tidak berlaku. Kirim ulang link reset.'
              : err?.message || 'Token reset tidak berlaku. Kirim ulang link reset.'
        });
      } finally {
        setBusy(false);
      }
      return;
    }

    const cleaned = email.trim().toLowerCase();

    if (!cleaned || !cleaned.includes('@') || !cleaned.split('@')[1]?.includes('.')) {
      setIsInvalid(true);
      setStatus({
        variant: 'error',
        customText: 'Mohon masukkan alamat email yang valid.'
      });
      return;
    }

    updatePrefillEmail(cleaned);
    setBusy(true);
    try {
      await authApi.forgotPassword(cleaned);
      setStatus({
        variant: 'success',
        customText: `Jika akun terdaftar, token reset dikirim ke ${cleaned} (berlaku 15 menit). Cek folder Inbox atau Junk jika belum masuk.`
      });
    } catch (err) {
      setIsInvalid(true);
      setStatus({
        variant: 'error',
        customText: err?.message || 'Gagal mengirim permintaan reset password.'
      });
    } finally {
      setBusy(false);
    }
  }

  function handleSaveDraft() {
    saveLocalDraft(email);
    setDraftSaved(true);
  }

  function handleRelogin() {
    updatePrefillEmail(email);
    logout('timeout');
    if (authEnabled) navigate('/login');
    else navigate('/dashboard');
  }

  return (
    <div className="reset-page">
      <header className="reset-topbar">
        <div className="reset-topbar-inner">
          <Link
            to="/login"
            className="reset-back"
            aria-label="Kembali ke login"
            onClick={() => updatePrefillEmail(email)}
          >
            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Kembali ke login</span>
          </Link>

          <Link
            to="/login"
            className="reset-logo-link"
            onClick={() => updatePrefillEmail(email)}
          >
            <BrandLogo variant="compact" />
          </Link>
        </div>
      </header>

      <main className="reset-main">
        <div className="reset-container">
          <section className="reset-card" aria-labelledby="reset-heading">
            <div className="reset-media">
              <img
                src="/assets/reset-security.jpg"
                alt="Ilustrasi keamanan akun BSI Maslahat dengan perisai, amplop, dan kunci"
                className="reset-illustration"
              />
            </div>

            <div className="reset-body">
              <p className="reset-eyebrow">Keamanan akun staf</p>

              <h1 id="reset-heading" className="reset-title">
                Reset password
              </h1>

              <p className="reset-description">
                {resetMode
                  ? 'Masukkan token dari email, lalu buat password baru. Token berlaku 15 menit.'
                  : 'Masukkan email akun staf. Token reset sekali pakai dikirim ke email itu dan berlaku 15 menit.'}
              </p>

              <form className="reset-form" onSubmit={handleSubmit} noValidate>
                {resetMode ? (
                  <>
                    <label htmlFor="reset-token" className="reset-label">
                      Token reset
                    </label>
                    <input
                      id="reset-token"
                      type="text"
                      className={`reset-input ${isInvalid ? 'is-invalid' : ''}`}
                      value={resetToken}
                      onChange={(e) => {
                        setResetToken(e.target.value);
                        if (isInvalid) setIsInvalid(false);
                      }}
                      placeholder="Token dari email"
                      autoComplete="one-time-code"
                      aria-invalid={isInvalid || undefined}
                    />
                    <p className="reset-helper">20 sampai 200 karakter</p>

                    <label htmlFor="reset-new-password" className="reset-label">
                      Password baru
                    </label>
                    <input
                      id="reset-new-password"
                      type="password"
                      className={`reset-input ${isInvalid ? 'is-invalid' : ''}`}
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (isInvalid) setIsInvalid(false);
                      }}
                      placeholder="Minimal 8 karakter"
                      autoComplete="new-password"
                      aria-invalid={isInvalid || undefined}
                    />
                  </>
                ) : (
                  <>
                    <label htmlFor="reset-email" className="reset-label">
                      Email akun staf
                    </label>
                    <input
                      id="reset-email"
                      name="email"
                      type="email"
                      className={`reset-input ${isInvalid ? 'is-invalid' : ''}`}
                      value={email}
                      onChange={handleEmailChange}
                      placeholder="Email kantor"
                      autoComplete="email"
                      required
                      aria-invalid={isInvalid || undefined}
                    />
                  </>
                )}

                <button type="submit" className="reset-btn-primary" disabled={busy}>
                  {busy
                    ? 'Memproses…'
                    : resetMode
                      ? 'Simpan password baru'
                      : 'Kirim token reset'}
                </button>

                <button
                  type="button"
                  className="reset-mode-toggle"
                  onClick={() => {
                    setResetMode((prev) => !prev);
                    setIsInvalid(false);
                    setStatus({ variant: 'success', customText: null });
                  }}
                >
                  {resetMode
                    ? 'Kembali ke kirim token lewat email'
                    : 'Sudah punya token? Atur password baru'}
                </button>

                {status.customText ? (
                  <div
                    className={`reset-status is-${status.variant}`}
                    role="status"
                    aria-live="polite"
                  >
                    <span className="reset-status-icon" aria-hidden="true">
                      {status.variant === 'error' ? (
                        <AlertCircle size={16} strokeWidth={1.5} />
                      ) : (
                        <Check size={16} strokeWidth={1.5} />
                      )}
                    </span>
                    <span>{status.customText}</span>
                  </div>
                ) : null}
              </form>
            </div>
          </section>

          <section className="reset-timeout" aria-labelledby="timeout-heading">
            <div className="reset-timeout-main">
              <span className="reset-timeout-icon" aria-hidden="true">
                <Clock size={16} strokeWidth={1.5} />
              </span>
              <div>
                <p className="reset-timeout-eyebrow">Sesi berakhir setelah 30 menit tidak aktif</p>
                <h2 id="timeout-heading" className="reset-timeout-title">
                  Sesi login telah berakhir
                </h2>
                <p className="reset-timeout-copy">
                  Portal keluar otomatis untuk melindungi data rekening pemohon. Draft terakhir tetap di browser.
                </p>
              </div>
            </div>

            <div className="reset-timeout-actions">
              <button
                type="button"
                className={`reset-btn-secondary ${draftSaved ? 'is-saved' : ''}`}
                onClick={handleSaveDraft}
              >
                {draftSaved ? 'Draft tersimpan' : 'Simpan draft lokal'}
              </button>
              <button
                type="button"
                className="reset-btn-secondary"
                onClick={handleRelogin}
              >
                Login ulang
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
