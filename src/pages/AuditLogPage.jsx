import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Download } from "lucide-react";
import { useHcd } from "../context/HcdContext";
import { toSubmissionSlug } from "../lib/hcd";
import Button from "../components/Button";
import ConfirmDialog from "../components/ConfirmDialog";
import InlineAlert from "../components/InlineAlert";
import PageHeader from "../components/PageHeader";
import KpiCard from "../components/KpiCard";
import FilterBarCard from "../components/FilterBarCard";
import DenseDataTable, { TableCell } from "../components/DenseDataTable";
import StatusPill from "../components/StatusPill";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingStateCard,
} from "../components/UiStateCards";
import "../styles/audit-log.css";

const PAGE_SIZE = 6;

const CATEGORY_FILTERS = [
  { id: "ALL", label: "Semua" },
  { id: "STAGE", label: "Ubah Tahap" },
  { id: "EXPORT", label: "Update FSG" },
  { id: "ACCOUNT", label: "Akses Rekening" },
  { id: "EDIT_DBG", label: "Edit Surat DBG" },
];

function staffError(err, fallback) {
  const message = String(err?.message || err || "").trim();
  if (!message || /\/api\/|https?:\/\//i.test(message)) return fallback;
  return message;
}

function resultTone(result) {
  if (result === "Ditolak") return "red";
  if (result === "Gagal") return "amber";
  if (result === "Sukses") return "teal";
  return "neutral";
}

function moduleTone(log) {
  if (log.tone === "red") return "red";
  if (log.tone === "amber") return "amber";
  if (log.tone === "mint") return "mint";
  return "teal";
}

function categoryLabel(id) {
  return CATEGORY_FILTERS.find((item) => item.id === id)?.label || "Semua";
}

export default function AuditLogPage() {
  const navigate = useNavigate();
  const { auditLogs, loading, error, refresh } = useHcd();

  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const [confirmExport, setConfirmExport] = useState(false);
  const [exportError, setExportError] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  const counts = useMemo(() => {
    const next = {
      ALL: auditLogs.length,
      STAGE: 0,
      EXPORT: 0,
      ACCOUNT: 0,
      EDIT_DBG: 0,
      REJECT_WBS: 0,
    };
    for (const log of auditLogs) {
      if (next[log.category] != null) next[log.category] += 1;
    }
    return next;
  }, [auditLogs]);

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

  function requestExport() {
    if (isExporting || filteredLogs.length === 0) return;
    setExportError(null);
    setConfirmExport(true);
  }

  function handleExportCsv() {
    setIsExporting(true);
    setExportError(null);
    window.setTimeout(() => {
      try {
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
          `"${String(l.detail || "").replace(/"/g, '""')}"`,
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
        setConfirmExport(false);
        showToast("File audit-log-bsim-hcd.csv berhasil diekspor.");
      } catch (err) {
        setConfirmExport(false);
        setExportError(
          staffError(err, "File CSV audit log belum dapat dibuat."),
        );
      } finally {
        setIsExporting(false);
      }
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
          className="audit-inline-link ui-tabular ui-mono"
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
          : "Buka dashboard untuk melihat antrean tahap yang sedang berjalan."
      }
      actionLabel={filtersActive ? "Reset filter" : "Ke dashboard"}
      onReset={filtersActive ? resetFilters : () => navigate("/dashboard")}
    />
  );

  const rangeStart =
    filteredLogs.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filteredLogs.length);
  const resultSummary = `Menampilkan ${rangeStart} sampai ${rangeEnd} dari ${filteredLogs.length} entri. Server menyimpan 200 baris terbaru.`;

  const exportImpact = [
    `Berkas CSV akan diunduh untuk ${filteredLogs.length} entri`,
    `kategori ${categoryLabel(categoryFilter)}`,
    query.trim() ? `pencarian "${query.trim()}"` : null,
  ]
    .filter(Boolean)
    .join(", ")
    .concat(".");

  const tableColumns = [
    {
      key: "time",
      header: "Waktu (WIB)",
      render: (log) => (
        <span className="audit-time-cell ui-tabular">{log.timeDesktop}</span>
      ),
    },
    {
      key: "actor",
      header: "Pelaku & Peran",
      render: (log) => (
        <div className="audit-actor-cell">
          <span className="audit-avatar" aria-hidden="true">
            {log.initials}
          </span>
          <TableCell primary={log.actor} caption={log.module} />
        </div>
      ),
    },
    {
      key: "module",
      header: "Modul",
      render: (log) => <StatusPill tone={moduleTone(log)}>{log.module}</StatusPill>,
    },
    {
      key: "detail",
      header: "Rincian Aktivitas & Nomor Surat",
      render: (log) => (
        <div className="audit-detail-cell">
          {renderDetailText(log.detail, log.submissionId)}
        </div>
      ),
    },
    {
      key: "result",
      header: "Hasil & IP Address",
      render: (log) => (
        <TableCell
          primary={<StatusPill tone={resultTone(log.result)}>{log.result}</StatusPill>}
          caption={<span className="ui-tabular ui-mono">{log.ip}</span>}
        />
      ),
    },
  ];

  function renderPagination() {
    const pages = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
      (pageNo) =>
        Math.abs(pageNo - safePage) <= 1 || pageNo === 1 || pageNo === totalPages,
    );
    return (
      <nav className="ui-pagination" aria-label="Navigasi halaman audit">
        <button
          type="button"
          className="ui-page-btn"
          disabled={safePage <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          Sebelumnya
        </button>
        {pages.map((pageNo) => (
          <button
            key={pageNo}
            type="button"
            className={`ui-page-btn${safePage === pageNo ? " is-active" : ""}`}
            aria-current={safePage === pageNo ? "page" : undefined}
            aria-label={`Halaman ${pageNo}`}
            onClick={() => setPage(pageNo)}
          >
            {pageNo}
          </button>
        ))}
        <button
          type="button"
          className="ui-page-btn"
          disabled={safePage >= totalPages}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
        >
          Berikutnya
        </button>
      </nav>
    );
  }

  return (
    <main className="audit-page">
      <PageHeader
        backTo="/dashboard"
        title="Audit Log Aktivitas"
        subtitle="Server menyimpan 200 entri terbaru. Entri tidak dapat diubah atau dihapus."
        accessLabel="Log aktivitas staf"
        actions={
          <Button
            variant="secondary"
            className="audit-export-btn"
            onClick={requestExport}
            disabled={loading || Boolean(error) || filteredLogs.length === 0}
            loading={isExporting}
            pendingLabel="Menyiapkan CSV"
          >
            <Download size={16} strokeWidth={1.5} aria-hidden="true" />
            Export Audit Log (.csv)
          </Button>
        }
      />
      <p className="audit-live-count" role="status" aria-atomic="true">
        {filteredLogs.length} entri cocok dari {counts.ALL} aktivitas tercatat.
      </p>

      {exportError ? (
        <InlineAlert
          tone="error"
          title="CSV audit log belum terunduh"
          recovery="Filter yang dipilih tetap ada. Coba unduh lagi."
          actionLabel="Tutup pesan"
          onAction={() => setExportError(null)}
        >
          {exportError}
        </InlineAlert>
      ) : null}

      <section className="audit-kpi-grid" aria-label="Ringkasan audit log">
        <KpiCard
          variant="highlight"
          eyebrow="Aktivitas Hari Ini"
          value={`${counts.ALL} Catatan Log`}
          caption="Tidak dapat diubah atau dihapus (read-only)"
        />
        <KpiCard
          eyebrow="Ubah Tahap & Penolakan"
          value={`${counts.STAGE} Aksi Berkas`}
          caption={`${counts.REJECT_WBS} penolakan berkas & ${counts.EDIT_DBG} koreksi`}
        />
        <KpiCard
          eyebrow="Akses Rekening Penuh"
          value={`${counts.ACCOUNT} Pembukaan Data`}
          caption="Setiap pembukaan rekening penuh tercatat"
        />
      </section>

      <FilterBarCard
        searchValue={query}
        onSearchChange={(value) => {
          setQuery(value);
          setPage(1);
        }}
        searchPlaceholder="Cari nomor surat HCD/2026/..., nama staf, atau jenis aksi..."
        searchLabel="Cari nomor surat, nama staf, atau jenis aksi"
        tabs={CATEGORY_FILTERS.map((item) => ({
          id: item.id,
          label: item.id === "ALL" ? `Semua (${counts.ALL})` : item.label,
          tone: item.id === "EDIT_DBG" ? "overdue" : undefined,
        }))}
        activeTab={categoryFilter}
        onTabChange={(id) => {
          setCategoryFilter(id);
          setPage(1);
        }}
      />

      {loading ? (
        <LoadingStateCard
          title="Memuat audit log"
          description="Mengambil 200 entri terbaru dari server HCD."
          progress={44}
        />
      ) : error ? (
        <ErrorStateCard
          title="Audit log gagal dimuat"
          description={staffError(
            error,
            "Catatan aktivitas belum dapat diambil dari server.",
          )}
          recovery="Periksa koneksi, lalu muat ulang audit log."
          actionLabel="Coba lagi"
          onRetry={() => refresh()}
        />
      ) : (
        <>
          <section
            className="audit-table-card only-desktop-block"
            aria-label="Tabel log aktivitas"
          >
            {visibleLogs.length === 0 ? (
              <div className="audit-empty-wrap">{emptyCard}</div>
            ) : (
              <DenseDataTable
                columns={tableColumns}
                rows={visibleLogs}
                getRowId={(log) => log.id}
                getRowClassName={(log) =>
                  log.result === "Ditolak" ? "is-rejected" : undefined
                }
                summary={`${resultSummary} Halaman ${safePage} dari ${totalPages}`}
                pagination={renderPagination()}
              />
            )}
          </section>

          <section
            className="audit-cards-list only-mobile-tablet-flex"
            aria-label="Daftar kartu audit"
          >
            {visibleLogs.length === 0
              ? emptyCard
              : visibleLogs.map((log) => (
                  <article
                    key={log.id}
                    className={`audit-card-item is-${log.tone}`}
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
                      <span className="audit-mob-actor">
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

                    <div className="audit-card-status">
                      <StatusPill tone={moduleTone(log)}>{log.module}</StatusPill>
                      <StatusPill tone={resultTone(log.result)}>{log.result}</StatusPill>
                    </div>
                  </article>
                ))}

            <div className="audit-table-footer">
              <span>{resultSummary}</span>
              {renderPagination()}
            </div>
          </section>
        </>
      )}

      <ConfirmDialog
        open={confirmExport}
        title="Unduh CSV audit log?"
        impact={exportImpact}
        confirmLabel="Unduh CSV"
        tone="primary"
        busy={isExporting}
        onCancel={() => {
          if (!isExporting) setConfirmExport(false);
        }}
        onConfirm={handleExportCsv}
      />

      {toastMsg ? (
        <div className="ui-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </main>
  );
}
