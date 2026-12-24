import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useHcd } from "../context/HcdContext";
import Button from "../components/Button";
import ConfirmDialog from "../components/ConfirmDialog";
import Form, { FormErrorSummary } from "../components/Form";
import FormField from "../components/FormField";
import InlineAlert from "../components/InlineAlert";
import PageHeader from "../components/PageHeader";
import KpiCard from "../components/KpiCard";
import StatusPill from "../components/StatusPill";
import Modal from "../components/Modal";
import NotificationTemplatePanel from "../components/NotificationTemplatePanel";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingStateCard,
} from "../components/UiStateCards";
import { formatDate, hasAnyRole, isSuperAdmin } from "../lib/hcd";
import "../styles/sla-email.css";

function staffError(err, fallback) {
  const message = String(err?.message || err || "").trim();
  if (!message || /\/api\/|https?:\/\//i.test(message)) return fallback;
  return message;
}

function mapSlaRows(slaConfigs) {
  return (slaConfigs || []).map((row) => ({
    stageCode: row.stageCode,
    stageOrder: row.stage ?? row.stageOrder,
    stageName: row.name || row.stageName,
    targetBusinessDays: String(row.target ?? row.targetBusinessDays ?? ""),
    warningThresholdDays: String(row.warn ?? row.warningThresholdDays ?? ""),
    escalateToRole: row.escalateToRole || "",
    publicStepName: row.publicStepName || "",
  }));
}

function mapSettings(settings) {
  return {
    picMaxActiveAssignments: String(Number(settings.picMaxActiveAssignments) || 6),
    picWarningThreshold: String(Number(settings.picWarningThreshold) || 5),
    staffSessionHours: String(Number(settings.staffSessionHours) || 8),
    publicLookupLimit: String(Number(settings.publicLookupLimit) || 5),
  };
}

function wholeNumberError(value, label, min, max) {
  const text = String(value ?? "").trim();
  if (!text) return `${label} wajib diisi.`;
  const number = Number(text);
  if (!Number.isInteger(number) || number < min || number > max) {
    return `${label} harus bilangan bulat ${min} sampai ${max}.`;
  }
  return "";
}

function slaFieldErrors(row) {
  const targetId = `sla-target-${row.stageCode}`;
  const warnId = `sla-warn-${row.stageCode}`;
  const errors = {};
  const targetError = wholeNumberError(
    row.targetBusinessDays,
    `Target tahap ${row.stageOrder}`,
    1,
    365,
  );
  const warnError = wholeNumberError(
    row.warningThresholdDays,
    `Peringatan tahap ${row.stageOrder}`,
    1,
    365,
  );
  if (targetError) errors[targetId] = targetError;
  if (warnError) errors[warnId] = warnError;
  if (!targetError && !warnError) {
    const target = Number(row.targetBusinessDays);
    const warn = Number(row.warningThresholdDays);
    if (warn > target) {
      errors[warnId] =
        `Peringatan tahap ${row.stageOrder} tidak boleh lebih besar dari target.`;
    }
  }
  return errors;
}

function settingsFieldErrors(form) {
  const errors = {};
  const maxError = wholeNumberError(
    form.picMaxActiveAssignments,
    "Batas surat aktif per PIC",
    1,
    99,
  );
  const warnError = wholeNumberError(
    form.picWarningThreshold,
    "Ambang peringatan beban PIC",
    1,
    99,
  );
  const sessionError = wholeNumberError(
    form.staffSessionHours,
    "Batas sesi staf",
    1,
    24,
  );
  const lookupError = wholeNumberError(
    form.publicLookupLimit,
    "Batas pencarian publik",
    1,
    99,
  );
  if (maxError) errors["sla-pic-max"] = maxError;
  if (warnError) errors["sla-pic-warn"] = warnError;
  if (sessionError) errors["sla-session-hours"] = sessionError;
  if (lookupError) errors["sla-lookup-limit"] = lookupError;
  if (!maxError && !warnError) {
    if (Number(form.picWarningThreshold) > Number(form.picMaxActiveAssignments)) {
      errors["sla-pic-warn"] =
        "Ambang peringatan tidak boleh lebih besar dari batas surat aktif per PIC.";
    }
  }
  return errors;
}

function holidayFieldErrors(form) {
  const errors = {};
  if (!form.holidayDate) errors["sla-holiday-date"] = "Tanggal libur wajib diisi.";
  const description = form.description.trim();
  if (!description) {
    errors["sla-holiday-desc"] = "Keterangan hari libur wajib diisi.";
  } else if (description.length > 150) {
    errors["sla-holiday-desc"] = "Keterangan maksimal 150 karakter.";
  }
  return errors;
}

function toSummary(errors) {
  return Object.entries(errors).map(([id, message]) => ({ id, message }));
}

export default function SlaEmailPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    slaConfigs,
    holidays,
    settings,
    loading,
    error,
    refresh,
    saveSlaConfigs,
    addHoliday,
    deleteHoliday,
    updateAppSettings,
  } = useHcd();

  const canManageSla = isSuperAdmin(user);
  const canManageHoliday = hasAnyRole(user, ["ADMIN_BSIM"]);
  const allowLeaveRef = useRef(false);

  const [rows, setRows] = useState([]);
  const [slaBaseline, setSlaBaseline] = useState([]);
  const [slaErrors, setSlaErrors] = useState({});
  const [slaSummary, setSlaSummary] = useState([]);
  const [savingSla, setSavingSla] = useState(false);
  const [confirmSla, setConfirmSla] = useState(false);

  const [settingsForm, setSettingsForm] = useState(mapSettings({}));
  const [settingsBaseline, setSettingsBaseline] = useState(mapSettings({}));
  const [settingsErrors, setSettingsErrors] = useState({});
  const [settingsSummary, setSettingsSummary] = useState([]);
  const [savingSettings, setSavingSettings] = useState(false);
  const [confirmSettings, setConfirmSettings] = useState(false);

  const [holidayOpen, setHolidayOpen] = useState(false);
  const [holidayForm, setHolidayForm] = useState({
    holidayDate: "",
    description: "",
  });
  const [holidayErrors, setHolidayErrors] = useState({});
  const [holidaySummary, setHolidaySummary] = useState([]);
  const [holidayBusy, setHolidayBusy] = useState(false);
  const [confirmHolidayAdd, setConfirmHolidayAdd] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [holidayLeaveOpen, setHolidayLeaveOpen] = useState(false);

  const [templateDirty, setTemplateDirty] = useState(false);
  const [leaveTarget, setLeaveTarget] = useState(null);
  const [toast, setToast] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia("(max-width: 767px)").matches,
  );

  function showToast(message) {
    setToast(message);
    window.setTimeout(() => setToast(null), 3600);
  }

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    function onChange() {
      setIsMobile(media.matches);
    }
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const next = mapSlaRows(slaConfigs);
    setRows(next);
    setSlaBaseline(next);
    setSlaErrors({});
    setSlaSummary([]);
  }, [slaConfigs]);

  useEffect(() => {
    const next = mapSettings(settings || {});
    setSettingsForm(next);
    setSettingsBaseline(next);
    setSettingsErrors({});
    setSettingsSummary([]);
  }, [settings]);

  const slaDirty = useMemo(
    () => JSON.stringify(rows) !== JSON.stringify(slaBaseline),
    [rows, slaBaseline],
  );
  const settingsDirty = useMemo(
    () => JSON.stringify(settingsForm) !== JSON.stringify(settingsBaseline),
    [settingsForm, settingsBaseline],
  );
  const holidayDirty = Boolean(
    holidayForm.holidayDate || holidayForm.description.trim(),
  );
  const dirty = slaDirty || settingsDirty || templateDirty || (holidayOpen && holidayDirty);

  useEffect(() => {
    setSlaSummary(toSummary(slaErrors));
  }, [slaErrors]);

  useEffect(() => {
    setSettingsSummary(toSummary(settingsErrors));
  }, [settingsErrors]);

  useEffect(() => {
    setHolidaySummary(toSummary(holidayErrors));
  }, [holidayErrors]);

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

  const totalTarget = useMemo(
    () =>
      rows.reduce((sum, row) => {
        const value = Number(row.targetBusinessDays);
        return sum + (Number.isFinite(value) ? value : 0);
      }, 0),
    [rows],
  );

  function updateRow(stageCode, patch) {
    setRows((prev) =>
      prev.map((row) => (row.stageCode === stageCode ? { ...row, ...patch } : row)),
    );
    setSlaErrors((prev) => {
      const next = { ...prev };
      if (patch.targetBusinessDays !== undefined) {
        delete next[`sla-target-${stageCode}`];
        delete next[`sla-warn-${stageCode}`];
      }
      if (patch.warningThresholdDays !== undefined) {
        delete next[`sla-warn-${stageCode}`];
      }
      return next;
    });
  }

  function blurSlaField(row, field) {
    const value =
      field === "target" ? row.targetBusinessDays : row.warningThresholdDays;
    if (!String(value ?? "").trim()) return;
    const nextErrors = slaFieldErrors(row);
    const id =
      field === "target"
        ? `sla-target-${row.stageCode}`
        : `sla-warn-${row.stageCode}`;
    setSlaErrors((prev) => {
      const next = { ...prev };
      if (nextErrors[id]) next[id] = nextErrors[id];
      else delete next[id];
      return next;
    });
  }

  function requestSaveSla() {
    const nextErrors = rows.reduce(
      (acc, row) => ({ ...acc, ...slaFieldErrors(row) }),
      {},
    );
    setSlaErrors(nextErrors);
    setSlaSummary(toSummary(nextErrors));
    if (Object.keys(nextErrors).length > 0) return;
    setActionError(null);
    setConfirmSla(true);
  }

  async function handleSaveSla() {
    setActionError(null);
    setSavingSla(true);
    try {
      await saveSlaConfigs(
        rows.map((row) => ({
          stageCode: row.stageCode,
          targetBusinessDays: Number(row.targetBusinessDays),
          warningThresholdDays: Number(row.warningThresholdDays),
          escalateToRole: row.escalateToRole || null,
        })),
      );
      setConfirmSla(false);
      showToast("Konfigurasi SLA tersimpan di server.");
    } catch (err) {
      setConfirmSla(false);
      setActionError(
        staffError(err, "Gagal menyimpan konfigurasi SLA. Nilai yang diisi tetap ada."),
      );
    } finally {
      setSavingSla(false);
    }
  }

  function updateSetting(field, value) {
    setSettingsForm((prev) => ({ ...prev, [field]: value }));
    setSettingsErrors((prev) => {
      if (!prev[field] && field !== "picMaxActiveAssignments") return prev;
      const next = { ...prev };
      const id = {
        picMaxActiveAssignments: "sla-pic-max",
        picWarningThreshold: "sla-pic-warn",
        staffSessionHours: "sla-session-hours",
        publicLookupLimit: "sla-lookup-limit",
      }[field];
      if (id) delete next[id];
      if (field === "picMaxActiveAssignments") delete next["sla-pic-warn"];
      return next;
    });
  }

  function blurSetting(field) {
    if (!String(settingsForm[field] ?? "").trim()) return;
    const nextErrors = settingsFieldErrors(settingsForm);
    const id = {
      picMaxActiveAssignments: "sla-pic-max",
      picWarningThreshold: "sla-pic-warn",
      staffSessionHours: "sla-session-hours",
      publicLookupLimit: "sla-lookup-limit",
    }[field];
    setSettingsErrors((prev) => {
      const next = { ...prev };
      if (nextErrors[id]) next[id] = nextErrors[id];
      else delete next[id];
      if (field === "picMaxActiveAssignments") {
        if (nextErrors["sla-pic-warn"]) next["sla-pic-warn"] = nextErrors["sla-pic-warn"];
        else delete next["sla-pic-warn"];
      }
      return next;
    });
  }

  function requestSaveSettings() {
    const nextErrors = settingsFieldErrors(settingsForm);
    setSettingsErrors(nextErrors);
    setSettingsSummary(toSummary(nextErrors));
    if (Object.keys(nextErrors).length > 0) return;
    setActionError(null);
    setConfirmSettings(true);
  }

  async function handleSaveSettings() {
    setSavingSettings(true);
    setActionError(null);
    try {
      await updateAppSettings({
        picMaxActiveAssignments: Number(settingsForm.picMaxActiveAssignments),
        picWarningThreshold: Number(settingsForm.picWarningThreshold),
        staffSessionHours: Number(settingsForm.staffSessionHours),
        publicLookupLimit: Number(settingsForm.publicLookupLimit),
      });
      setConfirmSettings(false);
      showToast("Pengaturan sistem tersimpan.");
    } catch (err) {
      setConfirmSettings(false);
      setActionError(
        staffError(err, "Gagal menyimpan pengaturan sistem. Nilai yang diisi tetap ada."),
      );
    } finally {
      setSavingSettings(false);
    }
  }

  function requestHolidayClose() {
    if (holidayBusy) return;
    if (holidayDirty) {
      setHolidayLeaveOpen(true);
      return;
    }
    setHolidayOpen(false);
  }

  function requestAddHoliday() {
    const nextErrors = holidayFieldErrors(holidayForm);
    setHolidayErrors(nextErrors);
    setHolidaySummary(toSummary(nextErrors));
    if (Object.keys(nextErrors).length > 0) return;
    setActionError(null);
    setConfirmHolidayAdd(true);
  }

  async function handleAddHoliday() {
    setHolidayBusy(true);
    setActionError(null);
    try {
      await addHoliday(holidayForm.holidayDate, holidayForm.description.trim());
      setConfirmHolidayAdd(false);
      setHolidayOpen(false);
      setHolidayForm({ holidayDate: "", description: "" });
      setHolidayErrors({});
      setHolidaySummary([]);
      showToast(
        "Hari libur ditambahkan. Perhitungan hari kerja SLA langsung mengikuti.",
      );
    } catch (err) {
      setConfirmHolidayAdd(false);
      setActionError(staffError(err, "Gagal menambah hari libur. Isian tetap ada."));
    } finally {
      setHolidayBusy(false);
    }
  }

  async function handleDeleteHoliday() {
    if (!deleteTarget) return;
    setHolidayBusy(true);
    setActionError(null);
    try {
      await deleteHoliday(deleteTarget.holidayDate);
      showToast(`Hari libur ${formatDate(deleteTarget.holidayDate)} dihapus.`);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteTarget(null);
      setActionError(staffError(err, "Gagal menghapus hari libur."));
    } finally {
      setHolidayBusy(false);
    }
  }

  function confirmLeave() {
    const target = leaveTarget;
    setLeaveTarget(null);
    allowLeaveRef.current = true;
    if (!target) return;
    if (target.startsWith("/")) navigate(target);
    else window.location.assign(target);
  }

  function renderStageFields(row) {
    const targetId = `sla-target-${row.stageCode}`;
    const warnId = `sla-warn-${row.stageCode}`;
    return (
      <>
        <FormField
          id={targetId}
          label="Target hari kerja"
          required
          helper="1 sampai 365 hari kerja."
          error={slaErrors[targetId]}
        >
          <input
            type="number"
            min="1"
            max="365"
            step="1"
            className="ui-input"
            value={row.targetBusinessDays}
            onChange={(e) =>
              updateRow(row.stageCode, { targetBusinessDays: e.target.value })
            }
            onBlur={() => blurSlaField(row, "target")}
            disabled={!canManageSla}
          />
        </FormField>
        <FormField
          id={warnId}
          label="Peringatan hari kerja"
          required
          helper="Harus sama atau lebih kecil dari target."
          error={slaErrors[warnId]}
        >
          <input
            type="number"
            min="1"
            max="365"
            step="1"
            className="ui-input"
            value={row.warningThresholdDays}
            onChange={(e) =>
              updateRow(row.stageCode, {
                warningThresholdDays: e.target.value,
              })
            }
            onBlur={() => blurSlaField(row, "warn")}
            disabled={!canManageSla}
          />
        </FormField>
      </>
    );
  }

  return (
    <main className="sla-page">
      <PageHeader
        backTo="/dashboard"
        backLabel="Kembali ke Dashboard"
        title="SLA dan Template Email"
        subtitle={`Batas SLA memakai hari kerja dan melewati hari libur. Total target saat ini ${totalTarget} hari kerja untuk 10 tahap. Kolom bertanda * wajib diisi sebelum disimpan.`}
        accessLabel="Super Admin"
      />

      <section className="sla-kpi-grid" aria-label="Ringkasan konfigurasi SLA">
        <KpiCard
          variant="highlight"
          eyebrow="Total Target SLA"
          value={`${totalTarget} hari kerja`}
          caption="Jumlah target 10 tahap"
        />
        <KpiCard
          eyebrow="Hari Libur"
          value={`${holidays.length} tanggal`}
          caption="Dikecualikan dari hitungan SLA"
        />
        <KpiCard
          eyebrow="Batas PIC"
          value={`${settingsForm.picMaxActiveAssignments} surat`}
          caption="Maksimum surat aktif per PIC"
        />
        <KpiCard
          eyebrow="Sesi Staf"
          value={`${settingsForm.staffSessionHours} jam`}
          caption="Batas sesi sebelum timeout"
        />
      </section>

      {actionError ? (
        <InlineAlert
          tone="error"
          title="Perubahan belum tersimpan"
          recovery="Periksa nilai yang diisi, lalu coba simpan lagi. Isian yang sudah ada tetap ditampilkan."
        >
          {actionError}
        </InlineAlert>
      ) : null}

      {!canManageSla ? (
        <InlineAlert
          tone="info"
          title="SLA hanya dibaca"
          recovery="Masuk sebagai Super Admin jika nilai ini perlu diubah."
        >
          Hanya Super Admin yang dapat mengubah SLA, pengaturan sistem, dan
          template email. Nilai di bawah ditampilkan sebagai referensi.
        </InlineAlert>
      ) : null}

      {loading ? (
        <LoadingStateCard
          title="Memuat konfigurasi SLA"
          description="Batas hari kerja tiap tahap sedang diambil dari server."
          progress={48}
        />
      ) : error ? (
        <ErrorStateCard
          title="Konfigurasi SLA gagal dimuat"
          description={staffError(error, "Data SLA belum bisa diambil.")}
          recovery="Periksa koneksi, lalu muat ulang data SLA."
          actionLabel="Coba lagi"
          onRetry={() => refresh()}
        />
      ) : rows.length === 0 ? (
        <EmptyStateCard
          title="Belum ada aturan SLA"
          description="Server belum mengirim batas hari kerja untuk 10 tahap."
          recovery="Muat ulang data SLA setelah konfigurasi tersedia di server."
          actionLabel="Muat ulang"
          onReset={() => refresh()}
        />
      ) : (
        <>
          <FormErrorSummary
            title="Periksa batas SLA berikut"
            errors={slaSummary}
          />
          {isMobile ? (
            <section className="sla-stage-cards" aria-label="Kartu aturan SLA">
              <div className="sla-section-head">
                <h2 className="sla-section-title">1. Aturan SLA 10 Tahap</h2>
                <p className="sla-subtitle">
                  Target dan peringatan memakai hari kerja. Nilai 1 sampai 365.
                </p>
              </div>
              {rows.map((row) => (
                <article key={row.stageCode} className="sla-stage-card">
                  <h2 className="sla-stage-name">
                    Tahap {row.stageOrder}, {row.stageName}
                  </h2>
                  <p className="sla-td-muted ui-tabular">{row.stageCode}</p>
                  <div className="sla-stage-fields">{renderStageFields(row)}</div>
                  <p className="sla-td-muted">
                    Eskalasi {row.escalateToRole || "tidak diatur"}. Langkah
                    publik {row.publicStepName || "tidak diatur"}.
                  </p>
                </article>
              ))}
              <div className="sla-card-footer sla-stage-save">
                <Button
                  variant="primary"
                  className="sla-save-btn"
                  onClick={requestSaveSla}
                  disabled={!canManageSla || rows.length === 0}
                  loading={savingSla}
                  pendingLabel="Menyimpan SLA"
                >
                  Simpan SLA
                </Button>
              </div>
            </section>
          ) : (
            <section className="sla-table-card" aria-label="Tabel aturan SLA">
              <div className="sla-section-head">
                <h2 className="sla-section-title">1. Aturan SLA 10 Tahap</h2>
                <p className="sla-subtitle">
                  Target dan peringatan memakai hari kerja. Nilai 1 sampai 365.
                </p>
              </div>
              <div className="sla-table-scroll">
                <table className="sla-table">
                  <thead>
                    <tr>
                      <th>Tahap proses</th>
                      <th>Target hari kerja</th>
                      <th>Peringatan hari kerja</th>
                      <th>Eskalasi</th>
                      <th>Langkah publik</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.stageCode}>
                        <td className="sla-td-bold">
                          Tahap {row.stageOrder}, {row.stageName}
                          <div className="sla-td-muted ui-tabular">{row.stageCode}</div>
                        </td>
                        <td>
                          <FormField
                            id={`sla-target-${row.stageCode}`}
                            label={`Target tahap ${row.stageOrder}`}
                            required
                            error={slaErrors[`sla-target-${row.stageCode}`]}
                          >
                            <input
                              type="number"
                              min="1"
                              max="365"
                              step="1"
                              className="ui-input"
                              value={row.targetBusinessDays}
                              onChange={(e) =>
                                updateRow(row.stageCode, {
                                  targetBusinessDays: e.target.value,
                                })
                              }
                              onBlur={() => blurSlaField(row, "target")}
                              disabled={!canManageSla}
                            />
                          </FormField>
                        </td>
                        <td>
                          <FormField
                            id={`sla-warn-${row.stageCode}`}
                            label={`Peringatan tahap ${row.stageOrder}`}
                            required
                            error={slaErrors[`sla-warn-${row.stageCode}`]}
                          >
                            <input
                              type="number"
                              min="1"
                              max="365"
                              step="1"
                              className="ui-input"
                              value={row.warningThresholdDays}
                              onChange={(e) =>
                                updateRow(row.stageCode, {
                                  warningThresholdDays: e.target.value,
                                })
                              }
                              onBlur={() => blurSlaField(row, "warn")}
                              disabled={!canManageSla}
                            />
                          </FormField>
                        </td>
                        <td>
                          <StatusPill tone={row.escalateToRole ? "mint" : "neutral"}>
                            {row.escalateToRole || "Tidak diatur"}
                          </StatusPill>
                        </td>
                        <td>
                          <StatusPill tone="neutral">
                            {row.publicStepName || "Tidak diatur"}
                          </StatusPill>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="sla-card-footer sla-table-footer">
                <Button
                  variant="primary"
                  className="sla-save-btn"
                  onClick={requestSaveSla}
                  disabled={!canManageSla || rows.length === 0}
                  loading={savingSla}
                  pendingLabel="Menyimpan SLA"
                >
                  Simpan SLA
                </Button>
              </div>
            </section>
          )}
        </>
      )}

      <div className="sla-bottom-grid">
        <section className="sla-card" aria-label="Hari libur nasional">
          <div className="sla-card-head">
            <h2 className="sla-section-title">2. Hari libur</h2>
            <Button
              variant="secondary"
              disabled={!canManageHoliday}
              onClick={() => {
                setActionError(null);
                setHolidayErrors({});
                setHolidaySummary([]);
                setHolidayOpen(true);
              }}
            >
              <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
              Tambah
            </Button>
          </div>

          {holidays.length === 0 ? (
            <EmptyStateCard
              title="Belum ada hari libur"
              description="Tanggal libur nasional dikecualikan dari hitungan hari kerja SLA."
              recovery="Tambah tanggal libur jika kalender tahun ini sudah terbit."
            />
          ) : (
            <div className="sla-history-list">
              {holidays.map((holiday) => (
                <div key={holiday.holidayDate} className="sla-history-row">
                  <span className="sla-history-text">
                    <span className="ui-tabular">{formatDate(holiday.holidayDate)}</span>
                    {`, ${holiday.label}`}
                  </span>
                  <Button
                    variant="destructive"
                    disabled={!canManageHoliday || holidayBusy}
                    onClick={() => setDeleteTarget(holiday)}
                  >
                    <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />
                    Hapus
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="sla-card" aria-label="Pengaturan sistem">
          <h2 className="sla-section-title">3. Pengaturan sistem</h2>
          <Form
            errors={settingsSummary}
            summaryTitle="Periksa pengaturan berikut"
            submitting={savingSettings}
            onSubmit={requestSaveSettings}
          >
            <div className="modal-grid-2">
              <FormField
                id="sla-pic-max"
                label="Batas surat aktif per PIC"
                required
                helper="Bilangan bulat 1 sampai 99."
                error={settingsErrors["sla-pic-max"]}
              >
                <input
                  type="number"
                  min="1"
                  max="99"
                  step="1"
                  className="ui-input"
                  value={settingsForm.picMaxActiveAssignments}
                  onChange={(e) =>
                    updateSetting("picMaxActiveAssignments", e.target.value)
                  }
                  onBlur={() => blurSetting("picMaxActiveAssignments")}
                  disabled={!canManageSla}
                />
              </FormField>
              <FormField
                id="sla-pic-warn"
                label="Ambang peringatan beban PIC"
                required
                helper="Tidak boleh lebih besar dari batas surat aktif."
                error={settingsErrors["sla-pic-warn"]}
              >
                <input
                  type="number"
                  min="1"
                  max="99"
                  step="1"
                  className="ui-input"
                  value={settingsForm.picWarningThreshold}
                  onChange={(e) =>
                    updateSetting("picWarningThreshold", e.target.value)
                  }
                  onBlur={() => blurSetting("picWarningThreshold")}
                  disabled={!canManageSla}
                />
              </FormField>
              <FormField
                id="sla-session-hours"
                label="Batas sesi staf, jam"
                required
                helper="1 sampai 24 jam."
                error={settingsErrors["sla-session-hours"]}
              >
                <input
                  type="number"
                  min="1"
                  max="24"
                  step="1"
                  className="ui-input"
                  value={settingsForm.staffSessionHours}
                  onChange={(e) =>
                    updateSetting("staffSessionHours", e.target.value)
                  }
                  onBlur={() => blurSetting("staffSessionHours")}
                  disabled={!canManageSla}
                />
              </FormField>
              <FormField
                id="sla-lookup-limit"
                label="Batas pencarian publik per 10 menit"
                required
                helper="Bilangan bulat 1 sampai 99."
                error={settingsErrors["sla-lookup-limit"]}
              >
                <input
                  type="number"
                  min="1"
                  max="99"
                  step="1"
                  className="ui-input"
                  value={settingsForm.publicLookupLimit}
                  onChange={(e) =>
                    updateSetting("publicLookupLimit", e.target.value)
                  }
                  onBlur={() => blurSetting("publicLookupLimit")}
                  disabled={!canManageSla}
                />
              </FormField>
            </div>
            <div className="sla-card-footer">
              <Button
                type="submit"
                variant="primary"
                disabled={!canManageSla}
                loading={savingSettings}
                pendingLabel="Menyimpan pengaturan"
              >
                Simpan pengaturan
              </Button>
            </div>
          </Form>
        </section>
      </div>

      <NotificationTemplatePanel
        canManage={canManageSla}
        userEmail={user?.email}
        onToast={showToast}
        onDirtyChange={setTemplateDirty}
      />

      {canManageSla ? (
        <p className="sla-subtitle">
          Riwayat pengiriman email dan Microsoft Teams ada di{" "}
          <Link to="/pengiriman-notifikasi" className="sla-inline-link">
            Log pengiriman notifikasi
          </Link>
          . Notifikasi dalam aplikasi ada di{" "}
          <Link to="/notifikasi" className="sla-inline-link">
            Pusat notifikasi
          </Link>
          .
        </p>
      ) : null}

      {holidayOpen && !confirmHolidayAdd && !holidayLeaveOpen ? (
        <Modal
          title="Tambah hari libur"
          subtitle="Tanggal ini dikecualikan dari perhitungan hari kerja SLA."
          eyebrow="Kalender SLA"
          tone="primary"
          size="narrow"
          onClose={requestHolidayClose}
          closeOnBackdrop={false}
        >
          <Form
            errors={holidaySummary}
            summaryTitle="Periksa hari libur berikut"
            submitting={holidayBusy}
            onSubmit={requestAddHoliday}
          >
            <FormField
              id="sla-holiday-date"
              label="Tanggal"
              required
              helper="Tanggal ini dilewati saat menghitung hari kerja SLA."
              error={holidayErrors["sla-holiday-date"]}
            >
              <input
                type="date"
                className="ui-input"
                value={holidayForm.holidayDate}
                onChange={(e) => {
                  setHolidayForm((prev) => ({
                    ...prev,
                    holidayDate: e.target.value,
                  }));
                  setHolidayErrors((prev) => {
                    if (!prev["sla-holiday-date"]) return prev;
                    const next = { ...prev };
                    delete next["sla-holiday-date"];
                    return next;
                  });
                }}
              />
            </FormField>
            <FormField
              id="sla-holiday-desc"
              label="Keterangan"
              required
              helper="1 sampai 150 karakter."
              error={holidayErrors["sla-holiday-desc"]}
            >
              <input
                type="text"
                maxLength={150}
                className="ui-input"
                value={holidayForm.description}
                onChange={(e) => {
                  setHolidayForm((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }));
                  setHolidayErrors((prev) => {
                    if (!prev["sla-holiday-desc"]) return prev;
                    const next = { ...prev };
                    delete next["sla-holiday-desc"];
                    return next;
                  });
                }}
                onBlur={() => {
                  if (!holidayForm.description.trim()) return;
                  const nextErrors = holidayFieldErrors(holidayForm);
                  setHolidayErrors((prev) => ({
                    ...prev,
                    ...(nextErrors["sla-holiday-desc"]
                      ? { "sla-holiday-desc": nextErrors["sla-holiday-desc"] }
                      : {}),
                  }));
                }}
              />
            </FormField>
            {actionError ? (
              <InlineAlert
                tone="error"
                title="Hari libur belum tersimpan"
                recovery="Periksa tanggal dan keterangan, lalu coba lagi."
              >
                {actionError}
              </InlineAlert>
            ) : null}
            <div className="modal-actions">
              <Button variant="secondary" onClick={requestHolidayClose}>
                Batal (Esc)
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={holidayBusy}
                pendingLabel="Menyimpan hari libur"
              >
                Tambah hari libur
              </Button>
            </div>
          </Form>
        </Modal>
      ) : null}

      <ConfirmDialog
        open={confirmSla}
        title="Simpan konfigurasi SLA?"
        impact={`Batas hari kerja untuk ${rows.length} tahap akan disimpan. Total target saat ini ${totalTarget} hari kerja.`}
        confirmLabel="Simpan SLA"
        tone="primary"
        busy={savingSla}
        onCancel={() => {
          if (!savingSla) setConfirmSla(false);
        }}
        onConfirm={handleSaveSla}
      />

      <ConfirmDialog
        open={confirmSettings}
        title="Simpan pengaturan sistem?"
        impact={`Batas PIC ${settingsForm.picMaxActiveAssignments}, ambang ${settingsForm.picWarningThreshold}, sesi ${settingsForm.staffSessionHours} jam, pencarian publik ${settingsForm.publicLookupLimit} per 10 menit.`}
        confirmLabel="Simpan pengaturan"
        tone="primary"
        busy={savingSettings}
        onCancel={() => {
          if (!savingSettings) setConfirmSettings(false);
        }}
        onConfirm={handleSaveSettings}
      />

      <ConfirmDialog
        open={confirmHolidayAdd}
        title="Tambah hari libur?"
        impact={`${formatDate(holidayForm.holidayDate)}, ${holidayForm.description.trim()}. Tanggal ini dikecualikan dari hitungan hari kerja SLA.`}
        confirmLabel="Tambah hari libur"
        tone="primary"
        busy={holidayBusy}
        onCancel={() => {
          if (!holidayBusy) setConfirmHolidayAdd(false);
        }}
        onConfirm={handleAddHoliday}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus hari libur?"
        impact={
          deleteTarget
            ? `${formatDate(deleteTarget.holidayDate)}, ${deleteTarget.label}. Tanggal ini akan kembali dihitung sebagai hari kerja SLA.`
            : ""
        }
        confirmLabel="Hapus hari libur"
        tone="destructive"
        busy={holidayBusy}
        onCancel={() => {
          if (!holidayBusy) setDeleteTarget(null);
        }}
        onConfirm={handleDeleteHoliday}
      />

      <ConfirmDialog
        open={holidayLeaveOpen}
        title="Tutup form hari libur?"
        impact="Tanggal dan keterangan yang belum disimpan akan hilang."
        confirmLabel="Buang isian"
        cancelLabel="Tetap di form"
        tone="destructive"
        onCancel={() => setHolidayLeaveOpen(false)}
        onConfirm={() => {
          setHolidayLeaveOpen(false);
          setHolidayOpen(false);
          setHolidayForm({ holidayDate: "", description: "" });
          setHolidayErrors({});
          setHolidaySummary([]);
        }}
      />

      <ConfirmDialog
        open={Boolean(leaveTarget)}
        title="Tinggalkan halaman SLA?"
        impact="Perubahan SLA, pengaturan, hari libur, atau template yang belum disimpan akan hilang."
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
    </main>
  );
}
