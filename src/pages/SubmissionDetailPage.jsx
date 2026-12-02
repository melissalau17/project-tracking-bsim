import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, X } from 'lucide-react';
import { useHcd } from '../context/HcdContext';
import { useAuth } from '../context/AuthContext';
import { TRACKER_STAGE_TEMPLATES, fromSubmissionSlug } from '../data/mockHcdData';
import { QuickStageModalCard } from '../components/UiStateCards';
import '../styles/detail.css';

export default function SubmissionDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { submissions, addNote, handoffToFsg, rejectSubmission, updateSubmissionStage } = useHcd();

  const decodedId = slug ? fromSubmissionSlug(slug) : 'HCD/2026/0397';
  const item =
    submissions.find((s) => s.id.toLowerCase() === decodedId.toLowerCase()) || submissions[0];

  const [noteInput, setNoteInput] = useState('');
  const [stageModalOpen, setStageModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [toastMsg, setToastMsg] = useState(null);

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  function handleCopyLink() {
    const url = `https://${item.applicantInfo?.trackingUrl || `lacak.bsimaslahat.or.id/${slug}`}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    showToast(`Link status disalin: ${url}`);
  }

  function handleHandoff() {
    handoffToFsg(item.id, user.name);
    showToast(`${item.id} selesai direview dan diserahkan ke sistem FSG.`);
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
        <span className="breadcrumb-note">Data Contoh (Ilustrasi Alur HCD)</span>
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
              <span className="only-desktop-inline">{item.slaDetailBadge}</span>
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
              {item.completed ? 'Sudah Diserahkan ke FSG' : 'Selesai Review & Serahkan ke FSG'}
            </span>
            <span className="only-mobile-tablet-inline">
              {item.completed ? 'Sudah di FSG' : 'Selesai Review ke FSG'}
            </span>
          </button>

          <button type="button" className="detail-btn-outline" onClick={handleCopyLink}>
            <span className="only-tablet-desktop-inline">Salin Direct Link Status</span>
            <span className="only-mobile-inline">Salin Link Status</span>
          </button>

          <button
            type="button"
            className="detail-btn-outline"
            onClick={() => setStageModalOpen(true)}
          >
            Ubah Tahap
          </button>

          <button
            type="button"
            className="detail-btn-danger-outline"
            onClick={() => setRejectModalOpen(true)}
            disabled={item.rejected}
          >
            <span className="only-desktop-inline">Tolak Pengajuan</span>
            <span className="only-tablet-inline">Catat Penolakan</span>
            <span className="only-mobile-inline">Tolak</span>
          </button>
        </div>
      </section>

      {/* Visual Stepper Card */}
      <section className="detail-stepper-card" aria-label="Alur Visual Pengajuan">
        <div className="stepper-eyebrow">
          <span className="only-tablet-desktop-inline">
            ALUR VISUAL PENGAJUAN INI ({item.stageTitle.toUpperCase()} KE FSG)
          </span>
          <span className="only-mobile-inline">
            POSISI VISUAL (TAHAP {item.stage} DARI 10)
          </span>
        </div>

        {/* Desktop & Tablet Stepper Pills */}
        <div className="stepper-pills-wide">
          {TRACKER_STAGE_TEMPLATES.map((tpl) => {
            const isDone = item.completed || tpl.stage < item.stage;
            const isAlert =
              tpl.stage === item.stage && (item.slaStatus === 'overdue' || item.rejected);
            return (
              <span
                key={tpl.stage}
                className={`stepper-pill ${isDone ? 'is-done' : ''} ${
                  isAlert ? 'is-alert' : ''
                }`}
              >
                <span className="only-desktop-inline">
                  {tpl.stage}. {tpl.shortLabel}{' '}
                  {isDone ? '(OK)' : isAlert ? '*' : tpl.stage === item.stage ? '(Aktif)' : ''}
                </span>
                <span className="only-tablet-inline">
                  {tpl.stage}. {tpl.shortLabel}
                </span>
              </span>
            );
          })}
        </div>

        {/* Mobile Compact T1..T10 Chips */}
        <div className="stepper-pills-mobile">
          <div className="mobile-t-grid">
            {TRACKER_STAGE_TEMPLATES.map((tpl) => {
              const isDone = item.completed || tpl.stage < item.stage;
              const isAlert =
                tpl.stage === item.stage && (item.slaStatus === 'overdue' || item.rejected);
              return (
                <span
                  key={tpl.stage}
                  className={`mobile-t-chip ${isDone ? 'is-done' : ''} ${
                    isAlert ? 'is-alert' : ''
                  }`}
                >
                  T{tpl.stage}
                </span>
              );
            })}
          </div>
          <div className="mobile-t-caption">
            T1-T{Math.max(1, item.stage - 1)} Selesai &nbsp;|&nbsp; T{item.stage} {item.slaBadge}{' '}
            &nbsp;|&nbsp; Handoff FSG
          </div>
        </div>
      </section>

      {/* Main Responsive Detail Columns */}
      <div className="detail-main-grid">
        {/* Left Column (Desktop: Timeline + Notes) */}
        <div className="detail-col-left">
          {/* Desktop Full 10-Stage Timeline */}
          <section className="detail-card only-desktop-block" aria-label="Riwayat Proses HCD">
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
                      <div
                        className={`timeline-title ${
                          entry.state === 'alert' ? 'is-red' : ''
                        }`}
                      >
                        {entry.title}
                      </div>
                      <div className="timeline-meta">{entry.meta}</div>
                    </div>
                  </div>
                  <span className={`timeline-duration is-${entry.state}`}>
                    {entry.duration}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Desktop Internal Team Notes */}
          <section className="detail-card only-desktop-block" aria-label="Catatan Tim Internal">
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

        {/* Right Column (Desktop: Berkas, Handoff, Info) */}
        <div className="detail-col-right">
          {/* Desktop & Tablet Documents Card */}
          <section className="detail-card detail-docs-card" aria-label="Kelengkapan Berkas">
            <h2 className="detail-card-title">
              <span className="only-desktop-inline">
                Kelengkapan Berkas Pencairan (5 dari 5 Lengkap)
              </span>
              <span className="only-tablet-inline">Kelengkapan Berkas (5/5 Lengkap)</span>
            </h2>

            {/* Desktop Full 5 Rows */}
            <div className="docs-list only-desktop-flex">
              {(item.documents || []).map((doc) => (
                <div
                  key={doc.label}
                  className={`doc-row ${doc.highlight ? 'is-highlighted' : ''}`}
                >
                  <span className="doc-name">
                    [{doc.status}] {doc.label}
                  </span>
                  {doc.pill ? (
                    <span className="doc-pill">{doc.meta}</span>
                  ) : (
                    <span className={`doc-meta ${doc.highlight ? 'is-bold' : ''}`}>
                      {doc.meta}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Tablet Compact Summary */}
            <div className="docs-tablet-summary only-tablet-block">
              <p>[Lengkap] Surat permohonan &amp; proposal anggaran</p>
              <p>[Lengkap] Hasil asesmen &amp; persetujuan Asmen</p>
              <p className="is-teal">
                [Lengkap] Rekening tujuan:{' '}
                {item.documents?.[4]?.meta || 'BSI **** 8821'}
              </p>
            </div>
          </section>

          {/* Handoff & Email Reminder Card */}
          <section className="handoff-card" aria-label="Status Handoff ke FSG">
            <h2 className="detail-card-title">
              <span className="only-desktop-inline">
                Status Handoff ke FSG / Baiqcore &amp; Pengingat Email
              </span>
              <span className="only-tablet-inline">
                Status Handoff ke FSG &amp; Pengingat Email
              </span>
              <span className="only-mobile-inline">Status Handoff FSG &amp; Pengingat Email</span>
            </h2>

            <div className="handoff-body">
              <div className="only-desktop-block">
                <p className="handoff-line">
                  <strong>Status terakhir:</strong> {item.stageTitle}
                </p>
                <p className="handoff-line">
                  <strong>Tujuan handoff:</strong> Sistem FSG / Baiqcore (pencairan dana di luar
                  Portal HCD)
                </p>
                <p className="handoff-alert">
                  SLA Review DBG: {item.slaBadge} dari maksimal 5 hari kerja
                </p>
                <p className="handoff-line">
                  Pengingat otomatis: Terkirim via Email Resmi &amp; Notifikasi Dashboard ke Tim
                  DBG.
                </p>
              </div>

              <div className="only-tablet-block">
                <p className="handoff-alert">
                  {item.slaBadge} dari maksimal 5 hari kerja (Pengingat Email terkirim ke Tim DBG).
                </p>
              </div>

              <div className="only-mobile-block">
                <p className="handoff-alert">
                  {item.slaBadge} dari 5 hari kerja. Pengingat Email otomatis sudah dikirim ke Tim
                  DBG.
                </p>
              </div>
            </div>

            <div className="handoff-actions">
              <button
                type="button"
                className="handoff-btn-amber"
                onClick={() =>
                  showToast(`Pengingat email SLA dikirim ulang ke Tim DBG untuk ${item.id}.`)
                }
              >
                <span className="only-desktop-inline">Kirim Pengingat Email</span>
                <span className="only-mobile-tablet-inline">Kirim Pengingat Email Lagi</span>
              </button>

              <button
                type="button"
                className="handoff-btn-outline only-desktop-inline-flex"
                onClick={() => navigate('/review-fsg')}
              >
                Buka Export Handoff FSG
              </button>
            </div>
          </section>

          {/* Desktop Applicant & Origin Letter Info */}
          <section
            className="detail-card only-desktop-block"
            aria-label="Informasi Pemohon dan Asal Surat"
          >
            <h2 className="detail-card-title">Informasi Pemohon &amp; Asal Surat</h2>
            <div className="info-rows">
              <p>
                <strong>Nomor Surat Asal:</strong> {item.applicantInfo?.originLetterNo}
              </p>
              <p>
                <strong>Email &amp; Telp Terdaftar:</strong> {item.applicantInfo?.contact}
              </p>
              <p>
                <strong>Diterima Melalui:</strong> {item.applicantInfo?.channel}
              </p>
              <p>
                <strong>Link cek status:</strong>{' '}
                <Link to="/portal-publik" className="info-link">
                  {item.applicantInfo?.trackingUrl}
                </Link>
              </p>
            </div>
          </section>
        </div>
      </div>

      {/* Tablet Grouped Process History Card */}
      <section className="detail-card tablet-history-card only-tablet-block">
        <h2 className="detail-card-title">Riwayat Proses (Tahap 1 s.d. 10 ke FSG)</h2>
        <p className="tablet-hist-teal">
          <strong>Tahap 1 s.d. 4 Selesai (13 s.d. 14 Okt 2026):</strong> Surat masuk dicatat Amil F,
          diteruskan DBG ke {item.unitCode}, dan ditugaskan Asisten Manajer ke {item.picName}.
        </p>
        <p className="tablet-hist-teal">
          <strong>Tahap 5 s.d. 8 Selesai (16 s.d. 23 Okt):</strong> Asesmen {item.picName}, review
          Asmen, review risiko DBG, &amp; disetujui Direksi. Tahap 9 Berkas Pemohon lengkap 26 Okt.
        </p>
        <div className="tablet-hist-alert">
          <div className="tablet-hist-alert-title">
            Tahap {item.stage} Berjalan ({item.slaBadge}): {item.stageTitle} ({item.picCurrentName})
          </div>
          <div className="tablet-hist-alert-desc">
            Memeriksa daftar berkas pencairan &amp; rekening sebelum diserahkan satu arah ke sistem
            FSG.
          </div>
        </div>
        <p className="tablet-hist-foot">
          Penutup Portal HCD: Setelah lolos Tahap 10, berkas berstatus Diserahkan ke FSG (sistem
          pencairan berbeda).
        </p>
      </section>

      {/* Mobile Combined Berkas & Riwayat Card */}
      <section className="detail-card mobile-summary-card only-mobile-block">
        <h2 className="detail-card-title">Berkas Lengkap (5/5) &amp; Riwayat 10 Tahap</h2>
        <p className="mobile-sum-bold">
          Surat, proposal, hasil asesmen, legalitas, dan rekening{' '}
          {item.documents?.[4]?.meta || 'BSI **** 8821'} sudah lengkap.
        </p>
        <p className="mobile-sum-teal">
          Tahap 1 s.d. 9 Selesai (13 s.d. 26 Okt): Admin BSIM, DBG (Risiko), Asmen, PIC, Direksi
          &amp; Berkas Pemohon.
        </p>
        <p className="mobile-sum-red">
          Tahap {item.stage} Berjalan (Sejak 26 Okt): {item.stageTitle} ({item.picCurrentName})
          sebelum ke FSG.
        </p>
      </section>

      {/* Desktop Footer */}
      <footer className="detail-footer only-tablet-desktop-flex">
        <div>
          Portal Penyaluran Data HCD &nbsp;|&nbsp; BSI Maslahat &nbsp;|&nbsp;{' '}
          <span className="only-desktop-inline">Contoh data tampilan</span>
        </div>
        <div className="detail-footer-right">
          <Link to="/portal-publik" className="detail-footer-link only-desktop-inline">
            Buka Lacak Status Pemohon (Publik)
          </Link>
          <span className="only-tablet-inline">© 2026 BSI Maslahat</span>
        </div>
      </footer>

      {/* Quick Stage Change Modal */}
      {stageModalOpen ? (
        <QuickStageModalCard
          submissionId={item.id}
          initialStage={item.stage}
          onClose={() => setStageModalOpen(false)}
          onSave={(stageNum, noteText) => {
            updateSubmissionStage(item.id, stageNum, user.name, noteText);
            setStageModalOpen(false);
            showToast(`${item.id} diperbarui ke Tahap ${stageNum} & notifikasi dikirim.`);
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

      {/* Floating Toast */}
      {toastMsg ? (
        <div className="dash-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </main>
  );
}
