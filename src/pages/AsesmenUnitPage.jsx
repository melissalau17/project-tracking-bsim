import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, AlertTriangle, Upload, RefreshCcw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import '../styles/asesmen.css';

export default function AsesmenUnitPage() {
  const { user } = useAuth();
  const { submissions, approveAsmenToDbg, rejectSubmission, reopenSubmission, requestPicRevision } =
    useHcd();
  const [draftSaved, setDraftSaved] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const target =
    submissions.find((item) => item.id === 'HCD/2026/0398') ||
    submissions.find((item) => item.stage === 6) ||
    submissions.find((item) => item.stage === 5) ||
    submissions[0];

  function handleApprove() {
    approveAsmenToDbg(target.id, user.name);
  }

  function handleReject() {
    rejectSubmission(target.id, user.name, rejectReason.trim() || 'Proposal gagal memenuhi aliran berkas Asesmen Unit.');
  }

  function handleReopen() {
    reopenSubmission(target.id, user.name);
  }

  function handleRequestRevision() {
    requestPicRevision(target.id, user.name, 'Mohon lengkapi foto lokasi dan klarifikasi rencana anggaran.');
  }

  return (
    <main className="asesmen-page">
      <div className="asesmen-back-row">
        <Link to="/tugas" className="asesmen-back-link">
          <ArrowLeft size={15} />
          <span>Kembali ke Tugas &amp; Disposisi</span>
        </Link>
      </div>

      <div className="asesmen-heading-row">
        <div>
          <h1 className="asesmen-title">Asesmen PIC (T5) &amp; Review Asmen (T6)</h1>
          <p className="asesmen-subtitle">
            <span className="asesmen-desktop-copy">
              Form penilaian survei lapangan PIC dan review persetujuan Asisten Manajer Unit sebelum masuk ke Review Risiko DBG.
            </span>
            <span className="asesmen-mobile-copy">Penilaian lapangan dan review Asmen Unit.</span>
          </p>
        </div>

        <div className="asesmen-case-badge">
          <strong>HCD/2026/0398 <span>(CRG)</span></strong>
          <span>Yayasan Al-Falah | Rp 45.000.000</span>
        </div>
      </div>

      <div className="asesmen-layout">
        <div className="asesmen-main-column">
          <section className="asesmen-card survey-card">
            <div className="asesmen-card-header">
              <h2><span className="desktop-step">1.</span> Hasil Survei Lapangan PIC <span>(Tahap 5)</span></h2>
              <strong>Skor: 86/100 (Layak)</strong>
            </div>

            <div className="survey-metrics">
              <div className="survey-metric">
                <span>Validitas</span>
                <strong>30/30</strong>
                <small>point</small>
              </div>
              <div className="survey-metric">
                <span>Anggaran RAB</span>
                <strong>28/35</strong>
                <small>point</small>
              </div>
              <div className="survey-metric">
                <span>Dampak Sosial</span>
                <strong>28/35</strong>
                <small>point</small>
              </div>
            </div>

            <div className="survey-note">
              <p>
                Catatan Survei PIC (Amil Budi): Kondisi lapangan terdiri dari dua ruang kelas bocor berat.
                RAB renovasi Rp 45 Jt, lampiran foto dan berita acara terverifikasi.
              </p>
            </div>

            <div className="survey-files">
              <button type="button"><Upload size={14} /> Foto_Atap_Sekolah.jpg</button>
              <button type="button"><Upload size={14} /> Berita_Acara_Survei.pdf</button>
              <button type="button" className="upload-more"><span>+</span> Upload Foto / Dokumen</button>
            </div>
          </section>

          <section className="asesmen-card checklist-card">
            <div className="asesmen-card-header">
              <h2><span className="desktop-step">2.</span> Checklist Review Asmen Unit <span>(Tahap 6 sebelum Risiko DBG)</span></h2>
              <strong className="mobile-score">3/4 Valid</strong>
            </div>

            <div className="checklist-row">
              <span><CheckCircle2 size={17} /> Legalitas, Bebas Duplikasi &amp; RAB &amp; Berita Acara Survei PIC Terverifikasi</span>
              <small>Lengkap &amp; Valid</small>
            </div>
            <div className="checklist-row">
              <span><CheckCircle2 size={17} /> Bebas Duplikasi Program &amp; Batas Plafon Anggaran (RAB)</span>
              <small>Lengkap &amp; Valid</small>
            </div>
            <div className="checklist-row">
              <span><CheckCircle2 size={17} /> Kesesuaian Rencana Anggaran (RAB) &amp; Jadwal Salur Unit</span>
              <small>Terverifikasi</small>
            </div>
            <div className="checklist-alert">
              <span><AlertTriangle size={16} /> Catatan Verifikasi &amp; Persetujuan Asisten Manajer Unit (CRG)</span>
              <small>Menunggu Review Asmen</small>
            </div>

            <div className="checklist-actions">
              <button type="button" className="btn-primary-wide" onClick={handleApprove}>
                Setujui Review Asmen &amp; Ajukan Risiko DBG (T7)
              </button>
              <button type="button" className="btn-draft" onClick={() => setDraftSaved(true)}>
                {draftSaved ? 'Draft Tersimpan' : 'Simpan Draft'}
              </button>
            </div>
          </section>
        </div>

        <aside className="asesmen-side-column">
          <section className="decision-card reject-card">
            <h3>Tolak Pengajuan (Wajib di Alasan)</h3>
            <p>Alasan: Proposal gagal di tahun berjalan. Memindahkan berkas ke Arsip Ditolak &amp; mengirim Email ke pemohon.</p>
            <div className="decision-chips">
              <button type="button" onClick={() => setRejectReason('Proposal gagal / Duplikat')}>Proposal Gagal / Duplikat</button>
              <button type="button" onClick={() => setRejectReason('Dokumen Tidak Sah')}>Dokumen Tidak Sah</button>
              <button type="button" onClick={() => setRejectReason('Di Luar Kriteria HCD')}>Di Luar Kriteria HCD</button>
            </div>
            <textarea
              className="reject-input"
              aria-label="Alasan penolakan"
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              placeholder="Tambahkan alasan penolakan..."
            />
            <button type="button" className="btn-reject" onClick={handleReject}>
              Konfirmasi Tolak &amp; Kirim Email
            </button>
            <button type="button" className="btn-mobile-reject" onClick={handleReject}>
              Tolak Berkas &amp; Kirim Email Resmi
            </button>
          </section>

          <section className="decision-card reopen-card">
            <h3>Reopen Berkas Ditolak (Aksi Asmen)</h3>
            <p>Khusus Asmen / Admin HCD: aktifkan ulang berkas jika ada dokumen klarifikasi atau koreksi setelah arsip ditolak.</p>
            <textarea
              className="reopen-input"
              readOnly
              value=""
              placeholder="Alasan reopen ke tahap 4 (tercantum dalam surat klarifikasi berkas program...)"
            />
            <button type="button" className="btn-reopen" onClick={handleReopen}>
              <RefreshCcw size={15} /> Reopen ke Tahap 4
            </button>
          </section>

          <button type="button" className="mobile-revision-btn" onClick={handleRequestRevision}>
            Minta Revisi Ke PIC
          </button>
        </aside>
      </div>

      {draftSaved ? (
        <button type="button" className="draft-toast" onClick={() => setDraftSaved(false)}>
          Draft hasil asesmen berhasil disimpan
        </button>
      ) : null}
    </main>
  );
}
