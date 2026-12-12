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
import { getAccessToken, reportsApi } from '../services/api';
import { EmptyStateCard, LoadingStateCard } from '../components/UiStateCards';

const ITEMS_PER_PAGE = 5;

export default function DashboardPage() {
  const navigate = useNavigate();
  const { submissions, summary, units } = useHcd();
  const outletCtx = useOutletContext() || {};
  const globalSearch = outletCtx.globalSearch || '';
  const setGlobalSearch = outletCtx.setGlobalSearch;

  const [trackerQuery, setTrackerQuery] = useState('HCD/2026/0397');
  const [trackedId, setTrackedId] = useState('HCD/2026/0397');

  const [myTasksOnly, setMyTasksOnly] = useState(false);
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [includeRejected, setIncludeRejected] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const [isExporting, setIsExporting] = useState(false);
  const [wbsModalOpen, setWbsModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const trackedItem = useMemo(() => {
    return (
      submissions.find((item) => item.id.toLowerCase() === trackedId.toLowerCase()) ||
      submissions[0]
    );
  }, [submissions, trackedId]);

  const activeTaskCount = useMemo(
    () => submissions.filter((s) => !s.rejected && !s.completed && !s.excludeFromTaskQueue).length,
    [submissions]
  );

  const filteredSubmissions = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();

    return submissions.filter((item) => {
      if (!includeRejected && item.rejected) return false;
      if (onlyOverdue && item.slaStatus !== 'overdue') return false;
      if (myTasksOnly && (item.rejected || item.completed || item.excludeFromTaskQueue)) return false;
      if (unitFilter !== 'ALL' && item.unitCode !== unitFilter) return false;

      if (stageFilter === '1-4' && item.stage > 4) return false;
      if (stageFilter === '5-6' && (item.stage < 5 || item.stage > 6)) return false;
      if (stageFilter === '7-8' && (item.stage < 7 || item.stage > 8)) return false;
      if (stageFilter === '9-10' && item.stage < 9) return false;

      if (q) {
        const hay = `${item.id} ${item.originLetterNo || ''} ${item.applicant} ${item.program} ${
          item.picName
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [submissions, globalSearch, includeRejected, onlyOverdue, myTasksOnly, unitFilter, stageFilter]);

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

  function resetAllFilters() {
    setMyTasksOnly(false);
    setUnitFilter('ALL');
    setStageFilter('ALL');
    setOnlyOverdue(false);
    setIncludeRejected(false);
    setCurrentPage(1);
    if (setGlobalSearch) setGlobalSearch('');
  }

  function openDetail(item) {
    navigate(`/pengajuan/${toSubmissionSlug(item.id)}`);
  }

  async function handleExportExcel() {
    setIsExporting(true);
    if (getAccessToken() && units[0]?.id) {
      try {
        const unitObj = units.find((u) => u.code === unitFilter) || units[0];
        const { blob, filename } = await reportsApi.exportApplications({
          format: 'xls',
          unitId: unitObj.id,
          stage: stageFilter === 'ALL' ? 'STAGE_10_DOC_REVIEW' : stageFilter,
          slaStatus: onlyOverdue ? 'OVERDUE' : 'ON_TRACK',
          from: '2026-10-01'
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        setIsExporting(false);
        triggerToast(`File ${filename} berhasil diunduh.`);
        return;
      } catch {
        // Fallback to local toast feedback
      }
    }
    setTimeout(() => {
      setIsExporting(false);
      triggerToast('Rekap daftar pengajuan HCD (hcd-pengajuan-2026.xlsx) selesai diunduh.');
    }, 650);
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
      {/* Page Heading & SLA Alert Banner */}
      <div className="dash-header-row">
        <div>
          <h1 className="dash-title">Dashboard Penyaluran HCD</h1>
        </div>

        <div className="sla-alert-card">
          <div className="sla-alert-copy">
            <div className="sla-alert-eyebrow only-tablet-desktop-block">Perlu Tindak Lanjut</div>
            <div className="sla-alert-title">5 berkas lewat SLA</div>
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

      {/* KPI Row — Desktop (4 col) & Tablet/Mobile (2x2) */}
      <section className="kpi-grid kpi-grid-desktop" aria-label="Ringkasan KPI">
        <article className="kpi-card is-highlighted">
          <div className="kpi-label is-teal">TOTAL PENGAJUAN AKTIF</div>
          <div className="kpi-value">{summary.active} berkas</div>
          <div className="kpi-foot only-tablet-desktop-block">Tahap 1 s.d. 10 &amp; pantauan FSG</div>
        </article>
        <article className="kpi-card">
          <div className="kpi-label">PROSES ASESMEN</div>
          <div className="kpi-value">{summary.assessment} berkas</div>
          <div className="kpi-foot only-tablet-desktop-block">Tahap 5-7: Asesmen &amp; Risiko DBG</div>
        </article>
        <article className="kpi-card">
          <div className="kpi-label">
            <span className="only-tablet-desktop-inline">PROSES MELENGKAPI BERKAS PENCAIRAN</span>
            <span className="only-mobile-inline">MELENGKAPI BERKAS</span>
          </div>
          <div className="kpi-value">{summary.disbursementDocs} berkas</div>
          <div className="kpi-foot only-tablet-desktop-block">Tahap 8-10: Direksi &amp; Review T10</div>
        </article>
        <article className="kpi-card">
          <div className="kpi-label">PROSES PENCAIRAN</div>
          <div className="kpi-value is-teal">{summary.disbursement} berkas</div>
          <div className="kpi-foot only-tablet-desktop-block">Diajukan FSG (HANDED_OFF) &amp; Proses Cair</div>
        </article>
      </section>

      {/* Filter & Export Toolbar */}
      <section className="filter-toolbar" aria-label="Filter Daftar Pengajuan">
        <div className="filter-pills">
          <button
            type="button"
            className={`filter-chip is-my-tasks ${
              myTasksOnly ? 'is-selected-teal' : 'is-solid-teal'
            }`}
            onClick={() => {
              setMyTasksOnly((prev) => !prev);
              setCurrentPage(1);
            }}
          >
            Tugas &amp; Disposisi Saya ({activeTaskCount})
          </button>

          <button
            type="button"
            className="export-btn only-mobile-inline-flex"
            onClick={handleExportExcel}
          >
            <Download size={14} />
            <span>Excel</span>
          </button>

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

          <div className="select-wrap">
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
            Termasuk Ditolak (4)
          </button>
        </div>

        <div className="filter-right only-tablet-desktop-flex">
          <span className="filter-count">
            <span className="only-desktop-inline">
              1-{paginatedSubmissions.length} dari 42
            </span>
            <span className="only-tablet-inline">
              Menampilkan 1-{Math.min(4, paginatedSubmissions.length)} dari 42 pengajuan aktif
            </span>
          </span>
          <button type="button" className="export-btn" onClick={handleExportExcel}>
            <Download size={14} />
            <span>Export Excel (.xlsx)</span>
          </button>
        </div>
      </section>

      {isExporting ? (
        <LoadingStateCard title="Sedang menyiapkan paket export HCD..." progress={62} />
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
                  <th>SURAT / NO. PENYALURAN</th>
                  <th>PEMOHON &amp; PROGRAM BANTUAN</th>
                  <th>UNIT &amp; PENGAJUAN</th>
                  <th>TAHAP (1-10)</th>
                  <th>PIC SAAT INI</th>
                  <th>STATUS SLA</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {paginatedSubmissions.map((item) => {
                  const isPreNumbered = item.stage <= 2 && item.originLetterNo;
                  return (
                    <tr key={item.id} className={item.slaStatus === 'overdue' ? 'is-row-alert' : ''}>
                      <td>
                        <span className={`id-pill ${item.completed ? 'is-done' : ''}`}>
                          {isPreNumbered ? item.originLetterNo : item.id}
                        </span>
                        <div className="cell-sub">
                          {isPreNumbered ? 'No. Penyaluran: Belum terbit' : `Masuk: ${item.entryDate}`}
                        </div>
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
                        <div className={`stage-cell-title is-${item.slaStatus}`}>
                          {item.stageTitle}
                        </div>
                        {renderProgressSegments(item)}
                      </td>
                      <td>
                        <div className="cell-title">{item.picCurrentName || item.picName}</div>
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
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="table-footer">
          <span className="table-footer-info">
            Halaman {safePage} dari 5 (Menampilkan 10 baris per halaman)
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
          paginatedSubmissions.slice(0, 4).map((item) => {
            const isPreNumbered = item.stage <= 2 && item.originLetterNo;
            const isFsgProcessing = item.fsgStatus === 'PROCESSING' || item.completed;
            return (
              <article
                key={item.id}
                className={`submission-card ${
                  item.slaStatus === 'overdue' ? 'is-card-overdue' : ''
                }`}
              >
                <div className="sub-card-top">
                  <div className="sub-card-meta">
                    <span className="sub-card-id">
                      {isPreNumbered ? item.originLetterNo : item.id}
                    </span>
                    <span>|</span>
                    <span>{item.unitCode}</span>
                  </div>
                  <span className={`sla-pill is-${item.slaStatus}`}>{item.slaBadge}</span>
                </div>

                <h3 className="sub-card-title">{item.applicant}</h3>
                {isPreNumbered ? (
                  <p className="sub-card-program">
                    {item.originLetterNo} &nbsp;|&nbsp; No. Penyaluran: Belum terbit
                  </p>
                ) : (
                  <p className="sub-card-program">
                    {item.program} ({item.amount})
                  </p>
                )}

                {isFsgProcessing ? (
                  <p className="sub-card-stage" style={{ color: '#15803d', fontWeight: 700 }}>
                    Status Keuangan FSG: Proses Pencairan ({item.fsgStatus || 'PROCESSING'})
                  </p>
                ) : (
                  <p className={`sub-card-stage is-${item.slaStatus}`}>
                    {item.stageTitle} (PIC: {item.picCurrentName || item.picName})
                  </p>
                )}

                <div className="sub-card-progress only-mobile-block">
                  {renderProgressSegments(item)}
                </div>

                <button
                  type="button"
                  className={`sub-card-btn ${item.slaStatus === 'overdue' ? 'is-primary' : ''}`}
                  onClick={() => openDetail(item)}
                >
                  Buka Detail &amp; Riwayat
                </button>
              </article>
            );
          })
        )}
      </section>

      {/* Footer */}
      <footer className="dash-footer">
        <div>Portal Penyaluran HCD &nbsp;|&nbsp; BSI Maslahat</div>
        <div className="only-tablet-inline">© 2026 BSI Maslahat</div>
      </footer>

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
            <div className="modal-form-grid">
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
                  triggerToast('Laporan WBS tercatat secara rahasia.');
                }}
              >
                Kirim Laporan
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {toastMessage ? (
        <div className="dash-toast" role="status">
          {toastMessage}
        </div>
      ) : null}
    </main>
  );
}
