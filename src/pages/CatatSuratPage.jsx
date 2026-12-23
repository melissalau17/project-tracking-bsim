import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, FileText, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { CHANNELS, hasAnyRole } from '../lib/hcd';
import '../styles/catat.css';

const DRAFT_STORAGE_KEY = 'bsim_catat_surat_draft';

const EARLY_REJECTION_REASONS = [
  { value: 'SURAT_TIDAK_VALID', label: 'Surat permohonan tidak valid' },
  { value: 'BUKAN_PEMOHON_HCD', label: 'Bukan pemohon program HCD' },
  { value: 'DOKUMEN_TIDAK_LENGKAP', label: 'Dokumen tidak lengkap' }
];

function loadInitialDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore malformed draft
  }
  return null;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export default function CatatSuratPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    createApplication,
    patchApplication,
    submitApplication,
    transition,
    uploadDocument,
    units,
    loadUnits,
    refresh
  } = useHcd();

  const savedDraft = loadInitialDraft();
  const canCreate = hasAnyRole(user, ['ADMIN_BSIM']);

  const [unitsLoading, setUnitsLoading] = useState(false);
  const [unitsError, setUnitsError] = useState(null);

  const fetchUnitsList = useCallback(async () => {
    setUnitsLoading(true);
    setUnitsError(null);
    try {
      const list = await loadUnits();
      if (!list.length) {
        setUnitsError('Belum ada unit aktif yang dikembalikan GET /api/v1/units.');
      }
    } catch (err) {
      setUnitsError(
        err?.statusCode === 401 || err?.statusCode === 403
          ? 'Gagal memuat unit dari GET /api/v1/units (401/403). Silakan masuk dengan akun staf Admin/DBG.'
          : err?.message || 'Gagal memuat daftar unit dari GET /api/v1/units.'
      );
    } finally {
      setUnitsLoading(false);
    }
  }, [loadUnits]);

  useEffect(() => {
    fetchUnitsList();
  }, [fetchUnitsList]);

  const [form, setForm] = useState({
    applicantName: savedDraft?.applicantName || '',
    applicantEmail: savedDraft?.applicantEmail || '',
    applicantPhone: savedDraft?.applicantPhone || '',
    applicantAddress: savedDraft?.applicantAddress || '',
    applicantLetterNo: savedDraft?.applicantLetterNo || '',
    letterDate: savedDraft?.letterDate || todayIso(),
    receivedDate: savedDraft?.receivedDate || todayIso(),
    receivedChannel: savedDraft?.receivedChannel || 'EMAIL',
    referenceName: savedDraft?.referenceName || '',
    subject: savedDraft?.subject || '',
    requestedAmount: savedDraft?.requestedAmount || '',
    unitId: savedDraft?.unitId || ''
  });
  const [rejectEarlyMode, setRejectEarlyMode] = useState(Boolean(savedDraft?.rejectEarlyMode));
  const [rejectReason, setRejectReason] = useState(savedDraft?.rejectReason || '');
  const [rejectCode, setRejectCode] = useState('SURAT_TIDAK_VALID');
  const [documentsComplete, setDocumentsComplete] = useState(Boolean(savedDraft?.documentsComplete));
  const [pendingFiles, setPendingFiles] = useState([]);
  const [fileDragOver, setFileDragOver] = useState(false);
  const [savedDraftId, setSavedDraftId] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  function persistLocalDraft() {
    localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({ ...form, rejectEarlyMode, rejectReason, documentsComplete })
    );
  }

  function buildPayload() {
    const amount = Number(String(form.requestedAmount).replace(/[^0-9]/g, ''));
    return {
      applicantName: form.applicantName.trim(),
      applicantEmail: form.applicantEmail.trim(),
      applicantPhone: form.applicantPhone.trim() || undefined,
      applicantAddress: form.applicantAddress.trim() || undefined,
      documentsComplete,
      applicantLetterNo: form.applicantLetterNo.trim() || undefined,
      letterDate: form.letterDate || undefined,
      receivedDate: form.receivedDate || undefined,
      receivedChannel: form.receivedChannel,
      referenceName: form.referenceName.trim() || undefined,
      subject: form.subject.trim(),
      requestedAmount: amount || 0,
      unitId: form.unitId || undefined
    };
  }

  function validate(forSubmit) {
    if (!form.applicantName.trim()) return 'Nama pemohon / lembaga wajib diisi.';
    if (!form.applicantEmail.trim() || !form.applicantEmail.includes('@')) {
      return 'Email pemohon wajib diisi dengan format yang valid.';
    }
    if (!form.subject.trim()) return 'Perihal permohonan bantuan wajib diisi.';
    if (forSubmit) {
      if (!form.applicantPhone.trim()) {
        return 'Nomor telepon pemohon wajib diisi sebelum surat diajukan.';
      }
      if (!form.applicantLetterNo.trim()) return 'Nomor surat asal wajib diisi sebelum submit.';
      if (!form.receivedDate) return 'Tanggal diterima wajib diisi sebelum submit.';
      if (!Number(String(form.requestedAmount).replace(/[^0-9]/g, ''))) {
        return 'Nominal pengajuan wajib lebih besar dari 0 sebelum submit.';
      }
      if (!form.unitId) return 'Unit tujuan wajib dipilih sebelum submit.';
    }
    return null;
  }

  function addPendingFiles(fileList) {
    const next = [];
    for (const file of Array.from(fileList || [])) {
      if (file.size > 15 * 1024 * 1024) {
        setErrorMsg(`Ukuran berkas ${file.name} melebihi 15 MB.`);
        return;
      }
      next.push(file);
    }
    if (next.length) {
      setErrorMsg(null);
      setPendingFiles((prev) => [...prev, ...next]);
    }
  }

  async function persistServerDraft() {
    const payload = buildPayload();
    if (savedDraftId) {
      await patchApplication(savedDraftId, payload);
      return savedDraftId;
    }
    const created = await createApplication(payload);
    const id = created?.id;
    if (!id) throw new Error('Server tidak mengembalikan id draft.');
    setSavedDraftId(id);
    return id;
  }

  async function uploadPendingFiles(applicationId) {
    for (const file of pendingFiles) {
      await uploadDocument(applicationId, file, 'SURAT');
    }
    if (pendingFiles.length) setPendingFiles([]);
  }

  async function handleSaveDraft() {
    setErrorMsg(null);
    persistLocalDraft();
    const validation = validate(false);
    if (validation) {
      showToast(`Draft disimpan di browser. ${validation}`);
      return;
    }
    setBusy(true);
    try {
      const id = await persistServerDraft();
      await uploadPendingFiles(id);
      showToast(`Draft tersimpan di server (${String(id).slice(0, 8)}…).`);
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal menyimpan draft ke server.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg(null);
    const validation = validate(true);
    if (validation) {
      setErrorMsg(validation);
      return;
    }
    if (!canCreate) {
      setErrorMsg('Hanya Admin BSIM yang dapat mencatat surat masuk.');
      return;
    }
    setBusy(true);
    try {
      const draftId = await persistServerDraft();
      await uploadPendingFiles(draftId);
      const submitted = await submitApplication(draftId);

      if (rejectEarlyMode && rejectReason.trim()) {
        await transition(draftId, {
          action: 'REJECT',
          rejectionReasonCode: rejectCode,
          rejectionNotes: rejectReason.trim()
        });
        localStorage.removeItem(DRAFT_STORAGE_KEY);
        await refresh({ silent: true });
        showToast(`Surat ${submitted.registrationNo} dicatat dan langsung ditolak (arsip).`);
        navigate(`/pengajuan/${submitted.registrationNo.replace(/\//g, '-')}`);
        return;
      }

      // Stage 1 -> 2 so the letter lands in the DBG disposition queue.
      await transition(draftId, { action: 'RECEIVE_UNIT' });
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      showToast(`${submitted.registrationNo} terkirim ke Tim DBG (Tahap 2).`);
      navigate(`/pengajuan/${submitted.registrationNo.replace(/\//g, '-')}`);
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal mengirim pengajuan ke Tim DBG.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="catat-page">
      <header className="catat-header-row only-tablet-desktop-flex">
        <h1 className="catat-title">Input Surat Masuk</h1>
        <span className="access-pill only-tablet-desktop-inline-flex">
          Akses: Admin BSIM (Tahap 1)
        </span>
      </header>

      <form className="catat-form-card" onSubmit={handleSubmit} noValidate>
        <h2 className="catat-sec-heading only-desktop-block">
          1. Informasi Surat dan Identitas Pemohon
        </h2>

        <div className="catat-row-2">
          <label className="catat-field">
            <span className="catat-label">
              <span className="only-tablet-desktop-inline">Nama Pemohon / Lembaga *</span>
              <span className="only-mobile-inline">Nama Pemohon atau Lembaga *</span>
            </span>
            <input
              type="text"
              className="catat-input"
              value={form.applicantName}
              onChange={(e) => update('applicantName', e.target.value)}
              placeholder="Contoh: Yayasan Amanah Nusantara"
              required
            />
          </label>

          <label className="catat-field">
            <span className="catat-label">Email Pemohon *</span>
            <input
              type="email"
              className="catat-input"
              value={form.applicantEmail}
              onChange={(e) => update('applicantEmail', e.target.value)}
              placeholder="humas@yayasan.or.id"
              required
            />
          </label>
        </div>

        <div className="catat-row-2">
          <label className="catat-field">
            <span className="catat-label">No. Telepon Pemohon *</span>
            <input
              type="tel"
              className="catat-input"
              value={form.applicantPhone}
              onChange={(e) => update('applicantPhone', e.target.value)}
              placeholder="0812-3456-7890"
            />
          </label>

          <label className="catat-field">
            <span className="catat-label">Unit Tujuan *</span>
            <div className="catat-select-wrap">
              <select
                className="catat-input"
                value={form.unitId}
                onChange={(e) => update('unitId', e.target.value)}
                disabled={unitsLoading}
                required
              >
                <option value="">
                  {unitsLoading ? 'Memuat unit dari GET /api/v1/units…' : '— Pilih unit CAG / CRG —'}
                </option>
                {units.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.code} · {unit.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} className="catat-select-chevron"  strokeWidth={1.5}/>
            </div>
            {unitsError ? (
              <span
                role="status"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  fontSize: 11.5,
                  color: '#b45309',
                  marginTop: 4
                }}
              >
                <span>{unitsError}</span>
                <button
                  type="button"
                  onClick={fetchUnitsList}
                  style={{
                    border: '1px solid #d97706',
                    background: '#fffbeb',
                    color: '#b45309',
                    borderRadius: 6,
                    padding: '2px 8px',
                    fontSize: 11,
                    fontWeight: 500,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  Muat Ulang
                </button>
              </span>
            ) : null}
          </label>
        </div>

        <label className="catat-field">
          <span className="catat-label">Alamat Pemohon</span>
          <textarea
            className="catat-input catat-textarea"
            value={form.applicantAddress}
            onChange={(e) => update('applicantAddress', e.target.value)}
            placeholder="Contoh: Jl. Melati No. 10, Jakarta Selatan"
            rows={3}
          />
        </label>

        <div className="catat-row-3">
          <label className="catat-field catat-row-3-first">
            <span className="catat-label">Nomor Surat Asal *</span>
            <input
              type="text"
              className="catat-input"
              value={form.applicantLetterNo}
              onChange={(e) => update('applicantLetterNo', e.target.value)}
              placeholder="024/YAN/2026"
            />
          </label>

          <label className="catat-field">
            <span className="catat-label">Tanggal Surat</span>
            <input
              type="date"
              className="catat-input"
              value={form.letterDate}
              onChange={(e) => update('letterDate', e.target.value)}
            />
          </label>

          <label className="catat-field">
            <span className="catat-label">Tanggal Diterima *</span>
            <input
              type="date"
              className="catat-input"
              value={form.receivedDate}
              onChange={(e) => update('receivedDate', e.target.value)}
            />
          </label>
        </div>

        <div className="catat-row-2">
          <label className="catat-field">
            <span className="catat-label">Diterima Melalui *</span>
            <div className="catat-select-wrap">
              <select
                className="catat-input"
                value={form.receivedChannel}
                onChange={(e) => update('receivedChannel', e.target.value)}
              >
                {CHANNELS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} className="catat-select-chevron"  strokeWidth={1.5}/>
            </div>
          </label>

          <label className="catat-field">
            <span className="catat-label">Nama Referensi</span>
            <input
              type="text"
              className="catat-input"
              value={form.referenceName}
              onChange={(e) => update('referenceName', e.target.value)}
              placeholder="Contoh: Nama perekomendasi / pihak perujuk"
            />
          </label>
        </div>

        <h2 className="catat-sec-heading only-desktop-block">
          2. Keperluan Bantuan &amp; Perkiraan Nominal
        </h2>

        <div className="catat-row-program">
          <label className="catat-field">
            <span className="catat-label">Perihal Permohonan Bantuan *</span>
            <input
              type="text"
              className="catat-input"
              value={form.subject}
              onChange={(e) => update('subject', e.target.value)}
              placeholder="Contoh: Bantuan alat belajar & beasiswa yatim"
              required
            />
          </label>

          <label className="catat-field">
            <span className="catat-label">
              <span className="only-tablet-desktop-inline">Nominal Diajukan (Rp) *</span>
              <span className="only-mobile-inline">Perkiraan Nominal (Rp) *</span>
            </span>
            <input
              type="number"
              min="1"
              step="1"
              className="catat-input"
              value={form.requestedAmount}
              onChange={(e) => update('requestedAmount', e.target.value)}
              placeholder="1500000"
            />
          </label>
        </div>

        <h2 className="catat-sec-heading only-desktop-block">
          3. Unggah Dokumen (opsional)
        </h2>

        <div className="catat-field">
          <span className="catat-label" id="catat-file-label">
            Berkas permohonan
          </span>
          <label
            className={`catat-dropzone${fileDragOver ? ' is-dragover' : ''}`}
            htmlFor="catat-file-input"
            onDragEnter={(e) => {
              e.preventDefault();
              setFileDragOver(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setFileDragOver(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              if (!e.currentTarget.contains(e.relatedTarget)) setFileDragOver(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setFileDragOver(false);
              addPendingFiles(e.dataTransfer.files);
            }}
          >
            <input
              id="catat-file-input"
              type="file"
              className="catat-file-input"
              accept=".pdf,.jpg,.jpeg,.png"
              multiple
              aria-labelledby="catat-file-label"
              onChange={(e) => {
                addPendingFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <Upload size={16} strokeWidth={1.5} aria-hidden="true" />
            <span className="catat-dropzone-title">Letakkan berkas di sini</span>
            <span className="catat-dropzone-action">Pilih berkas</span>
            <span className="catat-dropzone-sub">
              PDF, JPG, atau PNG. Maksimal 15 MB per berkas. Boleh dikosongkan.
            </span>
          </label>
        </div>

        {pendingFiles.length ? (
          <ul className="catat-file-list">
            {pendingFiles.map((file, index) => (
              <li key={`${file.name}-${file.size}-${index}`}>
                <span className="catat-file-meta">
                  <FileText size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span className="catat-file-name">{file.name}</span>
                  <span className="catat-file-size">
                    {file.size < 1024 ? `${file.size} B` : `${(file.size / 1024).toFixed(0)} KB`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPendingFiles((prev) => prev.filter((_, itemIndex) => itemIndex !== index))
                  }
                >
                  Hapus
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <label className="catat-checkbox-row">
          <input
            type="checkbox"
            checked={documentsComplete}
            onChange={(e) => setDocumentsComplete(e.target.checked)}
          />
          <span>Dokumen lengkap</span>
        </label>

        <label className="catat-checkbox-row">
          <input
            type="checkbox"
            checked={rejectEarlyMode}
            onChange={(e) => setRejectEarlyMode(e.target.checked)}
          />
          <span>Tolak surat ini pada Tahap 1 (arsip, SLA berhenti)</span>
        </label>

        {rejectEarlyMode ? (
          <div className="catat-row-2">
            <label className="catat-field">
              <span className="catat-label">Kode alasan penolakan</span>
              <div className="catat-select-wrap">
                <select
                  className="catat-input"
                  value={rejectCode}
                  onChange={(e) => setRejectCode(e.target.value)}
                >
                  {EARLY_REJECTION_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} className="catat-select-chevron"  strokeWidth={1.5}/>
              </div>
            </label>
            <label className="catat-field">
              <span className="catat-label">Catatan penolakan (wajib)</span>
              <input
                type="text"
                className="catat-input"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Alasan penolakan untuk arsip & audit log"
              />
            </label>
          </div>
        ) : null}

        {errorMsg ? (
          <div className="catat-error-banner" role="alert">
            {errorMsg}
          </div>
        ) : null}

        {!canCreate ? (
          <div className="catat-error-banner" role="status">
            Peran Anda tidak memiliki izin membuat surat. Masuk sebagai Admin BSIM.
          </div>
        ) : null}

        <div className="catat-actions">
          <button
            type="button"
            className="catat-btn-outline catat-btn-draft"
            onClick={handleSaveDraft}
            disabled={busy}
          >
            {busy ? 'Memproses…' : 'Simpan Draft'}
          </button>

          <button type="submit" className="catat-btn-primary" disabled={busy || !canCreate}>
            {busy ? 'Menyimpan…' : 'Simpan & Kirim ke Tim DBG'}
          </button>

          <Link to="/dashboard" className="catat-btn-outline only-mobile-inline-flex">
            Batal &amp; Kembali ke Beranda
          </Link>
        </div>
      </form>

      <footer className="dash-footer only-desktop-flex">
        <div>Portal Penyaluran HCD &nbsp;|&nbsp; BSI Maslahat</div>
      </footer>

      {toastMsg ? (
        <div className="dash-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </main>
  );
}
