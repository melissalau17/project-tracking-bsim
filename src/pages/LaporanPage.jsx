import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Download } from "lucide-react";
import { useAccess } from "../context/AccessContext";
import { useHcd } from "../context/HcdContext";
import Button from "../components/Button";
import ConfirmDialog from "../components/ConfirmDialog";
import FormField from "../components/FormField";
import InlineAlert from "../components/InlineAlert";
import StatusBadge from "../components/StatusBadge";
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
import "../styles/laporan.css";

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
  const [fromError, setFromError] = useState("");
  const [format, setFormat] = useState("csv");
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

  function requestExport() {
    const nextFromError = fromDateError(fromDate);
    setFromError(nextFromError);
    if (nextFromError) return;
    setActionError(null);
    setConfirmExport(true);
  }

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
          <Button
            variant="primary"
            className="laporan-export-btn"
            onClick={requestExport}
            disabled={!canExport}
            loading={exporting}
            pendingLabel="Menyiapkan laporan"
          >
            <Download size={16} strokeWidth={1.5} aria-hidden="true" />
            {`Unduh ${format.toUpperCase()}`}
          </Button>
        </div>
      </div>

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

      <div className="ops-filter-bar">
        <div className="modal-grid-2 rep-filter-grid laporan-filter-grid">
          <FormField id="laporan-unit" label="Unit">
            <select
              className="ui-select"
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
          </FormField>
          <FormField id="laporan-stage" label="Tahap">
            <select
              className="ui-select"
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
          </FormField>
          <FormField id="laporan-sla" label="Status SLA">
            <select
              className="ui-select"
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
          </FormField>
          <FormField
            id="laporan-from"
            label="Diterima sejak"
            optional
            helper="Kosongkan untuk semua tanggal. Tanggal memakai kalender lokal."
            error={fromError}
          >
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
            />
          </FormField>
          <FormField
            id="laporan-format"
            label="Format unduhan"
            helper="CSV untuk olah data. XLS atau PDF untuk laporan resmi."
          >
            <select
              className="ui-select"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
            >
              {FORMATS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FormField>
          {filtersActive ? (
            <div className="laporan-reset-wrap">
              <Button variant="secondary" onClick={resetFilters}>
                Reset filter
              </Button>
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
          description={staffError(error, "Data laporan belum bisa diambil.")}
          recovery="Periksa koneksi, lalu muat ulang rekap."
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
              <section className="ops-table-card rep-table-wrap laporan-desktop-table">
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
                        <td>
                          {bucket.overdue > 0 ? (
                            <StatusBadge tone="overdue">{bucket.overdue} overdue</StatusBadge>
                          ) : (
                            "0"
                          )}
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

              <section className="laporan-mobile-cards" aria-label="Rekap per unit">
                <h2 className="rep-panel-title">Rekap per unit</h2>
                {perUnit.map((bucket) => (
                  <article key={bucket.unitId || bucket.code} className="laporan-mobile-card">
                    <h3 className="ops-strong">{bucket.code}</h3>
                    <p className="ops-subline">{bucket.name}</p>
                    <p>{bucket.total} berkas, {bucket.paid} cair, {bucket.processing} proses FSG, {bucket.rejected} ditolak</p>
                    <p>
                      {bucket.overdue > 0 ? (
                        <StatusBadge tone="overdue">{bucket.overdue} overdue</StatusBadge>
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
                      <div
                        className="rep-bar-track"
                        role="img"
                        aria-label={`Tahap ${stage.stage}, ${stage.name}: ${stage.count} berkas`}
                      >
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
                          <StatusBadge tone={slaTone(row.slaStatus)}>
                            {row.slaBadge}
                          </StatusBadge>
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
                    <StatusBadge tone={slaTone(row.slaStatus)}>{row.slaBadge}</StatusBadge>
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
