import React, { useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronDown, Search, Upload } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useHcd } from "../context/HcdContext";
import { financeApi } from "../services/api";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingStateCard,
} from "../components/UiStateCards";
import Modal from "../components/Modal";
import { formatDate, formatRupiah, hasAnyRole } from "../lib/hcd";
import "../styles/review-fsg.css";

export default function ReviewFsgPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    submissions,
    handOffFsg,
    markDisbursed,
    verifyDocs,
    loading,
    error,
    refresh,
  } = useHcd();
  const [query, setQuery] = useState("");
  const [unitFilter, setUnitFilter] = useState("ALL");
  const [slaFilter, setSlaFilter] = useState("ALL");
  const [statusTab, setStatusTab] = useState("ALL");
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importPreview, setImportPreview] = useState(null);
  const [importRows, setImportRows] = useState([]);
  const [importFilename, setImportFilename] = useState("");
  const [importError, setImportError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState(null);
  const fileRef = useRef(null);

  const canReviewDocs = hasAnyRole(user, ["DBG_OFFICER"]);
  const canMarkPaid = hasAnyRole(user, ["FSG_OFFICER"]);

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  /** Reads a Baiqcore CSV export into the string-to-string rows the API expects. */
  async function handleFileSelected(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportPreview(null);
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((line) => line.trim().length);
      if (lines.length < 2) {
        setImportError(
          "Berkas CSV harus memiliki baris header dan minimal satu baris data.",
        );
        return;
      }
      const delimiter = lines[0].includes(";") ? ";" : ",";
      const headers = lines[0]
        .split(delimiter)
        .map((h) => h.trim().replace(/^"|"$/g, ""));
      const rows = lines.slice(1).map((line) => {
        const cells = line
          .split(delimiter)
          .map((c) => c.trim().replace(/^"|"$/g, ""));
        const row = {};
        headers.forEach((header, index) => {
          row[header] = cells[index] ?? "";
        });
        return row;
      });
      setImportFilename(file.name);
      setImportRows(rows);
    } catch {
      setImportError(
        "Berkas tidak dapat dibaca. Pastikan format CSV Baiqcore.",
      );
    }
  }

  async function handlePreviewBaiqcore() {
    if (!importRows.length) {
      setImportError("Pilih berkas CSV Baiqcore terlebih dahulu.");
      return;
    }
    setBusy(true);
    setImportError(null);
    try {
      const res = await financeApi.previewImport(
        importFilename || "baiqcore.csv",
        importRows,
      );
      setImportPreview(res);
      showToast(
        `Pratinjau dibuat: ${res.totalRows} baris, ${res.matchedRows} cocok, ${res.updatedRows} akan diperbarui.`,
      );
    } catch (err) {
      setImportError(err?.message || "Gagal mempratinjau file Baiqcore.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCommitBaiqcore() {
    if (!importPreview?.id) return;
    setBusy(true);
    try {
      const res = await financeApi.commitImport(importPreview.id);
      showToast(
        `Commit Baiqcore selesai (${res?.updatedRows ?? 0} baris diterapkan).`,
      );
      setImportModalOpen(false);
      setImportPreview(null);
      setImportRows([]);
      setImportFilename("");
      await refresh({ silent: true });
    } catch (err) {
      setImportError(err?.message || "Gagal commit import Baiqcore.");
    } finally {
      setBusy(false);
    }
  }

  async function runAction(fn, message, errorMessage) {
    setBusy(true);
    try {
      await fn();
      showToast(message);
    } catch (err) {
      showToast(err?.message || errorMessage);
    } finally {
      setBusy(false);
    }
  }

  const rows = useMemo(() => {
    const base = submissions.filter(
      (item) =>
        item.recordStatus === "ACTIVE" &&
        (item.stage === 10 ||
          (item.financeStatus && item.financeStatus !== "NONE")),
    );

    const q = query.trim().toLowerCase();
    return base.filter((item) => {
      if (unitFilter !== "ALL" && item.unitCode !== unitFilter) return false;
      if (slaFilter === "OVERDUE" && item.slaStatus !== "overdue") return false;
      if (slaFilter === "STOPPED" && item.financeStatus === "NONE")
        return false;

      const fsg = item.financeStatus || "NONE";
      if (statusTab === "WAIT" && item.stage !== 10) return false;
      if (statusTab === "PASSED" && fsg !== "NONE") return false;
      if (statusTab === "HANDED_OFF" && fsg !== "HANDED_OFF") return false;
      if (statusTab === "PROCESSING" && fsg !== "PROCESSING") return false;
      if (statusTab === "PAID" && fsg !== "PAID") return false;

      if (q) {
        const hay =
          `${item.displayNo} ${item.applicantName} ${item.unitCode || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [submissions, query, unitFilter, slaFilter, statusTab]);

  const filterPills = useMemo(
    () => [
      {
        key: "ALL",
        label: `Semua (${submissions.filter((s) => s.recordStatus === "ACTIVE" && (s.stage === 10 || s.financeStatus !== "NONE")).length})`,
      },
      {
        key: "WAIT",
        label: `Menunggu Review (${submissions.filter((s) => s.recordStatus === "ACTIVE" && s.stage === 10 && s.financeStatus === "NONE").length})`,
      },
      {
        key: "HANDED_OFF",
        label: `Diajukan ke FSG (${submissions.filter((s) => s.financeStatus === "HANDED_OFF").length})`,
      },
      {
        key: "PROCESSING",
        label: `Proses Pencairan (${submissions.filter((s) => s.financeStatus === "PROCESSING").length})`,
      },
      {
        key: "PAID",
        label: `Sudah Cair (${submissions.filter((s) => s.financeStatus === "PAID").length})`,
      },
    ],
    [submissions],
  );

  function openDetail(item) {
    navigate(`/pengajuan/${item.slug}`);
  }

  function resetFilters() {
    setQuery("");
    setUnitFilter("ALL");
    setSlaFilter("ALL");
    setStatusTab("ALL");
  }

  function renderFsgBadge(item) {
    const fsg = item.financeStatus || "NONE";
    if (fsg === "PAID") {
      return {
        pill: "Sudah Cair (PAID)",
        pillClass: "is-green",
        sub: "MARK_DISBURSED · SLA berhenti",
        subClass: "is-green-text",
      };
    }
    if (fsg === "PROCESSING") {
      return {
        pill: "Proses Pencairan (PROCESSING)",
        pillClass: "is-amber",
        sub: "Status keuangan (tanpa SLA)",
        subClass: "",
      };
    }
    if (fsg === "HANDED_OFF") {
      return {
        pill: "Diajukan ke FSG (HANDED_OFF)",
        pillClass: "is-sky",
        sub: "SLA berhenti (HAND_OFF_FSG)",
        subClass: "",
      };
    }
    return {
      pill: "Belum Diajukan (NONE)",
      pillClass: "is-gray",
      sub: item.stageDueDate
        ? `Jatuh tempo ${formatDate(item.stageDueDate)}`
        : "Belum diajukan ke FSG",
      subClass: item.slaStatus === "overdue" ? "is-red-text" : "",
    };
  }

  return (
    <main className="fsg-page">
      <header className="fsg-header-row">
        <h1 className="fsg-title">
          Review Berkas (Tahap 10) &amp; Pencairan FSG
        </h1>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            className="fsg-btn-teal-outline-sm"
            onClick={() => {
              setImportPreview(null);
              setImportModalOpen(true);
            }}
          >
            Import Keuangan Baiqcore
          </button>
          <span className="access-pill only-tablet-desktop-inline-flex">
            Akses: Tim DBG (Tahap 10 &amp; FSG)
          </span>
        </div>
      </header>

      {/* Search & Filter Card (Desktop) */}
      <section
        className="fsg-filter-card"
        aria-label="Filter Review Berkas Tahap 10"
      >
        <div className="fsg-search-row">
          <div className="fsg-search-wrap">
            <Search size={16} className="fsg-search-icon"  strokeWidth={1.5}/>
            <input
              type="search"
              className="fsg-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari No. Penyaluran, lembaga pemohon, atau unit..."
              aria-label="Cari pengajuan FSG"
            />
          </div>

          <div className="fsg-select-wrap">
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              aria-label="Filter unit"
            >
              <option value="ALL">Unit: Semua</option>
              <option value="CAG">Unit: CAG</option>
              <option value="CRG">Unit: CRG</option>
            </select>
            <ChevronDown size={16} className="fsg-sel-chevron"  strokeWidth={1.5}/>
          </div>

          <div className="fsg-select-wrap">
            <select
              value={slaFilter}
              onChange={(e) => setSlaFilter(e.target.value)}
              aria-label="Filter SLA"
            >
              <option value="ALL">SLA (slaStatus): Semua</option>
              <option value="OVERDUE">SLA Overdue</option>
              <option value="STOPPED">SLA Berhenti (FSG)</option>
            </select>
            <ChevronDown size={16} className="fsg-sel-chevron"  strokeWidth={1.5}/>
          </div>
        </div>

        <div className="fsg-pills-row">
          <span className="fsg-pills-label fsg-only-desktop-inline">
            HASIL REVIEW &amp; FSG:
          </span>
          {filterPills.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`fsg-filter-pill ${statusTab === p.key ? "is-active" : ""}`}
              onClick={() => setStatusTab(p.key)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </section>

      {/* Desktop Table */}
      <section
        className="fsg-table-card fsg-only-desktop-block"
        aria-label="Tabel Review Berkas Tahap 10"
      >
        {loading ? (
          <div style={{ padding: "16px" }}>
            <LoadingStateCard
              title="Memuat berkas Tahap 10…"
              description="Mengambil surat tahap 10 dan status pencairan FSG."
              progress={44}
            />
          </div>
        ) : error ? (
          <div style={{ padding: "16px" }}>
            <ErrorStateCard
              title="Berkas gagal dimuat"
              description={error}
              actionLabel="Coba Lagi"
              onRetry={refresh}
            />
          </div>
        ) : rows.length === 0 ? (
          <div style={{ padding: "16px" }}>
            <EmptyStateCard onReset={resetFilters} />
          </div>
        ) : (
          <div className="fsg-table-scroll">
            <table className="fsg-table">
              <thead>
                <tr>
                  <th>NO. PENYALURAN &amp; PEMOHON</th>
                  <th>UNIT &amp; NOMINAL</th>
                  <th>HASIL REVIEW DBG (T10)</th>
                  <th>STATUS PENCAIRAN FSG</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => {
                  const fsg = item.financeStatus || "NONE";
                  const badge = renderFsgBadge(item);

                  return (
                    <tr key={item.id}>
                      <td>
                        <button
                          type="button"
                          className="fsg-id-link"
                          onClick={() => openDetail(item)}
                        >
                          {item.displayNo}
                        </button>
                        <div className="fsg-applicant-name">
                          {item.applicantName}
                        </div>
                      </td>
                      <td>
                        <div className="fsg-unit-sub">
                          Unit {item.unitCode || "—"} •{" "}
                          {formatDate(item.receivedDate)}
                        </div>
                        <div className="fsg-amount">
                          {formatRupiah(item.requestedAmount)}
                        </div>
                      </td>
                      <td>
                        <span className="fsg-status-pill is-green">
                          {item.stage === 10
                            ? "Di Tahap 10: Review Berkas"
                            : "Lolos Review DBG"}
                        </span>
                        <div className="fsg-sub-note">
                          {item.disbursementNo
                            ? `No. penyaluran ${item.disbursementNo}`
                            : "No. penyaluran belum tersimpan"}
                        </div>
                      </td>
                      <td>
                        <span className={`fsg-status-pill ${badge.pillClass}`}>
                          {badge.pill}
                        </span>
                        <div className={`fsg-sub-note ${badge.subClass}`}>
                          {badge.sub}
                        </div>
                      </td>
                      <td>
                        <div className="fsg-action-group">
                          {fsg === "NONE" && item.stage === 10 ? (
                            <>
                              <button
                                type="button"
                                className="fsg-btn-primary-sm"
                                disabled={!canReviewDocs || busy}
                                onClick={() =>
                                  runAction(
                                    () => handOffFsg(item.id),
                                    `${item.displayNo} diajukan ke FSG (HANDED_OFF).`,
                                    "Gagal mengajukan ke FSG.",
                                  )
                                }
                              >
                                Ajukan ke FSG
                              </button>
                              <button
                                type="button"
                                className="fsg-btn-outline-sm"
                                disabled={!canReviewDocs || busy}
                                onClick={() =>
                                  runAction(
                                    () => verifyDocs(item.id),
                                    `${item.displayNo} dikembalikan ke Tahap 9 untuk perbaikan berkas.`,
                                    "Gagal mengembalikan berkas.",
                                  )
                                }
                              >
                                Kembalikan (T9)
                              </button>
                            </>
                          ) : fsg === "PAID" ? (
                            <button
                              type="button"
                              className="fsg-btn-outline-sm"
                              onClick={() => openDetail(item)}
                            >
                              Lihat Riwayat
                            </button>
                          ) : (
                            <>
                              {canMarkPaid ? (
                                <button
                                  type="button"
                                  className="fsg-btn-primary-sm"
                                  disabled={busy}
                                  onClick={() =>
                                    runAction(
                                      () => markDisbursed(item.id),
                                      `${item.displayNo} ditandai Sudah Cair (PAID).`,
                                      "Gagal menandai pencairan.",
                                    )
                                  }
                                >
                                  Tandai Sudah Cair
                                </button>
                              ) : null}
                              <button
                                type="button"
                                className="fsg-btn-outline-sm"
                                onClick={() => openDetail(item)}
                              >
                                Detail
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="fsg-table-footer">
          <p className="fsg-footer-note">
            Pembaruan status Ajukan ke FSG (HAND_OFF_FSG), Proses Pencairan
            (PROCESSING), dan Sudah Cair (MARK_DISBURSED) dilakukan manual di
            portal. Status keuangan tidak memiliki target SLA.
          </p>
          <Link to="/dashboard" className="fsg-btn-primary">
            Kembali ke Dashboard
          </Link>
        </div>
      </section>

      {/* Mobile & Tablet Card Stack */}
      <section
        className="fsg-cards-responsive fsg-only-mobile-tablet"
        aria-label="Daftar Kartu FSG"
      >
        {loading ? (
          <LoadingStateCard
            title="Memuat berkas Tahap 10…"
            description="Mengambil surat tahap 10 dan status pencairan FSG."
            progress={44}
          />
        ) : error ? (
          <ErrorStateCard
            title="Berkas gagal dimuat"
            description={error}
            actionLabel="Coba Lagi"
            onRetry={refresh}
          />
        ) : rows.length === 0 ? (
          <EmptyStateCard onReset={resetFilters} />
        ) : (
          rows.map((item) => {
            const fsg = item.financeStatus || "NONE";
            const badge = renderFsgBadge(item);
            return (
              <article key={item.id} className="fsg-mobile-card">
                <div className="fsg-mc-top">
                  <div className="fsg-mc-id">
                    <span>{item.displayNo}</span>
                    <span className="fsg-mc-sep">|</span>
                    <span className="fsg-mc-meta">
                      {item.unitCode || "—"} ·{" "}
                      {formatRupiah(item.requestedAmount)}
                    </span>
                  </div>
                  <span className={`fsg-status-pill ${badge.pillClass}`}>
                    {badge.pill}
                  </span>
                </div>

                <h3 className="fsg-mc-title">{item.applicantName}</h3>
                <p className="fsg-mc-sub">
                  {fsg === "PAID"
                    ? "Sudah cair (PAID) · SLA berhenti · riwayat permanen di audit log"
                    : fsg === "PROCESSING"
                      ? "Sedang diproses pencairan FSG (tanpa SLA)"
                      : fsg === "HANDED_OFF"
                        ? "Diserahkan ke FSG (HAND_OFF_FSG) · SLA berhenti"
                        : `Tahap 10 · ${badge.sub}`}
                </p>

                <div className="fsg-mc-actions">
                  {fsg === "NONE" && item.stage === 10 ? (
                    <>
                      <button
                        type="button"
                        className="fsg-btn-primary-sm"
                        disabled={!canReviewDocs || busy}
                        onClick={() =>
                          runAction(
                            () => handOffFsg(item.id),
                            `${item.displayNo} diajukan ke FSG (HANDED_OFF).`,
                            "Gagal mengajukan ke FSG.",
                          )
                        }
                      >
                        Ajukan ke FSG
                      </button>
                      <button
                        type="button"
                        className="fsg-btn-outline-sm"
                        disabled={!canReviewDocs || busy}
                        onClick={() =>
                          runAction(
                            () => verifyDocs(item.id),
                            `${item.displayNo} dikembalikan ke Tahap 9.`,
                            "Gagal mengembalikan berkas.",
                          )
                        }
                      >
                        Kembalikan (T9)
                      </button>
                    </>
                  ) : fsg !== "PAID" && canMarkPaid ? (
                    <button
                      type="button"
                      className="fsg-btn-primary-sm"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          () => markDisbursed(item.id),
                          `${item.displayNo} ditandai Sudah Cair (PAID).`,
                          "Gagal menandai pencairan.",
                        )
                      }
                    >
                      Tandai Sudah Cair (PAID)
                    </button>
                  ) : null}

                  <button
                    type="button"
                    className="fsg-btn-outline-sm"
                    onClick={() => openDetail(item)}
                  >
                    Detail
                  </button>
                </div>
              </article>
            );
          })
        )}

        <Link to="/dashboard" className="fsg-mc-back-btn">
          Kembali ke Dashboard
        </Link>
      </section>

      <footer className="dash-footer only-desktop-flex">
        <div>Portal Penyaluran HCD &nbsp;|&nbsp; BSI Maslahat</div>
      </footer>

      {importModalOpen ? (
        <Modal
          title="Import Keuangan Baiqcore"
          eyebrow="Tahap 10 · FSG"
          subtitle="Unggah CSV Baiqcore, pratinjau baris yang cocok, lalu commit untuk menerapkan baris UPDATED."
          onClose={() => {
            if (busy) return;
            setImportModalOpen(false);
            setImportPreview(null);
            setImportRows([]);
            setImportFilename("");
            setImportError(null);
          }}
          footer={
            <>
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={handlePreviewBaiqcore}
                disabled={busy || !importRows.length}
              >
                {busy ? "Memproses…" : "Pratinjau"}
              </button>
              <button
                type="button"
                className="modal-btn-primary"
                onClick={handleCommitBaiqcore}
                disabled={busy || !importPreview?.id}
              >
                Commit Import FSG
              </button>
            </>
          }
        >
          <label className="modal-field">
            <span>Berkas CSV Baiqcore</span>
            <span
              className="modal-dropzone"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (busy) return;
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileSelected({ target: { files: [file] } });
              }}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileSelected}
                disabled={busy}
              />
              <Upload size={16} strokeWidth={1.5} aria-hidden="true" />
              <span className="modal-dropzone-title">
                {importFilename || "Letakkan berkas CSV di sini"}
              </span>
              <span className="modal-dropzone-action">
                {importFilename ? "Ganti berkas" : "Pilih berkas"}
              </span>
              <span className="modal-dropzone-sub">
                {importFilename
                  ? `${importRows.length} baris terbaca`
                  : "Kolom harus sesuai peta Baiqcore: Nomor Surat, Status, Nominal, Tanggal, Referensi."}
              </span>
            </span>
          </label>

          {importPreview ? (
            <div className="modal-summary">
              <div className="modal-summary-item">
                <dt>Status</dt>
                <dd>{importPreview.status}</dd>
              </div>
              <div className="modal-summary-item">
                <dt>Total baris</dt>
                <dd>{importPreview.totalRows}</dd>
              </div>
              <div className="modal-summary-item">
                <dt>Cocok</dt>
                <dd>{importPreview.matchedRows}</dd>
              </div>
              <div className="modal-summary-item">
                <dt>Akan diperbarui</dt>
                <dd>{importPreview.updatedRows}</dd>
              </div>
            </div>
          ) : (
            <div className="modal-alert is-info">
              <Search size={16}  strokeWidth={1.5}/>
              <span>
                Pratinjau tidak mengubah surat. Hanya baris berstatus UPDATED
                yang diterapkan saat commit.
              </span>
            </div>
          )}

          {importError ? (
            <div className="modal-alert is-danger">
              <span>{importError}</span>
            </div>
          ) : null}
        </Modal>
      ) : null}

      {toastMsg ? (
        <div className="dash-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </main>
  );
}
