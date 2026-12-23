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
import ConfirmDialog from "../components/ConfirmDialog";
import Button from "../components/Button";
import InlineAlert from "../components/InlineAlert";
import StatusBadge from "../components/StatusBadge";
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
  const [importBusy, setImportBusy] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const fileRef = useRef(null);

  const canReviewDocs = hasAnyRole(user, ["DBG_OFFICER"]);
  const canMarkPaid = hasAnyRole(user, ["FSG_OFFICER"]);
  const confirmBusy = Boolean(busyId) || importBusy;

  function staffError(err, fallback) {
    const msg = typeof err?.message === "string" ? err.message.trim() : "";
    if (!msg || /\/api\/|https?:\/\//i.test(msg)) return fallback;
    return msg;
  }

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  function closeImport() {
    setImportModalOpen(false);
    setImportPreview(null);
    setImportRows([]);
    setImportFilename("");
    setImportError(null);
  }

  function requestCloseImport() {
    if (importBusy) return;
    if (importRows.length || importPreview) {
      setConfirm({ type: "discard-import" });
      return;
    }
    closeImport();
  }

  /** Reads a Baiqcore CSV export into the string-to-string rows the API expects. */
  async function handleFileSelected(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportPreview(null);
    const name = file.name || "";
    if (!name.toLowerCase().endsWith(".csv")) {
      setImportError(
        "Pilih berkas CSV Baiqcore. Format lain tidak diterima. Ganti berkas, lalu pratinjau lagi.",
      );
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setImportError(
        `${name} melebihi 15 MB. Pilih berkas CSV yang lebih kecil, lalu unggah ulang.`,
      );
      return;
    }
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((line) => line.trim().length);
      if (lines.length < 2) {
        setImportError(
          "Berkas CSV harus memiliki baris header dan minimal satu baris data. Perbaiki berkas, lalu unggah ulang.",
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
        "Berkas tidak dapat dibaca. Pastikan format CSV Baiqcore, lalu pilih berkas lagi.",
      );
    }
  }

  async function handlePreviewBaiqcore() {
    if (!importRows.length) {
      setImportError(
        "Pilih berkas CSV Baiqcore terlebih dahulu, lalu jalankan pratinjau.",
      );
      return;
    }
    setImportBusy(true);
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
      setImportError(
        staffError(
          err,
          "Gagal mempratinjau file Baiqcore. Periksa berkas, lalu coba lagi.",
        ),
      );
    } finally {
      setImportBusy(false);
    }
  }

  async function handleCommitBaiqcore() {
    if (!importPreview?.id) return;
    setImportBusy(true);
    try {
      const res = await financeApi.commitImport(importPreview.id);
      showToast(
        `Commit Baiqcore selesai (${res?.updatedRows ?? 0} baris diterapkan).`,
      );
      setConfirm(null);
      closeImport();
      await refresh({ silent: true });
    } catch (err) {
      setImportError(
        staffError(
          err,
          "Gagal commit import Baiqcore. Pratinjau tetap tersimpan. Coba commit lagi.",
        ),
      );
      setConfirm(null);
    } finally {
      setImportBusy(false);
    }
  }

  async function runConfirmedAction() {
    if (!confirm?.item && confirm?.type !== "commit-import" && confirm?.type !== "discard-import") {
      return;
    }
    if (confirm.type === "discard-import") {
      setConfirm(null);
      closeImport();
      return;
    }
    if (confirm.type === "commit-import") {
      await handleCommitBaiqcore();
      return;
    }

    const item = confirm.item;
    setBusyId(item.id);
    setActionError(null);
    try {
      if (confirm.type === "handoff") {
        await handOffFsg(item.id);
        showToast(`${item.displayNo} diajukan ke FSG.`);
      } else if (confirm.type === "return-t9") {
        await verifyDocs(item.id);
        showToast(`${item.displayNo} dikembalikan ke Tahap 9.`);
      } else if (confirm.type === "mark-paid") {
        await markDisbursed(item.id);
        showToast(`${item.displayNo} ditandai sudah cair.`);
      }
      setConfirm(null);
    } catch (err) {
      setActionError(
        staffError(
          err,
          "Tindakan gagal. Status berkas tidak berubah. Coba lagi dari baris yang sama.",
        ),
      );
      setConfirm(null);
    } finally {
      setBusyId(null);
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
        label: `Menunggu review (${submissions.filter((s) => s.recordStatus === "ACTIVE" && s.stage === 10 && s.financeStatus === "NONE").length})`,
      },
      {
        key: "HANDED_OFF",
        label: `Diajukan ke FSG (${submissions.filter((s) => s.financeStatus === "HANDED_OFF").length})`,
      },
      {
        key: "PROCESSING",
        label: `Proses pencairan (${submissions.filter((s) => s.financeStatus === "PROCESSING").length})`,
      },
      {
        key: "PAID",
        label: `Sudah cair (${submissions.filter((s) => s.financeStatus === "PAID").length})`,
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

  const filtersActive =
    Boolean(query.trim()) ||
    unitFilter !== "ALL" ||
    slaFilter !== "ALL" ||
    statusTab !== "ALL";

  function renderEmptyState() {
    if (filtersActive) {
      return <EmptyStateCard onReset={resetFilters} />;
    }
    return (
      <EmptyStateCard
        title="Belum ada berkas Tahap 10 atau pencairan FSG"
        description="Surat yang masuk review berkas atau sudah punya status keuangan akan muncul di daftar ini."
        recovery="Buka dashboard untuk melihat surat di tahap lain, atau impor CSV Baiqcore jika status pencairan sudah tersedia."
      />
    );
  }

  function fsgTone(item) {
    const fsg = item.financeStatus || "NONE";
    if (fsg === "PAID") return "done";
    if (fsg === "PROCESSING") return "warning";
    if (item.slaStatus === "overdue" && fsg === "NONE") return "overdue";
    return "neutral";
  }

  function renderFsgBadge(item) {
    const fsg = item.financeStatus || "NONE";
    if (fsg === "PAID") {
      return {
        pill: "Sudah cair",
        sub: "Pencairan tercatat. SLA berhenti.",
        subClass: "is-green-text",
      };
    }
    if (fsg === "PROCESSING") {
      return {
        pill: "Proses pencairan",
        sub: "Status keuangan, tanpa SLA.",
        subClass: "",
      };
    }
    if (fsg === "HANDED_OFF") {
      return {
        pill: "Diajukan ke FSG",
        sub: "SLA berhenti setelah serah terima FSG.",
        subClass: "",
      };
    }
    return {
      pill: "Belum diajukan",
      sub: item.stageDueDate
        ? `Jatuh tempo ${formatDate(item.stageDueDate)}`
        : "Belum diajukan ke FSG",
      subClass: item.slaStatus === "overdue" ? "is-red-text" : "",
    };
  }

  function confirmCopy() {
    if (!confirm) return null;
    if (confirm.type === "discard-import") {
      return {
        title: "Buang berkas impor?",
        impact:
          "Berkas CSV dan hasil pratinjau akan dihapus dari dialog ini. Tidak ada status surat yang berubah.",
        confirmLabel: "Buang impor",
        tone: "destructive",
      };
    }
    if (confirm.type === "commit-import") {
      return {
        title: "Terapkan impor Baiqcore?",
        impact: `Commit akan menerapkan ${importPreview?.updatedRows ?? 0} baris UPDATED dari ${importFilename || "berkas CSV"}. Baris yang sudah diterapkan tidak dibatalkan dari layar ini.`,
        confirmLabel: "Terapkan impor",
        tone: "destructive",
      };
    }
    const item = confirm.item;
    const amount = formatRupiah(item.requestedAmount);
    if (confirm.type === "handoff") {
      return {
        title: "Ajukan berkas ke FSG?",
        impact: `${item.displayNo} · ${item.applicantName} · ${amount} akan diserahkan ke FSG. SLA Tahap 10 berhenti.`,
        confirmLabel: "Ajukan ke FSG",
        tone: "primary",
      };
    }
    if (confirm.type === "return-t9") {
      return {
        title: "Kembalikan ke Tahap 9?",
        impact: `${item.displayNo} · ${item.applicantName} · ${amount} akan dikembalikan untuk perbaikan berkas. Pengajuan FSG tidak berjalan.`,
        confirmLabel: "Kembalikan ke Tahap 9",
        tone: "destructive",
      };
    }
    return {
      title: "Tandai sudah cair?",
      impact: `${item.displayNo} · ${item.applicantName} · ${amount} akan ditandai sudah cair. Status ini tercatat permanen di audit log.`,
      confirmLabel: "Tandai sudah cair",
      tone: "destructive",
    };
  }

  const dialog = confirmCopy();

  function renderRowActions(item, compact) {
    const fsg = item.financeStatus || "NONE";
    const rowBusy = busyId === item.id;
    return (
      <div className={compact ? "fsg-mc-actions" : "fsg-action-group ui-table-actions"}>
        {fsg === "NONE" && item.stage === 10 ? (
          <>
            <Button
              variant="primary"
              className="fsg-row-btn"
              disabled={!canReviewDocs || rowBusy}
              loading={rowBusy && confirm?.item?.id === item.id && confirm?.type === "handoff"}
              pendingLabel="Memproses…"
              onClick={() => setConfirm({ type: "handoff", item })}
            >
              Ajukan ke FSG
            </Button>
            <Button
              variant="destructive"
              className="fsg-row-btn"
              disabled={!canReviewDocs || rowBusy}
              onClick={() => setConfirm({ type: "return-t9", item })}
            >
              Kembalikan ke Tahap 9
            </Button>
          </>
        ) : fsg === "PAID" ? (
          <Button
            variant="secondary"
            className="fsg-row-btn"
            onClick={() => openDetail(item)}
          >
            Lihat riwayat
          </Button>
        ) : (
          <>
            {canMarkPaid ? (
              <Button
                variant="primary"
                className="fsg-row-btn"
                disabled={rowBusy}
                loading={rowBusy && confirm?.type === "mark-paid"}
                pendingLabel="Memproses…"
                onClick={() => setConfirm({ type: "mark-paid", item })}
              >
                Tandai sudah cair
              </Button>
            ) : null}
            <Button
              variant="secondary"
              className="fsg-row-btn"
              onClick={() => openDetail(item)}
            >
              Detail
            </Button>
          </>
        )}
        {fsg === "NONE" && item.stage === 10 ? (
          <Button
            variant="secondary"
            className="fsg-row-btn"
            onClick={() => openDetail(item)}
          >
            Detail
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <main className="fsg-page">
      <header className="fsg-header-row">
        <div>
          <h1 className="fsg-title">Review berkas Tahap 10 dan pencairan FSG</h1>
          <p className="fsg-lead">
            Tinjau berkas, ajukan ke FSG, atau tandai sudah cair. Setiap perubahan status meminta konfirmasi.
          </p>
        </div>
        <div className="fsg-header-actions">
          <Button
            variant="secondary"
            onClick={() => {
              setImportPreview(null);
              setImportError(null);
              setImportModalOpen(true);
            }}
          >
            Import keuangan Baiqcore
          </Button>
          <span className="access-pill only-tablet-desktop-inline-flex">
            Akses: Tim DBG dan FSG
          </span>
        </div>
      </header>

      {actionError ? (
        <InlineAlert
          tone="error"
          title="Tindakan tidak tersimpan"
          recovery="Status berkas tidak berubah. Periksa koneksi, lalu ulangi dari baris yang sama."
          actionLabel="Tutup pesan"
          onAction={() => setActionError(null)}
        >
          {actionError}
        </InlineAlert>
      ) : null}

      <section
        className="fsg-filter-card"
        aria-label="Filter Review Berkas Tahap 10"
      >
        <div className="fsg-search-row">
          <div className="fsg-search-wrap">
            <label className="fsg-field-label" htmlFor="fsg-search">
              Cari berkas
            </label>
            <Search size={16} className="fsg-search-icon" strokeWidth={1.5} aria-hidden="true" />
            <input
              id="fsg-search"
              type="search"
              className="fsg-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nomor, pemohon, atau unit"
            />
          </div>

          <div className="fsg-select-wrap">
            <label className="fsg-field-label" htmlFor="fsg-unit">
              Unit
            </label>
            <select
              id="fsg-unit"
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
            >
              <option value="ALL">Unit: Semua</option>
              <option value="CAG">Unit: CAG</option>
              <option value="CRG">Unit: CRG</option>
            </select>
            <ChevronDown size={16} className="fsg-sel-chevron" strokeWidth={1.5} aria-hidden="true" />
          </div>

          <div className="fsg-select-wrap">
            <label className="fsg-field-label" htmlFor="fsg-sla">
              SLA
            </label>
            <select
              id="fsg-sla"
              value={slaFilter}
              onChange={(e) => setSlaFilter(e.target.value)}
            >
              <option value="ALL">SLA: Semua</option>
              <option value="OVERDUE">SLA overdue</option>
              <option value="STOPPED">SLA berhenti</option>
            </select>
            <ChevronDown size={16} className="fsg-sel-chevron" strokeWidth={1.5} aria-hidden="true" />
          </div>
        </div>

        <div className="fsg-pills-row">
          <span className="fsg-pills-label fsg-only-desktop-inline">
            Hasil review dan FSG
          </span>
          {filterPills.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`fsg-filter-pill ${statusTab === p.key ? "is-active" : ""}`}
              aria-pressed={statusTab === p.key}
              onClick={() => setStatusTab(p.key)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </section>

      <section
        className="fsg-table-card fsg-only-desktop-block"
        aria-label="Tabel Review Berkas Tahap 10"
      >
        {loading ? (
          <div className="fsg-state-pad">
            <LoadingStateCard
              title="Memuat berkas Tahap 10"
              description="Mengambil surat tahap 10 dan status pencairan FSG."
              progress={44}
            />
          </div>
        ) : error ? (
          <div className="fsg-state-pad">
            <ErrorStateCard
              title="Berkas gagal dimuat"
              description={error}
              actionLabel="Coba lagi"
              onRetry={refresh}
            />
          </div>
        ) : rows.length === 0 ? (
          <div className="fsg-state-pad">
            {renderEmptyState()}
          </div>
        ) : (
          <div className="fsg-table-scroll">
            <table className="fsg-table">
              <thead>
                <tr>
                  <th>No. penyaluran dan pemohon</th>
                  <th>Unit dan nominal</th>
                  <th>Hasil review DBG</th>
                  <th>Status pencairan FSG</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => {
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
                        <div className="fsg-applicant-name" title={item.applicantName}>
                          {item.applicantName}
                        </div>
                      </td>
                      <td>
                        <div className="fsg-unit-sub">
                          Unit {item.unitCode || "—"} · {formatDate(item.receivedDate)}
                        </div>
                        <div className="fsg-amount">
                          {formatRupiah(item.requestedAmount)}
                        </div>
                      </td>
                      <td>
                        <StatusBadge tone={item.stage === 10 ? "warning" : "done"}>
                          {item.stage === 10
                            ? "Di Tahap 10: review berkas"
                            : "Lolos review DBG"}
                        </StatusBadge>
                        <div className="fsg-sub-note">
                          {item.disbursementNo
                            ? `No. penyaluran ${item.disbursementNo}`
                            : "No. penyaluran belum tersimpan"}
                        </div>
                      </td>
                      <td>
                        <StatusBadge tone={fsgTone(item)}>{badge.pill}</StatusBadge>
                        <div className={`fsg-sub-note ${badge.subClass}`}>
                          {badge.sub}
                        </div>
                      </td>
                      <td>{renderRowActions(item, false)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="fsg-table-footer">
          <p className="fsg-footer-note">
            Ajukan ke FSG, proses pencairan, dan tandai sudah cair dilakukan manual di portal.
            Status keuangan tidak memiliki target SLA.
          </p>
          <Link to="/dashboard" className="fsg-back-link">
            Kembali ke dashboard
          </Link>
        </div>
      </section>

      <section
        className="fsg-cards-responsive fsg-only-mobile-tablet"
        aria-label="Daftar Kartu FSG"
      >
        {loading ? (
          <LoadingStateCard
            title="Memuat berkas Tahap 10"
            description="Mengambil surat tahap 10 dan status pencairan FSG."
            progress={44}
          />
        ) : error ? (
          <ErrorStateCard
            title="Berkas gagal dimuat"
            description={error}
            actionLabel="Coba lagi"
            onRetry={refresh}
          />
        ) : rows.length === 0 ? (
          renderEmptyState()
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
                      {item.unitCode || "—"} · {formatRupiah(item.requestedAmount)}
                    </span>
                  </div>
                  <StatusBadge tone={fsgTone(item)}>{badge.pill}</StatusBadge>
                </div>

                <h3 className="fsg-mc-title" title={item.applicantName}>
                  {item.applicantName}
                </h3>
                <p className="fsg-mc-sub">
                  {fsg === "PAID"
                    ? "Sudah cair. SLA berhenti. Riwayat tersimpan di audit log."
                    : fsg === "PROCESSING"
                      ? "Sedang diproses pencairan FSG, tanpa SLA."
                      : fsg === "HANDED_OFF"
                        ? "Diserahkan ke FSG. SLA berhenti."
                        : `Tahap 10 · ${badge.sub}`}
                </p>

                {renderRowActions(item, true)}
              </article>
            );
          })
        )}

        <Link to="/dashboard" className="fsg-mc-back-btn">
          Kembali ke dashboard
        </Link>
      </section>

      <footer className="dash-footer only-desktop-flex">
        <div>Portal Penyaluran HCD | BSI Maslahat</div>
      </footer>

      {importModalOpen && !confirm ? (
        <Modal
          title="Import keuangan Baiqcore"
          eyebrow="Tahap 10 · FSG"
          subtitle="Unggah CSV Baiqcore, pratinjau baris yang cocok, lalu terapkan baris UPDATED."
          onClose={requestCloseImport}
          closeOnBackdrop={false}
          footer={
            <>
              <Button
                variant={importPreview?.id ? "secondary" : "primary"}
                onClick={handlePreviewBaiqcore}
                disabled={!importRows.length}
                loading={importBusy && !importPreview}
                pendingLabel="Memproses…"
              >
                Pratinjau
              </Button>
              {importPreview?.id ? (
                <Button
                  variant="primary"
                  onClick={() => setConfirm({ type: "commit-import" })}
                  disabled={importBusy}
                >
                  Terapkan impor
                </Button>
              ) : null}
            </>
          }
        >
          <label className="modal-field">
            <span>Berkas CSV Baiqcore *</span>
            <span
              className="modal-dropzone"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (importBusy) return;
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileSelected({ target: { files: [file] } });
              }}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                aria-label="Pilih berkas CSV Baiqcore"
                onChange={handleFileSelected}
                disabled={importBusy}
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
                  : "Kolom: Nomor Surat, Status, Nominal, Tanggal, Referensi. Hanya CSV."}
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
            <InlineAlert
              tone="info"
              recovery="Jalankan pratinjau dulu. Commit tetap terkunci sampai pratinjau berhasil."
            >
              Pratinjau tidak mengubah surat. Hanya baris berstatus UPDATED yang diterapkan saat commit.
            </InlineAlert>
          )}

          {importError ? (
            <InlineAlert
              tone="error"
              title="Impor belum bisa dilanjutkan"
              recovery="Perbaiki atau ganti berkas CSV, lalu jalankan pratinjau lagi."
            >
              {importError}
            </InlineAlert>
          ) : null}
        </Modal>
      ) : null}

      {dialog ? (
        <ConfirmDialog
          title={dialog.title}
          impact={dialog.impact}
          confirmLabel={dialog.confirmLabel}
          tone={dialog.tone}
          busy={confirmBusy}
          onCancel={() => {
            if (!confirmBusy) setConfirm(null);
          }}
          onConfirm={runConfirmedAction}
        />
      ) : null}

      {toastMsg ? (
        <div className="ui-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </main>
  );
}
