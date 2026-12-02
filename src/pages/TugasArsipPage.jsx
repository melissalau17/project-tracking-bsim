import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { ChevronDown, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { toSubmissionSlug } from '../data/mockHcdData';
import '../styles/tugas.css';

const PIC_OPTIONS = [
  { value: 'Amil F', labelDesktop: 'Disposisi PIC: Amil F (Workload 2 dari 6 berkas)', labelTablet: 'Disposisi PIC: Amil F (Workload 2/6)' },
  { value: 'Amil E', labelDesktop: 'Disposisi PIC: Amil E (Workload 4 dari 6 berkas)', labelTablet: 'Disposisi PIC: Amil E (Workload 4/6)' },
  { value: 'Amil B', labelDesktop: 'Disposisi PIC: Amil B (Workload 5 dari 6 berkas)', labelTablet: 'Disposisi PIC: Amil B (Workload 5/6)' }
];

const UNIT_OPTIONS = [
  { value: 'CRG', label: 'Teruskan ke: Unit CRG (Bantuan Kesehatan & Kemanusiaan)', short: 'Unit CRG' },
  { value: 'CAG', label: 'Teruskan ke: Unit CAG (Bantuan Usaha, Pendidikan & Dakwah)', short: 'Unit CAG' }
];

export default function TugasArsipPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const outletCtx = useOutletContext() || {};
  const globalSearch = (outletCtx.globalSearch || '').trim().toLowerCase();

  const {
    submissions,
    approveAsmenToDbg,
    requestPicRevision,
    assignPic,
    dispatchUnit,
    rejectSubmission,
    reopenSubmission,
    handoffToFsg
  } = useHcd();

  const [activeTab, setActiveTab] = useState('ALL');
  const [selectedPics, setSelectedPics] = useState({});
  const [selectedUnits, setSelectedUnits] = useState({});
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [toastMsg, setToastMsg] = useState(null);

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  const activeQueue = useMemo(() => {
    return submissions.filter((item) => {
      if (item.rejected || item.completed || item.excludeFromTaskQueue) return false;
      if (globalSearch) {
        const hay = `${item.id} ${item.applicant} ${item.program} ${item.picName}`.toLowerCase();
        if (!hay.includes(globalSearch)) return false;
      }
      return true;
    });
  }, [submissions, globalSearch]);

  const rejectedArchive = useMemo(() => {
    return submissions.filter((item) => {
      if (!item.rejected) return false;
      if (globalSearch) {
        const hay = `${item.id} ${item.applicant} ${item.program}`.toLowerCase();
        if (!hay.includes(globalSearch)) return false;
      }
      return true;
    });
  }, [submissions, globalSearch]);

  const visibleActiveTasks = useMemo(() => {
    if (activeTab === 'ARCHIVE') return [];
    if (activeTab === 'DBG_UNIT') return activeQueue.filter((i) => i.stage <= 2);
    if (activeTab === 'RISIKO') return activeQueue.filter((i) => i.stage === 7);
    if (activeTab === 'ASMEN_PIC') return activeQueue.filter((i) => i.stage >= 4 && i.stage <= 6);
    if (activeTab === 'DBG_ADMIN') return activeQueue.filter((i) => i.stage <= 2 || i.stage === 7 || i.stage === 10);
    if (activeTab === 'T10') return activeQueue.filter((i) => i.stage === 10);
    return activeQueue;
  }, [activeQueue, activeTab]);

  const countDbgUnit = activeQueue.filter((i) => i.stage <= 2).length;
  const countRisiko = activeQueue.filter((i) => i.stage === 7).length;
  const countAsmenPic = activeQueue.filter((i) => i.stage >= 4 && i.stage <= 6).length;
  const countT10 = activeQueue.filter((i) => i.stage === 10).length;
  const countDbgAdmin = activeQueue.filter((i) => i.stage <= 2 || i.stage === 7 || i.stage === 10).length;

  function openDetail(item) {
    navigate(`/pengajuan/${toSubmissionSlug(item.id)}`);
  }

  function handleConfirmReject(e) {
    e.preventDefault();
    if (!rejectTarget) return;
    rejectSubmission(rejectTarget.id, user.name, rejectReason);
    showToast(`${rejectTarget.id} dipindahkan ke Arsip Pengajuan Ditolak.`);
    setRejectTarget(null);
    setRejectReason('');
  }

  function renderTaskCard(item) {
    // Tahap 6 / 5 Asmen Approval Card (Amber highlight style matching reference)
    if (item.stage === 6 || item.id === 'HCD/2026/0411') {
      return (
        <article key={item.id} className="task-card is-priority">
          <div className="task-card-top">
            <div className="task-badges">
              <button type="button" className="task-id-link" onClick={() => openDetail(item)}>
                {item.id}
              </button>
              <span className="task-stage-pill is-amber">
                <span className="only-desktop-inline">Tahap 6: Perlu Persetujuan Asmen</span>
                <span className="only-tablet-inline">
                  Tahap 6: Perlu Persetujuan Asisten Manajer (Hari ke-2)
                </span>
                <span className="only-mobile-inline">Persetujuan Asmen</span>
              </span>
            </div>
            <span className="task-time-note is-amber only-desktop-inline">
              Hari ke-2 dari batas 2 hari
            </span>
          </div>

          <h2 className="task-title" onClick={() => openDetail(item)}>
            <span className="only-desktop-inline">
              {item.applicant} | {item.program} ({item.unitCode})
            </span>
            <span className="only-tablet-inline">
              {item.applicant} | {item.shortProgram} ({item.amount})
            </span>
            <span className="only-mobile-inline">{item.applicant}</span>
          </h2>

          <p className="task-mobile-sub only-mobile-block">
            {item.shortProgram} | {item.amount} [Contoh]
          </p>

          <p className="task-desc">
            <span className="only-desktop-inline">
              Catatan Amil B (PIC Asesmen): Sumur dan pipa air rusak, hasil survei menyatakan layak
              dibantu sebesar {item.amount} [Contoh].
            </span>
            <span className="only-mobile-inline">
              Hasil asesmen diisi {item.picName}. Menunggu persetujuan Anda sebelum masuk review
              risiko DBG (Tahap 7).
            </span>
          </p>

          <div className="task-actions-row">
            <button
              type="button"
              className="task-btn-primary"
              onClick={() => {
                approveAsmenToDbg(item.id, user.name);
                showToast(`${item.id} disetujui & diajukan ke Review Risiko DBG (Tahap 7).`);
              }}
            >
              <span className="only-desktop-inline">
                Setujui &amp; Ajukan Review Risiko DBG (Tahap 7)
              </span>
              <span className="only-tablet-inline">
                Setujui &amp; Ajukan Risiko DBG (Tahap 7)
              </span>
              <span className="only-mobile-inline">Setujui Hasil</span>
            </button>

            <button
              type="button"
              className="task-btn-outline only-desktop-mobile-inline-flex"
              onClick={() => {
                requestPicRevision(item.id, user.name);
                showToast(`Permintaan revisi untuk ${item.id} dikirim ke PIC.`);
              }}
            >
              <span className="only-desktop-inline">Minta Revisi ke PIC</span>
              <span className="only-mobile-inline">Minta Revisi</span>
            </button>

            <button
              type="button"
              className="task-btn-danger only-tablet-desktop-inline-flex"
              onClick={() => setRejectTarget(item)}
            >
              Tolak Pengajuan
            </button>
          </div>
        </article>
      );
    }

    // Tahap 4 Assign PIC Card
    if (item.stage === 4) {
      const picVal = selectedPics[item.id] || 'Amil F';
      return (
        <article key={item.id} className="task-card">
          <div className="task-card-top">
            <div className="task-badges">
              <button type="button" className="task-id-link" onClick={() => openDetail(item)}>
                {item.id}
              </button>
              <span className="task-stage-pill is-teal">
                <span className="only-desktop-inline">Tahap 4: Perlu Tunjuk PIC Asesmen</span>
                <span className="only-tablet-inline">
                  Tahap 4: Tunjuk PIC Asesmen (Masuk hari ini)
                </span>
                <span className="only-mobile-inline">Pilih PIC</span>
              </span>
            </div>
            <span className="task-time-note only-desktop-inline">
              {item.taskTimeLabel || 'Masuk unit hari ini, 09.40 WIB'}
            </span>
          </div>

          <h2 className="task-title" onClick={() => openDetail(item)}>
            <span className="only-desktop-inline">
              {item.applicant} | {item.program} ({item.unitCode})
            </span>
            <span className="only-tablet-inline">
              {item.applicant} | {item.shortProgram} ({item.amount})
            </span>
            <span className="only-mobile-inline">{item.applicant}</span>
          </h2>

          <p className="task-mobile-sub only-mobile-block">
            {item.shortProgram} | {item.amount} [Contoh]
          </p>

          <p className="task-desc only-desktop-block">
            {item.taskDescription ||
              `Pengajuan ${item.amount} [Contoh]. Pilih petugas yang bebannya masih longgar lalu kirim tugas beserta notifikasi Email & Dashboard otomatis.`}
          </p>

          <div className="task-control-row">
            <div className="task-select-wrap only-tablet-desktop-block">
              <select
                value={picVal}
                onChange={(e) =>
                  setSelectedPics((prev) => ({ ...prev, [item.id]: e.target.value }))
                }
                aria-label="Pilih PIC Asesmen"
              >
                {PIC_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.labelDesktop}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} className="task-select-chevron" />
            </div>

            <button
              type="button"
              className="task-btn-primary"
              onClick={() => {
                assignPic(item.id, picVal, user.name);
                showToast(`${item.id} ditugaskan ke ${picVal} & notifikasi email dikirim.`);
              }}
            >
              <span className="only-tablet-desktop-inline">Tugaskan &amp; Kirim Email</span>
              <span className="only-mobile-inline">Tentukan PIC Asesmen (Tahap 4)</span>
            </button>
          </div>
        </article>
      );
    }

    // Tahap 2 DBG Unit Dispatch Card
    if (item.stage <= 2) {
      const unitVal = selectedUnits[item.id] || item.unitCode || 'CRG';
      const selectedUnitObj = UNIT_OPTIONS.find((u) => u.value === unitVal) || UNIT_OPTIONS[0];
      return (
        <article key={item.id} className="task-card">
          <div className="task-card-top">
            <div className="task-badges">
              <button type="button" className="task-id-link" onClick={() => openDetail(item)}>
                <span className="only-tablet-desktop-inline">{item.id}</span>
                <span className="only-mobile-inline">SURAT BARU | DBG</span>
              </button>
              <span className="task-stage-pill is-amber-soft">
                <span className="only-tablet-desktop-inline">
                  Tahap 2: Disposisi Tim DBG ke Unit Kerja
                </span>
                <span className="only-mobile-inline">Tentukan Unit</span>
              </span>
            </div>
            <span className="task-time-note only-desktop-inline">
              {item.taskTimeLabel || 'Diterima Admin BSIM kemarin'}
            </span>
          </div>

          <h2 className="task-title" onClick={() => openDetail(item)}>
            <span className="only-tablet-desktop-inline">
              {item.applicant} | {item.program}
            </span>
            <span className="only-mobile-inline">{item.applicant}</span>
          </h2>

          <p className="task-mobile-sub only-mobile-block">
            {item.shortProgram} | {item.slaBadge}
          </p>

          <div className="task-control-row">
            <div className="task-select-wrap only-tablet-desktop-block">
              <select
                value={unitVal}
                onChange={(e) =>
                  setSelectedUnits((prev) => ({ ...prev, [item.id]: e.target.value }))
                }
                aria-label="Pilih unit kerja tujuan"
              >
                {UNIT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} className="task-select-chevron" />
            </div>

            <button
              type="button"
              className="task-btn-primary only-tablet-desktop-inline-flex"
              onClick={() => {
                dispatchUnit(item.id, unitVal, user.name);
                showToast(`${item.id} diteruskan ke ${selectedUnitObj.short}.`);
              }}
            >
              Teruskan ke {selectedUnitObj.short}
            </button>

            <div className="task-mobile-split-actions only-mobile-flex">
              <button
                type="button"
                className="task-btn-amber"
                onClick={() => {
                  dispatchUnit(item.id, unitVal, user.name);
                  showToast(`${item.id} diteruskan ke ${selectedUnitObj.short}.`);
                }}
              >
                Teruskan ke {selectedUnitObj.short}
              </button>
              <button
                type="button"
                className="task-btn-danger"
                onClick={() => setRejectTarget(item)}
              >
                Tolak Awal
              </button>
            </div>
          </div>
        </article>
      );
    }

    // Default Actionable Task Card (Tahap 5, 7, 9, 10)
    return (
      <article key={item.id} className="task-card">
        <div className="task-card-top">
          <div className="task-badges">
            <button type="button" className="task-id-link" onClick={() => openDetail(item)}>
              {item.id}
            </button>
            <span className={`task-stage-pill ${item.slaStatus === 'overdue' ? 'is-red' : 'is-teal'}`}>
              {item.stageShort}
            </span>
          </div>
          <span className="task-time-note">{item.slaBadge}</span>
        </div>

        <h2 className="task-title" onClick={() => openDetail(item)}>
          {item.applicant} | {item.program} ({item.unitCode})
        </h2>
        <p className="task-desc">{item.stageSummary}</p>

        <div className="task-actions-row">
          {item.stage === 10 ? (
            <button
              type="button"
              className="task-btn-primary"
              onClick={() => {
                handoffToFsg(item.id, user.name);
                showToast(`${item.id} diserahkan ke sistem FSG.`);
              }}
            >
              Selesai Review &amp; Serahkan ke FSG
            </button>
          ) : (
            <button
              type="button"
              className="task-btn-primary"
              onClick={() => openDetail(item)}
            >
              Buka Detail &amp; Proses
            </button>
          )}
          <button type="button" className="task-btn-outline" onClick={() => openDetail(item)}>
            Lihat Riwayat
          </button>
        </div>
      </article>
    );
  }

  return (
    <main className="tugas-page">
      {/* Header */}
      <header className="tugas-header">
        <h1 className="tugas-title">
          <span className="only-tablet-desktop-inline">
            Antrean Tugas, Disposisi, dan Arsip Ditolak
          </span>
          <span className="only-mobile-inline">Tugas &amp; Arsip Ditolak</span>
        </h1>
        <p className="tugas-subtitle">
          <span className="only-desktop-inline">
            Selesaikan disposisi atau persetujuan langsung dari sini. Petugas berikutnya akan
            menerima notifikasi Email Resmi &amp; In-App Dashboard secara otomatis.
          </span>
          <span className="only-mobile-inline">
            {activeQueue.length} berkas menunggu tindakan Anda. Berkas yang ditolak tetap tersimpan
            agar riwayatnya jelas.
          </span>
        </p>
      </header>

      {/* Responsive Filter Tabs */}
      <div className="tugas-tabs-desktop only-desktop-flex" role="tablist">
        <button
          type="button"
          className={`tugas-tab ${activeTab === 'ALL' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('ALL')}
        >
          Semua Tugas Aktif ({activeQueue.length})
        </button>
        <button
          type="button"
          className={`tugas-tab ${activeTab === 'DBG_UNIT' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('DBG_UNIT')}
        >
          Disposisi Unit DBG ({countDbgUnit})
        </button>
        <button
          type="button"
          className={`tugas-tab ${activeTab === 'RISIKO' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('RISIKO')}
        >
          Review Risiko DBG ({countRisiko})
        </button>
        <button
          type="button"
          className={`tugas-tab ${activeTab === 'ASMEN_PIC' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('ASMEN_PIC')}
        >
          Review Asmen &amp; PIC ({countAsmenPic})
        </button>
        <button
          type="button"
          className={`tugas-tab ${activeTab === 'T10' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('T10')}
        >
          Review Berkas T10 ({countT10})
        </button>
        <button
          type="button"
          className={`tugas-tab is-archive ${activeTab === 'ARCHIVE' ? 'is-active-archive' : ''}`}
          onClick={() => setActiveTab('ARCHIVE')}
        >
          Arsip Pengajuan Ditolak ({rejectedArchive.length})
        </button>
      </div>

      {/* Tablet Filter Tabs */}
      <div className="tugas-tabs-tablet only-tablet-flex" role="tablist">
        <button
          type="button"
          className={`tugas-tab ${activeTab === 'ALL' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('ALL')}
        >
          Semua ({activeQueue.length})
        </button>
        <button
          type="button"
          className={`tugas-tab ${activeTab === 'ASMEN_PIC' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('ASMEN_PIC')}
        >
          Persetujuan Asmen ({countAsmenPic})
        </button>
        <button
          type="button"
          className={`tugas-tab ${activeTab === 'DBG_UNIT' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('DBG_UNIT')}
        >
          Asesmen PIC ({countDbgUnit})
        </button>
        <button
          type="button"
          className={`tugas-tab is-archive ${activeTab === 'ARCHIVE' ? 'is-active-archive' : ''}`}
          onClick={() => setActiveTab('ARCHIVE')}
        >
          Arsip Ditolak ({rejectedArchive.length})
        </button>
      </div>

      {/* Mobile 2x2 Filter Pills */}
      <div className="tugas-tabs-mobile only-mobile-grid" role="tablist">
        <button
          type="button"
          className={`tugas-tab ${activeTab === 'ALL' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('ALL')}
        >
          Semua Tugas ({activeQueue.length})
        </button>
        <button
          type="button"
          className={`tugas-tab ${activeTab === 'ASMEN_PIC' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('ASMEN_PIC')}
        >
          Asmen &amp; PIC ({countAsmenPic})
        </button>
        <button
          type="button"
          className={`tugas-tab ${activeTab === 'DBG_ADMIN' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('DBG_ADMIN')}
        >
          DBG &amp; Admin ({countDbgAdmin})
        </button>
        <button
          type="button"
          className={`tugas-tab is-archive ${activeTab === 'ARCHIVE' ? 'is-active-archive' : ''}`}
          onClick={() => setActiveTab('ARCHIVE')}
        >
          Arsip Ditolak ({rejectedArchive.length})
        </button>
      </div>

      {/* Main 2-Column Content (Left: Active Tasks, Right/Bottom: Rejected Archive) */}
      <div className={`tugas-grid ${activeTab === 'ARCHIVE' ? 'is-archive-only' : ''}`}>
        {activeTab !== 'ARCHIVE' ? (
          <section className="tugas-queue-col" aria-label="Antrean Tugas Aktif">
            <h2 className="tugas-section-heading only-desktop-block">
              Menunggu Tindakan Tim Hari Ini
            </h2>
            <div className="tugas-mobile-section-label only-mobile-block">
              ANTRIAN PERLU TINDAKAN
            </div>

            <div className="tugas-cards-stack">
              {visibleActiveTasks.length === 0 ? (
                <div className="tugas-empty-card">
                  Tidak ada tugas aktif pada filter ini.
                </div>
              ) : (
                visibleActiveTasks.map(renderTaskCard)
              )}
            </div>
          </section>
        ) : null}

        {/* Rejected Archive Column */}
        <section className="tugas-archive-col" aria-label="Arsip Pengajuan Ditolak">
          <h2 className="tugas-section-heading only-tablet-desktop-block">
            Arsip Pengajuan Ditolak ({rejectedArchive.length})
          </h2>
          <div className="tugas-mobile-archive-label only-mobile-block">
            ARSIP PENGAJUAN DITOLAK ({rejectedArchive.length} BERKAS)
          </div>

          <div className="archive-cards-grid">
            {rejectedArchive.map((item) => (
              <article key={item.id} className="archive-card">
                <div className="archive-card-top">
                  <button
                    type="button"
                    className="archive-id-link"
                    onClick={() => openDetail(item)}
                  >
                    {item.id}
                  </button>
                  <span className="archive-badge">
                    {item.rejectedStageLabel || `Ditolak di Tahap ${item.stage}`}
                  </span>
                </div>

                <h3 className="archive-title" onClick={() => openDetail(item)}>
                  <span className="only-desktop-inline">
                    {item.applicant} | {item.program}
                  </span>
                  <span className="only-mobile-tablet-inline">{item.applicant}</span>
                </h3>

                <p className="archive-reason">
                  <span className="only-desktop-inline">Alasan penolakan: </span>
                  {item.rejectedReason || item.stageSummary}
                </p>

                <p className="archive-meta only-desktop-block">
                  {item.rejectedMeta || `Dicatat: ${item.entryDate} oleh ${item.picCurrentName}`}
                </p>

                <button
                  type="button"
                  className="archive-btn only-desktop-block"
                  onClick={() => {
                    reopenSubmission(item.id, user.name);
                    showToast(`${item.id} dibuka kembali ke antrean aktif.`);
                  }}
                >
                  Reopen Berkas (Jika Dokumen Lengkap)
                </button>

                <button
                  type="button"
                  className="archive-btn only-mobile-block"
                  onClick={() => openDetail(item)}
                >
                  Lihat Rincian &amp; Info Pemohon
                </button>
              </article>
            ))}
          </div>
        </section>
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

      {/* Reject Modal */}
      {rejectTarget ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="tugas-reject-title">
          <div className="modal-card">
            <div className="modal-head">
              <h2 id="tugas-reject-title">Tolak Pengajuan {rejectTarget.id}</h2>
              <button
                type="button"
                className="popover-close"
                onClick={() => setRejectTarget(null)}
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>
            <p className="modal-desc">
              Berkas yang ditolak akan dipindahkan ke Arsip Pengajuan Ditolak dan riwayatnya tetap
              tersimpan.
            </p>
            <form onSubmit={handleConfirmReject} className="modal-form-grid">
              <label className="modal-field">
                <span>Alasan Penolakan</span>
                <textarea
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Contoh: Dokumen legalitas belum lengkap atau usaha belum memenuhi kriteria..."
                  required
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="modal-btn-secondary"
                  onClick={() => setRejectTarget(null)}
                >
                  Batal
                </button>
                <button type="submit" className="wbs-btn">
                  Simpan ke Arsip Ditolak
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Toast */}
      {toastMsg ? (
        <div className="dash-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </main>
  );
}
