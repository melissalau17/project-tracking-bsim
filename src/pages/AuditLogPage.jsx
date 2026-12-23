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
  const filtersActive = Boolean(query.trim()) || categoryFilter !== "ALL";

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

  const emptyCard = (
    <EmptyStateCard
      title={filtersActive ? "Tidak ada entri yang cocok" : "Belum ada entri audit"}
      description={
        filtersActive
          ? "Filter yang dipilih belum menemukan catatan aktivitas."
          : "Aktivitas staf akan tercatat di sini setelah ada aksi di portal."
      }
      recovery={
        filtersActive
          ? "Ubah kata kunci atau reset filter untuk menampilkan daftar lengkap."
          : null
      }
      actionLabel="Reset filter"
      onReset={filtersActive ? resetFilters : undefined}
    />
  );

  return (
    <main className="audit-page">
      <div className="audit-top-back only-tablet-desktop-block">
        <Link to="/dashboard" className="audit-back-pill">
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>Kembali ke dashboard</span>
        </Link>
        <span className="audit-access">Log aktivitas staf</span>
      </div>

      <header className="audit-header">
        <div className="audit-title-block">
          <h1 className="audit-title">Audit log aktivitas</h1>
          <p className="audit-subtitle">
            Server menyimpan 200 entri terbaru. Entri tidak dapat diubah atau
            dihapus.
          </p>
          <p className="audit-access only-mobile-block">Log aktivitas staf</p>
        </div>

        <button
          type="button"
          className="audit-export-btn"
          onClick={handleExportCsv}
        >
          <Download size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>Unduh CSV</span>
        </button>
      </header>

      <section
        className="audit-kpi-desktop"
        aria-label="Ringkasan audit log"
      >
        <article className="audit-kpi-card">
          <div className="audit-kpi-label">Aktivitas tercatat</div>
          <div className="audit-kpi-val is-teal">{totalCount}</div>
          <div className="audit-kpi-foot">200 entri terbaru dari server</div>
        </article>
        <article className="audit-kpi-card">
          <div className="audit-kpi-label">Ubah tahap dan penolakan</div>
          <div className="audit-kpi-val">{stageCount}</div>
          <div className="audit-kpi-foot">
            {rejectCount} penolakan, {editCount} koreksi data
          </div>
        </article>
        <article className="audit-kpi-card">
          <div className="audit-kpi-label">Akses rekening penuh</div>
          <div className="audit-kpi-val">{accountCount}</div>
          <div className="audit-kpi-foot">
            Setiap pembukaan rekening penuh tercatat
          </div>
        </article>
      </section>

      <section className="audit-toolbar" aria-label="Filter audit log">
        <div className="audit-search-wrap">
          <Search size={16} className="audit-search-icon" strokeWidth={1.5} />
          <input
            type="search"
            className="audit-search-input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nomor surat, nama staf, atau jenis aksi"
            aria-label="Cari aktivitas audit log"
          />
        </div>

        <div className="audit-pills">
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
            Ubah tahap ({stageCount})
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
            Akses rekening ({accountCount})
          </button>
          <button
            type="button"
            className={`audit-pill is-danger ${
              categoryFilter === "EDIT_DBG" ? "is-active" : ""
            }`}
            onClick={() => {
              setCategoryFilter("EDIT_DBG");
              setPage(1);
            }}
          >
            Edit surat DBG ({editCount})
          </button>
          {filtersActive ? (
            <button type="button" className="audit-pill" onClick={resetFilters}>
              Reset filter
            </button>
          ) : null}
        </div>
      </section>

      {isExporting ? (
        <LoadingStateCard
          title="Menyiapkan file CSV audit log"
          progress={70}
        />
      ) : null}

      <section
        className="audit-table-card only-desktop-block"
        aria-label="Tabel log aktivitas"
      >
        {visibleLogs.length === 0 ? (
          <div className="audit-empty-wrap">{emptyCard}</div>
        ) : (
          <div className="audit-table-scroll">
            <table className="audit-table">
              <thead>
                <tr>
                  <th>Waktu WIB</th>
                  <th>Pelaku</th>
                  <th>Modul</th>
                  <th>Rincian aktivitas</th>
                  <th>Hasil</th>
                </tr>
              </thead>
              <tbody>
                {visibleLogs.map((log) => (
                  <tr key={log.id}>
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
                      <span className={`audit-mod-text is-${log.tone}`}>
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
            sampai {Math.min(safePage * PAGE_SIZE, filteredLogs.length)} dari{" "}
            {filteredLogs.length} entri. Server menyimpan 200 baris terbaru.
          </span>
          <div className="audit-pagination">
            <span>
              Halaman {safePage} dari {totalPages}
            </span>
            <button
              type="button"
              className="audit-page-link"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Sebelumnya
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
              Berikutnya
            </button>
          </div>
        </div>
      </section>

      <section
        className="audit-cards-list only-mobile-tablet-flex"
        aria-label="Daftar kartu audit"
      >
        {visibleLogs.length === 0 ? (
          emptyCard
        ) : (
          visibleLogs.map((log) => (
            <article
              key={log.id}
              className={`audit-card-item is-${log.tone} ${
                log.hideOnTabletMobile ? "is-hidden-compact" : ""
              } ${log.hideOnMobile ? "is-hidden-mobile" : ""}`}
            >
              <div className="audit-card-head only-tablet-flex">
                <div className="audit-actor-cell">
                  <span className="audit-avatar" aria-hidden="true">
                    {log.initials}
                  </span>
                  <span className="audit-card-title">
                    {log.actorTablet}, {log.moduleTablet}
                  </span>
                </div>
                <span className="audit-card-time">{log.timeTablet}</span>
              </div>

              <div className="audit-card-mob-head only-mobile-block">
                <span className={`audit-mob-actor is-${log.tone}`}>
                  {log.timeMobile}, {log.actorShort}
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

        <div className="audit-table-footer">
          <span>
            Menampilkan{" "}
            {filteredLogs.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}{" "}
            sampai {Math.min(safePage * PAGE_SIZE, filteredLogs.length)} dari{" "}
            {filteredLogs.length} entri.
          </span>
          <div className="audit-pagination">
            <button
              type="button"
              className="audit-page-link"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Sebelumnya
            </button>
            <span>
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              className="audit-page-link"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Berikutnya
            </button>
          </div>
        </div>
      </section>

      <footer className="dash-footer only-desktop-flex">
        <div>Portal penyaluran HCD, BSI Maslahat, audit trail server</div>
        <Link to="/portal-publik" className="dash-footer-link">
          Buka lacak status pemohon
        </Link>
      </footer>

      {toastMsg ? (
        <div className="ui-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </main>
  );
}
