import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Download, Search } from "lucide-react";
import { useHcd } from "../context/HcdContext";
import { toSubmissionSlug } from "../lib/hcd";
import { EmptyStateCard, LoadingStateCard } from "../components/UiStateCards";
import "../styles/audit-log.css";

const PAGE_SIZE = 6;

export default function AuditLogPage() {
  const navigate = useNavigate();
  const { auditLogs } = useHcd();

  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const [toastMsg, setToastMsg] = useState(null);

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  const totalCount = auditLogs.length;
  const stageCount = auditLogs.filter((l) => l.category === "STAGE").length;
  const accountCount = auditLogs.filter((l) => l.category === "ACCOUNT").length;
  const rejectCount = auditLogs.filter(
    (l) => l.category === "REJECT_WBS",
  ).length;
  const editCount = auditLogs.filter((l) => l.category === "EDIT_DBG").length;
  const authCount = auditLogs.filter((l) => l.category === "AUTH").length;

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (categoryFilter !== "ALL" && log.category !== categoryFilter)
        return false;
      if (q) {
        const hay =
          `${log.actor} ${log.module} ${log.detail} ${log.submissionId || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [auditLogs, categoryFilter, query]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleLogs = filteredLogs.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  function resetFilters() {
    setQuery("");
    setCategoryFilter("ALL");
    setPage(1);
  }

  function handleExportCsv() {
    setIsExporting(true);
    setTimeout(() => {
      const headers = [
        "Waktu (WIB)",
        "Pelaku & Peran",
        "Modul",
        "Rincian Aktivitas",
        "Hasil",
        "IP Address",
      ];
      const rows = filteredLogs.map((l) => [
        `"${l.timeDesktop}"`,
        `"${l.actor}"`,
        `"${l.module}"`,
        `"${l.detail.replace(/"/g, '""')}"`,
        l.result,
        l.ip,
      ]);
      const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join(
        "\n",
      );
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "audit-log-bsim-hcd.csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setIsExporting(false);
      showToast("File audit-log-bsim-hcd.csv berhasil diekspor.");
    }, 700);
  }

  function renderDetailText(text, submissionId) {
    if (!submissionId || !text.includes(submissionId)) return text;
    const [before, after] = text.split(submissionId);
    return (
      <>
        {before}
        <button
          type="button"
          className="audit-inline-link"
          onClick={() =>
            navigate(`/pengajuan/${toSubmissionSlug(submissionId)}`)
          }
        >
          {submissionId}
        </button>
        {after}
      </>
    );
  }

  return (
    <main className="audit-page">
      {/* Desktop & Tablet Back Pill */}
      <div className="audit-top-back only-tablet-desktop-block">
        <Link to="/dashboard" className="audit-back-pill">
          <ArrowLeft size={16}  strokeWidth={1.5}/>
          <span>Kembali ke Dashboard</span>
        </Link>
      </div>

      {/* Header Row */}
      <header className="audit-header">
        <div>
          <h1 className="audit-title">
            <span className="only-desktop-inline">Audit Log Aktivitas</span>
            <span className="only-mobile-tablet-inline">
              Log Aktivitas Sistem (Audit Trail)
            </span>
          </h1>
        </div>

        <button
          type="button"
          className="audit-export-btn only-tablet-desktop-inline-flex"
          onClick={handleExportCsv}
        >
          <Download size={16}  strokeWidth={1.5}/>
          <span className="only-desktop-inline">Export Audit Log (.csv)</span>
          <span className="only-tablet-inline">Export (.csv)</span>
        </button>
      </header>

      {/* Desktop 3 KPI Cards */}
      <section
        className="audit-kpi-desktop only-desktop-grid"
        aria-label="Ringkasan Audit Trail"
      >
        <article className="audit-kpi-card">
          <div className="audit-kpi-label">AKTIVITAS TERCATAT</div>
          <div className="audit-kpi-val">{totalCount} Catatan Log</div>
          <div className="audit-kpi-foot">
            Server menyimpan 200 entri terbaru, tidak dapat diubah atau dihapus
          </div>
        </article>
        <article className="audit-kpi-card">
          <div className="audit-kpi-label">UBAH TAHAP &amp; PENOLAKAN</div>
          <div className="audit-kpi-val is-teal">{stageCount} Aksi Berkas</div>
          <div className="audit-kpi-foot">
            Termasuk {rejectCount} penolakan dan {editCount} koreksi data
          </div>
        </article>
        <article className="audit-kpi-card">
          <div className="audit-kpi-label">AKSES REKENING PENUH</div>
          <div className="audit-kpi-val is-teal">
            {accountCount} Pembukaan Data
          </div>
          <div className="audit-kpi-foot">
            Setiap pembukaan rekening penuh tercatat untuk audit
          </div>
        </article>
      </section>

      {/* Filter & Search Toolbar */}
      <section className="audit-toolbar" aria-label="Filter Audit Log">
        <div className="audit-search-wrap">
          <Search size={16} className="audit-search-icon"  strokeWidth={1.5}/>
          <input
            type="search"
            className="audit-search-input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nomor surat HCD/2026/..., nama staf, atau jenis aksi..."
            aria-label="Cari aktivitas audit log"
          />
        </div>

        {/* Desktop Filter Pills */}
        <div className="audit-pills only-desktop-flex">
          <button
            type="button"
            className={`audit-pill ${categoryFilter === "ALL" ? "is-active" : ""}`}
            onClick={() => {
              setCategoryFilter("ALL");
              setPage(1);
            }}
          >
            Semua ({totalCount})
          </button>
          <button
            type="button"
            className={`audit-pill ${categoryFilter === "STAGE" ? "is-active" : ""}`}
            onClick={() => {
              setCategoryFilter("STAGE");
              setPage(1);
            }}
          >
            Ubah Tahap ({stageCount})
          </button>
          <button
            type="button"
            className={`audit-pill ${categoryFilter === "EXPORT" ? "is-active" : ""}`}
            onClick={() => {
              setCategoryFilter("EXPORT");
              setPage(1);
            }}
          >
            Update FSG
          </button>
          <button
            type="button"
            className={`audit-pill ${categoryFilter === "ACCOUNT" ? "is-active" : ""}`}
            onClick={() => {
              setCategoryFilter("ACCOUNT");
              setPage(1);
            }}
          >
            Akses Rekening ({accountCount})
          </button>
          <button
            type="button"
            className={`audit-pill is-red-pill ${
              categoryFilter === "EDIT_DBG" ? "is-active-red" : ""
            }`}
            onClick={() => {
              setCategoryFilter("EDIT_DBG");
              setPage(1);
            }}
          >
            Edit Surat DBG ({editCount})
          </button>
        </div>

        {/* Tablet Filter Pills */}
        <div className="audit-pills only-tablet-flex">
          <button
            type="button"
            className={`audit-pill ${categoryFilter === "ALL" ? "is-active" : ""}`}
            onClick={() => setCategoryFilter("ALL")}
          >
            Semua ({totalCount})
          </button>
          <button
            type="button"
            className={`audit-pill ${categoryFilter === "STAGE" ? "is-active" : ""}`}
            onClick={() => setCategoryFilter("STAGE")}
          >
            Ubah Tahap ({stageCount})
          </button>
          <button
            type="button"
            className={`audit-pill is-mint-pill ${
              categoryFilter === "ACCOUNT" ? "is-active" : ""
            }`}
            onClick={() => setCategoryFilter("ACCOUNT")}
          >
            Akses Rekening ({accountCount})
          </button>
          <button
            type="button"
            className={`audit-pill is-red-pill ${
              categoryFilter === "EDIT_DBG" ? "is-active-red" : ""
            }`}
            onClick={() => setCategoryFilter("EDIT_DBG")}
          >
            Edit DBG ({editCount})
          </button>
        </div>

        {/* Mobile Filter Pills */}
        <div className="audit-pills only-mobile-flex">
          <button
            type="button"
            className={`audit-pill ${categoryFilter === "ALL" ? "is-active" : ""}`}
            onClick={() => setCategoryFilter("ALL")}
          >
            Semua ({totalCount})
          </button>
          <button
            type="button"
            className={`audit-pill is-mint-pill ${
              categoryFilter === "ACCOUNT" ? "is-active" : ""
            }`}
            onClick={() => setCategoryFilter("ACCOUNT")}
          >
            Rekening ({accountCount})
          </button>
          <button
            type="button"
            className={`audit-pill is-red-pill ${
              categoryFilter === "EDIT_DBG" ? "is-active-red" : ""
            }`}
            onClick={() => setCategoryFilter("EDIT_DBG")}
          >
            Edit DBG ({editCount})
          </button>
        </div>
      </section>

      {isExporting ? (
        <LoadingStateCard
          title="Sedang menyiapkan file Audit Log (.csv)..."
          progress={70}
        />
      ) : null}

      {/* Desktop 5-Column Audit Table */}
      <section
        className="audit-table-card only-desktop-block"
        aria-label="Tabel Log Aktivitas"
      >
        {visibleLogs.length === 0 ? (
          <div style={{ padding: "16px" }}>
            <EmptyStateCard onReset={resetFilters} />
          </div>
        ) : (
          <div className="audit-table-scroll">
            <table className="audit-table">
              <thead>
                <tr>
                  <th>WAKTU (WIB)</th>
                  <th>PELAKU &amp; PERAN</th>
                  <th>MODUL</th>
                  <th>RINCIAN AKTIVITAS &amp; NOMOR SURAT</th>
                  <th>HASIL</th>
                </tr>
              </thead>
              <tbody>
                {visibleLogs.map((log) => (
                  <tr
                    key={log.id}
                    className={log.tone === "red" ? "is-row-red" : ""}
                  >
                    <td
                      className={`audit-time-cell ${log.tone === "red" ? "is-red" : ""}`}
                    >
                      {log.timeDesktop}
                    </td>
                    <td>
                      <div className="audit-actor-cell">
                        <span className="audit-avatar" aria-hidden="true">
                          {log.initials}
                        </span>
                        <span className="audit-actor-name">{log.actor}</span>
                      </div>
                    </td>
                    <td>
                      <span className={`audit-mod-pill is-${log.tone}`}>
                        {log.module}
                      </span>
                    </td>
                    <td className="audit-detail-cell">
                      {renderDetailText(log.detail, log.submissionId)}
                    </td>
                    <td
                      className={`audit-result-cell ${log.tone === "red" ? "is-red" : ""}`}
                    >
                      {log.result}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="audit-table-footer">
          <span>
            Menampilkan{" "}
            {filteredLogs.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}{" "}
            s.d. {Math.min(safePage * PAGE_SIZE, filteredLogs.length)} dari{" "}
            {filteredLogs.length} entri (server menyimpan 200 baris terbaru)
          </span>
          <div className="audit-pagination">
            <span>
              Halaman {safePage} dari {totalPages} &nbsp;|&nbsp;
            </span>
            <button
              type="button"
              className="audit-page-link"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              &lt; Sebelumnya
            </button>
            {Array.from({ length: totalPages }, (_, index) => index + 1)
              .filter(
                (pageNo) =>
                  Math.abs(pageNo - safePage) <= 1 ||
                  pageNo === 1 ||
                  pageNo === totalPages,
              )
              .map((pageNo) => (
                <button
                  key={pageNo}
                  type="button"
                  className={`audit-page-num ${safePage === pageNo ? "is-active" : ""}`}
                  onClick={() => setPage(pageNo)}
                >
                  {pageNo}
                </button>
              ))}
            <button
              type="button"
              className="audit-page-link"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Berikutnya &gt;
            </button>
          </div>
        </div>
      </section>

      {/* Tablet & Mobile Stacked Audit Cards */}
      <section
        className="audit-cards-list only-mobile-tablet-flex"
        aria-label="Daftar Kartu Audit"
      >
        {visibleLogs.length === 0 ? (
          <EmptyStateCard onReset={resetFilters} />
        ) : (
          visibleLogs.map((log) => (
            <article
              key={log.id}
              className={`audit-card-item is-${log.tone} ${
                log.hideOnTabletMobile ? "is-hidden-compact" : ""
              } ${log.hideOnMobile ? "is-hidden-mobile" : ""}`}
            >
              {/* Tablet Header */}
              <div className="audit-card-head only-tablet-flex">
                <div className="audit-actor-cell">
                  <span className="audit-avatar" aria-hidden="true">
                    {log.initials}
                  </span>
                  <span className="audit-card-title">
                    {log.actorTablet} &nbsp;|&nbsp; {log.moduleTablet}
                  </span>
                </div>
                <span className="audit-card-time">{log.timeTablet}</span>
              </div>

              {/* Mobile Header */}
              <div className="audit-card-mob-head only-mobile-block">
                <span className={`audit-mob-actor is-${log.tone}`}>
                  {log.tone === "mint" || log.tone === "sky"
                    ? log.actorShort
                    : `${log.timeMobile}  |  ${log.actorShort}`}
                </span>
              </div>

              <p className="audit-card-body">
                <span className="only-tablet-inline">
                  {renderDetailText(log.detail, log.submissionId)}
                </span>
                <span className="only-mobile-inline">
                  {renderDetailText(log.detailMobile, log.submissionId)}
                </span>
              </p>
            </article>
          ))
        )}

        {/* Mobile Bottom Export Button */}
        <button
          type="button"
          className="audit-export-btn audit-export-mobile only-mobile-inline-flex"
          onClick={handleExportCsv}
        >
          <Download size={16}  strokeWidth={1.5}/>
          <span>Export Audit Log (.csv)</span>
        </button>
      </section>

      {/* Desktop Footer */}
      <footer className="dash-footer only-desktop-flex">
        <div>
          Portal Penyaluran Data HCD &nbsp;|&nbsp; BSI Maslahat &nbsp;|&nbsp;
          Audit trail server
        </div>
        <Link to="/portal-publik" className="dash-footer-link">
          Buka Lacak Status Pemohon (Publik)
        </Link>
      </footer>

      {toastMsg ? (
        <div className="dash-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </main>
  );
}
