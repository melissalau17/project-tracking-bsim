import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import { useAccess } from "../context/AccessContext";
import { useHcd } from "../context/HcdContext";
import { reportsApi } from "../services/api";
import Button from "../components/Button";
import ConfirmDialog from "../components/ConfirmDialog";
import InlineAlert from "../components/InlineAlert";
import PageHeader from "../components/PageHeader";
import KpiCard from "../components/KpiCard";
import FilterBarCard from "../components/FilterBarCard";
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
  formatRupiah,
  slaLabelOf,
  toSubmissionSlug,
  unitOptionLabel,
} from "../lib/hcd";
import "../styles/ops-pages.css";
import "../styles/laporan.css";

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

function formatIdNumber(value, digits = 1) {
  return value.toFixed(digits).replace(".", ",");
}

function unitBarLabel(bucket) {
  const name = String(bucket.name || "").trim();
  const code = String(bucket.code || "").trim();
  if (name && name !== code && name !== `Unit ${code}`) {
    return `Unit ${code} (${name}) - Lolos Tahap 10`;
  }
  return `Unit ${code} - Lolos Tahap 10`;
}

function handoffLabel(bucket) {
  if (bucket.processing > 0) return `${bucket.processing} proses FSG`;
  if (bucket.paid > 0) return "Terupdate di FSG";
  return "Belum handoff";
}

function fromDateError(value) {
  if (!value) return "";
  if (value > todayIso()) return "Tanggal mulai tidak boleh setelah hari ini.";
  return "";
}

function mapAnalyticsItem(item) {
  const displayNo =
    item.registrationNo ||
    item.applicantLetterNo ||
    `DRAF ${String(item.id).slice(0, 8)}`;
  const stage = Number(item.stage) || 1;
  const stageMeta = STAGE_BY_ORDER.get(stage);
  return {
    ...item,
    displayNo,
    slug: toSubmissionSlug(displayNo),
    stageTitle:
      item.recordStatus === "REJECTED"
        ? `Ditolak (Tahap ${stage})`
        : `Tahap ${stage}: ${stageMeta?.name || ""}`.trim(),
    slaBadge: slaLabelOf(
      {
        recordStatus: item.recordStatus,
        financeStatus: item.financeStatus,
        slaStatus: item.slaStatus,
      },
      stage,
    ),
    amountLabel: formatRupiah(item.requestedAmount),
  };
}

export default function LaporanPage() {
  const { canExportReports: canExport } = useAccess();
  const { units, exportReport } = useHcd();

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
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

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

  useEffect(() => {
    const nextFromError = fromDateError(fromDate);
    setFromError(nextFromError);
    if (nextFromError) {
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    reportsApi
      .getAnalytics({
        unitId: unitFilter === "ALL" ? undefined : unitFilter,
        stage: stageFilter === "ALL" ? undefined : stageFilter,
        slaStatus: slaFilter === "ALL" ? undefined : slaFilter,
        from: fromDate || undefined,
      })
      .then((payload) => {
        if (cancelled) return;
        setAnalytics(payload);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [unitFilter, stageFilter, slaFilter, fromDate, reloadKey]);

  const rows = useMemo(
    () => (analytics?.items || []).map(mapAnalyticsItem),
    [analytics],
  );
  const metrics = analytics?.metrics || {
    total: 0,
    paid: 0,
    processing: 0,
    rejected: 0,
    compliance: null,
    avgAge: null,
    passRate: null,
    handedOff: 0,
  };
  const perUnit = analytics?.units || [];
  const busiestUnit = analytics?.busiestUnit || null;
  const passRate = metrics.passRate ?? null;
  const stageGroups = analytics?.stageGroups || [];
  const dbgRows = { length: analytics?.dbg?.count || 0 };
  const dbgCompliance = analytics?.dbg?.compliance ?? null;
  const handedOff = metrics.handedOff ?? metrics.paid + metrics.processing;
  const busiestShare = analytics?.busiestShare ?? null;

  function requestExport(nextFormat = format) {
    const nextFromError = fromDateError(fromDate);
    setFromError(nextFromError);
    if (nextFromError) return;
    setFormat(nextFormat);
    setActionError(null);
    setConfirmExport(true);
  }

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
        staffError(
          err,
          "Gagal mengunduh laporan. Filter yang dipilih tetap ada.",
        ),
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
              <span>Diterima sejak</span>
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
          Akun ini dapat melihat rekap, tetapi tidak dapat mengunduh CSV, XLS,
          atau PDF.
        </InlineAlert>
      ) : null}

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
          onRetry={() => setReloadKey((value) => value + 1)}
        />
      ) : (
        <>
          <div className="laporan-kpi-grid">
            <KpiCard
              className="laporan-kpi-teal"
              eyebrow="Selesai Review & Proses Pencairan FSG"
              value={`${handedOff} Berkas`}
              caption={`${metrics.paid} Sudah Cair (PAID) · ${metrics.processing} Proses FSG`}
            />
            <KpiCard
              eyebrow="Rata-Rata Durasi HCD (T1-T10)"
              value={
                metrics.avgAge === null
                  ? "—"
                  : `${formatIdNumber(metrics.avgAge)} Hari Kerja`
              }
              caption="Hari kerja dihitung dari tanggal terima"
            />
            <KpiCard
              eyebrow="Tingkat Kelulusan Pengajuan"
              value={
                passRate === null ? "—" : `${formatIdNumber(passRate)}% Lolos`
              }
              caption={`${handedOff} ke FSG, ${metrics.rejected} ditolak (syarat tidak terpenuhi)`}
            />
            <KpiCard
              className="laporan-kpi-amber"
              eyebrow="Unit Dengan Berkas Terbanyak"
              value={
                busiestUnit
                  ? `${busiestUnit.code} (${busiestUnit.total} Berkas)`
                  : "—"
              }
              caption={
                busiestUnit && busiestShare !== null
                  ? `${busiestShare}% dari total berkas`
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
                <section className="rep-panel">
                  <h2 className="rep-panel-title">
                    Sebaran Unit Penyaluran (CAG & CRG) serta Kepatuhan DBG
                  </h2>
                  <div className="laporan-bar-list">
                    {perUnit.map((bucket, index) => {
                      const pct =
                        metrics.total > 0
                          ? Math.round((bucket.total / metrics.total) * 100)
                          : 0;
                      return (
                        <div
                          key={bucket.unitId || bucket.code}
                          className="rep-bar-row"
                        >
                          <div className="rep-bar-head">
                            <span>{unitBarLabel(bucket)}</span>
                            <span>
                              {bucket.total} berkas ({pct}%)
                            </span>
                          </div>
                          <div
                            className="rep-bar-track laporan-bar-track"
                            role="img"
                            aria-label={`Unit ${bucket.code}: ${bucket.total} berkas, ${pct} persen`}
                          >
                            <div
                              className={`rep-bar-fill${
                                index === 1 ? " is-secondary" : ""
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                    <div className="rep-bar-row">
                      <div className="rep-bar-head">
                        <span>Verifikasi Lintas Unit Tim DBG (T2, T7, T10)</span>
                        <span className="laporan-dbg-value">
                          {dbgRows.length === 0
                            ? "Belum ada berkas"
                            : dbgCompliance === null
                              ? "SLA belum ada"
                              : `${Math.round(dbgCompliance)}% Sesuai SLA`}
                        </span>
                      </div>
                      <div
                        className="rep-bar-track laporan-bar-track"
                        role="img"
                        aria-label={
                          dbgRows.length === 0
                            ? "Verifikasi DBG: belum ada berkas di tahap 2, 7, atau 10"
                            : `Verifikasi DBG: ${
                                dbgCompliance === null
                                  ? "SLA belum ada"
                                  : `${Math.round(dbgCompliance)} persen sesuai SLA`
                              }`
                        }
                      >
                        <div
                          className="rep-bar-fill is-dbg"
                          style={{
                            width: `${
                              dbgCompliance === null
                                ? 0
                                : Math.round(dbgCompliance)
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </section>

                <section className="rep-panel">
                  <h2 className="rep-panel-title">
                    Rata-Rata Lama Proses & Titik Antrean per Tahap
                  </h2>
                  <div className="laporan-stage-groups">
                    {stageGroups.map((group) => {
                      const isSlowest = Boolean(group.slowest);
                      const status =
                        group.avgAge === null
                          ? "Belum ada berkas"
                          : `${formatIdNumber(group.avgAge)} Hari (${
                              isSlowest ? "Antrean Terlama" : "Terkendali"
                            })`;
                      return (
                        <div
                          key={group.id}
                          className={`laporan-stage-row${
                            group.id === "t7-8" ? " is-watch" : ""
                          }`}
                        >
                          <span>{group.label}</span>
                          <strong>{status}</strong>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              <div className="laporan-desktop-table">
                <section className="ops-table-card laporan-summary-card">
                  <table className="ops-table laporan-summary-table">
                    <thead>
                      <tr>
                        <th>Unit</th>
                        <th>Program Penyaluran HCD</th>
                        <th>Berkas ke FSG</th>
                        <th>Kepatuhan SLA HCD</th>
                        <th>Rata-Rata Hari</th>
                        <th>Handoff FSG</th>
                      </tr>
                    </thead>
                    <tbody>
                      {perUnit.map((bucket) => (
                        <tr key={bucket.unitId || bucket.code}>
                          <td className="laporan-unit-code">{bucket.code}</td>
                          <td>{bucket.name}</td>
                          <td>{bucket.total} berkas</td>
                          <td>
                            {bucket.compliance === null
                              ? "—"
                              : `${Math.round(bucket.compliance)}% Sesuai SLA`}
                          </td>
                          <td className="laporan-days">
                            {bucket.avgAge === null
                              ? "—"
                              : `${formatIdNumber(bucket.avgAge)} Hari`}
                          </td>
                          <td
                            className={
                              bucket.paid > 0 || bucket.processing > 0
                                ? "laporan-handoff"
                                : undefined
                            }
                          >
                            {handoffLabel(bucket)}
                          </td>
                        </tr>
                      ))}
                      <tr className="laporan-total-row">
                        <td>TOTAL</td>
                        <td>
                          Total {metrics.total} berkas · {metrics.paid} sudah
                          cair, {metrics.processing} proses FSG
                        </td>
                        <td>{metrics.total} berkas</td>
                        <td>
                          {metrics.compliance === null
                            ? "—"
                            : `${Math.round(metrics.compliance)}% Sesuai SLA`}
                        </td>
                        <td>
                          {metrics.avgAge === null
                            ? "—"
                            : `${formatIdNumber(metrics.avgAge)} Hari`}
                        </td>
                        <td>
                          {handedOff > 0 ? "Siap Export Resmi" : "Belum handoff"}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </section>
              </div>

              <section
                className="laporan-mobile-cards"
                aria-label="Rekap per unit"
              >
                <h2 className="rep-panel-title">Rekap per unit</h2>
                {perUnit.map((bucket) => (
                  <article
                    key={bucket.unitId || bucket.code}
                    className="laporan-mobile-card"
                  >
                    <h3 className="laporan-unit-code">{bucket.code}</h3>
                    <p className="ops-subline">{bucket.name}</p>
                    <p>
                      {bucket.total} berkas, {bucket.paid} cair,{" "}
                      {bucket.processing} proses FSG, {bucket.rejected} ditolak
                    </p>
                    <p>
                      {bucket.overdue > 0 ? (
                        <StatusPill tone="overdue">
                          {bucket.overdue} overdue
                        </StatusPill>
                      ) : (
                        "0 overdue"
                      )}
                      {", "}
                      {bucket.avgAge === null
                        ? "umur belum ada"
                        : `${formatIdNumber(bucket.avgAge)} hari`}
                      {", "}
                      {bucket.compliance === null
                        ? "SLA belum ada"
                        : `${Math.round(bucket.compliance)}% sesuai SLA`}
                    </p>
                    <p className="laporan-handoff">{handoffLabel(bucket)}</p>
                  </article>
                ))}
              </section>
            </>
          )}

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

              <p className="ops-subtitle">
                Laporan resmi memakai filter di atas. Server mengirim CSV, XLS,
                atau PDF sesuai format yang dipilih.
              </p>

          {rows.length === 0 ? null : (
            <>
              <section className="ops-table-card rep-table-wrap laporan-desktop-table">
                <h2 className="rep-panel-title rep-section-title">
                  Daftar berkas
                </h2>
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
                          <StatusPill tone={slaTone(row.slaTone)}>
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

              <section
                className="laporan-mobile-cards"
                aria-label="Daftar berkas"
              >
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
                    <StatusPill tone={slaTone(row.slaTone)}>
                      {row.slaBadge}
                    </StatusPill>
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
