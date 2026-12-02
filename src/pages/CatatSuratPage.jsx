import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { toSubmissionSlug } from '../data/mockHcdData';
import { ErrorStateCard } from '../components/UiStateCards';
import '../styles/catat.css';

const DRAFT_STORAGE_KEY = 'bsim_catat_surat_draft';

function loadInitialDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore malformed draft
  }
  return null;
}

export default function CatatSuratPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { nextSubmissionId, createSubmission } = useHcd();
  const fileInputRef = useRef(null);

  const savedDraft = loadInitialDraft();

  const [applicant, setApplicant] = useState(savedDraft?.applicant || '');
  const [contact, setContact] = useState(savedDraft?.contact || '');
  const [originLetterNo, setOriginLetterNo] = useState(
    savedDraft?.originLetterNo || '024/YAN/2026'
  );
  const [receivedDate, setReceivedDate] = useState(savedDraft?.receivedDate || '09 Nov 2026');
  const [channel, setChannel] = useState(savedDraft?.channel || 'Loket Kantor Pusat BSIM');
  const [program, setProgram] = useState(savedDraft?.program || '');
  const [amount, setAmount] = useState(savedDraft?.amount || '');
  const [unit, setUnit] = useState(savedDraft?.unit || 'CAG');
  const [rejectEarlyMode, setRejectEarlyMode] = useState(Boolean(savedDraft?.rejectEarlyMode));
  const [rejectReason, setRejectReason] = useState(savedDraft?.rejectReason || '');
  const [attachedFiles, setAttachedFiles] = useState([]);
  const [fileError, setFileError] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  function handleSaveDraft() {
    const draft = {
      applicant,
      contact,
      originLetterNo,
      receivedDate,
      channel,
      program,
      amount,
      unit,
      rejectEarlyMode,
      rejectReason
    };
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    showToast(`Draft surat masuk (${nextSubmissionId}) tersimpan di browser.`);
  }

  function handleFilesChange(e) {
    const rawFiles = Array.from(e.target.files || []);
    const invalid = rawFiles.some((f) => {
      const extOk = /\.(pdf|jpe?g|png)$/i.test(f.name);
      const sizeOk = f.size <= 15 * 1024 * 1024;
      return !extOk || !sizeOk;
    });

    if (invalid) {
      setFileError(true);
      return;
    }

    setFileError(false);
    const files = rawFiles.map((file) => ({
      name: file.name,
      sizeLabel:
        file.size > 1024 * 1024
          ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.max(1, Math.round(file.size / 1024))} KB`
    }));
    if (files.length > 0) {
      setAttachedFiles((prev) => [...prev, ...files]);
      showToast(`${files.length} berkas lampiran ditambahkan.`);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg(null);

    if (!applicant.trim()) {
      setErrorMsg('Nama Pemohon / Lembaga wajib diisi.');
      return;
    }

    if (!contact.trim()) {
      setErrorMsg('Email & No. Telepon Pemohon wajib diisi untuk verifikasi status.');
      return;
    }

    if (!program.trim()) {
      setErrorMsg('Perihal Permohonan Bantuan wajib diisi.');
      return;
    }

    if (rejectEarlyMode && !rejectReason.trim()) {
      setErrorMsg('Alasan penolakan awal wajib diisi jika pengajuan ditolak.');
      return;
    }

    const created = createSubmission(
      {
        applicant,
        contact,
        originLetterNo,
        receivedDate,
        channel,
        program,
        amount,
        unit,
        rejectReason: rejectReason.trim() ? rejectReason : '',
        files: attachedFiles
      },
      user.name
    );

    localStorage.removeItem(DRAFT_STORAGE_KEY);

    if (created.rejected) {
      showToast(`${created.id} dicatat ke Arsip Pengajuan Ditolak.`);
      setTimeout(() => navigate('/tugas'), 600);
    } else {
      showToast(`${created.id} tersimpan & notifikasi dikirim ke Tim DBG / Unit ${created.unitCode}.`);
      setTimeout(() => navigate(`/pengajuan/${toSubmissionSlug(created.id)}`), 600);
    }
  }

  return (
    <main className="catat-page">
      {/* Desktop & Tablet Heading */}
      <header className="catat-header only-tablet-desktop-block">
        <h1 className="catat-title">Catat Surat Permohonan Masuk Baru</h1>
        <p className="catat-subtitle only-desktop-block">
          Catat semua surat masuk sejak awal, termasuk surat yang perlu ditolak karena berkas belum
          lengkap agar riwayatnya tercatat rapi.
        </p>
      </header>

      {/* Tablet & Mobile Auto-ID Banner */}
      <div className="catat-auto-banner only-mobile-tablet-flex">
        <span className="catat-auto-label">
          <span className="only-tablet-inline">Calon Nomor Pengajuan Otomatis:</span>
          <span className="only-mobile-inline">Nomor Surat Otomatis:</span>
        </span>
        <span className="catat-auto-id">{nextSubmissionId}</span>
      </div>

      {/* Mobile Subtitle */}
      <p className="catat-mobile-subtitle only-mobile-block">
        Catat surat masuk yang disetujui DBG atau tandai jika perlu ditolak sejak awal agar tidak
        menggantung.
      </p>

      {/* Main 2-Column Layout (1-Col on Mobile/Tablet) */}
      <div className="catat-grid">
        {/* Left / Main Form Card */}
        <form className="catat-form-card" onSubmit={handleSubmit} noValidate>
          {/* Section 1 (Desktop Heading) */}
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
                value={applicant}
                onChange={(e) => setApplicant(e.target.value)}
                placeholder="Contoh: Yayasan Amanah Nusantara"
                required
              />
            </label>

            <label className="catat-field">
              <span className="catat-label">
                <span className="only-desktop-inline">
                  Email &amp; No. Telepon Pemohon (Untuk Verifikasi Status) *
                </span>
                <span className="only-mobile-tablet-inline">
                  Email &amp; No. Telepon Pemohon (Verifikasi Ganda) *
                </span>
              </span>
              <input
                type="text"
                className="catat-input"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="humas@yayasan.or.id / 0812-3456-7890"
                required
              />
            </label>
          </div>

          {/* Desktop-only Letter Origin Metadata Row */}
          <div className="catat-row-3 only-desktop-grid">
            <label className="catat-field">
              <span className="catat-label">Nomor Surat Asal</span>
              <input
                type="text"
                className="catat-input"
                value={originLetterNo}
                onChange={(e) => setOriginLetterNo(e.target.value)}
                placeholder="024/YAN/2026"
              />
            </label>

            <label className="catat-field">
              <span className="catat-label">Tanggal Diterima *</span>
              <input
                type="text"
                className="catat-input"
                value={receivedDate}
                onChange={(e) => setReceivedDate(e.target.value)}
                placeholder="09 Nov 2026"
              />
            </label>

            <label className="catat-field">
              <span className="catat-label">Diterima Melalui *</span>
              <div className="catat-select-wrap">
                <select
                  className="catat-input"
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                >
                  <option value="Loket Kantor Pusat BSIM">Loket Kantor Pusat BSIM</option>
                  <option value="Email Resmi BSIM">Email Resmi BSIM</option>
                  <option value="Portal Publik BSIM">Portal Publik BSIM</option>
                </select>
                <ChevronDown size={15} className="catat-select-chevron" />
              </div>
            </label>
          </div>

          {/* Section 2 (Desktop Heading) */}
          <h2 className="catat-sec-heading only-desktop-block">
            2. Keperluan Bantuan, Nominal, dan Unit Tujuan
          </h2>

          <div className="catat-row-program">
            <label className="catat-field">
              <span className="catat-label">Perihal Permohonan Bantuan *</span>
              <input
                type="text"
                className="catat-input"
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                placeholder="Contoh: Bantuan alat belajar & beasiswa yatim"
                required
              />
            </label>

            <label className="catat-field">
              <span className="catat-label">
                <span className="only-tablet-desktop-inline">Nominal Diajukan (Rp)</span>
                <span className="only-mobile-inline">
                  Perkiraan Nominal (Rp) &amp; Asal Dana *
                </span>
              </span>
              <input
                type="text"
                className="catat-input"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Rp 0"
              />
            </label>
          </div>

          {/* Unit Selection Cards */}
          <div className="catat-unit-block">
            <span className="catat-label only-mobile-block">Pilih Unit Penanganan HCD *</span>
            <div className="catat-unit-grid">
              <button
                type="button"
                className={`catat-unit-card ${unit === 'CAG' ? 'is-selected' : ''}`}
                onClick={() => setUnit('CAG')}
              >
                <div className="catat-unit-title">
                  <span className="only-desktop-inline">
                    {unit === 'CAG' ? '[Terpilih] ' : ''}Unit CAG (Charity Group)
                  </span>
                  <span className="only-tablet-inline">
                    {unit === 'CAG' ? '[Terpilih] ' : ''}Unit CAG (Pendidikan &amp; Usaha)
                  </span>
                  <span className="only-mobile-inline">
                    {unit === 'CAG' ? '[Dipilih] ' : ''}CAG - Charity Group
                  </span>
                </div>
                <p className="catat-unit-desc only-desktop-mobile-block">
                  Untuk bantuan pendidikan, beasiswa, pesantren, dan modal usaha.
                </p>
              </button>

              <button
                type="button"
                className={`catat-unit-card ${unit === 'CRG' ? 'is-selected' : ''}`}
                onClick={() => setUnit('CRG')}
              >
                <div className="catat-unit-title">
                  <span className="only-desktop-inline">
                    {unit === 'CRG' ? '[Terpilih] ' : ''}Unit CRG (Care &amp; Rescue Group)
                  </span>
                  <span className="only-tablet-inline">
                    {unit === 'CRG' ? '[Terpilih] ' : ''}Unit CRG (Kesehatan &amp; Bencana)
                  </span>
                  <span className="only-mobile-inline">
                    {unit === 'CRG' ? '[Dipilih] ' : ''}CRG - Care and Rescue Group
                  </span>
                </div>
                <p className="catat-unit-desc only-desktop-mobile-block">
                  Untuk bantuan kesehatan, pengobatan, kemanusiaan, dan tanggap bencana.
                </p>
              </button>
            </div>
          </div>

          {/* Mobile Decision Toggle Card */}
          <button
            type="button"
            className={`catat-mobile-decision only-mobile-block ${
              rejectEarlyMode ? 'is-reject' : ''
            }`}
            onClick={() => setRejectEarlyMode((prev) => !prev)}
          >
            <div className="catat-decision-title">
              {rejectEarlyMode
                ? '[!] Ditolak Awal (Masuk Arsip Ditolak)'
                : '[x] Lanjutkan ke Proses Asesmen Unit'}
            </div>
            <div className="catat-decision-sub">
              Atau ubah ke Ditolak Awal (wajib tulis alasan agar pemohon mendapat kabar yang jelas).
            </div>
          </button>

          {/* Section 3 (Desktop Heading) */}
          <h2 className="catat-sec-heading only-desktop-block">
            3. Keputusan Pemeriksaan Awal &amp; Lampiran Berkas
          </h2>

          {/* Early Rejection Box (Desktop/Tablet Red Card, Mobile Field) */}
          <div className="catat-reject-box">
            <label htmlFor="reject-early-input" className="catat-reject-label">
              <span className="only-desktop-inline">
                Opsi Penolakan Awal (Aktifkan jika berkas tidak lengkap atau tidak sesuai syarat)
              </span>
              <span className="only-tablet-inline">
                Opsi Tolak di Tahap Awal (Jika berkas tidak lengkap atau tidak sesuai syarat)
              </span>
              <span className="only-mobile-inline">Catatan / Alasan Penolakan (Jika Ditolak)</span>
            </label>
            <input
              id="reject-early-input"
              type="text"
              className="catat-reject-input"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Tulis alasan penolakan (contoh: belum ada tanda tangan pengurus)..."
            />
          </div>

          {errorMsg ? (
            <div className="catat-error-banner" role="alert">
              {errorMsg}
            </div>
          ) : null}

          {/* Form Action Buttons */}
          <div className="catat-actions">
            <button
              type="button"
              className="catat-btn-outline only-tablet-desktop-inline-flex"
              onClick={handleSaveDraft}
            >
              Simpan Draft
            </button>

            <button type="submit" className="catat-btn-primary">
              <span className="only-tablet-desktop-inline">
                Simpan Surat &amp; Kirim Notifikasi Email
              </span>
              <span className="only-mobile-inline">Simpan &amp; Kirim Email Resmi ke Pemohon</span>
            </button>

            <Link to="/dashboard" className="catat-btn-outline only-mobile-inline-flex">
              Batal &amp; Kembali ke Beranda
            </Link>
          </div>
        </form>

        {/* Desktop Right Sidebar Column */}
        <aside className="catat-aside only-desktop-flex" aria-label="Ringkasan Nomor dan Lampiran">
          <div className="catat-aside-id-card">
            <div className="catat-aside-eyebrow">NOMOR PENGAJUAN OTOMATIS</div>
            <div className="catat-aside-id">{nextSubmissionId}</div>
            <p className="catat-aside-desc">
              Setelah disimpan, sistem membuat direct link cek status (Verifikasi Ganda) dan
              mengirim notifikasi Email &amp; Dashboard ke tim DBG serta Asmen.
            </p>
          </div>

          <div className="catat-aside-card">
            <h2 className="catat-aside-title">Lampiran Berkas Permohonan</h2>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="sr-only"
              onChange={handleFilesChange}
            />
            {fileError ? (
              <ErrorStateCard
                onRetry={() => {
                  setFileError(false);
                  fileInputRef.current?.click();
                }}
              />
            ) : (
              <button
                type="button"
                className="catat-dropzone"
                onClick={() => fileInputRef.current?.click()}
              >
                <span className="catat-dropzone-title">
                  Pilih berkas PDF atau foto surat dari komputer Anda
                </span>
                <span className="catat-dropzone-sub">Maksimal 15 MB (PDF, JPG, atau PNG)</span>
              </button>
            )}

            {attachedFiles.length > 0 ? (
              <ul className="catat-files-list">
                {attachedFiles.map((file, idx) => (
                  <li key={`${file.name}-${idx}`} className="catat-file-chip">
                    <span>
                      {file.name} ({file.sizeLabel})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachedFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Hapus ${file.name}`}
                    >
                      <X size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="catat-aside-card">
            <h2 className="catat-aside-title">Daftar Periksa Sebelum Disimpan</h2>
            <ol className="catat-checklist">
              <li>Surat ditandatangani resmi pengurus atau pemohon.</li>
              <li>Perihal dan rencana penggunaan dana ditulis jelas.</li>
              <li>Email &amp; nomor telepon pemohon aktif untuk Verifikasi Ganda Portal Publik.</li>
            </ol>
          </div>
        </aside>
      </div>

      {/* Desktop Footer */}
      <footer className="dash-footer only-desktop-flex">
        <div>
          Portal Penyaluran Data HCD &nbsp;|&nbsp; BSI Maslahat &nbsp;|&nbsp; Contoh data tampilan
        </div>
        <Link to="/portal-publik" className="dash-footer-link">
          Buka Lacak Status Pemohon (Publik)
        </Link>
      </footer>

      {/* Toast */}
      {toastMsg ? (
        <div className="dash-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </main>
  );
}
