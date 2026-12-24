import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import { useAccess } from "../context/AccessContext";
import { useHcd } from "../context/HcdContext";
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
import {
  STAGE_BY_ORDER,
  financeStatusLabel,
  formatDate,
  unitOptionLabel,
} from "../lib/hcd";
import "../styles/ops-pages.css";
import "../styles/laporan.css";

function daysBetween(startValue, endValue = new Date()) {
  if (!startValue) return null;
  const start = new Date(startValue);
  if (Number.isNaN(start.getTime())) return null;
  return Math.max(
    0,
    Math.round((new Date(endValue).getTime() - start.getTime()) / 86400000),
  );
}

function average(values) {
  const list = values.filter((value) => Number.isFinite(value));
  if (list.length === 0) return null;
  return list.reduce((sum, value) => sum + value, 0) / list.length;
}

function financeLabel(status) {
  const label = financeStatusLabel(status);
  return label === "Sudah Cair" ? "Sudah cair" : label;
}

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

function todayIso() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function fromDateError(value) {
  if (!value) return "";
  if (value > todayIso()) return "Tanggal mulai tidak boleh setelah hari ini.";
  return "";
}

export default function LaporanPage() {
  const { canExportReports: canExport } = useAccess();
  const {
    submissions,
    units,
    loading,
    error,
    refresh,
    exportReport,
  } = useHcd();

  const [unitFilter, setUnitFilter] = useState("ALL");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [slaFilter, setSlaFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [fromError, setFromError] = useState("");
  const [format, setFormat] = useState("xls");
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [confirmExport, setConfirmExport] = useState(false);

  function showToast(message) {
    setToast(message);
    window.setTimeout(() => setToast(null), 3600);
  }

  const filtersActive =
    unitFilter !== "ALL" ||
    stageFilter !== "ALL" ||
    slaFilter !== "ALL" ||
    Boolean(fromDate);

  function resetFilters() {
    setUnitFilter("ALL");
    setStageFilter("ALL");
    setSlaFilter("ALL");
    setFromDate("");
    setFromError("");
  }

  const selectedUnitLabel =
    unitFilter === "ALL"
      ? "Semua unit"
      : unitOptionLabel(units.find((unit) => unit.id === unitFilter) || {}) ||
        "Unit terpilih";
  const selectedStageLabel =
    stageFilter === "ALL"
      ? "Semua tahap"
      : `Tahap ${stageFilter}, ${STAGE_BY_ORDER.get(Number(stageFilter))?.name || ""}`.trim();
  const selectedSlaLabel =
    {
      ALL: "Semua status",
      normal: "Sesuai SLA",
      warning: "Mendekati jatuh tempo",
      overdue: "SLA overdue",
      done: "Selesai atau cair",
      rejected: "Ditolak",
    }[slaFilter] || "Semua status";

  const rows = useMemo(() => {
    return submissions.filter((row) => {
      if (unitFilter !== "ALL" && row.unitId !== unitFilter) return false;
      if (stageFilter !== "ALL" && String(row.stage) !== String(stageFilter))
        return false;
      if (slaFilter !== "ALL" && row.slaStatus !== slaFilter) return false;
      if (fromDate) {
        const received = row.receivedDate ? new Date(row.receivedDate) : null;
        if (!received || received < new Date(fromDate)) return false;
      }
      return true;
    });
  }, [submissions, unitFilter, stageFilter, slaFilter, fromDate]);

  const metrics = useMemo(() => {
    const paid = rows.filter((row) => row.financeStatus === "PAID");
    const processing = rows.filter(
      (row) =>
        row.financeStatus === "HANDED_OFF" ||
        row.financeStatus === "PROCESSING",
    );
    const rejected = rows.filter((row) => row.recordStatus === "REJECTED");
    const active = rows.filter((row) => row.recordStatus === "ACTIVE");
    const overdue = rows.filter((row) => row.slaStatus === "overdue");
    const compliant = rows.filter(
      (row) => row.slaStatus !== "overdue" && row.recordStatus !== "REJECTED",
    );
    const ages = rows.map((row) => daysBetween(row.receivedDate));

    return {
      total: rows.length,
      paid: paid.length,
      processing: processing.length,
      rejected: rejected.length,
      active: active.length,
      overdue: overdue.length,
      compliance:
        compliant.length + overdue.length > 0
          ? (compliant.length / (compliant.length + overdue.length)) * 100
          : null,
      avgAge: average(ages),
      amount: rows.reduce(
        (sum, row) => sum + (Number(row.requestedAmount) || 0),
        0,
      ),
      paidAmount: paid.reduce(
        (sum, row) => sum + (Number(row.requestedAmount) || 0),
        0,
      ),
    };
  }, [rows]);

  const perUnit = useMemo(() => {
    const map = new Map();
    rows.forEach((row) => {
      const key = row.unitId || "NONE";
      const bucket = map.get(key) || {
        unitId: row.unitId,
        code: row.unitCode || "Tanpa unit",
        name: row.unitName || "Unit belum ditetapkan",
        total: 0,
        paid: 0,
        processing: 0,
        rejected: 0,
        overdue: 0,
        ages: [],
      };
      bucket.total += 1;
      if (row.financeStatus === "PAID") bucket.paid += 1;
      if (
        row.financeStatus === "HANDED_OFF" ||
        row.financeStatus === "PROCESSING"
      ) {
        bucket.processing += 1;
      }
      if (row.recordStatus === "REJECTED") bucket.rejected += 1;
      if (row.slaStatus === "overdue") bucket.overdue += 1;
      const age = daysBetween(row.receivedDate);
      if (Number.isFinite(age)) bucket.ages.push(age);
      map.set(key, bucket);
    });
    return [...map.values()]
      .map((bucket) => ({
        ...bucket,
        avgAge: average(bucket.ages),
        compliance:
          bucket.total - bucket.rejected > 0
            ? ((bucket.total - bucket.rejected - bucket.overdue) /
                (bucket.total - bucket.rejected)) *
              100
            : null,
      }))
      .sort((a, b) => b.total - a.total);
  }, [rows]);

  function requestExport(nextFormat = format) {
    const nextFromError = fromDateError(fromDate);
    setFromError(nextFromError);
    if (nextFromError) return;
    setFormat(nextFormat);
    setActionError(null);
    setConfirmExport(true);
  }

  const busiestUnit = perUnit[0] || null;
  const passRate =
    metrics.total > 0
      ? ((metrics.total - metrics.rejected) / metrics.total) * 100
      : null;
  const stageGroups = [
    { id: "t1-4", label: "T1 s.d. T4 (Input, DBG, Unit & PIC)", stages: [1, 2, 3, 4] },
    { id: "t5-6", label: "T5 s.d. T6 (Asesmen & Review Asmen)", stages: [5, 6] },
    { id: "t7-8", label: "T7 s.d. T8 (Risiko DBG & Direksi)", stages: [7, 8] },
    { id: "t9-10", label: "T9 s.d. T10 (Berkas & Review DBG)", stages: [9, 10] },
  ].map((group) => {
    const ages = rows
      .filter((row) => group.stages.includes(row.stage))
      .map((row) => daysBetween(row.receivedDate));
    return { ...group, avgAge: average(ages), count: ages.length };
  });

  async function handleExport() {
    setActionError(null);
    setExporting(true);
    try {
      const exportFormat = format;
      const { blob, filename } = await exportReport({
        format: exportFormat,
        unitId: unitFilter === "ALL" ? undefined : unitFilter,
        stage: stageFilter === "ALL" ? undefined : stageFilter,
        slaStatus: slaFilter === "ALL" ? undefined : slaFilter,
        from: fromDate || undefined,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setConfirmExport(false);
      showToast(`Laporan ${format.toUpperCase()} diunduh (${filename}).`);
    } catch (err) {
      setConfirmExport(false);
      setActionError(
        staffError(err, "Gagal mengunduh laporan. Filter yang dipilih tetap ada."),
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="ops-page laporan-ops-page">
      <PageHeader
        backTo="/dashboard"
        backLabel="Kembali ke Dashboard"
        title="Laporan Penyaluran"
        actions={
          <>
            <label className="laporan-period">
              <span className="sr-only">Diterima sejak</span>
              <input
                type="date"
                className="ui-input"
                value={fromDate}
                max={todayIso()}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  if (fromError) setFromError("");
                }}
                onBlur={() => setFromError(fromDateError(fromDate))}
                aria-label="Diterima sejak"
              />
            </label>
            <Button
              variant="secondary"
              className="laporan-export-btn"
              onClick={() => requestExport("pdf")}
              disabled={!canExport}
              loading={exporting && format === "pdf"}
              pendingLabel="Menyiapkan PDF"
            >
              <Download size={16} strokeWidth={1.5} aria-hidden="true" />
              Export PDF Resmi
            </Button>
            <Button
              variant="primary"
              className="laporan-export-btn"
              onClick={() => requestExport("xls")}
              disabled={!canExport}
              loading={exporting && format === "xls"}
              pendingLabel="Menyiapkan Excel"
            >
              <Download size={16} strokeWidth={1.5} aria-hidden="true" />
              Export Excel (.xlsx)
            </Button>
          </>
        }
      />

      {toast ? (
        <div className="ui-toast" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}

      {actionError ? (
        <InlineAlert
          tone="error"
          title="Laporan belum terunduh"
          recovery="Periksa filter dan koneksi, lalu unduh ulang. Filter yang dipilih tetap ada."
        >
          {actionError}
        </InlineAlert>
      ) : null}

      {!canExport ? (
        <InlineAlert
          tone="warning"
          title="Unduhan laporan tidak tersedia"
          recovery="Minta akses ekspor laporan kepada admin jika Anda perlu mengunduh rekap resmi."
        >
          Akun ini dapat melihat rekap, tetapi tidak dapat mengunduh CSV, XLS, atau PDF.
        </InlineAlert>
      ) : null}

      <FilterBarCard
        filters={[
          {
            id: "unit",
            label: "Unit",
            value: unitFilter,
            onChange: setUnitFilter,
            options: [
              { value: "ALL", label: "Semua unit" },
              ...units.map((unit) => ({
                value: unit.id,
                label: unitOptionLabel(unit),
              })),
            ],
          },
          {
            id: "stage",
            label: "Tahap",
            value: stageFilter,
            onChange: setStageFilter,
            options: [
              { value: "ALL", label: "Semua tahap" },
              ...[...STAGE_BY_ORDER.values()].map((stage) => ({
                value: String(stage.order),
                label: `Tahap ${stage.order}, ${stage.name}`,
              })),
            ],
          },
          {
            id: "sla",
            label: "Status SLA",
            value: slaFilter,
            onChange: setSlaFilter,
            options: [
              { value: "ALL", label: "Semua status" },
              { value: "normal", label: "Sesuai SLA" },
              { value: "warning", label: "Mendekati jatuh tempo" },
              { value: "overdue", label: "SLA overdue" },
              { value: "done", label: "Selesai atau cair" },
              { value: "rejected", label: "Ditolak" },
            ],
          },
        ]}
      >
        {filtersActive ? (
          <Button variant="secondary" onClick={resetFilters}>
            Reset filter
          </Button>
        ) : null}
        <Button
          variant="secondary"
          onClick={() => requestExport("csv")}
          disabled={!canExport}
        >
          Export CSV
        </Button>
      </FilterBarCard>
      {fromError ? (
        <InlineAlert
          tone="error"
          title="Tanggal filter belum valid"
          recovery="Pilih tanggal hari ini atau sebelumnya."
        >
          {fromError}
        </InlineAlert>
      ) : null}

      {loading ? (
        <LoadingStateCard
          title="Memuat data laporan"
          description="Mengambil pengajuan dari server HCD."
          progress={44}
        />
      ) : error ? (
        <ErrorStateCard
          title="Laporan gagal dimuat"
          description={staffError(error, "Data laporan belum bisa diambil.")}
          recovery="Periksa koneksi, lalu muat ulang rekap."
          actionLabel="Coba lagi"
          onRetry={() => refresh()}
        />
      ) : (
        <>
          <div className="laporan-kpi-grid">
            <KpiCard
              variant="highlight"
              eyebrow="Selesai Review & Proses Pencairan FSG"
              value={`${metrics.paid + metrics.processing} Berkas`}
              caption={`${metrics.paid} Sudah Cair (PAID) · ${metrics.processing} Proses FSG`}
            />
            <KpiCard
              eyebrow="Rata-Rata Durasi HCD (T1-T10)"
              value={
                metrics.avgAge === null
                  ? "—"
                  : `${metrics.avgAge.toFixed(1)} Hari Kerja`
              }
              caption="Hari kerja dihitung dari tanggal terima"
            />
            <KpiCard
              eyebrow="Tingkat Kelulusan Pengajuan"
              value={passRate === null ? "—" : `${passRate.toFixed(1)}% Lolos`}
              caption={`${metrics.rejected} ditolak, syarat tidak terpenuhi`}
            />
            <KpiCard
              eyebrow="Unit Dengan Berkas Terbanyak"
              value={
                busiestUnit
                  ? `${busiestUnit.code} (${busiestUnit.total} Berkas)`
                  : "—"
              }
              caption={
                busiestUnit
                  ? `${busiestUnit.paid} sudah cair, ${busiestUnit.processing} proses FSG`
                  : "Belum ada unit"
              }
            />
          </div>

          {rows.length === 0 ? (
            filtersActive ? (
              <EmptyStateCard
                title="Belum ada berkas yang cocok"
                description="Filter yang dipilih belum menemukan berkas untuk laporan."
                recovery="Ubah filter atau reset untuk melihat rekap lengkap."
                actionLabel="Reset filter"
                onReset={resetFilters}
              />
            ) : (
              <EmptyStateCard
                title="Belum ada berkas untuk laporan"
                description="Surat yang sudah tercatat akan masuk ke rekap unit, sebaran tahap, dan daftar berkas."
                recovery="Buka dashboard untuk melihat antrean tahap, atau catat surat masuk jika belum ada pengajuan."
              />
            )
          ) : (
            <>
              <div className="laporan-chart-grid">
                <section className="ops-table-card">
                  <h2 className="rep-panel-title">
                    Sebaran Unit Penyaluran (CAG & CRG) serta Kepatuhan DBG
                  </h2>
                  <div className="rep-stage-list">
                    {perUnit.map((bucket) => {
                      const pct =
                        metrics.total > 0
                          ? Math.round((bucket.total / metrics.total) * 100)
                          : 0;
                      return (
                        <div key={bucket.unitId || bucket.code} className="rep-bar-row">
                          <div className="rep-bar-head">
                            <span>
                              Unit {bucket.code} · Lolos Tahap 10
                            </span>
                            <span>
                              {bucket.total} berkas ({pct}%)
                            </span>
                          </div>
                          <div
                            className="rep-bar-track"
                            role="img"
                            aria-label={`Unit ${bucket.code}: ${bucket.total} berkas, ${pct} persen`}
                          >
                            <div
                              className="rep-bar-fill"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="ops-table-card">
                  <h2 className="rep-panel-title">
                    Rata-Rata Lama Proses & Titik Antrean per Tahap
                  </h2>
                  <div className="laporan-stage-groups">
                    {stageGroups.map((group) => (
                      <div
                        key={group.id}
                        className={`laporan-stage-row${
                          group.id === "t7-8" ? " is-watch" : ""
                        }`}
                      >
                        <span>{group.label}</span>
                        <strong>
                          {group.avgAge === null
                            ? "Belum ada berkas"
                            : `${group.avgAge.toFixed(1)} Hari`}
                        </strong>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <div className="laporan-desktop-table">
                <DenseDataTable
                  columns={[
                    {
                      key: "unit",
                      header: "Unit",
                      render: (bucket) => (
                        <TableCell primary={bucket.code} caption={bucket.name} />
                      ),
                    },
                    {
                      key: "program",
                      header: "Program Penyaluran HCD",
                      render: (bucket) => bucket.name,
                    },
                    {
                      key: "count",
                      header: "Berkas ke FSG",
                      render: (bucket) => `${bucket.total} berkas`,
                    },
                    {
                      key: "sla",
                      header: "Kepatuhan SLA HCD",
                      render: (bucket) =>
                        bucket.compliance === null
                          ? "—"
                          : `${bucket.compliance.toFixed(0)}% Sesuai SLA`,
                    },
                    {
                      key: "age",
                      header: "Rata-Rata Hari",
                      render: (bucket) =>
                        bucket.avgAge === null
                          ? "—"
                          : `${bucket.avgAge.toFixed(1)} Hari`,
                    },
                    {
                      key: "handoff",
                      header: "Handoff FSG",
                      render: (bucket) =>
                        bucket.processing > 0
                          ? `${bucket.processing} proses FSG`
                          : bucket.paid > 0
                            ? "Terupdate di FSG"
                            : "Belum handoff",
                    },
                  ]}
                  rows={perUnit}
                  getRowId={(bucket) => bucket.unitId || bucket.code}
                  summary={`Total ${metrics.total} berkas · ${
                    metrics.compliance === null
                      ? "SLA belum ada"
                      : `${metrics.compliance.toFixed(1)}% sesuai SLA`
                  }`}
                />
              </div>

              <section className="laporan-mobile-cards" aria-label="Rekap per unit">
                <h2 className="rep-panel-title">Rekap per unit</h2>
                {perUnit.map((bucket) => (
                  <article key={bucket.unitId || bucket.code} className="laporan-mobile-card">
                    <h3 className="ops-strong">{bucket.code}</h3>
                    <p className="ops-subline">{bucket.name}</p>
                    <p>{bucket.total} berkas, {bucket.paid} cair, {bucket.processing} proses FSG, {bucket.rejected} ditolak</p>
                    <p>
                      {bucket.overdue > 0 ? (
                        <StatusPill tone="overdue">{bucket.overdue} overdue</StatusPill>
                      ) : (
                        "0 overdue"
                      )}
                      {", "}
                      {bucket.avgAge === null ? "umur belum ada" : `${bucket.avgAge.toFixed(1)} hari`}
                      {", "}
                      {bucket.compliance === null ? "SLA belum ada" : `${bucket.compliance.toFixed(1)}% sesuai SLA`}
                    </p>
                  </article>
                ))}
              </section>

              <p className="ops-subtitle">
                Laporan resmi memakai filter di atas. Server mengirim CSV, XLS, atau PDF sesuai format yang dipilih.
              </p>

              <section className="ops-table-card rep-table-wrap laporan-desktop-table">
                <h2 className="rep-panel-title rep-section-title">Daftar berkas</h2>
                <table className="ops-table">
                  <thead>
                    <tr>
                      <th>Nomor surat</th>
                      <th>Pemohon dan unit</th>
                      <th>Tahap</th>
                      <th>Keuangan</th>
                      <th>SLA</th>
                      <th>Diterima</th>
                      <th>Nominal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 50).map((row) => (
                      <tr key={row.id}>
                        <td>
                          <Link
                            to={`/pengajuan/${row.slug}`}
                            className="ops-code"
                          >
                            {row.displayNo}
                          </Link>
                        </td>
                        <td>
                          <div className="ops-strong">{row.applicantName}</div>
                          <div className="ops-subline">
                            Unit {row.unitCode || "—"}
                          </div>
                        </td>
                        <td>{row.stageTitle}</td>
                        <td>{financeLabel(row.financeStatus)}</td>
                        <td>
                          <StatusPill tone={slaTone(row.slaStatus)}>
                            {row.slaBadge}
                          </StatusPill>
                        </td>
                        <td>{formatDate(row.receivedDate)}</td>
                        <td>{row.amountLabel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <section className="laporan-mobile-cards" aria-label="Daftar berkas">
                <h2 className="rep-panel-title">Daftar berkas</h2>
                {rows.slice(0, 50).map((row) => (
                  <article key={row.id} className="laporan-mobile-card">
                    <Link to={`/pengajuan/${row.slug}`} className="ops-code">
                      {row.displayNo}
                    </Link>
                    <p className="ops-strong">{row.applicantName}</p>
                    <p className="ops-subline">Unit {row.unitCode || "—"}</p>
                    <p>{row.stageTitle}</p>
                    <p>{financeLabel(row.financeStatus)}</p>
                    <StatusPill tone={slaTone(row.slaStatus)}>{row.slaBadge}</StatusPill>
                    <p>
                      {formatDate(row.receivedDate)} · {row.amountLabel}
                    </p>
                  </article>
                ))}
              </section>

              {rows.length > 50 ? (
                <p className="ops-subtitle">
                  Menampilkan 50 baris pertama dari {rows.length}. Unduh laporan
                  untuk data lengkap.
                </p>
              ) : null}
            </>
          )}
        </>
      )}

      <ConfirmDialog
        open={confirmExport}
        title={`Unduh laporan ${format.toUpperCase()}?`}
        impact={`Berkas ${format.toUpperCase()} akan diunduh untuk ${selectedUnitLabel}, ${selectedStageLabel}, ${selectedSlaLabel}${fromDate ? `, diterima sejak ${fromDate}` : ""}. Jumlah baris saat ini ${rows.length}.`}
        confirmLabel={`Unduh ${format.toUpperCase()}`}
        tone="primary"
        busy={exporting}
        onCancel={() => {
          if (!exporting) setConfirmExport(false);
        }}
        onConfirm={handleExport}
      />
    </div>
  );
}
