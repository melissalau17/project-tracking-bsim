import { useEffect, useMemo, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { Download } from "lucide-react";
import { useHcd } from "../context/HcdContext";
import { useAccess } from "../context/AccessContext";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingStateCard,
} from "../components/UiStateCards";
import Modal from "../components/Modal";
import ConfirmDialog from "../components/ConfirmDialog";
import Button from "../components/Button";
import Form from "../components/Form";
import FormField from "../components/FormField";
import PlaceholderSelect from "../components/PlaceholderSelect";
import InlineAlert from "../components/InlineAlert";
import PageHeader from "../components/PageHeader";
import KpiCard from "../components/KpiCard";
import FilterBarCard from "../components/FilterBarCard";
import DenseDataTable, {
  Pagination,
  TableCell,
} from "../components/DenseDataTable";
import StatusPill from "../components/StatusPill";
import StageProgress10Bar from "../components/StageProgress10Bar";
import {
  STAGES,
  financeStatusLabel,
  unitOptionLabel,
} from "../lib/hcd";

const ITEMS_PER_PAGE = 10;

function localYearStart() {
  return `${new Date().getFullYear()}-01-01`;
}

const EXPORT_DEFAULTS = {
  format: "xls",
  unitId: "",
  stage: STAGES[0].code,
  slaStatus: "ON_TRACK",
  from: localYearStart(),
};

const FORMAT_LABEL = {
  csv: "CSV",
  xls: "Excel (.xls)",
  pdf: "PDF",
};

const SLA_EXPORT_LABEL = {
  ON_TRACK: "On track",
  WARNING: "Warning",
  OVERDUE: "Overdue",
};

function staffError(err, fallback) {
  const message = String(err?.message || err || "").trim();
  if (!message || /\/api\/|https?:\/\//i.test(message)) return fallback;
  return message;
}

function slaTone(status) {
  if (status === "overdue" || status === "rejected") return "overdue";
  if (status === "warning") return "warning";
  if (status === "done") return "done";
  return "neutral";
}

function stageSla(item) {
  if (item.isCompleted || item.slaStatus === "done") return "done";
  if (item.slaStatus === "overdue" || item.isRejected) return "overdue";
  if (item.slaStatus === "warning") return "warning";
  return "ok";
}

function stageTitleClass(item) {
  if (item.slaStatus === "overdue" || item.isRejected) return "is-overdue";
  if (item.slaStatus === "warning") return "is-warning";
  if (item.slaStatus === "done" || item.isCompleted) return "is-done";
  return "is-normal";
}

function stageHeading(item) {
  if (item.financeStatus === "PROCESSING" || item.financeStatus === "HANDED_OFF") {
    return `Status Keuangan FSG: ${financeStatusLabel(item.financeStatus)}`;
  }
  if (item.isRejected) return item.stageTitle;
  return `Tahap ${item.stage} dari 10: ${item.stageMeta?.name || item.stageTitle}`;
}

function picCaption(item) {
  const role = item.stageMeta?.roleLabel || "PIC";
  return `${role} (Tahap ${item.stage})`;
}

function isUrgentRow(item) {
  return item.slaStatus === "overdue" && !item.isRejected && !item.isCompleted;
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { canExportReports: canExport } = useAccess();
  const { submissions, summary, units, exportReport, loading, error, refresh } =
    useHcd();
  const outletCtx = useOutletContext() || {};
  const globalSearch = outletCtx.globalSearch || "";
  const setGlobalSearch = outletCtx.setGlobalSearch;

  const [myTasksOnly, setMyTasksOnly] = useState(false);
  const [unitFilter, setUnitFilter] = useState("ALL");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [includeRejected, setIncludeRejected] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const [isExporting, setIsExporting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportForm, setExportForm] = useState(EXPORT_DEFAULTS);
  const [exportErrors, setExportErrors] = useState([]);
  const [exportError, setExportError] = useState(null);
  const [pendingConfirm, setPendingConfirm] = useState(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const exportDirty =
    exportForm.format !== EXPORT_DEFAULTS.format ||
    exportForm.unitId !== EXPORT_DEFAULTS.unitId ||
    exportForm.stage !== EXPORT_DEFAULTS.stage ||
    exportForm.slaStatus !== EXPORT_DEFAULTS.slaStatus ||
    exportForm.from !== EXPORT_DEFAULTS.from;

  const filterActive =
    Boolean(globalSearch.trim()) ||
    myTasksOnly ||
    unitFilter !== "ALL" ||
    stageFilter !== "ALL" ||
    onlyOverdue ||
    includeRejected;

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

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = window.setTimeout(() => setToastMessage(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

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

  function openExport() {
    setExportError(null);
    setExportErrors([]);
    setExportForm(EXPORT_DEFAULTS);
    setExportOpen(true);
  }

  function closeExport() {
    if (isExporting) return;
    if (exportDirty) {
      setLeaveOpen(true);
      return;
    }
    setExportOpen(false);
    setExportError(null);
    setExportErrors([]);
  }

  function fieldError(id) {
    return exportErrors.find((item) => item.id === id)?.message;
  }

  function requestExport() {
    const nextErrors = [];
    if (!exportForm.unitId) {
      nextErrors.push({
        id: "dash-export-unit",
        message: "Pilih unit sebelum mengunduh laporan.",
      });
    }
    if (!exportForm.from) {
      nextErrors.push({
        id: "dash-export-from",
        message: "Isi tanggal mulai sebelum mengunduh laporan.",
      });
    }
    if (nextErrors.length) {
      setExportErrors(nextErrors);
      return;
    }
    const unit = units.find((item) => item.id === exportForm.unitId);
    const stage = STAGES.find((item) => item.code === exportForm.stage);
    setExportErrors([]);
    setExportError(null);
    setPendingConfirm({
      title: `Unduh laporan ${FORMAT_LABEL[exportForm.format] || exportForm.format}?`,
      impact: `${unitOptionLabel(unit) || "Unit terpilih"}, Tahap ${stage?.order || "—"}: ${stage?.name || exportForm.stage}, SLA ${SLA_EXPORT_LABEL[exportForm.slaStatus] || exportForm.slaStatus}, mulai ${exportForm.from}. File diunduh ke perangkat ini.`,
      confirmLabel: "Unduh laporan",
      tone: "primary",
      run: handleConfirmExport,
    });
  }

  async function handleConfirmExport() {
    if (!exportForm.unitId) return;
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
      setPendingConfirm(null);
      setExportOpen(false);
      setExportForm(EXPORT_DEFAULTS);
      setToastMessage(`File ${filename} berhasil diunduh.`);
    } catch (err) {
      setPendingConfirm(null);
      setExportError(
        staffError(
          err,
          "Laporan gagal diunduh. Filter tetap tersimpan. Coba lagi dari dialog export.",
        ),
      );
    } finally {
      setIsExporting(false);
    }
  }

  function handleToggleOverdue() {
    setOnlyOverdue((prev) => !prev);
    setCurrentPage(1);
  }

  function renderProgress(item) {
    return (
      <StageProgress10Bar
        currentStage={item.isCompleted ? 10 : item.stage}
        sla={stageSla(item)}
      />
    );
  }

  function emptyState() {
    const noData = submissions.length === 0;
    return (
      <EmptyStateCard
        title={
          noData
            ? "Belum ada pengajuan HCD"
            : "Tidak ada pengajuan yang cocok"
        }
        description={
          noData
            ? "Surat akan muncul di sini setelah dicatat pada Input Surat Masuk."
            : "Filter yang dipilih belum menemukan berkas. Reset filter untuk melihat semua daftar."
        }
        recovery={
          noData
            ? "Muat ulang jika surat baru saja dicatat."
            : "Ubah kata kunci atau reset filter untuk menampilkan daftar lengkap."
        }
        actionLabel={noData ? "Muat ulang" : "Reset filter"}
        onReset={noData ? refresh : filterActive ? resetAllFilters : undefined}
      />
    );
  }

  function paginationSummary() {
    return `Halaman ${safePage} dari ${totalPages} (Menampilkan ${ITEMS_PER_PAGE} baris per halaman)`;
  }

  function paginationControl() {
    if (filteredSubmissions.length === 0) return null;
    return (
      <Pagination
        page={safePage}
        pageCount={totalPages}
        onPageChange={setCurrentPage}
      />
    );
  }

  const rangeStart =
    filteredSubmissions.length === 0
      ? 0
      : (safePage - 1) * ITEMS_PER_PAGE + 1;
  const rangeEnd = Math.min(
    safePage * ITEMS_PER_PAGE,
    filteredSubmissions.length,
  );
  const countLabel =
    filteredSubmissions.length === 0
      ? "Tidak ada pengajuan"
      : `${rangeStart}-${rangeEnd} dari ${filteredSubmissions.length}`;

  const tableColumns = [
    {
      key: "id",
      header: "Surat / No. Penyaluran",
      render: (item) => {
        const isPreNumbered = item.stage <= 2 && !item.registrationNo;
        return (
          <TableCell
            primary={
              <StatusPill tone="mint" className="ui-tabular dash-id-pill">
                {isPreNumbered
                  ? item.applicantLetterNo || "Draft"
                  : item.displayNo}
              </StatusPill>
            }
            caption={
              isPreNumbered
                ? "No. Penyaluran: Belum terbit"
                : `Masuk: ${item.entryDate}`
            }
          />
        );
      },
    },
    {
      key: "applicant",
      header: "Pemohon & Program Bantuan",
      render: (item) => (
        <TableCell
          primary={
            <span className="dash-ellipsis" title={item.applicantName}>
              {item.applicantName}
            </span>
          }
          caption={
            <span className="dash-ellipsis" title={item.subject}>
              {item.subject}
            </span>
          }
        />
      ),
    },
    {
      key: "unit",
      header: "Unit & Pengajuan",
      render: (item) => (
        <TableCell
          primary={
            <StatusPill tone="neutral">
              {item.unitCode || "—"} | {item.unitLabel}
            </StatusPill>
          }
          caption={<span className="ui-tabular">{item.amount}</span>}
        />
      ),
    },
    {
      key: "stage",
      header: "Tahap (1-10)",
      render: (item) => (
        <TableCell
          primary={
            <span className={`dash-stage-title ${stageTitleClass(item)}`}>
              {stageHeading(item)}
            </span>
          }
          caption={renderProgress(item)}
        />
      ),
    },
    {
      key: "pic",
      header: "PIC Saat Ini",
      render: (item) => (
        <TableCell
          primary={
            <span className="dash-ellipsis" title={item.picName || "Belum ada PIC"}>
              {item.picName || "Belum ada PIC"}
            </span>
          }
          caption={picCaption(item)}
        />
      ),
    },
    {
      key: "sla",
      header: "Status SLA",
      render: (item) => (
        <TableCell
          primary={<StatusPill tone={slaTone(item.slaStatus)}>{item.slaBadge}</StatusPill>}
          caption={item.slaDetail}
        />
      ),
    },
    {
      key: "action",
      header: "Aksi",
      render: (item) => (
        <Button
          variant={isUrgentRow(item) ? "primary" : "secondary"}
          className={`dash-row-action${isUrgentRow(item) ? " dash-action-urgent" : ""}`}
          onClick={() => openDetail(item)}
        >
          {isUrgentRow(item) ? "Buka Detail" : "Detail"}
        </Button>
      ),
    },
  ];

  return (
    <main className="dashboard-page">
      <PageHeader
        title="Dashboard Penyaluran HCD"
        actions={
          <KpiCard
            className={`dash-sla-callout ${summary.overdue > 0 ? "is-overdue" : ""}`}
            variant="sla"
            eyebrow="Perlu Tindak Lanjut"
            value={
              summary.overdue > 0
                ? `${summary.overdue} berkas lewat SLA`
                : "Tidak ada SLA terlampaui"
            }
            action={
              <button
                type="button"
                className={`sla-filter-btn ${onlyOverdue ? "is-active" : ""}`}
                aria-pressed={onlyOverdue}
                onClick={handleToggleOverdue}
              >
                {onlyOverdue ? "Tampilkan semua" : "Filter SLA Overdue"}
              </button>
            }
          />
        }
      />

      <section className="kpi-grid kpi-grid-desktop dash-kpi-grid" aria-label="Ringkasan KPI">
        <KpiCard
          variant="highlight"
          eyebrow="Total Pengajuan Aktif"
          value={`${summary.active} berkas`}
          caption="Tahap 1 s.d. 10 & pantauan FSG"
        />
        <KpiCard
          eyebrow="Proses Asesmen"
          value={`${summary.assessment} berkas`}
          caption="Tahap 5-7: Asesmen & Risiko DBG"
        />
        <KpiCard
          eyebrow="Proses Melengkapi Berkas Pencairan"
          value={`${summary.disbursementDocs} berkas`}
          caption="Tahap 8-10: Direksi & Review T10"
        />
        <KpiCard
          eyebrow="Proses Pencairan"
          value={`${summary.disbursement} berkas`}
          caption="Diajukan FSG (HANDED_OFF) & Proses Cair"
        />
      </section>

      <FilterBarCard
        countLabel={countLabel}
        exportAction={
          canExport ? (
            <button
              type="button"
              className="export-btn only-tablet-desktop-inline-flex"
              onClick={openExport}
            >
              <Download size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>Export Excel (.xlsx)</span>
            </button>
          ) : null
        }
      >
        <button
          type="button"
          className={`ui-filter-tab${myTasksOnly ? " is-active" : ""}`}
          aria-pressed={myTasksOnly}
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
            onClick={openExport}
          >
            <Download size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Excel</span>
          </button>
        ) : null}

        <select
          className="ui-filter-select"
          value={unitFilter}
          aria-label="Unit"
          onChange={(e) => {
            setUnitFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="ALL">Unit: Semua</option>
          <option value="CAG">Unit: CAG</option>
          <option value="CRG">Unit: CRG</option>
        </select>

        <select
          className="ui-filter-select"
          value={stageFilter}
          aria-label="Tahap"
          onChange={(e) => {
            setStageFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="ALL">Tahap: 1-10</option>
          <option value="1-4">Tahap: 1-4</option>
          <option value="5-6">Tahap: 5-6</option>
          <option value="7-8">Tahap: 7-8</option>
          <option value="9-10">Tahap: 9-10</option>
        </select>

        <button
          type="button"
          className={`ui-filter-tab is-overdue${onlyOverdue ? " is-active" : ""}`}
          aria-pressed={onlyOverdue}
          onClick={handleToggleOverdue}
        >
          SLA Overdue ({summary.overdue})
        </button>

        <button
          type="button"
          className={`ui-filter-tab${includeRejected ? " is-active" : ""}`}
          aria-pressed={includeRejected}
          onClick={() => {
            setIncludeRejected((prev) => !prev);
            setCurrentPage(1);
          }}
        >
          Termasuk Ditolak ({summary.rejected})
        </button>
      </FilterBarCard>

      {loading ? (
        <LoadingStateCard
          title="Memuat daftar pengajuan HCD…"
          description="Mengambil data pengajuan terbaru dari server."
          progress={50}
        />
      ) : error ? (
        <ErrorStateCard
          title="Daftar pengajuan gagal dimuat"
          description={staffError(error, "Daftar pengajuan belum bisa dimuat.")}
          recovery="Periksa koneksi, lalu muat ulang daftar pengajuan."
          actionLabel="Coba lagi"
          onRetry={refresh}
        />
      ) : (
        <>
          <section
            className="only-desktop-block"
            aria-label="Tabel Pengajuan HCD"
          >
            {paginatedSubmissions.length === 0 ? (
              <div className="table-empty-pad">{emptyState()}</div>
            ) : (
              <DenseDataTable
                columns={tableColumns}
                rows={paginatedSubmissions}
                getRowId={(item) => item.id}
                summary={paginationSummary()}
                pagination={paginationControl()}
              />
            )}
          </section>

          <section
            className="cards-list-responsive"
            aria-label="Daftar Kartu Pengajuan HCD"
          >
            {paginatedSubmissions.length === 0 ? (
              <div className="cards-empty">{emptyState()}</div>
            ) : (
              paginatedSubmissions.map((item) => {
                const isPreNumbered = item.stage <= 2 && !item.registrationNo;
                const isFsgProcessing =
                  item.financeStatus === "PROCESSING" || item.isCompleted;
                return (
                  <article key={item.id} className="submission-card">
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
                      <StatusPill tone={slaTone(item.slaStatus)}>
                        {item.slaBadge}
                      </StatusPill>
                    </div>

                    <h3 className="sub-card-title">{item.applicantName}</h3>
                    {isPreNumbered ? (
                      <p className="sub-card-program">
                        {item.applicantLetterNo || "Draft"} · No. penyaluran belum terbit
                      </p>
                    ) : (
                      <p className="sub-card-program">
                        {item.subject} ({item.amount})
                      </p>
                    )}

                    {isFsgProcessing ? (
                      <p className="sub-card-stage">
                        Status keuangan FSG: {financeStatusLabel(item.financeStatus)}
                      </p>
                    ) : (
                      <p className="sub-card-stage">
                        {item.stageTitle} (PIC: {item.picName || "belum ditunjuk"})
                      </p>
                    )}

                    <div className="sub-card-progress only-mobile-block">
                      {renderProgress(item)}
                    </div>

                    <button
                      type="button"
                      className="sub-card-btn"
                      onClick={() => openDetail(item)}
                    >
                      Buka detail
                    </button>
                  </article>
                );
              })
            )}
          </section>

          {filteredSubmissions.length > 0 ? (
            <div className="table-footer dash-pager only-mobile-tablet-flex">
              <span className="table-footer-info">{paginationSummary()}</span>
              {paginationControl()}
            </div>
          ) : null}
        </>
      )}

      <footer className="dash-footer">
        <div>Portal penyaluran HCD | BSI Maslahat</div>
        <div className="only-tablet-inline">© 2026 BSI Maslahat</div>
      </footer>

      {exportOpen && !pendingConfirm && !leaveOpen ? (
        <Modal
          title="Export laporan pengajuan"
          eyebrow="Laporan"
          tone="primary"
          subtitle="Pilih unit, tahap, status SLA, dan tanggal mulai. Laporan diunduh setelah konfirmasi."
          closeOnBackdrop={false}
          onClose={closeExport}
        >
          <Form
            errors={exportErrors}
            summaryTitle="Periksa isian export berikut"
            submitting={isExporting}
            onSubmit={requestExport}
          >
            {exportError ? (
              <InlineAlert
                tone="error"
                title="Laporan belum terunduh"
                recovery="Periksa filter atau koneksi, lalu coba lagi. Tidak ada berkas yang berubah."
              >
                {exportError}
              </InlineAlert>
            ) : null}
            {!canExport ? (
              <InlineAlert
                tone="warning"
                title="Export tidak tersedia"
                recovery="Minta admin memberi izin export laporan jika Anda memang perlu mengunduh."
              >
                Peran Anda tidak memiliki izin export laporan.
              </InlineAlert>
            ) : null}
            <p className="dash-required-legend">Kolom bertanda * wajib diisi.</p>
            <div className="modal-grid-2">
              <FormField id="dash-export-format" label="Format" required>
                <select
                  className="ui-select"
                  value={exportForm.format}
                  onChange={(e) =>
                    setExportForm((p) => ({ ...p, format: e.target.value }))
                  }
                >
                  <option value="csv">CSV</option>
                  <option value="xls">Excel (.xls)</option>
                  <option value="pdf">PDF</option>
                </select>
              </FormField>
              <FormField
                id="dash-export-unit"
                label="Unit"
                required
                helper="Unit tidak dipilih otomatis."
                error={fieldError("dash-export-unit")}
              >
                <PlaceholderSelect
                  value={exportForm.unitId}
                  placeholder="Pilih unit"
                  options={units.map((unit) => ({
                    value: unit.id,
                    label: unitOptionLabel(unit),
                  }))}
                  onChange={(unitId) => {
                    setExportForm((p) => ({ ...p, unitId }));
                    if (exportErrors.length) {
                      setExportErrors((prev) =>
                        prev.filter((item) => item.id !== "dash-export-unit"),
                      );
                    }
                  }}
                />
              </FormField>
            </div>

            <FormField id="dash-export-stage" label="Tahap" required>
              <select
                className="ui-select"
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
            </FormField>

            <div className="modal-grid-2">
              <FormField id="dash-export-sla" label="Status SLA" required>
                <select
                  className="ui-select"
                  value={exportForm.slaStatus}
                  onChange={(e) =>
                    setExportForm((p) => ({ ...p, slaStatus: e.target.value }))
                  }
                >
                  <option value="ON_TRACK">On track</option>
                  <option value="WARNING">Warning</option>
                  <option value="OVERDUE">Overdue</option>
                </select>
              </FormField>
              <FormField
                id="dash-export-from"
                label="Tanggal mulai"
                required
                helper="Laporan dimulai dari tanggal ini."
                error={fieldError("dash-export-from")}
              >
                <input
                  className="ui-input"
                  type="date"
                  value={exportForm.from}
                  onChange={(e) =>
                    setExportForm((p) => ({ ...p, from: e.target.value }))
                  }
                />
              </FormField>
            </div>

            <InlineAlert
              tone="info"
              title="Dampak unduhan"
              recovery="Konfirmasi berikutnya menyebut format, unit, tahap, SLA, dan tanggal."
            >
              File laporan diunduh ke perangkat ini. Status berkas tidak berubah.
            </InlineAlert>

            <div className="modal-actions">
              <Button
                variant="secondary"
                onClick={closeExport}
                disabled={isExporting}
              >
                Batal (Esc)
              </Button>
              <Button
                variant="primary"
                type="submit"
                loading={isExporting}
                pendingLabel="Menyiapkan"
                disabled={!canExport}
              >
                Lanjut konfirmasi
              </Button>
            </div>
          </Form>
        </Modal>
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title}
        impact={pendingConfirm?.impact}
        confirmLabel={pendingConfirm?.confirmLabel}
        tone={pendingConfirm?.tone}
        busy={isExporting}
        onCancel={() => {
          if (!isExporting) setPendingConfirm(null);
        }}
        onConfirm={() => pendingConfirm?.run?.()}
      />

      <ConfirmDialog
        open={leaveOpen}
        title="Tinggalkan isian yang belum disimpan?"
        impact="Pilihan filter export di dialog ini akan hilang jika Anda menutupnya sekarang."
        confirmLabel="Tinggalkan isian"
        cancelLabel="Tetap di dialog"
        tone="destructive"
        onCancel={() => setLeaveOpen(false)}
        onConfirm={() => {
          setExportOpen(false);
          setExportForm(EXPORT_DEFAULTS);
          setExportError(null);
          setExportErrors([]);
          setLeaveOpen(false);
        }}
      />

      {toastMessage ? (
        <div className="ui-toast" role="status">
          {toastMessage}
        </div>
      ) : null}
    </main>
  );
}
