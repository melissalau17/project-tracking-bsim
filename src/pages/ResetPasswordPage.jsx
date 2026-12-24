import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Clock, Lock } from "lucide-react";
import BrandLogo from "../components/BrandLogo";
import Button from "../components/Button";
import ConfirmDialog from "../components/ConfirmDialog";
import Form from "../components/Form";
import FormField from "../components/FormField";
import InlineAlert from "../components/InlineAlert";
import { useAuth } from "../context/AuthContext";
import { authApi } from "../services/api";
import "../styles/reset-password.css";

function staffError(err, fallback) {
  const message = String(err?.message || err || "").trim();
  if (!message || /\/api\/|https?:\/\//i.test(message)) return fallback;
  return message;
}

function emailFormatError(value) {
  const cleaned = value.trim();
  if (!cleaned) return "";
  if (!cleaned.includes("@") || !cleaned.split("@")[1]?.includes(".")) {
    return "Masukkan alamat email akun staf yang valid.";
  }
  return "";
}

function tokenFormatError(value) {
  const cleaned = value.trim();
  if (!cleaned) return "";
  if (cleaned.length < 20) return "Token reset password minimal 20 karakter.";
  return "";
}

function passwordFormatError(value) {
  if (!value) return "";
  if (value.length < 8) return "Password baru minimal 8 karakter.";
  return "";
}

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlToken = searchParams.get("token") || "";
  const {
    user,
    prefillEmail,
    updatePrefillEmail,
    logout,
    saveLocalDraft,
    authEnabled,
  } = useAuth();

  const initialEmail = prefillEmail || user?.email || "";
  const [baselineEmail] = useState(initialEmail);
  const [baselineToken] = useState(urlToken);
  const [email, setEmail] = useState(initialEmail);
  const [resetToken, setResetToken] = useState(urlToken);
  const [newPassword, setNewPassword] = useState("");
  const [resetMode, setResetMode] = useState(Boolean(urlToken));
  const [emailError, setEmailError] = useState("");
  const [tokenError, setTokenError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [formErrors, setFormErrors] = useState([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const [draftSaved, setDraftSaved] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveTo, setLeaveTo] = useState("/login");

  const dirty =
    email.trim() !== baselineEmail.trim() ||
    resetToken.trim() !== baselineToken.trim() ||
    Boolean(newPassword);

  function rememberEmail(value) {
    updatePrefillEmail?.(value);
  }

  function clearFieldError(id) {
    setFormErrors((prev) => prev.filter((item) => item.id !== id));
    if (status?.tone === "error") setStatus(null);
  }

  function handleEmailChange(e) {
    const val = e.target.value;
    setEmail(val);
    rememberEmail(val);
    if (emailError) setEmailError("");
    clearFieldError("reset-email");
  }

  function requestLeave(event, to) {
    rememberEmail(email);
    if (!dirty) return;
    event.preventDefault();
    setLeaveTo(to);
    setLeaveOpen(true);
  }

  function validateRequest() {
    const nextEmailError = email.trim()
      ? emailFormatError(email)
      : "Email akun staf wajib diisi.";
    setEmailError(nextEmailError);
    const nextErrors = nextEmailError
      ? [{ id: "reset-email", message: nextEmailError }]
      : [];
    setFormErrors(nextErrors);
    return nextErrors.length === 0;
  }

  function validateReset() {
    const nextTokenError = resetToken.trim()
      ? tokenFormatError(resetToken)
      : "Token reset wajib diisi.";
    const nextPasswordError = newPassword
      ? passwordFormatError(newPassword)
      : "Password baru wajib diisi.";
    const nextErrors = [];
    if (nextTokenError) {
      nextErrors.push({ id: "reset-token", message: nextTokenError });
    }
    if (nextPasswordError) {
      nextErrors.push({ id: "reset-new-password", message: nextPasswordError });
    }
    setTokenError(nextTokenError);
    setPasswordError(nextPasswordError);
    setFormErrors(nextErrors);
    return nextErrors.length === 0;
  }

  function handleSubmit() {
    if (resetMode) {
      if (!validateReset()) return;
      setPendingConfirm({
        title: "Simpan password baru?",
        impact:
          "Password akun staf akan diganti. Token reset hanya berlaku sekali.",
        confirmLabel: "Simpan password baru",
        tone: "destructive",
        run: saveNewPassword,
      });
      return;
    }

    if (!validateRequest()) return;
    const cleaned = email.trim().toLowerCase();
    setPendingConfirm({
      title: `Kirim token reset ke ${cleaned}?`,
      impact: `Token sekali pakai dikirim ke ${cleaned} dan berlaku 15 menit.`,
      confirmLabel: "Kirim token reset",
      tone: "primary",
      run: () => sendResetToken(cleaned),
    });
  }

  async function sendResetToken(cleaned) {
    rememberEmail(cleaned);
    setBusy(true);
    setStatus(null);
    try {
      await authApi.forgotPassword(cleaned);
      setPendingConfirm(null);
      setStatus({
        tone: "success",
        title: "Permintaan reset dikirim",
        text: `Jika akun terdaftar, token reset dikirim ke ${cleaned} (berlaku 15 menit). Cek folder Inbox atau Junk jika belum masuk.`,
        recovery: "Setelah token masuk, pilih Sudah punya token untuk membuat password baru.",
      });
    } catch (err) {
      setPendingConfirm(null);
      setStatus({
        tone: "error",
        title: "Token reset belum terkirim",
        text: staffError(err, "Gagal mengirim permintaan reset password."),
        recovery: "Periksa email akun staf, lalu kirim ulang. Nilai yang sudah diisi tetap ada.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function saveNewPassword() {
    setBusy(true);
    setStatus(null);
    try {
      await authApi.resetPassword(resetToken.trim(), newPassword);
      setPendingConfirm(null);
      setStatus({
        tone: "success",
        title: "Password berhasil diperbarui",
        text: "Silakan login kembali dengan password baru.",
        recovery: "Kembali ke login, lalu masuk dengan password yang baru disimpan.",
      });
    } catch (err) {
      setPendingConfirm(null);
      setStatus({
        tone: "error",
        title: "Password baru belum tersimpan",
        text:
          err?.statusCode === 401
            ? "Token reset tidak berlaku. Kirim ulang link reset."
            : staffError(err, "Token reset tidak berlaku. Kirim ulang link reset."),
        recovery: "Minta token baru jika token kedaluwarsa. Isian password tetap ada.",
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
    rememberEmail(email);
    logout("timeout");
    if (authEnabled) navigate("/login");
    else navigate("/dashboard");
  }

  return (
    <div className="reset-page">
      <header className="reset-topbar">
        <div className="reset-topbar-inner">
          <Link
            to="/login"
            className="reset-logo-link"
            aria-label="Kembali ke login"
            onClick={(event) => requestLeave(event, "/login")}
          >
            <BrandLogo variant="compact" />
          </Link>

          <Link
            to="/login"
            className="reset-back"
            aria-label="Kembali ke Login"
            onClick={(event) => requestLeave(event, "/login")}
          >
            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Kembali ke Login</span>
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
              <p className="reset-eyebrow">
                <Lock size={12} strokeWidth={1.5} aria-hidden="true" />
                KEAMANAN AKUN STAFF BSIM
              </p>

              <h1 id="reset-heading" className="reset-title">
                {resetMode ? "Atur Password Baru" : "Reset Password via Email Kantor"}
              </h1>

              <p className="reset-description">
                {resetMode
                  ? "Masukkan token dari email, lalu buat password baru. Token berlaku 15 menit."
                  : "Masukkan email kantor untuk menerima link reset password (berlaku 15 menit)."}
              </p>

              <Form
                className="reset-form"
                errors={formErrors}
                summaryTitle="Periksa isian reset password berikut"
                submitting={busy}
                onSubmit={handleSubmit}
              >
                {status ? (
                  <InlineAlert
                    tone={status.tone}
                    title={status.title}
                    recovery={status.recovery}
                  >
                    {status.text}
                  </InlineAlert>
                ) : null}

                <p className="reset-required-legend">Kolom bertanda * wajib diisi.</p>

                {resetMode ? (
                  <>
                    <FormField
                      id="reset-token"
                      label="Token reset"
                      required
                      helper="Salin token dari email. Token berlaku 15 menit dan hanya sekali pakai."
                      error={tokenError}
                    >
                      <input
                        type="text"
                        className="ui-input"
                        value={resetToken}
                        onChange={(e) => {
                          setResetToken(e.target.value);
                          if (tokenError) setTokenError("");
                          clearFieldError("reset-token");
                        }}
                        onBlur={() => setTokenError(tokenFormatError(resetToken))}
                        placeholder="Token dari email"
                        autoComplete="one-time-code"
                      />
                    </FormField>

                    <FormField
                      id="reset-new-password"
                      label="Password baru"
                      required
                      helper="Minimal 8 karakter. Password manager dan tempel diizinkan."
                      error={passwordError}
                    >
                      <input
                        type="password"
                        className="ui-input"
                        value={newPassword}
                        onChange={(e) => {
                          setNewPassword(e.target.value);
                          if (passwordError) setPasswordError("");
                          clearFieldError("reset-new-password");
                        }}
                        onBlur={() => setPasswordError(passwordFormatError(newPassword))}
                        placeholder="Minimal 8 karakter"
                        autoComplete="new-password"
                      />
                    </FormField>
                  </>
                ) : (
                  <FormField
                    id="reset-email"
                    label="Email Kantor"
                    required
                    helper="Gunakan email kantor yang terdaftar, contoh nama@bsimaslahat.or.id."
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
                    />
                  </FormField>
                )}

                <Button
                  variant="primary"
                  type="submit"
                  className="reset-btn-primary"
                  loading={busy}
                  pendingLabel="Memproses"
                >
                  {resetMode ? "Simpan password baru" : "Kirim Link Reset Password"}
                  {resetMode ? null : (
                    <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                  )}
                </Button>

                <button
                  type="button"
                  className="reset-mode-toggle"
                  onClick={() => {
                    setResetMode((prev) => !prev);
                    setEmailError("");
                    setTokenError("");
                    setPasswordError("");
                    setFormErrors([]);
                    setStatus(null);
                  }}
                >
                  {resetMode
                    ? "Kembali ke kirim token lewat email"
                    : "Sudah punya token? Atur password baru"}
                </button>
              </Form>
            </div>
          </section>

          <section className="reset-timeout" aria-labelledby="timeout-heading">
            <div className="reset-timeout-main">
              <span className="reset-timeout-icon" aria-hidden="true">
                <Clock size={16} strokeWidth={1.5} />
              </span>
              <div>
                <p className="reset-timeout-eyebrow">MODAL SESSION TIMEOUT OTOMATIS (IDLE 30 MENIT)</p>
                <h2 id="timeout-heading" className="reset-timeout-title">
                  Sesi Login Anda Telah Berakhir
                </h2>
                <p className="reset-timeout-copy">
                  Sesi berakhir otomatis setelah 30 menit tidak aktif.
                </p>
              </div>
            </div>

            <div className="reset-timeout-actions">
              <Button
                variant="secondary"
                className={`reset-btn-secondary ${draftSaved ? "is-saved" : ""}`}
                onClick={handleSaveDraft}
              >
                {draftSaved ? "Draft tersimpan" : "Simpan Draft Lokal"}
              </Button>
              <Button
                variant="primary"
                className="reset-btn-relogin"
                onClick={handleRelogin}
              >
                Login Ulang
                <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </Button>
            </div>
          </section>
        </div>
      </main>

      <ConfirmDialog
        open={Boolean(pendingConfirm) && !leaveOpen}
        title={pendingConfirm?.title}
        impact={pendingConfirm?.impact}
        confirmLabel={pendingConfirm?.confirmLabel}
        tone={pendingConfirm?.tone}
        busy={busy}
        onCancel={() => {
          if (!busy) setPendingConfirm(null);
        }}
        onConfirm={() => pendingConfirm?.run?.()}
      />

      <ConfirmDialog
        open={leaveOpen}
        title="Tinggalkan isian yang belum disimpan?"
        impact="Isian reset password akan hilang jika Anda kembali ke login sekarang."
        confirmLabel="Tinggalkan isian"
        cancelLabel="Tetap di halaman"
        tone="destructive"
        onCancel={() => setLeaveOpen(false)}
        onConfirm={() => {
          setLeaveOpen(false);
          navigate(leaveTo);
        }}
      />
    </div>
  );
}
