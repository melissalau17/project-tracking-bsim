import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { ChevronDown, Download, X } from 'lucide-react';
import {
  STAGE_CHART_DATA,
  TRACKER_STAGE_TEMPLATES,
  WORKLOAD_DATA,
  toSubmissionSlug
} from '../data/mockHcdData';
import { useHcd } from '../context/HcdContext';
import { EmptyStateCard, LoadingStateCard } from '../components/UiStateCards';

const ITEMS_PER_PAGE = 5;

export default function DashboardPage() {
  const navigate = useNavigate();
  const { submissions } = useHcd();
  const outletCtx = useOutletContext() || {};
  const globalSearch = outletCtx.globalSearch || '';
  const setGlobalSearch = outletCtx.setGlobalSearch;

  const [trackerQuery, setTrackerQuery] = useState('HCD/2026/0397');
  const [trackedId, setTrackedId] = useState('HCD/2026/0397');

  const [unitFilter, setUnitFilter] = useState('ALL');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [includeRejected, setIncludeRejected] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const [isExporting, setIsExporting] = useState(false);
  const [wbsModalOpen, setWbsModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  function resetAllFilters() {
    setUnitFilter('ALL');
    setStageFilter('ALL');
    setOnlyOverdue(false);
    setIncludeRejected(false);
    setCurrentPage(1);
    if (setGlobalSearch) setGlobalSearch('');
  }

  function handleExportExcel() {
    setIsExporting(true);
    setTimeout(() => {
      setIsExporting(false);
      triggerToast('Rekap daftar pengajuan HCD (hcd-pengajuan-2026.xlsx) selesai diunduh.');
    }, 900);
  }

  const trackedItem = useMemo(() => {
    return (
      submissions.find((item) => item.id.toLowerCase() === trackedId.toLowerCase()) ||
      submissions[0]
    );
  }, [submissions, trackedId]);

  const filteredSubmissions = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();

    return submissions.filter((item) => {
      if (!includeRejected && item.rejected) return false;
      if (onlyOverdue && item.slaStatus !== 'overdue') return false;
      if (unitFilter !== 'ALL' && item.unitCode !== unitFilter) return false;

      if (stageFilter === '1-4' && item.stage > 4) return false;
      if (stageFilter === '5-6' && (item.stage < 5 || item.stage > 6)) return false;
      if (stageFilter === '7-8' && (item.stage < 7 || item.stage > 8)) return false;
      if (stageFilter === '9-10' && item.stage < 9) return false;

      if (q) {
        const hay = `${item.id} ${item.applicant} ${item.program} ${item.picName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [submissions, globalSearch, includeRejected, onlyOverdue, unitFilter, stageFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredSubmissions.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedSubmissions = filteredSubmissions.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  function triggerToast(msg) {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  function openDetail(item) {
    navigate(`/pengajuan/${toSubmissionSlug(item.id)}`);
  }

  function handleTrackSubmit(e) {
    e.preventDefault();
    const cleaned = trackerQuery.trim().toLowerCase();
    const match = submissions.find(
      (item) =>
        item.id.toLowerCase().includes(cleaned) || item.applicant.toLowerCase().includes(cleaned)
    );
    if (match) {
      setTrackedId(match.id);
      setTrackerQuery(match.id);
      triggerToast(`Menampilkan tracker untuk ${match.id} (${match.applicant}).`);
    } else {
      triggerToast(`Nomor pengajuan "${trackerQuery}" tidak ditemukan dalam daftar contoh.`);
    }
  }

  function handleToggleOverdue() {
    setOnlyOverdue((prev) => !prev);
    setCurrentPage(1);
  }

  function renderStageCards(item) {
    return TRACKER_STAGE_TEMPLATES.map((tpl, idx) => {
      const stageNum = tpl.stage;
      let stateClass = 'is-pending';
      if (item.completed || stageNum < item.stage) {
        stateClass = 'is-done';
      } else if (stageNum === item.stage) {
        stateClass = item.slaStatus === 'overdue' || item.rejected ? 'is-alert' : 'is-active';
      }
      const note = item.stageNotes?.[idx] || 'Menunggu';

      return (
        <div key={tpl.stage} className={`tracker-stage-box ${stateClass}`}>
          <div className="tracker-stage-role">
            {stageNum} - {tpl.role}
          </div>
          <div className="tracker-stage-name">{tpl.label}</div>
          <div className="tracker-stage-note">{note}</div>
        </div>
      );
    });
  }

  function renderProgressSegments(item) {
    return (
      <div className="mini-progress" aria-label={`Tahap ${item.stage} dari 10`}>
        {Array.from({ length: 10 }, (_, idx) => {
          const num = idx + 1;
          let cls = 'is-empty';
          if (item.completed || num < item.stage) {
            cls = 'is-teal';
          } else if (num === item.stage) {
            if (item.slaStatus === 'overdue' || item.rejected) cls = 'is-red';
            else if (item.slaStatus === 'warning') cls = 'is-amber';
            else cls = 'is-teal';
          }
          return <span key={num} className={`mini-seg ${cls}`} />;
        })}
      </div>
    );
  }

  return (
    <main className="dashboard-page">
      {/* Top Info Notice Strip */}
      <div className="info-strip">
        <span className="only-desktop-inline">
          Data contoh tampilan: Nama &amp; angka hanya ilustrasi alur HCD.
        </span>
        <span className="only-mobile-tablet-inline">
          Data contoh HCD &nbsp;|&nbsp; Alur 10 Tahap ke FSG
        </span>
        <span className="info-strip-right only-desktop-inline">
          Cakupan Portal: Tahap 1 s.d. 10 (Serah Terima ke FSG)
        </span>
      </div>

      {/* Page Heading & SLA Alert Banner */}
      <div className="dash-header-row">
        <div>
          <h1 className="dash-title">
            <span className="only-tablet-desktop-inline">Daftar Pengajuan Penyaluran HCD</span>
            <span className="only-mobile-inline">Daftar Pengajuan HCD</span>
          </h1>
          <p className="dash-subtitle only-tablet-desktop-block">
            <span className="only-tablet-inline">
              Pantau posisi berkas dari surat masuk hingga Review Berkas Pencairan (Tahap 10)
              sebelum ke FSG.
            </span>
            <span className="only-desktop-inline">
              Pantau posisi setiap pengajuan bantuan dari surat masuk hingga Review Berkas
              Pencairan (Tahap 10) sebelum diserahkan ke sistem FSG.
            </span>
          </p>
        </div>

        <div className="sla-alert-card">
          <div className="sla-alert-copy">
            <div className="sla-alert-eyebrow only-tablet-desktop-block">
              Perlu Segera Ditindaklanjuti
            </div>
            <div className="sla-alert-title">5 berkas SLA overdue (perlu tindak lanjut)</div>
          </div>
          <button
            type="button"
            className={`sla-filter-btn ${onlyOverdue ? 'is-active' : ''}`}
            onClick={handleToggleOverdue}
          >
            {onlyOverdue ? 'Tampilkan Semua' : 'Filter SLA Overdue'}
          </button>
        </div>
      </div>

      {/* Tracker Internal Pengajuan Card */}
      <section className="tracker-card" aria-label="Tracker Internal Pengajuan HCD">
        <div className="tracker-top">
          <div>
            <div className="tracker-eyebrow">
              <span className="only-tablet-desktop-inline">
                TRACKER INTERNAL PENGAJUAN HCD (TAHAP 1 S.D. 10)
              </span>
              <span className="only-mobile-inline">
                TRACKER INTERNAL CEPAT (TAHAP 1 S.D. 10)
              </span>
            </div>
            <p className="tracker-sub only-desktop-block">
              Lacak posisi berkas, PIC saat ini, dan status SLA langsung di dashboard internal.
            </p>
          </div>

          <form className="tracker-search-form" onSubmit={handleTrackSubmit}>
            <input
              type="text"
              className="tracker-input"
              value={trackerQuery}
              onChange={(e) => setTrackerQuery(e.target.value)}
              placeholder="HCD/2026/0397"
              aria-label="Nomor pengajuan untuk dilacak"
            />
            <button type="submit" className="tracker-btn-primary">
              <span className="only-desktop-inline">Lacak Berkas</span>
              <span className="only-mobile-tablet-inline">Lacak</span>
            </button>
            <button
              type="button"
              className="tracker-btn-outline only-tablet-desktop-inline-flex"
              onClick={() => openDetail(trackedItem)}
            >
              Buka Detail
            </button>
          </form>
        </div>

        <div className="tracker-summary-row">
          <div className="tracker-summary-left">
            <strong>{trackedItem.id}</strong> | {trackedItem.applicant} ({trackedItem.unitCode} -{' '}
            <span className="only-desktop-inline">{trackedItem.amount}</span>
            <span className="only-mobile-tablet-inline">{trackedItem.shortAmount}</span>)
          </div>
          <div
            className={`tracker-summary-right ${
              trackedItem.slaStatus === 'overdue' || trackedItem.rejected ? 'is-red' : 'is-teal'
            }`}
          >
            <span className="only-desktop-inline">{trackedItem.trackerHighlight}</span>
            <span className="only-mobile-tablet-inline">{trackedItem.trackerCompact}</span>
          </div>
        </div>

        {/* Desktop 10-Stage Grid */}
        <div className="tracker-grid-desktop">
          {renderStageCards(trackedItem)}
          <div className="tracker-stage-box is-fsg">
            <div className="tracker-stage-role">BATAS PORTAL - FSG</div>
            <div className="tracker-stage-name">Diajukan ke Sistem FSG</div>
            <div className="tracker-stage-note">Di luar pantauan HCD</div>
          </div>
        </div>

        {/* Tablet 10-Chip Stepper */}
        <div className="tracker-chips-tablet">
          {TRACKER_STAGE_TEMPLATES.map((tpl) => {
            const done = trackedItem.completed || tpl.stage < trackedItem.stage;
            const activeAlert =
              tpl.stage === trackedItem.stage &&
              (trackedItem.slaStatus === 'overdue' || trackedItem.rejected);
            return (
              <span
                key={tpl.stage}
                className={`tracker-chip ${done ? 'is-done' : ''} ${
                  activeAlert ? 'is-alert' : ''
                }`}
              >
                {tpl.stage}. {tpl.shortLabel}{' '}
                {done ? '(OK)' : activeAlert ? '(H+6)' : '(Proses)'}
              </span>
            );
          })}
          <span className="tracker-chip is-fsg">Ke FSG (Terpisah)</span>
        </div>

        {/* Mobile Compact 4-Group Summary */}
        <div className="tracker-mobile-summary">
          <div className="tracker-mobile-pills">
            <span className="tracker-chip is-done">T1-6 Unit &amp; Asesmen: OK</span>
            <span className="tracker-chip is-done">T7-8 Risiko &amp; Direksi: OK</span>
            <span className="tracker-chip is-done">T9 Berkas: 5/5 Lengkap</span>
            <span className="tracker-chip is-alert">T10 Rev DBG: Aktif (H+6)</span>
          </div>
          <div className="tracker-mobile-fsg">
            <strong>Penutup HCD:</strong> Diserahkan ke sistem FSG (terpisah)
          </div>
          <button
            type="button"
            className="tracker-mobile-detail-btn"
            onClick={() => openDetail(trackedItem)}
          >
            Buka Detail Tahap 1-10
          </button>
        </div>
      </section>

      {/* KPI Row — Desktop (5 cards) */}
      <section className="kpi-grid kpi-grid-desktop" aria-label="Ringkasan KPI Desktop">
        <article className="kpi-card is-highlighted">
          <div className="kpi-label">SEMUA BERKAS AKTIF</div>
          <div className="kpi-value">42 berkas</div>
          <div className="kpi-foot">CAG: 24 • CRG: 18 (9 di tahap DBG)</div>
        </article>
        <article className="kpi-card">
          <div className="kpi-label">TAHAP 5: ASESMEN PEMOHON</div>
          <div className="kpi-value">9 berkas</div>
          <div className="kpi-foot is-red">SLA 5 hari kerja (1 overdue)</div>
        </article>
        <article className="kpi-card">
          <div className="kpi-label">TAHAP 7: REVIEW RISIKO DBG</div>
          <div className="kpi-value">4 berkas</div>
          <div className="kpi-foot">Menunggu review risiko Tim DBG &amp; Direksi</div>
        </article>
        <article className="kpi-card">
          <div className="kpi-label">TAHAP 9: BERKAS PEMOHON</div>
          <div className="kpi-value">8 berkas</div>
          <div className="kpi-foot">Melengkapi berkas pencairan via Portal Publik</div>
        </article>
        <article className="kpi-card">
          <div className="kpi-label">TAHAP 10: REVIEW BERKAS (DBG)</div>
          <div className="kpi-value">5 berkas</div>
          <div className="kpi-foot">Review akhir DBG sebelum ke FSG (2 overdue)</div>
        </article>
      </section>

      {/* KPI Row — Tablet (4 cards) */}
      <section className="kpi-grid kpi-grid-tablet" aria-label="Ringkasan KPI Tablet">
        <article className="kpi-card is-highlighted">
          <div className="kpi-label">SEMUA BERKAS AKTIF</div>
          <div className="kpi-value">42 berkas</div>
          <div className="kpi-foot">Unit CAG: 24 • Unit CRG: 18 • 9 di tahap DBG</div>
        </article>
        <article className="kpi-card is-highlighted">
          <div className="kpi-label">TAHAP 5: PENILAIAN PEMOHON</div>
          <div className="kpi-value">14 berkas</div>
          <div className="kpi-foot is-red">3 berkas SLA overdue (SLA 5 hari kerja)</div>
        </article>
        <article className="kpi-card">
          <div className="kpi-label">TAHAP 7-8: RISIKO DBG &amp; DIREKSI</div>
          <div className="kpi-value">11 berkas</div>
          <div className="kpi-foot">4 tunggu risiko DBG • 7 putusan Direksi</div>
        </article>
        <article className="kpi-card">
          <div className="kpi-label">TAHAP 9-10: BERKAS &amp; REVIEW DBG</div>
          <div className="kpi-value">5 berkas</div>
          <div className="kpi-foot">Review akhir DBG ke FSG (2 SLA overdue)</div>
        </article>
      </section>

      {/* KPI Row — Mobile (4 compact cards) */}
      <section className="kpi-grid kpi-grid-mobile" aria-label="Ringkasan KPI Mobile">
        <article className="kpi-card is-highlighted">
          <div className="kpi-label">BERKAS AKTIF</div>
          <div className="kpi-value">42 berkas</div>
        </article>
        <article className="kpi-card">
          <div className="kpi-label">REVIEW DBG T10</div>
          <div className="kpi-value">5 berkas</div>
        </article>
        <article className="kpi-card is-amber-border">
          <div className="kpi-label is-amber">TAHAP 5: PENILAIAN</div>
          <div className="kpi-value">9 berkas</div>
        </article>
        <article className="kpi-card is-red-border">
          <div className="kpi-label is-red">SLA OVERDUE</div>
          <div className="kpi-value is-red">5 berkas</div>
        </article>
      </section>

      {/* Analytics Row */}
      <section className="analytics-grid" aria-label="Grafik Tahap dan Beban Kerja PIC">
        {/* Stage Bar Chart */}
        <article className="panel-card">
          <div className="panel-head">
            <h2 className="panel-title">
              <span className="only-tablet-desktop-inline">Jumlah Berkas per Tahap (1-10)</span>
              <span className="only-mobile-inline">Jumlah Berkas (Tahap 1 s.d. 10)</span>
            </h2>
            <span className="chart-legend only-tablet-desktop-inline">
              Tosca: Proses | Oranye: Nilai/Direksi | Merah: Lewat SLA
            </span>
          </div>

          <div className="stage-chart-box">
            {STAGE_CHART_DATA.map((bar) => {
              const heightPct = Math.round((bar.count / 10) * 100);
              return (
                <div
                  key={bar.key}
                  className={`chart-col ${bar.alert ? 'is-alert-col' : ''}`}
                >
                  <span className={`chart-val is-${bar.tone}`}>
                    {bar.count}
                    {bar.alert ? '!' : ''}
                  </span>
                  <div
                    className={`chart-bar is-${bar.tone}`}
                    style={{ height: `${Math.max(16, heightPct)}%` }}
                  />
                  <span className={`chart-x-label ${bar.alert ? 'is-red' : ''}`}>
                    <span className="only-tablet-desktop-inline">{bar.label}</span>
                    <span className="only-mobile-inline">{bar.key}</span>
                  </span>
                </div>
              );
            })}
          </div>

          <p className="panel-caption">
            Antrean terbanyak di Tahap 5 Hasil Asesmen (9 berkas) &amp; Tahap 10 Review Berkas DBG
            (5 berkas sebelum serah terima FSG).
          </p>
        </article>

        {/* Unit Share & PIC Workload */}
        <article className="panel-card">
          <h2 className="panel-title">Sebaran Unit &amp; Workload PIC Asesmen</h2>

          <div className="unit-share-row">
            <div className="unit-share-labels">
              <span>CAG Usaha &amp; Didik: 24 berkas (57%)</span>
              <span>|</span>
              <span>CRG Sehat &amp; Bencana: 18 (43%)</span>
            </div>
            <div className="split-progress" aria-label="CAG 57%, CRG 43%">
              <span className="split-cag" style={{ width: '57%' }} />
              <span className="split-crg" style={{ width: '43%' }} />
            </div>
          </div>

          <div className="workload-list">
            {WORKLOAD_DATA.map((pic) => (
              <div key={pic.id} className="workload-item">
                <div className={`workload-head is-${pic.tone}`}>
                  <span>
                    {pic.name} ({pic.note})
                  </span>
                  <span>
                    {pic.used} / {pic.capacity} berkas ({pic.percent}%)
                  </span>
                </div>
                <div className="workload-track">
                  <div
                    className={`workload-fill is-${pic.tone}`}
                    style={{ width: `${pic.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>

      {/* Filter & Export Toolbar */}
      <section className="filter-toolbar" aria-label="Filter Daftar Pengajuan">
        <div className="filter-pills">
          <div className="select-wrap">
            <select
              value={unitFilter}
              onChange={(e) => {
                setUnitFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter unit"
            >
              <option value="ALL">Unit: Semua</option>
              <option value="CAG">Unit: CAG</option>
              <option value="CRG">Unit: CRG</option>
            </select>
            <ChevronDown size={14} className="select-chevron" />
          </div>

          <div className="select-wrap only-tablet-desktop-inline-flex">
            <select
              value={stageFilter}
              onChange={(e) => {
                setStageFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter tahap"
            >
              <option value="ALL">Tahap: 1-10</option>
              <option value="1-4">Tahap: 1-4 (Disposisi)</option>
              <option value="5-6">Tahap: 5-6 (Asesmen)</option>
              <option value="7-8">Tahap: 7-8 (Risiko &amp; Direksi)</option>
              <option value="9-10">Tahap: 9-10 (Berkas &amp; FSG)</option>
            </select>
            <ChevronDown size={14} className="select-chevron" />
          </div>

          <button
            type="button"
            className={`filter-chip is-overdue ${onlyOverdue ? 'is-selected' : ''}`}
            onClick={handleToggleOverdue}
          >
            SLA Overdue (5)
          </button>

          <button
            type="button"
            className={`filter-chip ${includeRejected ? 'is-selected' : ''}`}
            onClick={() => {
              setIncludeRejected((prev) => !prev);
              setCurrentPage(1);
            }}
          >
            <span className="only-desktop-inline">Termasuk Ditolak (4)</span>
            <span className="only-mobile-inline">Ditolak (4)</span>
            <span className="only-tablet-inline">Review &amp; Export FSG</span>
          </button>
        </div>

        <div className="filter-right only-desktop-flex">
          <span className="filter-count">
            1-{paginatedSubmissions.length} dari {filteredSubmissions.length}
          </span>
          <button
            type="button"
            className="export-btn"
            onClick={handleExportExcel}
          >
            <Download size={14} />
            <span>Export Excel (.xlsx)</span>
          </button>
        </div>
      </section>

      {isExporting ? (
        <LoadingStateCard title="Sedang menyiapkan paket export HCD..." progress={58} />
      ) : null}

      {/* Desktop Data Table */}
      <section className="table-card only-desktop-block" aria-label="Tabel Pengajuan HCD">
        {paginatedSubmissions.length === 0 ? (
          <div style={{ padding: '16px' }}>
            <EmptyStateCard onReset={resetAllFilters} />
          </div>
        ) : (
          <div className="table-scroll">
          <table className="hcd-table">
            <thead>
              <tr>
                <th>NO. PENGAJUAN</th>
                <th>PEMOHON &amp; PROGRAM BANTUAN</th>
                <th>UNIT &amp; PENGAJUAN</th>
                <th>POSISI TAHAP (1 S.D. 10)</th>
                <th>PIC SAAT INI</th>
                <th>STATUS SLA</th>
                <th>AKSI</th>
              </tr>
            </thead>
            <tbody>
              {paginatedSubmissions.map((item) => (
                <tr key={item.id} className={item.slaStatus === 'overdue' ? 'is-row-alert' : ''}>
                  <td>
                    <span
                      className={`id-pill ${
                        item.completed ? 'is-done' : ''
                      }`}
                    >
                      {item.id}
                    </span>
                    <div className="cell-sub">Masuk: {item.entryDate}</div>
                  </td>
                  <td>
                    <div className="cell-title">{item.applicant}</div>
                    <div className="cell-sub">{item.program}</div>
                  </td>
                  <td>
                    <span className={`unit-badge is-${item.unitCode.toLowerCase()}`}>
                      {item.unitCode} | {item.unitLabel}
                    </span>
                    <div className="cell-amount">{item.amount}</div>
                  </td>
                  <td>
                    <div
                      className={`stage-cell-title is-${item.slaStatus}`}
                    >
                      {item.stageTitle}
                    </div>
                    <div className="cell-sub">{item.stageSummary}</div>
                    {renderProgressSegments(item)}
                  </td>
                  <td>
                    <div className="cell-title">{item.picName}</div>
                    <div className="cell-sub">{item.picRole}</div>
                  </td>
                  <td>
                    <span className={`sla-pill is-${item.slaStatus}`}>{item.slaBadge}</span>
                    <div className="cell-sub">{item.slaDetail}</div>
                  </td>
                  <td>
                    <button
                      type="button"
                      className={`table-action-btn ${
                        item.slaStatus === 'overdue' ? 'is-primary' : ''
                      }`}
                      onClick={() => openDetail(item)}
                    >
                      {item.slaStatus === 'overdue' ? 'Buka Detail' : 'Detail'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}

        <div className="table-footer">
          <span className="table-footer-info">
            Halaman {safePage} dari {totalPages} (Menampilkan {ITEMS_PER_PAGE} baris per halaman)
          </span>
          <div className="pagination-controls">
            <button
              type="button"
              className="page-btn"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              Sebelumnya
            </button>
            {Array.from({ length: totalPages }, (_, idx) => {
              const p = idx + 1;
              return (
                <button
                  key={p}
                  type="button"
                  className={`page-num-btn ${safePage === p ? 'is-active' : ''}`}
                  onClick={() => setCurrentPage(p)}
                >
                  {p}
                </button>
              );
            })}
            <button
              type="button"
              className="page-btn"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            >
              Berikutnya
            </button>
          </div>
        </div>
      </section>

      {/* Tablet & Mobile Card Grid */}
      <section className="cards-list-responsive" aria-label="Daftar Kartu Pengajuan HCD">
        {paginatedSubmissions.length === 0 ? (
          <div style={{ gridColumn: '1 / -1' }}>
            <EmptyStateCard onReset={resetAllFilters} />
          </div>
        ) : (
          paginatedSubmissions.map((item) => (
          <article
            key={item.id}
            className={`submission-card ${
              item.slaStatus === 'overdue' ? 'is-card-overdue' : ''
            }`}
          >
            <div className="sub-card-top">
              <div className="sub-card-meta">
                <span className="sub-card-id">{item.id}</span>
                <span>|</span>
                <span>{item.unitCode}</span>
              </div>
              <span className={`sla-pill is-${item.slaStatus}`}>{item.slaBadge}</span>
            </div>

            <h3 className="sub-card-title">{item.applicant}</h3>
            <p className="sub-card-program">
              {item.program} ({item.amount})
            </p>
            <p className={`sub-card-stage is-${item.slaStatus}`}>
              {item.stageShort} (PIC: {item.picName})
            </p>

            <div className="sub-card-progress">{renderProgressSegments(item)}</div>

            <button
              type="button"
              className={`sub-card-btn ${item.slaStatus === 'overdue' ? 'is-primary' : ''}`}
              onClick={() => openDetail(item)}
            >
              Buka Detail &amp; Riwayat
            </button>
          </article>
          ))
        )}
      </section>

      {/* Whistleblowing Card */}
      <section className="wbs-card" aria-label="Komitmen Anti-Gratifikasi">
        <div className="wbs-copy">
          <div className="wbs-title">
            Komitmen Anti-Gratifikasi &amp; Saluran Pelaporan (Whistleblowing System)
          </div>
          <p className="wbs-desc">
            BSI Maslahat tidak menerima dana dari pencucian uang, korupsi, maupun pendanaan
            terorisme. Seluruh proses penyaluran bantuan HCD bebas pungutan.
          </p>
        </div>
        <button
          type="button"
          className="wbs-btn"
          onClick={() => setWbsModalOpen(true)}
        >
          Laporkan Pelanggaran
        </button>
      </section>

      {/* Page Footer */}
      <footer className="dash-footer">
        <div>
          Portal Penyaluran Data HCD &nbsp;|&nbsp; BSI Maslahat &nbsp;|&nbsp; Contoh data tampilan
        </div>
        <Link to="/portal-publik" className="dash-footer-link">
          Buka Lacak Status Pemohon (Publik)
        </Link>
      </footer>

      {/* WBS Modal */}
      {wbsModalOpen ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="wbs-title">
          <div className="modal-card">
            <div className="modal-head">
              <h2 id="wbs-title">Saluran Pelaporan Pelanggaran (WBS)</h2>
              <button
                type="button"
                className="popover-close"
                onClick={() => setWbsModalOpen(false)}
                aria-label="Tutup WBS"
              >
                <X size={18} />
              </button>
            </div>
            <p className="modal-desc">
              Identitas pelapor dilindungi. Laporkan indikasi gratifikasi, pungutan liar, atau
              pelanggaran SLA pada penyaluran HCD.
            </p>
            <div className="modal-form-grid">
              <label className="modal-field">
                <span>Nomor Pengajuan Terkait (Opsional)</span>
                <input type="text" placeholder="HCD/2026/0397" />
              </label>
              <label className="modal-field">
                <span>Uraian Kejadian</span>
                <textarea rows={3} placeholder="Jelaskan kronologi singkat..." />
              </label>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={() => setWbsModalOpen(false)}
              >
                Batal
              </button>
              <button
                type="button"
                className="wbs-btn"
                onClick={() => {
                  setWbsModalOpen(false);
                  triggerToast('Laporan WBS tercatat secara rahasia ke Tim Kepatuhan.');
                }}
              >
                Kirim Laporan
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Floating Toast */}
      {toastMessage ? (
        <div className="dash-toast" role="status">
          {toastMessage}
        </div>
      ) : null}
    </main>
  );
}
