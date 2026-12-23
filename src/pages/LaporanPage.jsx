import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
} from "lucide-react";
import { useAccess } from "../context/AccessContext";
import { useHcd } from "../context/HcdContext";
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
  unitOptionLabel,
} from "../lib/hcd";
import "../styles/ops-pages.css";

const FORMATS = [
  { value: "csv", label: "CSV" },
  { value: "xls", label: "XLS" },
  { value: "pdf", label: "PDF" },
];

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

export default function LaporanPage() {
  const navigate = useNavigate();
  const { canExportReports: canExport } = useAccess();
  const {
    submissions,
    units,
    slaConfigs,
    loading,
    error,
    refresh,
    exportReport,
  } = useHcd();

  const [unitFilter, setUnitFilter] = useState("ALL");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [slaFilter, setSlaFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [format, setFormat] = useState("csv");
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState(null);
  const [actionError, setActionError] = useState(null);

  function showToast(message, tone = "success") {
    setToast({ message, tone });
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
  }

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
    const decided = paid.length + processing.length + rejected.length;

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
      decided,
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

  const perStage = useMemo(() => {
    const max = Math.max(
      1,
      ...Object.values(
        rows.reduce((acc, row) => {
          acc[row.stage] = (acc[row.stage] || 0) + 1;
          return acc;
        }, {}),
      ),
    );
    return Object.entries(
      rows.reduce((acc, row) => {
        acc[row.stage] = (acc[row.stage] || 0) + 1;
        return acc;
      }, {}),
    )
      .map(([stage, count]) => ({
        stage: Number(stage),
        name: STAGE_BY_ORDER.get(Number(stage))?.name || `Tahap ${stage}`,
        count,
        pct: Math.round((count / max) * 100),
        target:
          slaConfigs.find((config) => Number(config.stage) === Number(stage))
            ?.target || null,
      }))
      .sort((a, b) => a.stage - b.stage);
  }, [rows, slaConfigs]);

  async function handleExport() {
    setActionError(null);
    setExporting(true);
    try {
      const { blob, filename } = await exportReport({
        format,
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
      showToast(`Laporan ${format.toUpperCase()} diunduh (${filename}).`);
    } catch (err) {
      setActionError(err?.message || "Gagal mengunduh laporan.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="ops-page">
      <div className="ops-back-row">
        <button
          type="button"
          className="ops-back-pill"
          onClick={() => navigate("/dashboard")}
        >
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Kembali ke dashboard
        </button>
        <span className="ops-access-pill">Laporan pimpinan dan staf</span>
      </div>

      <div className="ops-header-row">
        <div className="ops-title-block">
          <h1 className="ops-title">Laporan penyaluran HCD</h1>
          <p className="ops-subtitle">
            Angka di bawah dihitung dari data server. Filter yang sama dipakai saat mengunduh laporan resmi.
          </p>
          <p className="ops-access-pill ops-only-mobile">Laporan pimpinan dan staf</p>
        </div>
        <div className="ops-header-actions">
          <button
            type="button"
            className="ops-btn-primary"
            onClick={handleExport}
            disabled={exporting || !canExport}
          >
            <Download size={16} strokeWidth={1.5} aria-hidden="true" />
            {exporting ? "Menyiapkan…" : `Unduh ${format.toUpperCase()}`}
          </button>
        </div>
      </div>

      {toast ? (
        <div
          className={`ops-toast ${toast.tone === "error" ? "is-error" : ""}`}
          role="status"
          aria-live="polite"
        >
          {toast.tone === "error" ? (
            <AlertTriangle size={16} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />
          )}
          <span>{toast.message}</span>
        </div>
      ) : null}

      {actionError ? (
        <div className="ops-toast is-error" role="alert">
          <AlertTriangle size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      ) : null}

      <div className="ops-filter-bar">
        <div className="modal-grid-2 rep-filter-grid">
          <label className="modal-field">
            <span>Unit</span>
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
            >
              <option value="ALL">Semua unit</option>
              {units.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unitOptionLabel(unit)}
                </option>
              ))}
            </select>
          </label>
          <label className="modal-field">
            <span>Tahap</span>
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
            >
              <option value="ALL">Semua tahap</option>
              {[...STAGE_BY_ORDER.values()].map((stage) => (
                <option key={stage.order} value={stage.order}>
                  Tahap {stage.order}, {stage.name}
                </option>
              ))}
            </select>
          </label>
          <label className="modal-field">
            <span>Status SLA</span>
            <select
              value={slaFilter}
              onChange={(e) => setSlaFilter(e.target.value)}
            >
              <option value="ALL">Semua status</option>
              <option value="normal">Sesuai SLA</option>
              <option value="warning">Mendekati jatuh tempo</option>
              <option value="overdue">SLA overdue</option>
              <option value="done">Selesai atau cair</option>
              <option value="rejected">Ditolak</option>
            </select>
          </label>
          <label className="modal-field">
            <span>Diterima sejak</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </label>
          <label className="modal-field">
            <span>Format unduhan</span>
            <select value={format} onChange={(e) => setFormat(e.target.value)}>
              {FORMATS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          {filtersActive ? (
            <div className="modal-field">
              <span>&nbsp;</span>
              <button
                type="button"
                className="ops-btn-outline"
                onClick={resetFilters}
              >
                Reset filter
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {loading ? (
        <LoadingStateCard
          title="Memuat data laporan"
          description="Mengambil pengajuan dari server HCD."
          progress={44}
        />
      ) : error ? (
        <ErrorStateCard
          title="Laporan gagal dimuat"
          description={error}
          actionLabel="Coba lagi"
          onRetry={() => refresh()}
        />
      ) : (
        <>
          <div className="rep-kpi-grid">
            <article className="rep-kpi-card">
              <div className="rep-kpi-label">Total berkas</div>
              <div className="rep-kpi-value is-teal">{metrics.total}</div>
              <div className="rep-kpi-sub">
                {metrics.active} aktif, {metrics.rejected} ditolak
              </div>
            </article>
            <article className="rep-kpi-card">
              <div className="rep-kpi-label">Sudah cair</div>
              <div className="rep-kpi-value">{metrics.paid}</div>
              <div className="rep-kpi-sub">
                {formatRupiah(metrics.paidAmount)} tersalurkan
              </div>
            </article>
            <article className="rep-kpi-card">
              <div className="rep-kpi-label">Proses FSG</div>
              <div className="rep-kpi-value">{metrics.processing}</div>
              <div className="rep-kpi-sub">Diajukan ke FSG atau diproses FSG</div>
            </article>
            <article className="rep-kpi-card">
              <div className="rep-kpi-label">SLA overdue</div>
              <div
                className={`rep-kpi-value${metrics.overdue > 0 ? " is-overdue" : ""}`}
              >
                {metrics.overdue}
              </div>
              <div className="rep-kpi-sub">
                {metrics.compliance === null
                  ? "Belum ada data"
                  : `${metrics.compliance.toFixed(1)}% sesuai SLA`}
              </div>
            </article>
          </div>

          {rows.length === 0 ? (
            filtersActive ? (
              <EmptyStateCard />
            ) : (
              <EmptyStateCard
                title="Belum ada berkas untuk laporan"
                description="Surat yang sudah tercatat akan masuk ke rekap unit, sebaran tahap, dan daftar berkas."
                recovery="Buka dashboard untuk melihat antrean tahap, atau catat surat masuk jika belum ada pengajuan."
              />
            )
          ) : (
            <>
              <section className="ops-table-card rep-table-wrap">
                <h2 className="rep-panel-title rep-section-title">Rekap per unit</h2>
                <table className="ops-table">
                  <thead>
                    <tr>
                      <th>Unit</th>
                      <th>Berkas</th>
                      <th>Cair</th>
                      <th>Proses FSG</th>
                      <th>Ditolak</th>
                      <th>Overdue</th>
                      <th>Rata-rata umur</th>
                      <th>Kepatuhan SLA</th>
                    </tr>
                  </thead>
                  <tbody>
                    {perUnit.map((bucket) => (
                      <tr key={bucket.unitId || bucket.code}>
                        <td>
                          <div className="ops-strong">{bucket.code}</div>
                          <div className="ops-subline">{bucket.name}</div>
                        </td>
                        <td className="ops-strong">{bucket.total}</td>
                        <td>{bucket.paid}</td>
                        <td>{bucket.processing}</td>
                        <td>{bucket.rejected}</td>
                        <td className={bucket.overdue > 0 ? "rep-overdue" : undefined}>
                          {bucket.overdue}
                        </td>
                        <td>
                          {bucket.avgAge === null
                            ? "—"
                            : `${bucket.avgAge.toFixed(1)} hari`}
                        </td>
                        <td>
                          {bucket.compliance === null
                            ? "—"
                            : `${bucket.compliance.toFixed(1)}%`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <section className="ops-table-card">
                <h2 className="rep-panel-title rep-section-title">
                  Sebaran berkas per tahap
                </h2>
                <div className="rep-stage-list">
                  {perStage.map((stage) => (
                    <div key={stage.stage} className="rep-bar-row">
                      <div className="rep-bar-head">
                        <span>
                          Tahap {stage.stage}, {stage.name}
                        </span>
                        <span>
                          {stage.count} berkas
                          {stage.target ? `, target ${stage.target} hari` : ""}
                        </span>
                      </div>
                      <div className="rep-bar-track">
                        <div
                          className="rep-bar-fill"
                          style={{ width: `${stage.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <p className="ops-subtitle">
                Laporan resmi memakai filter di atas. Server mengirim CSV, XLS, atau PDF sesuai format yang dipilih.
              </p>

              <div className="ops-table-card rep-table-wrap">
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
                        <td>{row.slaBadge}</td>
                        <td>{formatDate(row.receivedDate)}</td>
                        <td>{row.amountLabel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
    </div>
  );
}
