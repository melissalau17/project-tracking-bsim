import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { ChevronDown, Download, X } from "lucide-react";
import { useHcd } from "../context/HcdContext";
import { useAccess } from "../context/AccessContext";
import { EmptyStateCard, LoadingStateCard } from "../components/UiStateCards";
import Modal from "../components/Modal";
import {
  STAGES,
  financeStatusLabel,
  formatRupiah,
  unitOptionLabel,
} from "../lib/hcd";

const ITEMS_PER_PAGE = 10;

export default function DashboardPage() {
  const navigate = useNavigate();
  const { canExportReports: canExport } = useAccess();
  const { submissions, summary, units, exportReport, loading, error, refresh } =
    useHcd();
  const outletCtx = useOutletContext() || {};
  const globalSearch = outletCtx.globalSearch || "";
  const setGlobalSearch = outletCtx.setGlobalSearch;

  const [trackerQuery, setTrackerQuery] = useState("");
  const [trackedId, setTrackedId] = useState(null);

  const [myTasksOnly, setMyTasksOnly] = useState(false);
  const [unitFilter, setUnitFilter] = useState("ALL");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [includeRejected, setIncludeRejected] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const [isExporting, setIsExporting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportForm, setExportForm] = useState({
    format: "xls",
    unitId: "",
    stage: STAGES[0].code,
    slaStatus: "ON_TRACK",
    from: new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10),
  });
  const [exportError, setExportError] = useState(null);
  const [wbsModalOpen, setWbsModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  useEffect(() => {
    if (!trackedId && submissions.length) {
      setTrackedId(submissions[0].displayNo);
      setTrackerQuery(submissions[0].displayNo);
    }
  }, [submissions, trackedId]);

  useEffect(() => {
    if (!exportForm.unitId && units.length) {
      setExportForm((prev) => ({ ...prev, unitId: units[0].id }));
    }
  }, [units, exportForm.unitId]);

  const trackedItem = useMemo(() => {
    if (!submissions.length) return null;
    return (
      submissions.find((item) => item.displayNo === trackedId) ||
      submissions.find(
        (item) =>
          item.displayNo.toLowerCase() === String(trackedId).toLowerCase(),
      ) ||
      submissions[0]
    );
  }, [submissions, trackedId]);

  const activeTaskCount = useMemo(
    () =>
      submissions.filter(
        (s) => !s.isRejected && !s.isCompleted && s.recordStatus === "ACTIVE",
      ).length,
    [submissions],
  );

  const filteredSubmissions = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();

    return submissions.filter((item) => {
      if (!includeRejected && item.isRejected) return false;
      if (onlyOverdue && item.slaStatus !== "overdue") return false;
      if (myTasksOnly && (item.isRejected || item.isCompleted)) return false;
      if (unitFilter !== "ALL" && item.unitCode !== unitFilter) return false;

      if (stageFilter === "1-4" && item.stage > 4) return false;
      if (stageFilter === "5-6" && (item.stage < 5 || item.stage > 6))
        return false;
      if (stageFilter === "7-8" && (item.stage < 7 || item.stage > 8))
        return false;
      if (stageFilter === "9-10" && item.stage < 9) return false;

      if (q) {
        const hay =
          `${item.displayNo} ${item.applicantLetterNo || ""} ${item.applicantName} ${
            item.subject
          } ${item.picName || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [
    submissions,
    globalSearch,
    includeRejected,
    onlyOverdue,
    myTasksOnly,
    unitFilter,
    stageFilter,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredSubmissions.length / ITEMS_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const paginatedSubmissions = filteredSubmissions.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE,
  );

  function triggerToast(msg) {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  function resetAllFilters() {
    setMyTasksOnly(false);
    setUnitFilter("ALL");
    setStageFilter("ALL");
    setOnlyOverdue(false);
    setIncludeRejected(false);
    setCurrentPage(1);
    if (setGlobalSearch) setGlobalSearch("");
  }

  function openDetail(item) {
    navigate(`/pengajuan/${item.slug}`);
  }

  async function handleExport() {
    if (!exportForm.unitId) {
      setExportError("Pilih unit terlebih dahulu.");
      return;
    }
    setIsExporting(true);
    setExportError(null);
    try {
      const { blob, filename } = await exportReport({
        format: exportForm.format,
        unitId: exportForm.unitId,
        stage: exportForm.stage,
        slaStatus: exportForm.slaStatus,
        from: exportForm.from,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setExportOpen(false);
      triggerToast(`File ${filename} berhasil diunduh.`);
    } catch (err) {
      setExportError(err?.message || "Gagal mengekspor laporan.");
    } finally {
      setIsExporting(false);
    }
  }

  function handleTrackSubmit(e) {
    e.preventDefault();
    const cleaned = trackerQuery.trim().toLowerCase();
    const match = submissions.find(
      (item) =>
        item.displayNo.toLowerCase().includes(cleaned) ||
        item.applicantName.toLowerCase().includes(cleaned),
    );
    if (match) {
      setTrackedId(match.displayNo);
      setTrackerQuery(match.displayNo);
      triggerToast(
        `Menampilkan tracker untuk ${match.displayNo} (${match.applicantName}).`,
      );
    } else {
      triggerToast(
        `Nomor pengajuan "${trackerQuery}" tidak ditemukan pada daftar Anda.`,
      );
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
          let cls = "is-empty";
          if (item.isCompleted || num < item.stage) {
            cls = "is-teal";
          } else if (num === item.stage) {
            if (item.slaStatus === "overdue" || item.isRejected) cls = "is-red";
            else if (item.slaStatus === "warning") cls = "is-amber";
            else cls = "is-teal";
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
            <div className="sla-alert-eyebrow only-tablet-desktop-block">
              Perlu Tindak Lanjut
            </div>
            <div className="sla-alert-title">
              {summary.overdue > 0
                ? `${summary.overdue} berkas lewat SLA`
                : "Tidak ada SLA terlampaui"}
            </div>
          </div>
          <button
            type="button"
            className={`sla-filter-btn ${onlyOverdue ? "is-active" : ""}`}
            onClick={handleToggleOverdue}
          >
            {onlyOverdue ? "Tampilkan Semua" : "Filter SLA Overdue"}
          </button>
        </div>
      </div>

      {/* KPI Row — Desktop (4 col) & Tablet/Mobile (2x2) */}
      <section className="kpi-grid kpi-grid-desktop" aria-label="Ringkasan KPI">
        <article className="kpi-card is-highlighted">
          <div className="kpi-label is-teal">TOTAL PENGAJUAN AKTIF</div>
          <div className="kpi-value">{summary.active} berkas</div>
          <div className="kpi-foot only-tablet-desktop-block">
            Tahap 1 s.d. 10 &amp; pantauan FSG
          </div>
        </article>
        <article className="kpi-card">
          <div className="kpi-label">PROSES ASESMEN</div>
          <div className="kpi-value">{summary.assessment} berkas</div>
          <div className="kpi-foot only-tablet-desktop-block">
            Tahap 5-7: Asesmen &amp; Risiko DBG
          </div>
        </article>
        <article className="kpi-card">
          <div className="kpi-label">
            <span className="only-tablet-desktop-inline">
              PROSES MELENGKAPI BERKAS PENCAIRAN
            </span>
            <span className="only-mobile-inline">MELENGKAPI BERKAS</span>
          </div>
          <div className="kpi-value">{summary.disbursementDocs} berkas</div>
          <div className="kpi-foot only-tablet-desktop-block">
            Tahap 8-10: Direksi &amp; Review T10
          </div>
        </article>
        <article className="kpi-card">
          <div className="kpi-label">PROSES PENCAIRAN</div>
          <div className="kpi-value is-teal">{summary.disbursement} berkas</div>
          <div className="kpi-foot only-tablet-desktop-block">
            Diajukan ke FSG &amp; Proses Cair
          </div>
        </article>
      </section>

      {/* Filter & Export Toolbar */}
      <section className="filter-toolbar" aria-label="Filter Daftar Pengajuan">
        <div className="filter-pills">
          <button
            type="button"
            className={`filter-chip is-my-tasks ${
              myTasksOnly ? "is-selected-teal" : "is-solid-teal"
            }`}
            onClick={() => {
              setMyTasksOnly((prev) => !prev);
              setCurrentPage(1);
            }}
          >
            Tugas &amp; Disposisi Saya ({activeTaskCount})
          </button>

          {canExport ? (
            <button
              type="button"
              className="export-btn only-mobile-inline-flex"
              onClick={() => setExportOpen(true)}
            >
              <Download size={16}  strokeWidth={1.5}/>
              <span>Excel</span>
            </button>
          ) : null}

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
            <ChevronDown size={16} className="select-chevron"  strokeWidth={1.5}/>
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
            <ChevronDown size={16} className="select-chevron"  strokeWidth={1.5}/>
          </div>

          <button
            type="button"
            className={`filter-chip is-overdue ${onlyOverdue ? "is-selected" : ""}`}
            onClick={handleToggleOverdue}
          >
            SLA Overdue ({summary.overdue})
          </button>

          <button
            type="button"
            className={`filter-chip ${includeRejected ? "is-selected" : ""}`}
            onClick={() => {
              setIncludeRejected((prev) => !prev);
              setCurrentPage(1);
            }}
          >
            Termasuk Ditolak ({summary.rejected})
          </button>
        </div>

        <div className="filter-right only-tablet-desktop-flex">
          <span className="filter-count">
            <span className="only-desktop-inline">
              {filteredSubmissions.length === 0
                ? "Tidak ada pengajuan"
                : `${(safePage - 1) * ITEMS_PER_PAGE + 1}-${Math.min(
                    safePage * ITEMS_PER_PAGE,
                    filteredSubmissions.length,
                  )} dari ${filteredSubmissions.length}`}
            </span>
            <span className="only-tablet-inline">
              Menampilkan {paginatedSubmissions.length} dari{" "}
              {filteredSubmissions.length} pengajuan
            </span>
          </span>
          {canExport ? (
            <button
              type="button"
              className="export-btn"
              onClick={() => setExportOpen(true)}
            >
              <Download size={16}  strokeWidth={1.5}/>
              <span>Export Excel (.xlsx)</span>
            </button>
          ) : null}
        </div>
      </section>

      {loading ? (
        <LoadingStateCard
          title="Memuat daftar pengajuan HCD…"
          description="Mengambil data pengajuan terbaru dari server."
          progress={50}
        />
      ) : null}

      {error ? (
        <div
          className="ui-state-card is-error"
          role="alert"
          style={{ marginBottom: 12 }}
        >
          <h3 className="ui-state-title is-red">
            Daftar pengajuan gagal dimuat
          </h3>
          <p className="ui-state-desc">{error}</p>
          <button
            type="button"
            className="ui-state-btn is-red"
            onClick={refresh}
          >
            Coba Lagi
          </button>
        </div>
      ) : null}

      {/* Desktop Data Table */}
      <section
        className="table-card only-desktop-block"
        aria-label="Tabel Pengajuan HCD"
      >
        {paginatedSubmissions.length === 0 ? (
          <div style={{ padding: "16px" }}>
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
                  const isPreNumbered = item.stage <= 2 && !item.registrationNo;
                  return (
                    <tr
                      key={item.id}
                      className={
                        item.slaStatus === "overdue" ? "is-row-alert" : ""
                      }
                    >
                      <td>
                        <span
                          className={`id-pill ${item.isCompleted ? "is-done" : ""}`}
                        >
                          {isPreNumbered
                            ? item.applicantLetterNo || "Draft"
                            : item.displayNo}
                        </span>
                        <div className="cell-sub">
                          {isPreNumbered
                            ? "No. Penyaluran: Belum terbit"
                            : `Masuk: ${item.entryDate}`}
                        </div>
                      </td>
                      <td>
                        <div className="cell-title">{item.applicantName}</div>
                        <div className="cell-sub">{item.subject}</div>
                      </td>
                      <td>
                        <span
                          className={`unit-badge is-${(item.unitCode || "cag").toLowerCase()}`}
                        >
                          {item.unitCode || "—"} | {item.unitLabel}
                        </span>
                        <div className="cell-amount">{item.amount}</div>
                      </td>
                      <td>
                        <div
                          className={`stage-cell-title is-${item.slaStatus}`}
                        >
                          {item.stageTitle}
                        </div>
                        {renderProgressSegments(item)}
                      </td>
                      <td>
                        <div className="cell-title">
                          {item.picName || "Belum ada PIC"}
                        </div>
                        <div className="cell-sub">{`Tahap ${item.stage} · ${item.stageMeta.roleLabel}`}</div>
                      </td>
                      <td>
                        <span className={`sla-pill is-${item.slaStatus}`}>
                          {item.slaBadge}
                        </span>
                        <div className="cell-sub">{item.slaDetail}</div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`table-action-btn ${
                            item.slaStatus === "overdue" ? "is-primary" : ""
                          }`}
                          onClick={() => openDetail(item)}
                        >
                          {item.slaStatus === "overdue"
                            ? "Buka Detail"
                            : "Detail"}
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
            Halaman {safePage} dari {totalPages} (Menampilkan {ITEMS_PER_PAGE}{" "}
            baris per halaman)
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
                  className={`page-num-btn ${safePage === p ? "is-active" : ""}`}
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
      <section
        className="cards-list-responsive"
        aria-label="Daftar Kartu Pengajuan HCD"
      >
        {paginatedSubmissions.length === 0 ? (
          <div style={{ gridColumn: "1 / -1" }}>
            <EmptyStateCard onReset={resetAllFilters} />
          </div>
        ) : (
          paginatedSubmissions.slice(0, 4).map((item) => {
            const isPreNumbered = item.stage <= 2 && !item.registrationNo;
            const isFsgProcessing =
              item.financeStatus === "PROCESSING" || item.isCompleted;
            return (
              <article
                key={item.id}
                className={`submission-card ${
                  item.slaStatus === "overdue" ? "is-card-overdue" : ""
                }`}
              >
                <div className="sub-card-top">
                  <div className="sub-card-meta">
                    <span className="sub-card-id">
                      {isPreNumbered
                        ? item.applicantLetterNo || "Draft"
                        : item.displayNo}
                    </span>
                    <span>|</span>
                    <span>{item.unitCode || "—"}</span>
                  </div>
                  <span className={`sla-pill is-${item.slaStatus}`}>
                    {item.slaBadge}
                  </span>
                </div>

                <h3 className="sub-card-title">{item.applicantName}</h3>
                {isPreNumbered ? (
                  <p className="sub-card-program">
                    {item.applicantLetterNo || "Draft"} &nbsp;|&nbsp; No.
                    Penyaluran: Belum terbit
                  </p>
                ) : (
                  <p className="sub-card-program">
                    {item.subject} ({item.amount})
                  </p>
                )}

                {isFsgProcessing ? (
                  <p
                    className="sub-card-stage"
                    style={{ color: "#0f766e", fontWeight: 500 }}
                  >
                    Status Keuangan FSG:{" "}
                    {financeStatusLabel(item.financeStatus)}
                  </p>
                ) : (
                  <p className={`sub-card-stage is-${item.slaStatus}`}>
                    {item.stageTitle} (PIC: {item.picName || "belum ditunjuk"})
                  </p>
                )}

                <div className="sub-card-progress only-mobile-block">
                  {renderProgressSegments(item)}
                </div>

                <button
                  type="button"
                  className={`sub-card-btn ${item.slaStatus === "overdue" ? "is-primary" : ""}`}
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

      {exportOpen ? (
        <Modal
          title="Export Laporan Pengajuan"
          eyebrow="Laporan"
          subtitle="Semua kolom filter wajib diisi karena laporan diekspor langsung oleh server."
          onClose={() => (isExporting ? null : setExportOpen(false))}
          footer={
            <>
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={() => setExportOpen(false)}
                disabled={isExporting}
              >
                Batal
              </button>
              <button
                type="button"
                className="modal-btn-primary"
                onClick={handleExport}
                disabled={isExporting || !canExport}
              >
                {isExporting ? "Menyiapkan…" : "Unduh Laporan"}
              </button>
            </>
          }
        >
          <div className="modal-grid-2">
            <label className="modal-field">
              <span>Format</span>
              <select
                value={exportForm.format}
                onChange={(e) =>
                  setExportForm((p) => ({ ...p, format: e.target.value }))
                }
              >
                <option value="csv">CSV</option>
                <option value="xls">Excel (.xls)</option>
                <option value="pdf">PDF</option>
              </select>
            </label>
            <label className="modal-field">
              <span>Unit</span>
              <select
                value={exportForm.unitId}
                onChange={(e) =>
                  setExportForm((p) => ({ ...p, unitId: e.target.value }))
                }
              >
                {units.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unitOptionLabel(unit)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="modal-field">
            <span>Tahap</span>
            <select
              value={exportForm.stage}
              onChange={(e) =>
                setExportForm((p) => ({ ...p, stage: e.target.value }))
              }
            >
              {STAGES.map((stage) => (
                <option key={stage.code} value={stage.code}>
                  Tahap {stage.order}: {stage.name}
                </option>
              ))}
            </select>
          </label>

          <div className="modal-grid-2">
            <label className="modal-field">
              <span>Status SLA</span>
              <select
                value={exportForm.slaStatus}
                onChange={(e) =>
                  setExportForm((p) => ({ ...p, slaStatus: e.target.value }))
                }
              >
                <option value="ON_TRACK">ON_TRACK</option>
                <option value="WARNING">WARNING</option>
                <option value="OVERDUE">OVERDUE</option>
              </select>
            </label>
            <label className="modal-field">
              <span>Tanggal mulai</span>
              <input
                type="date"
                value={exportForm.from}
                onChange={(e) =>
                  setExportForm((p) => ({ ...p, from: e.target.value }))
                }
              />
            </label>
          </div>

          {exportError ? (
            <div className="modal-alert is-danger">
              <span>{exportError}</span>
            </div>
          ) : null}

          {!canExport ? (
            <div className="modal-alert is-warning">
              <span>
                Peran Anda tidak memiliki izin <code>canExport</code> pada
                sumber daya REPORTS.
              </span>
            </div>
          ) : null}
        </Modal>
      ) : null}

      {wbsModalOpen ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wbs-title"
        >
          <div className="modal-card">
            <div className="modal-head">
              <h2 id="wbs-title">Saluran Pelaporan Pelanggaran (WBS)</h2>
              <button
                type="button"
                className="popover-close"
                onClick={() => setWbsModalOpen(false)}
                aria-label="Tutup WBS"
              >
                <X size={16}  strokeWidth={1.5}/>
              </button>
            </div>
            <div className="modal-form-grid">
              <label className="modal-field">
                <span>Uraian Kejadian</span>
                <textarea
                  rows={3}
                  placeholder="Jelaskan kronologi singkat..."
                />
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
                  triggerToast("Laporan WBS tercatat secara rahasia.");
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
