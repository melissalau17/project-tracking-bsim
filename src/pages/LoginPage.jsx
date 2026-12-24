import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Check, Eye, EyeOff } from "lucide-react";
import BrandLogo from "../components/BrandLogo";
import Button from "../components/Button";
import Form from "../components/Form";
import FormField from "../components/FormField";
import InlineAlert from "../components/InlineAlert";
import { useAuth } from "../context/AuthContext";
import { DEV_BYPASS_ACCOUNT, DEV_BYPASS_AUTH } from "../lib/devAuth";
import "../styles/login.css";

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

export default function LoginPage() {
  const navigate = useNavigate();
  const {
    prefillEmail,
    authNotice,
    setAuthNotice,
    updatePrefillEmail,
    login,
    loginWithSSO,
    isAuthenticated,
    signedOut,
  } = useAuth();

  const [email, setEmail] = useState(
    DEV_BYPASS_AUTH ? DEV_BYPASS_ACCOUNT.email : prefillEmail || "",
  );
  const [password, setPassword] = useState(
    DEV_BYPASS_AUTH ? DEV_BYPASS_ACCOUNT.password : "",
  );
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [formErrors, setFormErrors] = useState([]);
  const [feedback, setFeedback] = useState(authNotice);
  const [submitting, setSubmitting] = useState(false);
  const [ssoSubmitting, setSsoSubmitting] = useState(false);

  // QA bypass: never sit on the login form once a session exists. When the
  // user explicitly signed out, stay on the form so they can type credentials.
  // `isAuthenticated` stays true while auth is disabled (so data keeps cache),
  // so the `signedOut` check must come first.
  useEffect(() => {
    if (!signedOut && isAuthenticated)
      navigate("/dashboard", { replace: true });
  }, [isAuthenticated, signedOut, navigate]);

  function clearNotice() {
    if (feedback) {
      setFeedback(null);
      setAuthNotice(null);
    }
  }

  function handleEmailChange(e) {
    const val = e.target.value;
    setEmail(val);
    updatePrefillEmail?.(val);
    if (emailError) setEmailError("");
    setFormErrors((prev) => prev.filter((item) => item.id !== "login-email"));
    clearNotice();
  }

  function handlePasswordChange(e) {
    setPassword(e.target.value);
    if (passwordError) setPasswordError("");
    setFormErrors((prev) =>
      prev.filter((item) => item.id !== "login-password"),
    );
    clearNotice();
  }

  function handleEmailBlur() {
    setEmailError(emailFormatError(email));
  }

  function handlePasswordBlur() {
    setPasswordError(passwordFormatError(password));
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
      nextErrors.push({ id: "login-email", message: nextEmailError });
    }
    if (nextPasswordError) {
      nextErrors.push({ id: "login-password", message: nextPasswordError });
    }
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setFormErrors(nextErrors);
    if (nextErrors.length) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      await login(email.trim(), password, rememberSession);
      navigate("/dashboard");
    } catch (err) {
      setFeedback({
        variant: "error",
        text: staffError(err, "Email atau password tidak sesuai."),
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSSO() {
    const params = new URLSearchParams(window.location.search);
    const assertion = params.get("assertion");
    setSsoSubmitting(true);
    setFeedback(null);
    try {
      const res = await loginWithSSO(assertion || null);
      if (!res?.redirected) {
        navigate("/dashboard");
      }
    } catch (err) {
      setFeedback({
        variant: "error",
        text: staffError(
          err,
          "Login Microsoft 365 SSO belum bisa dimulai. Coba lagi atau masuk dengan email kantor.",
        ),
      });
    } finally {
      setSsoSubmitting(false);
    }
  }

  function handleForgotClick() {
    updatePrefillEmail?.(email);
  }

  const busy = submitting || ssoSubmitting;
  const noticeTone =
    feedback?.variant === "error"
      ? "error"
      : feedback?.variant === "success"
        ? "success"
        : "info";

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
              status pencairan FSG
            </span>
            <span className="only-tablet">
              Sistem internal BSI Maslahat untuk mencatat surat masuk hingga
              Tahap 10 review berkas pencairan sebelum ke FSG
            </span>
            <span className="only-desktop">
              Sistem internal BSI Maslahat untuk memantau surat masuk, disposisi
              unit, asesmen, hingga review berkas dan status pencairan FSG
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

      <section className="form-panel" aria-label="Form Login Akun Staff BSIM">
        <div className="form-container">
          <header className="form-header">
            <BrandLogo />

            <h1 className="form-title">Login Akun Staff BSIM</h1>

            <p className="form-subtitle">
              <span className="only-mobile">
                Gunakan email kantor atau akun Microsoft 365 SSO Anda
              </span>
              <span className="only-tablet">
                Masuk dengan email kantor atau Microsoft 365 SSO
              </span>
              <span className="only-desktop">
                Masuk menggunakan email kantor atau Microsoft 365 SSO.
              </span>
            </p>
          </header>

          <Form
            className="login-form"
            errors={formErrors}
            summaryTitle="Periksa isian login berikut"
            submitting={busy}
            onSubmit={handleSubmit}
          >
            {feedback ? (
              <InlineAlert
                tone={noticeTone}
                title={
                  noticeTone === "error"
                    ? "Login belum berhasil"
                    : "Informasi sesi"
                }
                recovery={
                  noticeTone === "error"
                    ? "Periksa email dan password, lalu coba lagi. Nilai yang sudah diisi tetap ada."
                    : "Masuk kembali dengan email kantor atau Microsoft 365 SSO."
                }
              >
                {feedback.text}
              </InlineAlert>
            ) : null}

            <FormField
              id="login-email"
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
                onBlur={handleEmailBlur}
                placeholder="nama@bsimaslahat.or.id"
                autoComplete="email"
                autoFocus
              />
            </FormField>

            <div className="login-password-block">
              <div className="field-label-row">
                <label className="ui-field-label" htmlFor="login-password">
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
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  className={`ui-input field-input-password${
                    passwordError ? " is-invalid" : ""
                  }`}
                  value={password}
                  onChange={handlePasswordChange}
                  onBlur={handlePasswordBlur}
                  placeholder="Masukkan password"
                  autoComplete="current-password"
                  aria-invalid={passwordError ? true : undefined}
                  aria-describedby={
                    passwordError
                      ? "login-password-helper login-password-error"
                      : "login-password-helper"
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
              {/* <p className="ui-field-helper" id="login-password-helper">
                Minimal 8 karakter. Password manager dan tempel diizinkan.
              </p> */}
              {passwordError ? (
                <p
                  className="ui-field-error"
                  id="login-password-error"
                  role="alert"
                >
                  {passwordError}
                </p>
              ) : null}
            </div>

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
              loading={submitting}
              pendingLabel="Memproses login"
              disabled={ssoSubmitting}
            >
              Login ke Dashboard
              <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </Button>

            <div className="sso-divider" aria-hidden="true">
              <span>atau login dengan SSO kantor</span>
            </div>

            <Button
              variant="secondary"
              className="btn-sso"
              loading={ssoSubmitting}
              pendingLabel="Membuka SSO"
              disabled={submitting}
              onClick={handleSSO}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 21 21"
                fill="none"
                aria-hidden="true"
              >
                <rect x="1" y="1" width="9" height="9" fill="#F25022" />
                <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
                <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
                <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
              </svg>
              <span>
                <span className="only-mobile-tablet">
                  Login Microsoft 365 SSO
                </span>
                <span className="only-desktop">
                  Login dengan Microsoft 365 SSO
                </span>
              </span>
            </Button>
          </Form>
        </div>
      </section>
    </main>
  );
}
