import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useHcd } from "../context/HcdContext";
import Modal from "../components/Modal";
import InlineAlert from "../components/InlineAlert";
import NotificationTemplatePanel from "../components/NotificationTemplatePanel";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingStateCard,
} from "../components/UiStateCards";
import { formatDate, hasAnyRole, isSuperAdmin } from "../lib/hcd";
import "../styles/sla-email.css";

export default function SlaEmailPage() {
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

  const [rows, setRows] = useState([]);
  const [savingSla, setSavingSla] = useState(false);
  const [settingsForm, setSettingsForm] = useState({
    picMaxActiveAssignments: 6,
    picWarningThreshold: 5,
    staffSessionHours: 8,
    publicLookupLimit: 5,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const [holidayOpen, setHolidayOpen] = useState(false);
  const [holidayForm, setHolidayForm] = useState({
    holidayDate: "",
    description: "",
  });
  const [holidayBusy, setHolidayBusy] = useState(false);

  const [toast, setToast] = useState(null);
  const [actionError, setActionError] = useState(null);

  function showToast(message) {
    setToast(message);
    window.setTimeout(() => setToast(null), 3600);
  }

  useEffect(() => {
    setRows(
      (slaConfigs || []).map((row) => ({
        stageCode: row.stageCode,
        stageOrder: row.stage ?? row.stageOrder,
        stageName: row.name || row.stageName,
        targetBusinessDays: String(row.target ?? row.targetBusinessDays ?? ""),
        warningThresholdDays: String(
          row.warn ?? row.warningThresholdDays ?? "",
        ),
        escalateToRole: row.escalateToRole || "",
        publicStepName: row.publicStepName || "",
      })),
    );
  }, [slaConfigs]);

  useEffect(() => {
    setSettingsForm({
      picMaxActiveAssignments: Number(settings.picMaxActiveAssignments) || 6,
      picWarningThreshold: Number(settings.picWarningThreshold) || 5,
      staffSessionHours: Number(settings.staffSessionHours) || 8,
      publicLookupLimit: Number(settings.publicLookupLimit) || 5,
    });
  }, [settings]);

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
  }

  async function handleSaveSla() {
    setActionError(null);
    const invalid = rows.find((row) => {
      const target = Number(row.targetBusinessDays);
      const warn = Number(row.warningThresholdDays);
      return (
        !Number.isFinite(target) ||
        target < 1 ||
        target > 365 ||
        !Number.isFinite(warn) ||
        warn < 1 ||
        warn > 365
      );
    });
    if (invalid) {
      setActionError(
        `Batas SLA tahap ${invalid.stageOrder} tidak valid. Target dan peringatan harus 1 sampai 365 hari kerja.`,
      );
      return;
    }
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
      showToast("Konfigurasi SLA tersimpan di server.");
    } catch (err) {
      setActionError(err?.message || "Gagal menyimpan konfigurasi SLA.");
    } finally {
      setSavingSla(false);
    }
  }

  async function handleSaveSettings(event) {
    event.preventDefault();
    setSavingSettings(true);
    setActionError(null);
    try {
      await updateAppSettings({
        picMaxActiveAssignments: Number(settingsForm.picMaxActiveAssignments),
        picWarningThreshold: Number(settingsForm.picWarningThreshold),
        staffSessionHours: Number(settingsForm.staffSessionHours),
        publicLookupLimit: Number(settingsForm.publicLookupLimit),
      });
      showToast("Pengaturan sistem tersimpan.");
    } catch (err) {
      setActionError(err?.message || "Gagal menyimpan pengaturan sistem.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleAddHoliday(event) {
    event.preventDefault();
    setHolidayBusy(true);
    setActionError(null);
    try {
      await addHoliday(holidayForm.holidayDate, holidayForm.description.trim());
      setHolidayOpen(false);
      setHolidayForm({ holidayDate: "", description: "" });
      showToast(
        "Hari libur ditambahkan. Perhitungan hari kerja SLA langsung mengikuti.",
      );
    } catch (err) {
      setActionError(err?.message || "Gagal menambah hari libur.");
    } finally {
      setHolidayBusy(false);
    }
  }

  async function handleDeleteHoliday(holidayDate) {
    setHolidayBusy(true);
    setActionError(null);
    try {
      await deleteHoliday(holidayDate);
      showToast(`Hari libur ${formatDate(holidayDate)} dihapus.`);
    } catch (err) {
      setActionError(err?.message || "Gagal menghapus hari libur.");
    } finally {
      setHolidayBusy(false);
    }
  }

  function renderStageFields(row) {
    return (
      <>
        <label className="sla-stage-field">
          <span>Target hari kerja</span>
          <input
            type="number"
            min="1"
            max="365"
            className="ui-input"
            value={row.targetBusinessDays}
            onChange={(e) =>
              updateRow(row.stageCode, { targetBusinessDays: e.target.value })
            }
            disabled={!canManageSla}
            aria-label={`Target hari kerja tahap ${row.stageOrder}`}
          />
        </label>
        <label className="sla-stage-field">
          <span>Peringatan hari kerja</span>
          <input
            type="number"
            min="1"
            max="365"
            className="ui-input"
            value={row.warningThresholdDays}
            onChange={(e) =>
              updateRow(row.stageCode, {
                warningThresholdDays: e.target.value,
              })
            }
            disabled={!canManageSla}
            aria-label={`Peringatan hari kerja tahap ${row.stageOrder}`}
          />
        </label>
      </>
    );
  }

  return (
    <main className="sla-page">
      <div className="sla-top-back only-tablet-desktop-block">
        <Link to="/dashboard" className="sla-back-pill">
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>Kembali ke dashboard</span>
        </Link>
        <span className="sla-access">Super Admin</span>
      </div>

      <header className="sla-header">
        <div className="sla-title-block">
          <h1 className="sla-title">SLA dan template email</h1>
          <p className="sla-subtitle">
            Batas SLA memakai hari kerja dan melewati hari libur. Total target
            saat ini {totalTarget} hari kerja untuk 10 tahap.
          </p>
          <p className="sla-access only-mobile-block">Super Admin</p>
        </div>
        <button
          type="button"
          className="sla-save-btn"
          onClick={handleSaveSla}
          disabled={!canManageSla || savingSla || rows.length === 0}
        >
          {savingSla ? "Menyimpan" : "Simpan SLA"}
        </button>
      </header>

      {actionError ? (
        <InlineAlert
          tone="error"
          title="Perubahan belum tersimpan"
          recovery="Periksa nilai yang diisi, lalu coba simpan lagi."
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
          description={error}
          recovery="Periksa koneksi, lalu muat ulang data SLA."
          actionLabel="Coba lagi"
          onRetry={() => refresh()}
        />
      ) : (
        <>
          <section
            className="sla-stage-cards only-mobile-flex"
            aria-label="Kartu aturan SLA"
          >
            {rows.map((row) => (
              <article key={row.stageCode} className="sla-stage-card">
                <h2 className="sla-stage-name">
                  Tahap {row.stageOrder}, {row.stageName}
                </h2>
                <p className="sla-td-muted">{row.stageCode}</p>
                <div className="sla-stage-fields">{renderStageFields(row)}</div>
                <p className="sla-td-muted">
                  Eskalasi {row.escalateToRole || "tidak diatur"}. Langkah
                  publik {row.publicStepName || "tidak diatur"}.
                </p>
              </article>
            ))}
          </section>

          <section
            className="sla-table-card only-tablet-desktop-block"
            aria-label="Tabel aturan SLA"
          >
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
                        <div className="sla-td-muted">{row.stageCode}</div>
                      </td>
                      <td>
                        <input
                          type="number"
                          min="1"
                          max="365"
                          className="ui-input"
                          value={row.targetBusinessDays}
                          onChange={(e) =>
                            updateRow(row.stageCode, {
                              targetBusinessDays: e.target.value,
                            })
                          }
                          disabled={!canManageSla}
                          aria-label={`Target hari kerja tahap ${row.stageOrder}`}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="1"
                          max="365"
                          className="ui-input"
                          value={row.warningThresholdDays}
                          onChange={(e) =>
                            updateRow(row.stageCode, {
                              warningThresholdDays: e.target.value,
                            })
                          }
                          disabled={!canManageSla}
                          aria-label={`Peringatan hari kerja tahap ${row.stageOrder}`}
                        />
                      </td>
                      <td className="sla-td-muted">
                        {row.escalateToRole || "Tidak diatur"}
                      </td>
                      <td className="sla-td-muted">
                        {row.publicStepName || "Tidak diatur"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <div className="sla-bottom-grid">
        <section className="sla-card" aria-label="Hari libur nasional">
          <div className="sla-card-head">
            <h2 className="sla-card-title">Hari libur</h2>
            <button
              type="button"
              className="sla-outline-btn"
              disabled={!canManageHoliday}
              onClick={() => {
                setActionError(null);
                setHolidayOpen(true);
              }}
            >
              <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
              Tambah
            </button>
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
                    {formatDate(holiday.holidayDate)}, {holiday.label}
                  </span>
                  <button
                    type="button"
                    className="sla-outline-btn is-danger"
                    disabled={!canManageHoliday || holidayBusy}
                    onClick={() => handleDeleteHoliday(holiday.holidayDate)}
                  >
                    <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />
                    Hapus
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="sla-card" aria-label="Pengaturan sistem">
          <h2 className="sla-card-title">Pengaturan sistem</h2>
          <form className="modal-form-grid" onSubmit={handleSaveSettings}>
            <div className="modal-grid-2">
              <label className="modal-field">
                <span>Batas surat aktif per PIC</span>
                <input
                  type="number"
                  min="1"
                  value={settingsForm.picMaxActiveAssignments}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      picMaxActiveAssignments: e.target.value,
                    }))
                  }
                  disabled={!canManageSla}
                />
              </label>
              <label className="modal-field">
                <span>Ambang peringatan beban PIC</span>
                <input
                  type="number"
                  min="1"
                  value={settingsForm.picWarningThreshold}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      picWarningThreshold: e.target.value,
                    }))
                  }
                  disabled={!canManageSla}
                />
              </label>
              <label className="modal-field">
                <span>Batas sesi staf, jam</span>
                <input
                  type="number"
                  min="1"
                  max="24"
                  value={settingsForm.staffSessionHours}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      staffSessionHours: e.target.value,
                    }))
                  }
                  disabled={!canManageSla}
                />
              </label>
              <label className="modal-field">
                <span>Batas pencarian publik per 10 menit</span>
                <input
                  type="number"
                  min="1"
                  value={settingsForm.publicLookupLimit}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      publicLookupLimit: e.target.value,
                    }))
                  }
                  disabled={!canManageSla}
                />
              </label>
            </div>
            <div className="modal-actions">
              <button
                type="submit"
                className="modal-btn-primary"
                disabled={!canManageSla || savingSettings}
              >
                {savingSettings ? "Menyimpan" : "Simpan pengaturan"}
              </button>
            </div>
          </form>
        </section>
      </div>

      <NotificationTemplatePanel
        canManage={canManageSla}
        userEmail={user?.email}
        onToast={showToast}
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

      <footer className="dash-footer only-desktop-flex">
        <div>Portal penyaluran HCD, BSI Maslahat</div>
        <Link to="/portal-publik" className="dash-footer-link">
          Buka lacak status pemohon
        </Link>
      </footer>

      {holidayOpen ? (
        <Modal
          title="Tambah hari libur"
          subtitle="Tanggal ini dikecualikan dari perhitungan hari kerja SLA."
          eyebrow="Kalender SLA"
          size="narrow"
          onClose={() => setHolidayOpen(false)}
        >
          <form className="modal-form-grid" onSubmit={handleAddHoliday}>
            <label className="modal-field">
              <span>Tanggal</span>
              <input
                type="date"
                value={holidayForm.holidayDate}
                onChange={(e) =>
                  setHolidayForm((prev) => ({
                    ...prev,
                    holidayDate: e.target.value,
                  }))
                }
                required
              />
            </label>
            <label className="modal-field">
              <span>Keterangan, 1 sampai 150 karakter</span>
              <input
                type="text"
                maxLength={150}
                value={holidayForm.description}
                onChange={(e) =>
                  setHolidayForm((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
                placeholder="Hari libur nasional"
                required
              />
            </label>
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
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={() => setHolidayOpen(false)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="modal-btn-primary"
                disabled={holidayBusy}
              >
                {holidayBusy ? "Menyimpan" : "Tambah hari libur"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {toast ? (
        <div className="ui-toast" role="status">
          {toast}
        </div>
      ) : null}
    </main>
  );
}
