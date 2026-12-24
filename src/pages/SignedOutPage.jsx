import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Eye, EyeOff } from "lucide-react";
import BrandLogo from "../components/BrandLogo";
import Button from "../components/Button";
import Form from "../components/Form";
import FormField from "../components/FormField";
import InlineAlert from "../components/InlineAlert";
import { useAuth } from "../context/AuthContext";
import "../styles/login.css";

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

function staffError(err, fallback) {
  const message = String(err?.message || err || "").trim();
  if (!message || /\/api\/|https?:\/\//i.test(message)) return fallback;
  return message;
}

function emailFormatError(value) {
  const cleaned = value.trim();
  if (!cleaned) return "";
  if (!cleaned.includes("@") || !cleaned.split("@")[1]?.includes(".")) {
    return "Masukkan alamat email kantor yang valid.";
  }
  return "";
}

function passwordFormatError(value) {
  if (!value) return "";
  if (value.length < 8) return "Password minimal 8 karakter.";
  return "";
}

export default function SignedOutPage() {
  const navigate = useNavigate();
  const { login, prefillEmail, updatePrefillEmail } = useAuth();

  const [email, setEmail] = useState(prefillEmail || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [formErrors, setFormErrors] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [busy, setBusy] = useState(false);

  function handleEmailChange(e) {
    const val = e.target.value;
    setEmail(val);
    updatePrefillEmail?.(val);
    if (emailError) setEmailError("");
    setFormErrors((prev) =>
      prev.filter((item) => item.id !== "signed-out-email"),
    );
    if (feedback) setFeedback(null);
  }

  function handlePasswordChange(e) {
    setPassword(e.target.value);
    if (passwordError) setPasswordError("");
    setFormErrors((prev) =>
      prev.filter((item) => item.id !== "signed-out-password"),
    );
    if (feedback) setFeedback(null);
  }

  async function handleSubmit() {
    const nextEmailError = email.trim()
      ? emailFormatError(email)
      : "Email kantor wajib diisi.";
    const nextPasswordError = password
      ? passwordFormatError(password)
      : "Password wajib diisi.";
    const nextErrors = [];
    if (nextEmailError) {
      nextErrors.push({ id: "signed-out-email", message: nextEmailError });
    }
    if (nextPasswordError) {
      nextErrors.push({
        id: "signed-out-password",
        message: nextPasswordError,
      });
    }
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setFormErrors(nextErrors);
    if (nextErrors.length) return;

    setBusy(true);
    setFeedback(null);
    try {
      await login(email.trim().toLowerCase(), password, rememberSession);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setFeedback({
        tone: "error",
        text: staffError(err, "Email atau password tidak sesuai."),
      });
    } finally {
      setBusy(false);
    }
  }

  function handleForgotClick() {
    updatePrefillEmail?.(email);
  }

  return (
    <main className="login-page auth-layout">
      <section
        className="hero-panel"
        aria-label="Informasi Portal BSI Maslahat"
      >
        <img
          src="/assets/hero-bg.webp"
          alt="Tim BSI Maslahat meninjau dokumen penyaluran bantuan HCD bersama pemohon"
          className="hero-image"
        />
        <div className="hero-overlay" aria-hidden="true" />

        <div className="hero-content">
          <h2 className="hero-title">
            <span className="only-mobile-tablet">
              Portal Penyaluran Bantuan HCD
            </span>
            <span className="only-desktop">Portal Tracking Penyaluran HCD</span>
          </h2>

          <p className="hero-description">
            <span className="only-mobile">
              Sistem internal BSI Maslahat hingga Tahap 10 review berkas dan
              status pencairan FSG.
            </span>
            <span className="only-tablet">
              Sistem internal BSI Maslahat untuk mencatat surat masuk hingga
              Tahap 10 review berkas pencairan sebelum ke FSG.
            </span>
            <span className="only-desktop">
              Sistem internal BSI Maslahat untuk memantau surat masuk, disposisi
              unit, asesmen, hingga review berkas dan status pencairan FSG.
            </span>
          </p>

          <p className="hero-access">
            <span className="only-tablet">Khusus pegawai BSI Maslahat</span>
            <span className="only-desktop">
              Akses khusus pegawai BSI Maslahat (Admin BSIM, Tim DBG, Unit
              CAG/CRG & Direksi)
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
              Sesi Anda di Portal Penyaluran HCD sudah berakhir. Masuk kembali
              dengan akun kantor.
            </p>
          </header>

          <Form
            className="login-form"
            errors={formErrors}
            summaryTitle="Periksa isian masuk kembali berikut"
            submitting={busy}
            onSubmit={handleSubmit}
          >
            {feedback ? (
              <InlineAlert
                tone={feedback.tone}
                title="Masuk kembali belum berhasil"
                recovery="Periksa email dan password, lalu coba lagi. Nilai yang sudah diisi tetap ada."
              >
                {feedback.text}
              </InlineAlert>
            ) : null}

            <FormField
              id="signed-out-email"
              label="Email Kantor"
              required
              // helper="Gunakan alamat email kantor, contoh nama@bsimaslahat.or.id."
              error={emailError}
            >
              <input
                name="email"
                type="email"
                className="ui-input"
                value={email}
                onChange={handleEmailChange}
                onBlur={() => setEmailError(emailFormatError(email))}
                placeholder="nama@bsimaslahat.or.id"
                autoComplete="email"
                autoFocus
              />
            </FormField>

            <div className="login-password-block">
              <div className="field-label-row">
                <label className="ui-field-label" htmlFor="signed-out-password">
                  Password
                  <span className="ui-field-required" aria-hidden="true">
                    {" "}
                    *
                  </span>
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
                  id="signed-out-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  className={`ui-input field-input-password${
                    passwordError ? " is-invalid" : ""
                  }`}
                  value={password}
                  onChange={handlePasswordChange}
                  onBlur={() => setPasswordError(passwordFormatError(password))}
                  placeholder="Masukkan password"
                  autoComplete="current-password"
                  aria-invalid={passwordError ? true : undefined}
                  aria-describedby={
                    passwordError
                      ? "signed-out-password-helper signed-out-password-error"
                      : "signed-out-password-helper"
                  }
                  aria-required="true"
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? "Sembunyikan password" : "Tampilkan password"
                  }
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOff size={16} strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <Eye size={16} strokeWidth={1.5} aria-hidden="true" />
                  )}
                </button>
              </div>
              {/* <p className="ui-field-helper" id="signed-out-password-helper">
                Minimal 8 karakter. Password manager dan tempel diizinkan.
              </p> */}
              {passwordError ? (
                <p
                  className="ui-field-error"
                  id="signed-out-password-error"
                  role="alert"
                >
                  {passwordError}
                </p>
              ) : null}
            </div>

            <label className="remember-row" htmlFor="signed-out-remember">
              <input
                id="signed-out-remember"
                name="remember"
                type="checkbox"
                className="remember-checkbox-native"
                checked={rememberSession}
                onChange={(e) => setRememberSession(e.target.checked)}
              />
              <span className="remember-checkbox-box" aria-hidden="true">
                {rememberSession ? <Check size={12} strokeWidth={1.5} /> : null}
              </span>
              <span className="remember-text">
                <span className="only-mobile">
                  Ingat sesi login 8 jam di browser ini
                </span>
                <span className="only-tablet-desktop">
                  Ingat sesi login selama 8 jam di browser ini
                </span>
              </span>
            </label>

            <Button
              variant="primary"
              type="submit"
              className="login-btn-primary"
              loading={busy}
              pendingLabel="Memproses masuk"
            >
              Masuk kembali
            </Button>
          </Form>
        </div>
      </section>
    </main>
  );
}
