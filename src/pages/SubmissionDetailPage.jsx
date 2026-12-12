import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, X } from 'lucide-react';
import { useHcd } from '../context/HcdContext';
import { useAuth } from '../context/AuthContext';
import { TRACKER_STAGE_TEMPLATES, fromSubmissionSlug } from '../data/mockHcdData';
import { EditDbgSuratModal } from '../components/UiStateCards';
import '../styles/detail.css';

export default function SubmissionDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    submissions,
    addNote,
    handoffToFsg,
    rejectSubmission,
    editSubmissionByDbg,
    revealBankAccount,
    uploadSubmissionDocument,
    downloadSubmissionDocument,
    reopenSubmission
  } = useHcd();

  const decodedId = slug ? fromSubmissionSlug(slug) : 'HCD/2026/0397';
  const item =
    submissions.find((s) => s.id.toLowerCase() === decodedId.toLowerCase()) || submissions[0];

  const [noteInput, setNoteInput] = useState('');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [revealedBank, setRevealedBank] = useState('');
  const [toastMsg, setToastMsg] = useState(null);

  async function handleRevealBank() {
    try {
      const num = await revealBankAccount(item.id);
      setRevealedBank(num);
      showToast('Nomor rekening penuh ditampilkan (tercatat di Audit Log).');
    } catch (err) {
      showToast(err?.message || 'Anda tidak berhak membuka rekening penuh (403).');
    }
  }

  async function handleUploadFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await uploadSubmissionDocument(item.id, file, 'SURAT');
      showToast(`Berkas ${file.name} berhasil diunggah.`);
    } catch (err) {
      showToast(err?.message || 'Gagal mengunggah dokumen.');
    }
  }

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  function handleHandoff() {
    handoffToFsg(item.id, user.name);
    showToast(`${item.id} diajukan ke sistem FSG (HANDED_OFF).`);
  }

  function handleConfirmReject(e) {
    e.preventDefault();
    rejectSubmission(item.id, user.name, rejectReason);
    setRejectModalOpen(false);
    setRejectReason('');
    showToast(`Pengajuan ${item.id} ditandai Ditolak.`);
  }

  function handleSaveNote(e) {
    e.preventDefault();
    if (!noteInput.trim()) return;
    addNote(item.id, user.name, noteInput);
    setNoteInput('');
    showToast('Catatan tim internal berhasil disimpan.');
  }

  const fsgBadgeLabel =
    item.fsgStatus === 'PAID'
      ? 'Sudah Cair (PAID)'
      : item.fsgStatus === 'PROCESSING'
      ? 'Proses Pencairan (PROCESSING)'
      : item.fsgStatus === 'HANDED_OFF' || item.completed
      ? 'Diajukan ke FSG (HANDED_OFF)'
      : 'Belum Diajukan (NONE • Siap Ajukan)';

  return (
    <main className="detail-page">
      {/* Desktop Breadcrumb Row */}
      <div className="detail-breadcrumb-row only-desktop-flex">
        <div className="breadcrumb-left">
          <Link to="/dashboard" className="breadcrumb-back-link">
            <ArrowLeft size={14} />
            <span>Kembali ke Daftar Pengajuan</span>
          </Link>
          <span className="breadcrumb-sep">/</span>
          <span className="breadcrumb-current">Detail {item.id}</span>
        </div>
      </div>

      {/* Header Summary Card */}
      <section className="detail-header-card" aria-label="Ringkasan Pengajuan">
        <div className="detail-header-main">
          <div className="detail-badges">
            <span className="detail-id-badge only-tablet-desktop-inline">{item.id}</span>
            <span className={`detail-stage-badge is-${item.slaStatus}`}>
              <span className="only-desktop-inline">{item.stageTitle}</span>
              <span className="only-tablet-inline">{item.stageShort} (DBG)</span>
              <span className="only-mobile-inline">{item.stageCompactBadge}</span>
            </span>
            <span className={`detail-sla-badge is-${item.slaStatus}`}>
              <span className="only-desktop-inline">SLA Overdue • Jatuh tempo 29 Okt WIB</span>
              <span className="only-tablet-inline">{item.slaTabletBadge}</span>
              <span className="only-mobile-inline">{item.slaBadge}</span>
            </span>
          </div>

          <h1 className="detail-applicant-title">{item.applicant}</h1>

          <p className="detail-meta-line">
            <span className="only-desktop-inline">
              {item.program} &nbsp;|&nbsp; Unit {item.unitCode} ({item.unitLabel}) &nbsp;|&nbsp;
              PIC: {item.picName} &nbsp;|&nbsp; Contoh: {item.amount}
            </span>
            <span className="only-tablet-inline">
              {item.program} &nbsp;|&nbsp; Unit {item.unitCode} &nbsp;|&nbsp; PIC: {item.picName}{' '}
              &nbsp;|&nbsp; Contoh: {item.amount}
            </span>
            <span className="only-mobile-inline">
              {item.shortProgram} &nbsp;|&nbsp; {item.unitCode} &nbsp;|&nbsp; PIC: {item.picName}{' '}
              &nbsp;|&nbsp; {item.amount} [Contoh]
            </span>
          </p>
        </div>

        {/* Action Buttons */}
        <div className="detail-header-actions">
          <button
            type="button"
            className="detail-btn-primary"
            onClick={handleHandoff}
            disabled={item.completed}
          >
            <span className="only-desktop-inline">
              {item.completed ? 'Sudah di FSG' : 'Ajukan / Update FSG'}
            </span>
            <span className="only-tablet-inline">
              {item.completed ? 'Sudah di FSG' : 'Ajukan / Update FSG'}
            </span>
            <span className="only-mobile-inline">
              {item.completed ? 'Sudah di FSG' : 'Ajukan ke FSG / Cair'}
            </span>
          </button>

          <button
            type="button"
            className="detail-btn-teal-outline"
            onClick={() => setEditModalOpen(true)}
          >
            <span className="only-desktop-inline">Edit Data Surat (DBG)</span>
            <span className="only-tablet-inline">Edit Data Surat</span>
            <span className="only-mobile-inline">Edit Surat (DBG)</span>
          </button>

          {item.rejected ? (
            <button
              type="button"
              className="detail-btn-teal-outline"
              onClick={async () => {
                await reopenSubmission(item.id, user.name, 'Dibuka kembali dari Detail Pengajuan');
                showToast(`${item.id} dibuka kembali -> Tahap 5.`);
              }}
            >
              Reopen ke Tahap 5
            </button>
          ) : (
            <button
              type="button"
              className="detail-btn-danger-outline"
              onClick={() => setRejectModalOpen(true)}
            >
              <span className="only-desktop-inline">Tolak Pengajuan</span>
              <span className="only-tablet-inline">Catat Penolakan</span>
              <span className="only-mobile-inline">Tolak</span>
            </button>
          )}
        </div>
      </section>

      {/* Main Responsive Detail Columns */}
      <div className="detail-main-grid">
        {/* Left Column (Desktop / Tablet / Mobile: Timeline + Notes) */}
        <div className="detail-col-left">
          <section
            className="detail-card detail-order-timeline"
            aria-label="Riwayat Proses HCD"
          >
            <div className="detail-card-head">
              <h2 className="detail-card-title">Riwayat Proses HCD (Tahap 1 s.d. 10)</h2>
              <span className="detail-total-time">
                Total waktu berjalan: {item.totalWorkingDays}
              </span>
            </div>

            <div className="timeline-list">
              {(item.timeline || []).map((entry) => (
                <div
                  key={entry.step}
                  className={`timeline-item ${entry.boxed ? 'is-boxed' : ''} ${
                    entry.state === 'alert' ? 'is-alert-box' : ''
                  }`}
                >
                  <div className="timeline-left">
                    <span className={`timeline-badge is-${entry.state}`}>{entry.step}</span>
                    <div>
                      <div className={`timeline-title ${entry.state === 'alert' ? 'is-red' : ''}`}>
                        {entry.title}
                      </div>
                      <div className="timeline-meta">{entry.meta}</div>
                    </div>
                  </div>
                  <span className={`timeline-duration is-${entry.state}`}>{entry.duration}</span>
                </div>
              ))}
            </div>
          </section>

          <section
            className="detail-card detail-order-notes"
            aria-label="Catatan Tim Internal"
          >
            <h2 className="detail-card-title">Catatan Tim Internal</h2>

            <div className="notes-list">
              {(item.notes || []).length === 0 ? (
                <p className="notes-empty">Belum ada catatan internal untuk pengajuan ini.</p>
              ) : (
                item.notes.map((note) => (
                  <div key={note.id} className="note-item">
                    <div className="note-meta">
                      {note.author} &nbsp;|&nbsp; {note.timestamp}
                    </div>
                    <p className="note-content">{note.content}</p>
                  </div>
                ))
              )}
            </div>

            <form className="note-form" onSubmit={handleSaveNote}>
              <input
                type="text"
                className="note-input"
                placeholder="Tulis catatan untuk PIC, Asisten Manajer, Tim DBG, atau Direksi..."
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                aria-label="Tulis catatan tim internal"
              />
              <button type="submit" className="note-submit-btn">
                Simpan Catatan
              </button>
            </form>
          </section>
        </div>

        {/* Right Column (Desktop / Tablet / Mobile: Status Pencairan & Rekening + Informasi Pemohon) */}
        <div className="detail-col-right">
          <section
            className="detail-card detail-order-fsg"
            aria-label="Status Pencairan dan Rekening Penerima"
          >
            <h2 className="detail-card-title">Status Pencairan &amp; Rekening Penerima</h2>

            <div className="docs-list">
              <div className="doc-row">
                <span className="doc-name">Tahap Berjalan</span>
                <span className="doc-meta is-bold">Tahap {item.stage} - Review Berkas DBG</span>
              </div>
              <div className="doc-row is-highlighted">
                <span className="doc-name is-teal-text">Status Keuangan FSG</span>
                <span className="doc-meta is-bold is-teal-text">{fsgBadgeLabel}</span>
              </div>
              <div className="doc-row">
                <span className="doc-name">Berkas Pencairan (T9)</span>
                <span className="doc-meta is-bold">Lengkap • Non-SLA saat ke FSG</span>
              </div>
              <div className="doc-row is-highlighted">
                <span className="doc-name">[Lengkap] Rekening tujuan (4 digit akhir)</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="doc-meta is-bold">
                    {revealedBank || item.documents?.[4]?.meta || 'BSI **** 8821'}
                  </span>
                  <button
                    type="button"
                    onClick={handleRevealBank}
                    style={{
                      border: '1px solid #0d9488',
                      background: '#ffffff',
                      color: '#0d9488',
                      borderRadius: 6,
                      padding: '2px 8px',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {revealedBank ? 'Terbuka' : 'Lihat Penuh'}
                  </button>
                </div>
              </div>
              <div className="doc-row">
                <span className="doc-name">Unggah / Unduh Berkas Lampiran</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <label
                    style={{
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      borderRadius: 6,
                      padding: '3px 9px',
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    + Upload PDF/JPG
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={handleUploadFile}
                      style={{ display: 'none' }}
                    />
                  </label>
                  {item.documents?.[0]?.id && (
                    <button
                      type="button"
                      onClick={() => downloadSubmissionDocument(item.id, item.documents[0].id)}
                      style={{
                        border: '1px solid #0d9488',
                        background: '#ffffff',
                        color: '#0d9488',
                        borderRadius: 6,
                        padding: '3px 9px',
                        fontSize: 11,
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      Unduh
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>

          <section
            className="detail-card detail-order-info"
            aria-label="Informasi Pemohon dan Asal Surat"
          >
            <h2 className="detail-card-title">Informasi Pemohon &amp; Asal Surat</h2>
            <div className="info-rows">
              <p>
                <strong>No. Penyaluran (Input Manual):</strong> {item.id} &nbsp;|&nbsp;{' '}
                <strong>No. Surat Asal:</strong> {item.originLetterNo || '018/SK-PK/X/2026'}
              </p>
              <p>
                <strong>Unit:</strong> {item.unitCode} ({item.unitLabel}) &nbsp;|&nbsp; Asmen &amp;
                Manager {item.unitCode} Terinfo
              </p>
              <p>
                <strong>Kontak:</strong> {item.applicantInfo?.contact} &nbsp;|&nbsp; Loket Kantor
                Pusat BSIM
              </p>
            </div>
          </section>
        </div>
      </div>

      <footer className="detail-footer only-tablet-desktop-flex">
        <div>Portal Penyaluran HCD &nbsp;|&nbsp; BSI Maslahat</div>
        <div className="only-tablet-inline">© 2026 BSI Maslahat</div>
      </footer>

      {/* Edit Data Surat (DBG) Modal */}
      {editModalOpen ? (
        <EditDbgSuratModal
          letterId={item.originLetterNo || item.id}
          initialApplicant={item.applicant}
          initialAmount={item.amount}
          onClose={() => setEditModalOpen(false)}
          onSave={(updates) => {
            editSubmissionByDbg(item.id, updates, user.name);
            setEditModalOpen(false);
            showToast(`Koreksi data ${item.id} oleh Tim DBG disimpan & dicatat di Audit Log.`);
          }}
        />
      ) : null}

      {/* Rejection Confirmation Modal */}
      {rejectModalOpen ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="reject-title">
          <div className="modal-card">
            <div className="modal-head">
              <h2 id="reject-title">Tolak Pengajuan {item.id}</h2>
              <button
                type="button"
                className="popover-close"
                onClick={() => setRejectModalOpen(false)}
                aria-label="Tutup modal"
              >
                <X size={18} />
              </button>
            </div>
            <p className="modal-desc">
              Catat alasan penolakan untuk {item.applicant}. Status akan diperbarui di riwayat dan
              daftar pengajuan.
            </p>
            <form onSubmit={handleConfirmReject} className="modal-form-grid">
              <label className="modal-field">
                <span>Alasan Penolakan</span>
                <textarea
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Contoh: Dokumen legalitas penerima belum memenuhi persyaratan..."
                  required
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="modal-btn-secondary"
                  onClick={() => setRejectModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="wbs-btn">
                  Konfirmasi Tolak
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {toastMsg ? (
        <div className="dash-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </main>
  );
}
