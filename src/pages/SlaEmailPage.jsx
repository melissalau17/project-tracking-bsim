import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, CalendarDays, CheckCircle2, Mail, Plus, Send, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { notificationsApi } from '../services/api';
import Modal from '../components/Modal';
import { formatDate, hasAnyRole, isSuperAdmin } from '../lib/hcd';
import '../styles/sla-email.css';

const EVENT_CODES = [
  { value: 'APPLICATION_SUBMITTED', label: 'APPLICATION_SUBMITTED — surat diajukan' },
  { value: 'APPLICATION_TRANSITION', label: 'APPLICATION_TRANSITION — perpindahan tahap' },
  { value: 'ASSIGN_PIC', label: 'ASSIGN_PIC — penugasan PIC' },
  { value: 'REVIEW_RISK', label: 'REVIEW_RISK — hasil review risiko' },
  { value: 'BOARD_DECIDE', label: 'BOARD_DECIDE — keputusan Direksi' },
  { value: 'HAND_OFF_FSG', label: 'HAND_OFF_FSG — serah terima FSG' },
  { value: 'MARK_DISBURSED', label: 'MARK_DISBURSED — dana cair' },
  { value: 'SLA_OVERDUE', label: 'SLA_OVERDUE — pengingat SLA' }
];

const EMPTY_TEMPLATE = { subject: '', body: '', isActive: true };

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
    updateAppSettings
  } = useHcd();

  const canManageSla = isSuperAdmin(user);
  const canManageHoliday = hasAnyRole(user, ['ADMIN_BSIM']);

  const [rows, setRows] = useState([]);
  const [savingSla, setSavingSla] = useState(false);
  const [settingsForm, setSettingsForm] = useState({
    picMaxActiveAssignments: 6,
    picWarningThreshold: 5,
    staffSessionHours: 8,
    publicLookupLimit: 5
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const [holidayOpen, setHolidayOpen] = useState(false);
  const [holidayForm, setHolidayForm] = useState({ holidayDate: '', description: '' });
  const [holidayBusy, setHolidayBusy] = useState(false);

  const [eventCode, setEventCode] = useState(EVENT_CODES[0].value);
  const [template, setTemplate] = useState(EMPTY_TEMPLATE);
  const [templateMeta, setTemplateMeta] = useState({ audience: null, exists: false });
  const [templateLoading, setTemplateLoading] = useState(false);
  const [templateSaving, setTemplateSaving] = useState(false);
  const [templateMessage, setTemplateMessage] = useState(null);

  const [toast, setToast] = useState(null);
  const [actionError, setActionError] = useState(null);

  function showToast(message, tone = 'success') {
    setToast({ message, tone });
    window.setTimeout(() => setToast(null), 3600);
  }

  useEffect(() => {
    setRows(
      (slaConfigs || []).map((row) => ({
        stageCode: row.stageCode,
        stageOrder: row.stage ?? row.stageOrder,
        stageName: row.name || row.stageName,
        targetBusinessDays: String(row.target ?? row.targetBusinessDays ?? ''),
        warningThresholdDays: String(row.warn ?? row.warningThresholdDays ?? ''),
        escalateToRole: row.escalateToRole || '',
        publicStepName: row.publicStepName || ''
      }))
    );
  }, [slaConfigs]);

  useEffect(() => {
    setSettingsForm({
      picMaxActiveAssignments: Number(settings.picMaxActiveAssignments) || 6,
      picWarningThreshold: Number(settings.picWarningThreshold) || 5,
      staffSessionHours: Number(settings.staffSessionHours) || 8,
      publicLookupLimit: Number(settings.publicLookupLimit) || 5
    });
  }, [settings]);

  const loadTemplate = useCallback(async (code) => {
    setTemplateLoading(true);
    setTemplateMessage(null);
    try {
      const res = await notificationsApi.getTemplate(code);
      setTemplate({
        subject: res?.subject || '',
        body: res?.body || '',
        isActive: res?.isActive !== false
      });
      setTemplateMeta({ audience: res?.audience || null, exists: true });
    } catch (err) {
      if (/tidak ditemukan|not found|404/i.test(err?.message || '')) {
        setTemplate(EMPTY_TEMPLATE);
        setTemplateMeta({ audience: null, exists: false });
        setTemplateMessage(
          'Template untuk event ini belum ada di server. Isi lalu simpan untuk membuatnya.'
        );
      } else {
        setTemplate(EMPTY_TEMPLATE);
        setTemplateMeta({ audience: null, exists: false });
        setTemplateMessage(err?.message || 'Gagal memuat template.');
      }
    } finally {
      setTemplateLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTemplate(eventCode);
  }, [eventCode, loadTemplate]);

  const totalTarget = useMemo(
    () =>
      rows.reduce((sum, row) => {
        const value = Number(row.targetBusinessDays);
        return sum + (Number.isFinite(value) ? value : 0);
      }, 0),
    [rows]
  );

  function updateRow(stageCode, patch) {
    setRows((prev) => prev.map((row) => (row.stageCode === stageCode ? { ...row, ...patch } : row)));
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
        `Batas SLA tahap ${invalid.stageOrder} tidak valid. Target dan peringatan harus 1–365 hari kerja.`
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
          escalateToRole: row.escalateToRole || null
        }))
      );
      showToast('Konfigurasi SLA tersimpan di server.');
    } catch (err) {
      setActionError(err?.message || 'Gagal menyimpan konfigurasi SLA.');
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
        publicLookupLimit: Number(settingsForm.publicLookupLimit)
      });
      showToast('Pengaturan sistem tersimpan.');
    } catch (err) {
      setActionError(err?.message || 'Gagal menyimpan pengaturan sistem.');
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
      setHolidayForm({ holidayDate: '', description: '' });
      showToast('Hari libur ditambahkan. Perhitungan hari kerja SLA langsung mengikuti.');
    } catch (err) {
      setActionError(err?.message || 'Gagal menambah hari libur.');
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
      setActionError(err?.message || 'Gagal menghapus hari libur.');
    } finally {
      setHolidayBusy(false);
    }
  }

  async function handleSaveTemplate(event) {
    event.preventDefault();
    if (!template.subject.trim() || !template.body.trim()) {
      setTemplateMessage('Subjek dan isi email wajib diisi.');
      return;
    }
    setTemplateSaving(true);
    setTemplateMessage(null);
    try {
      await notificationsApi.saveTemplate(eventCode, {
        subject: template.subject.trim(),
        body: template.body.trim(),
        isActive: Boolean(template.isActive)
      });
      await loadTemplate(eventCode);
      showToast(`Template ${eventCode} tersimpan.`);
    } catch (err) {
      setTemplateMessage(err?.message || 'Gagal menyimpan template.');
    } finally {
      setTemplateSaving(false);
    }
  }

  async function handleTestSend() {
    setTemplateSaving(true);
    setTemplateMessage(null);
    try {
      const res = await notificationsApi.testSend(eventCode);
      setTemplateMessage(`Email uji dikirim ke ${res?.to || user?.email || 'akun Anda'}.`);
    } catch (err) {
      setTemplateMessage(err?.message || 'Gagal mengirim email uji.');
    } finally {
      setTemplateSaving(false);
    }
  }

  return (
    <main className="sla-page">
      <header className="sla-header">
        <div>
          <h1 className="sla-title">Pengaturan SLA (Tahap 1–10) &amp; Template Email</h1>
          <p className="sla-subtitle">
            Batas SLA dihitung dalam hari kerja dan melewati hari libur di bawah. Total target saat
            ini {totalTarget} hari kerja untuk 10 tahap.
          </p>
        </div>
        <button
          type="button"
          className="sla-save-btn"
          onClick={handleSaveSla}
          disabled={!canManageSla || savingSla || rows.length === 0}
        >
          {savingSla ? 'Menyimpan…' : 'Simpan Perubahan SLA'}
        </button>
      </header>

      {toast ? (
        <div className={`ops-toast ${toast.tone === 'error' ? 'is-error' : ''}`} role="status">
          {toast.tone === 'error' ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
          <span>{toast.message}</span>
        </div>
      ) : null}

      {actionError ? (
        <div className="ops-toast is-error" role="alert">
          <AlertTriangle size={14} />
          <span>{actionError}</span>
        </div>
      ) : null}

      {!canManageSla ? (
        <div className="modal-alert is-info">
          <CheckCircle2 size={15} />
          <span>
            Hanya Super Admin yang dapat mengubah SLA, pengaturan sistem, dan template email. Nilai
            di bawah ditampilkan sebagai referensi.
          </span>
        </div>
      ) : null}

      <section className="sla-table-card" aria-label="Tabel Aturan SLA">
        {loading ? (
          <p className="sla-subtitle" style={{ padding: 16 }}>
            Memuat konfigurasi SLA…
          </p>
        ) : error ? (
          <p className="sla-subtitle" style={{ padding: 16 }}>
            Gagal memuat SLA: {error}{' '}
            <button type="button" className="sla-outline-btn" onClick={() => refresh()}>
              Coba lagi
            </button>
          </p>
        ) : (
          <table className="sla-table">
            <thead>
              <tr>
                <th>TAHAP PROSES</th>
                <th>TARGET (HARI KERJA)</th>
                <th>PERINGATAN (HARI KERJA)</th>
                <th>ESKALASI</th>
                <th>LANGKAH PUBLIK</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.stageCode}>
                  <td className="sla-td-bold">
                    Tahap {row.stageOrder}: {row.stageName}
                    <div className="sla-td-muted" style={{ fontWeight: 500 }}>
                      {row.stageCode}
                    </div>
                  </td>
                  <td>
                    <input
                      type="number"
                      min="1"
                      max="365"
                      className="ui-modal-input"
                      value={row.targetBusinessDays}
                      onChange={(e) =>
                        updateRow(row.stageCode, { targetBusinessDays: e.target.value })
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
                      className="ui-modal-input"
                      value={row.warningThresholdDays}
                      onChange={(e) =>
                        updateRow(row.stageCode, { warningThresholdDays: e.target.value })
                      }
                      disabled={!canManageSla}
                      aria-label={`Peringatan hari kerja tahap ${row.stageOrder}`}
                    />
                  </td>
                  <td className="sla-td-muted">{row.escalateToRole || '—'}</td>
                  <td className="sla-td-muted">{row.publicStepName || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <div className="sla-bottom-grid">
        {/* Holidays */}
        <section className="sla-card" aria-label="Hari libur nasional">
          <div className="sla-card-title" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>
              <CalendarDays size={14} /> Hari Libur (Dikecualikan dari SLA)
            </span>
            <button
              type="button"
              className="sla-outline-btn"
              disabled={!canManageHoliday}
              onClick={() => {
                setActionError(null);
                setHolidayOpen(true);
              }}
            >
              <Plus size={13} /> Tambah
            </button>
          </div>

          {holidays.length === 0 ? (
            <p className="sla-subtitle">
              Belum ada hari libur terdaftar. Tambahkan tanggal libur nasional agar perhitungan hari
              kerja SLA akurat.
            </p>
          ) : (
            <div className="sla-history-list">
              {holidays.map((holiday) => (
                <div key={holiday.holidayDate} className="sla-history-row">
                  <span className="sla-history-text">
                    <strong>{formatDate(holiday.holidayDate)}</strong> — {holiday.label}
                  </span>
                  <button
                    type="button"
                    className="sla-bounce-btn"
                    disabled={!canManageHoliday || holidayBusy}
                    onClick={() => handleDeleteHoliday(holiday.holidayDate)}
                  >
                    <Trash2 size={12} /> Hapus
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Settings */}
        <section className="sla-card" aria-label="Pengaturan sistem">
          <h2 className="sla-card-title">Pengaturan Sistem</h2>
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
                      picMaxActiveAssignments: e.target.value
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
                    setSettingsForm((prev) => ({ ...prev, picWarningThreshold: e.target.value }))
                  }
                  disabled={!canManageSla}
                />
              </label>
              <label className="modal-field">
                <span>Batas sesi staf (jam)</span>
                <input
                  type="number"
                  min="1"
                  max="24"
                  value={settingsForm.staffSessionHours}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, staffSessionHours: e.target.value }))
                  }
                  disabled={!canManageSla}
                />
              </label>
              <label className="modal-field">
                <span>Batas pencarian publik / 10 menit</span>
                <input
                  type="number"
                  min="1"
                  value={settingsForm.publicLookupLimit}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, publicLookupLimit: e.target.value }))
                  }
                  disabled={!canManageSla}
                />
              </label>
            </div>
            <div className="modal-actions">
              <button type="submit" className="modal-btn-primary" disabled={!canManageSla || savingSettings}>
                {savingSettings ? 'Menyimpan…' : 'Simpan pengaturan'}
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Email template */}
      <section className="sla-card" aria-label="Template email notifikasi">
        <h2 className="sla-card-title">
          <Mail size={14} /> Template Email Notifikasi
        </h2>
        <p className="sla-subtitle">
          Template disimpan per kode event. Email hanya dikirim ke akun yang sedang masuk saat uji
          kirim.
        </p>

        <form className="modal-form-grid" onSubmit={handleSaveTemplate}>
          <div className="modal-grid-2">
            <label className="modal-field">
              <span>Kode event</span>
              <select value={eventCode} onChange={(e) => setEventCode(e.target.value)}>
                {EVENT_CODES.map((event) => (
                  <option key={event.value} value={event.value}>
                    {event.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="modal-field">
              <span>Status</span>
              <select
                value={template.isActive ? 'AKTIF' : 'NONAKTIF'}
                onChange={(e) =>
                  setTemplate((prev) => ({ ...prev, isActive: e.target.value === 'AKTIF' }))
                }
                disabled={!canManageSla}
              >
                <option value="AKTIF">Aktif — email dikirim</option>
                <option value="NONAKTIF">Nonaktif — tidak dikirim</option>
              </select>
            </label>
          </div>

          <label className="modal-field">
            <span>Subjek (1–200 karakter)</span>
            <input
              type="text"
              maxLength={200}
              value={template.subject}
              onChange={(e) => setTemplate((prev) => ({ ...prev, subject: e.target.value }))}
              placeholder="Surat diperbarui"
              disabled={!canManageSla || templateLoading}
            />
          </label>

          <label className="modal-field">
            <span>Isi email</span>
            <textarea
              rows={5}
              value={template.body}
              onChange={(e) => setTemplate((prev) => ({ ...prev, body: e.target.value }))}
              placeholder="Pengajuan {{registrationNo}} telah diperbarui."
              disabled={!canManageSla || templateLoading}
            />
            <span className="modal-field-hint">
              Template milik server. {templateMeta.exists ? 'Template ditemukan.' : 'Belum ada template tersimpan.'}
              {templateMeta.audience ? ` Audiens: ${templateMeta.audience}.` : ''}
            </span>
          </label>

          {templateMessage ? (
            <div className="modal-alert is-info">
              <CheckCircle2 size={15} />
              <span>{templateMessage}</span>
            </div>
          ) : null}

          <div className="modal-actions">
            <button
              type="button"
              className="modal-btn-secondary"
              disabled={!canManageSla || templateSaving}
              onClick={handleTestSend}
            >
              <Send size={13} /> Kirim uji
            </button>
            <button type="submit" className="modal-btn-primary" disabled={!canManageSla || templateSaving}>
              {templateSaving ? 'Menyimpan…' : 'Simpan template'}
            </button>
          </div>
        </form>

        <p className="sla-subtitle" style={{ marginTop: 10 }}>
          Riwayat pengiriman email tidak diekspos oleh API. Notifikasi dalam aplikasi dapat dilihat
          di{' '}
          <Link to="/notifikasi" className="sla-inline-link">
            Pusat Notifikasi
          </Link>
          .
        </p>
      </section>

      <footer className="dash-footer only-desktop-flex">
        <div>Portal Penyaluran Data HCD &nbsp;|&nbsp; BSI Maslahat</div>
        <Link to="/portal-publik" className="dash-footer-link">
          Buka Lacak Status Pemohon (Publik)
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
                  setHolidayForm((prev) => ({ ...prev, holidayDate: e.target.value }))
                }
                required
              />
            </label>
            <label className="modal-field">
              <span>Keterangan (1–150 karakter)</span>
              <input
                type="text"
                maxLength={150}
                value={holidayForm.description}
                onChange={(e) =>
                  setHolidayForm((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="Hari libur nasional"
                required
              />
            </label>
            {actionError ? (
              <div className="modal-alert is-danger">
                <AlertTriangle size={15} />
                <span>{actionError}</span>
              </div>
            ) : null}
            <div className="modal-actions">
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={() => setHolidayOpen(false)}
              >
                Batal
              </button>
              <button type="submit" className="modal-btn-primary" disabled={holidayBusy}>
                {holidayBusy ? 'Menyimpan…' : 'Tambah hari libur'}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </main>
  );
}
