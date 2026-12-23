import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, LogOut, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useHcd } from "../context/HcdContext";
import { adminApi } from "../services/api";
import { ROLE_LABELS, formatDate, hasAnyRole, roleLabelOf } from "../lib/hcd";
import { rolesNeedHomeUnit } from "../lib/staffAccount";
import Button from "../components/Button";
import ConfirmDialog from "../components/ConfirmDialog";
import Form from "../components/Form";
import FormField from "../components/FormField";
import InlineAlert from "../components/InlineAlert";
import StatusBadge from "../components/StatusBadge";
import {
  ErrorStateCard,
  LoadingStateCard,
} from "../components/UiStateCards";
import "../styles/ops-pages.css";
import "../styles/profil.css";

function staffError(err, fallback) {
  const message = String(err?.message || err || "").trim();
  if (!message || /\/api\/|https?:\/\//i.test(message)) return fallback;
  return message;
}

function mapLeaveForm(record) {
  return {
    availabilityStatus: record?.availabilityStatus || "ACTIVE",
    leaveUntil: record?.leaveUntil || "",
    delegateUserId: record?.delegateUserId || "",
  };
}

function leaveFieldErrors(form) {
  const errors = {};
  if (!form.availabilityStatus) {
    errors["prof-status"] = "Status kehadiran wajib dipilih.";
  }
  if (form.availabilityStatus === "ON_LEAVE" && !form.leaveUntil) {
    errors["prof-leave-until"] = "Tanggal berakhir cuti wajib diisi.";
  }
  return errors;
}

function toSummary(errors) {
  return Object.entries(errors).map(([id, message]) => ({ id, message }));
}

export default function ProfilPage() {
  const navigate = useNavigate();
  const { user, logout, updatePrefillEmail } = useAuth();
  const { users, usersById, unitsById, loading, error, refresh } = useHcd();
  const allowLeaveRef = useRef(false);

  const record = user?.id ? usersById.get(user.id) : null;

  const [form, setForm] = useState(() => mapLeaveForm(null));
  const [baseline, setBaseline] = useState(() => mapLeaveForm(null));
  const [fieldErrors, setFieldErrors] = useState({});
  const [summary, setSummary] = useState([]);
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [toast, setToast] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [confirmSave, setConfirmSave] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [leaveTarget, setLeaveTarget] = useState(null);

  useEffect(() => {
    const next = mapLeaveForm(record);
    setForm(next);
    setBaseline(next);
    setFieldErrors({});
    setSummary([]);
  }, [record?.availabilityStatus, record?.leaveUntil, record?.delegateUserId]);

  useEffect(() => {
    setSummary(toSummary(fieldErrors));
  }, [fieldErrors]);

  const dirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(baseline),
    [form, baseline],
  );

  useEffect(() => {
    if (!dirty) return undefined;
    function onBeforeUnload(event) {
      if (allowLeaveRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    if (!dirty) return undefined;
    function onClick(event) {
      if (allowLeaveRef.current) return;
      const link = event.target.closest?.("a[href]");
      if (!link) return;
      const href = link.getAttribute("href");
      if (!href || href.startsWith("#") || link.target === "_blank") return;
      if (/^https?:\/\//i.test(href) && !href.startsWith(window.location.origin)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setLeaveTarget(href);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [dirty]);

  function showToast(message) {
    setToast(message);
    window.setTimeout(() => setToast(null), 3600);
  }

  const unitName = useMemo(() => {
    if (record?.unitId && unitsById.get(record.unitId)) {
      return unitsById.get(record.unitId).name;
    }
    if (user?.unit) return user.unit.name || user.unit.code || "—";
    return rolesNeedHomeUnit(user?.roleCodes) ? "Unit belum diatur" : "Lintas unit";
  }, [record?.unitId, unitsById, user?.unit, user?.roleCodes]);

  const roleText = useMemo(() => {
    const codes = user?.roleCodes || [];
    if (codes.length === 0) return "Belum ada peran";
    return codes.map((code) => ROLE_LABELS[code] || code).join(" · ");
  }, [user?.roleCodes]);

  const delegates = useMemo(
    () =>
      users.filter(
        (row) =>
          row.id !== user?.id &&
          row.isActive !== false &&
          (row.roleCodes || []).some((code) =>
            (user?.roleCodes || []).includes(code),
          ),
      ),
    [users, user?.id, user?.roleCodes],
  );

  const onLeave = form.availabilityStatus === "ON_LEAVE";
  const savedOnLeave = baseline.availabilityStatus === "ON_LEAVE";
  const delegateName =
    usersById.get(form.delegateUserId)?.fullName || "petugas pengganti";

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (field === "availabilityStatus") {
        delete next["prof-status"];
        if (value !== "ON_LEAVE") delete next["prof-leave-until"];
      }
      if (field === "leaveUntil") delete next["prof-leave-until"];
      return next;
    });
  }

  function requestSave() {
    const nextErrors = leaveFieldErrors(form);
    setFieldErrors(nextErrors);
    setSummary(toSummary(nextErrors));
    if (Object.keys(nextErrors).length > 0) return;
    setActionError(null);
    setConfirmSave(true);
  }

  async function handleSave() {
    if (!user?.id) return;
    setSaving(true);
    setActionError(null);
    try {
      await adminApi.updateUserLeave(user.id, {
        availabilityStatus: form.availabilityStatus,
        leaveUntil: form.leaveUntil || null,
        delegateUserId: form.delegateUserId || null,
      });
      await refresh({ silent: true });
      setConfirmSave(false);
      showToast(
        form.availabilityStatus === "ON_LEAVE"
          ? `Mode cuti aktif sampai ${formatDate(form.leaveUntil)}. Disposisi baru dialihkan.`
          : "Status kehadiran kembali aktif.",
      );
    } catch (err) {
      setConfirmSave(false);
      setActionError(
        staffError(
          err,
          "Gagal menyimpan status kehadiran. Isian yang sudah diisi tetap ada.",
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  function requestReset() {
    if (!dirty) {
      setForm(mapLeaveForm(record));
      setFieldErrors({});
      setSummary([]);
      setActionError(null);
      return;
    }
    setConfirmReset(true);
  }

  function restoreBaseline() {
    setForm(mapLeaveForm(record));
    setFieldErrors({});
    setSummary([]);
    setActionError(null);
    setConfirmReset(false);
  }

  function requestPasswordChange() {
    if (dirty) {
      setLeaveTarget("/reset-password");
      return;
    }
    if (user?.email) updatePrefillEmail(user.email);
    navigate("/reset-password");
  }

  function confirmLeave() {
    const target = leaveTarget;
    setLeaveTarget(null);
    allowLeaveRef.current = true;
    if (!target) return;
    if (target === "/reset-password" && user?.email) {
      updatePrefillEmail(user.email);
    }
    if (target.startsWith("/")) navigate(target);
    else window.location.assign(target);
  }

  async function handleLogout() {
    setLoggingOut(true);
    allowLeaveRef.current = true;
    try {
      await logout();
    } finally {
      setLoggingOut(false);
      setConfirmLogout(false);
    }
  }

  const saveImpact = onLeave
    ? `Status kehadiran ${user?.name || "staf"} menjadi cuti sampai ${formatDate(form.leaveUntil)}. Disposisi baru ${
        form.delegateUserId
          ? `dialihkan ke ${delegateName}`
          : "tidak dialihkan ke petugas pengganti"
      }.`
    : `Status kehadiran ${user?.name || "staf"} kembali aktif. Petugas dapat menerima disposisi baru.`;

  if (loading && !record && !user?.id) {
    return (
      <div className="ops-page">
        <h1 className="ops-title">Profil staf dan status kehadiran</h1>
        <LoadingStateCard
          title="Memuat profil staf"
          description="Identitas dan status kehadiran sedang diambil dari server."
          progress={42}
        />
      </div>
    );
  }

  if (error && !user?.id) {
    return (
      <div className="ops-page">
        <h1 className="ops-title">Profil staf dan status kehadiran</h1>
        <ErrorStateCard
          title="Profil belum bisa dimuat"
          description={staffError(error, "Data staf belum bisa diambil.")}
          recovery="Periksa koneksi, lalu muat ulang profil."
          actionLabel="Coba lagi"
          onRetry={() => refresh()}
        />
      </div>
    );
  }

  return (
    <div className="ops-page">
      <div className="ops-back-row">
        <Link to="/dashboard" className="ops-back-pill">
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Kembali ke
          dashboard
        </Link>
        <span className="ops-access-pill">Profil staf</span>
      </div>

      <div className="ops-header-row">
        <div className="ops-title-block">
          <h1 className="ops-title">Profil staf dan status kehadiran</h1>
          <p className="ops-subtitle">
            Petugas yang cuti tidak dapat menerima disposisi baru.
          </p>
          <p className="prof-required-legend">
            Kolom bertanda * wajib diisi sebelum disimpan.
          </p>
          <p className="ops-access-pill ops-only-mobile">Profil staf</p>
        </div>
        <div className="ops-header-actions">
          <Button
            variant="destructive"
            onClick={() => setConfirmLogout(true)}
            disabled={saving}
          >
            <LogOut size={16} strokeWidth={1.5} aria-hidden="true" /> Logout
          </Button>
        </div>
      </div>

      {error ? (
        <InlineAlert
          tone="error"
          title="Daftar staf gagal dimuat"
          recovery="Periksa koneksi, lalu muat ulang daftar staf. Identitas sesi tetap tampil."
          actionLabel="Coba lagi"
          onAction={() => refresh()}
        >
          {staffError(error, "Daftar staf belum bisa diambil.")}
        </InlineAlert>
      ) : null}

      <div className="prof-grid">
        <section className="prof-card" aria-label="Identitas staf">
          <div className="prof-identity">
            <div className="prof-avatar" aria-hidden="true">
              {user?.initials || "SH"}
            </div>
            <div>
              <h2 className="prof-name">{user?.name || "Staf HCD"}</h2>
              <div className="prof-role">{roleLabelOf(user)}</div>
              <div className="prof-email">{user?.email || "—"}</div>
            </div>
          </div>

          <div className="prof-meta-list">
            <div className="prof-meta-row">
              <span>Unit kerja</span>
              <strong>{unitName}</strong>
            </div>
            <div className="prof-meta-row">
              <span>Peran</span>
              <strong>{roleText}</strong>
            </div>
            <div className="prof-meta-row">
              <span>Status kehadiran</span>
              <StatusBadge tone={savedOnLeave ? "warning" : "done"}>
                {savedOnLeave
                  ? `Cuti sampai ${formatDate(baseline.leaveUntil)}`
                  : "Aktif"}
              </StatusBadge>
            </div>
            <div className="prof-meta-row">
              <span>Autentikasi</span>
              <strong className="prof-auth">
                <ShieldCheck size={16} strokeWidth={1.5} aria-hidden="true" />{" "}
                Sesi masuk aktif
              </strong>
            </div>
          </div>

          <div className="prof-btn-row">
            <Button
              variant="secondary"
              className="prof-pwd-btn"
              onClick={requestPasswordChange}
            >
              Ubah kata sandi
            </Button>
          </div>
        </section>

        <section className="prof-card" aria-label="Status kehadiran dan delegasi tugas">
          <h2 className="rep-panel-title">Status kehadiran dan delegasi tugas</h2>

          <div className={`prof-status-banner ${onLeave ? "is-leave" : ""}`}>
            <div>
              <div className="ops-strong">
                {onLeave
                  ? `Mode cuti sampai ${formatDate(form.leaveUntil) || "tanggal belum diisi"}`
                  : "Aktif menerima penugasan"}
              </div>
              <div className="ops-subline">
                {onLeave
                  ? form.delegateUserId
                    ? `Tugas dialihkan ke ${delegateName}`
                    : "Belum ada petugas pengganti yang dipilih"
                  : "Siap menerima disposisi dan review berkas harian"}
              </div>
            </div>
            <StatusBadge tone={onLeave ? "warning" : "done"}>
              {onLeave ? "Alih tugas" : "Aktif"}
            </StatusBadge>
          </div>

          <Form
            className="prof-form"
            errors={summary}
            summaryTitle="Periksa status kehadiran berikut"
            submitting={saving}
            onSubmit={requestSave}
          >
            <FormField
              id="prof-status"
              label="Status"
              required
              helper="Cuti melewati petugas ini saat pemilihan PIC tahap 3 sampai 4."
              error={fieldErrors["prof-status"]}
            >
              <select
                className="ui-select"
                value={form.availabilityStatus}
                onChange={(e) => updateField("availabilityStatus", e.target.value)}
                disabled={saving}
              >
                <option value="ACTIVE">Aktif, dapat menerima penugasan</option>
                <option value="ON_LEAVE">Cuti, tidak dapat menerima penugasan</option>
              </select>
            </FormField>

            {onLeave ? (
              <div className="prof-date-grid">
                <FormField
                  id="prof-leave-until"
                  label="Cuti sampai"
                  required
                  helper="Tanggal terakhir petugas tidak menerima disposisi baru."
                  error={fieldErrors["prof-leave-until"]}
                >
                  <input
                    type="date"
                    className="ui-input"
                    value={form.leaveUntil || ""}
                    onChange={(e) => updateField("leaveUntil", e.target.value)}
                    disabled={saving}
                  />
                </FormField>
                <FormField
                  id="prof-delegate"
                  label="Delegasi tugas ke"
                  optional
                  helper="Kosongkan jika tugas tidak dialihkan ke petugas lain."
                >
                  <select
                    className="ui-select"
                    value={form.delegateUserId}
                    onChange={(e) => updateField("delegateUserId", e.target.value)}
                    disabled={saving}
                  >
                    <option value="">Tanpa delegasi</option>
                    {delegates.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.fullName},{" "}
                        {(row.roleCodes || [])
                          .map((c) => ROLE_LABELS[c] || c)
                          .join(", ")}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>
            ) : null}

            <div className="prof-info-box">
              Perubahan status tercatat di audit log. Petugas yang cuti dilewati
              saat pemilihan PIC pada tahap 3 sampai 4.
              {hasAnyRole(user, ["SUPER_ADMIN", "ADMIN_BSIM"])
                ? " Sebagai admin, Anda juga dapat mengubah status staf lain dari halaman pengguna."
                : ""}
            </div>

            {actionError ? (
              <InlineAlert
                tone="error"
                title="Status kehadiran belum tersimpan"
                recovery="Periksa status dan tanggal cuti, lalu coba lagi. Isian tetap ada."
              >
                {actionError}
              </InlineAlert>
            ) : null}

            <div className="prof-actions-footer">
              <Button
                type="submit"
                variant="primary"
                loading={saving}
                pendingLabel="Menyimpan status"
                disabled={loggingOut}
              >
                Simpan status kehadiran
              </Button>
              <Button
                variant="secondary"
                onClick={requestReset}
                disabled={saving || loggingOut}
              >
                Reset
              </Button>
            </div>
          </Form>
        </section>
      </div>

      <ConfirmDialog
        open={confirmSave}
        title="Simpan status kehadiran?"
        impact={saveImpact}
        confirmLabel="Simpan status"
        tone="primary"
        busy={saving}
        onCancel={() => {
          if (!saving) setConfirmSave(false);
        }}
        onConfirm={handleSave}
      />

      <ConfirmDialog
        open={confirmLogout}
        title="Keluar dari portal?"
        impact={
          dirty
            ? `Sesi ${user?.name || "staf"} akan diakhiri. Perubahan status kehadiran yang belum disimpan akan hilang.`
            : `Sesi ${user?.name || "staf"} akan diakhiri. Anda perlu masuk ulang untuk membuka portal.`
        }
        confirmLabel="Logout"
        tone="destructive"
        busy={loggingOut}
        onCancel={() => {
          if (!loggingOut) setConfirmLogout(false);
        }}
        onConfirm={handleLogout}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Reset status kehadiran?"
        impact="Isian yang belum disimpan akan dikembalikan ke status tersimpan."
        confirmLabel="Buang isian"
        cancelLabel="Tetap mengedit"
        tone="destructive"
        onCancel={() => setConfirmReset(false)}
        onConfirm={restoreBaseline}
      />

      <ConfirmDialog
        open={Boolean(leaveTarget)}
        title="Tinggalkan halaman profil?"
        impact="Perubahan status kehadiran yang belum disimpan akan hilang."
        confirmLabel="Tinggalkan halaman"
        cancelLabel="Tetap di halaman"
        tone="destructive"
        onCancel={() => setLeaveTarget(null)}
        onConfirm={confirmLeave}
      />

      {toast ? (
        <div className="ui-toast" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
