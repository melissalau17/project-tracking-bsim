import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useHcd } from "../context/HcdContext";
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
import StatusBadge from "../components/StatusBadge";
import { formatDate, formatRupiah, hasAnyRole } from "../lib/hcd";
import "../styles/ops-pages.css";
import "../styles/direksi-berkas.css";

const BOARD_REASONS = [
  { value: "TIDAK_SESUAI_KEBIJAKAN", label: "Tidak sesuai kebijakan penyaluran" },
  { value: "ANGGARAN_TIDAK_TERSEDIA", label: "Anggaran tidak tersedia" },
  { value: "DOKUMEN_TIDAK_LENGKAP", label: "Dokumen pendukung tidak lengkap" },
];

const DECISION_OPTIONS = [
  { value: "APPROVED", label: "Setujui, lanjut berkas pencairan tahap 9" },
  { value: "DEFERRED", label: "Tunda, tetap di tahap 8" },
  { value: "RETURNED", label: "Kembalikan ke review risiko tahap 7" },
  { value: "REJECTED", label: "Tolak pengajuan" },
];

const FIELD_IDS = {
  decision: "direksi-decision",
  amount: "direksi-amount",
  reason: "direksi-reason",
  note: "direksi-note",
};

function parseAmount(value) {
  return Number(String(value || "").replace(/[^0-9]/g, "")) || 0;
}

function formatAmountInput(value) {
  const digits = String(value || "").replace(/[^0-9]/g, "");
  if (!digits) return "";
  return Number(digits).toLocaleString("id-ID");
}

function staffError(err, fallback) {
  const msg = typeof err?.message === "string" ? err.message.trim() : "";
  if (!msg || /\/api\/|https?:\/\//i.test(msg)) return fallback;
  return msg;
}

function statusTone(row) {
  if (row.recordStatus === "REJECTED") return "overdue";
  if (row.stage === 8) return "warning";
  return "done";
}

function statusLabel(row) {
  if (row.recordStatus === "REJECTED") return "Ditolak";
  return `Tahap ${row.stage}, ${row.stageMeta?.name || "Direksi"}`;
}

export default function DireksiBerkasPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    submissions,
    boardDecide,
    uploadDocs,
    addNote,
    loading,
    error,
    refresh,
  } = useHcd();

  const [search, setSearch] = useState("");
  const [chipFilter, setChipFilter] = useState("all");
  const [boardRow, setBoardRow] = useState(null);
  const [decision, setDecision] = useState("");
  const [approvedAmount, setApprovedAmount] = useState("");
  const [initialAmount, setInitialAmount] = useState("");
  const [reasonCode, setReasonCode] = useState("");
  const [note, setNote] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [summary, setSummary] = useState([]);
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [leaveGuard, setLeaveGuard] = useState(false);

  const canDecide = hasAnyRole(user, ["DIREKSI"]);
  const canUploadDocs = hasAnyRole(user, ["PIC_ASESMEN"]);
  const parsedAmount = parseAmount(approvedAmount);
  const filtersActive = Boolean(search.trim()) || chipFilter !== "all";

  const rows = useMemo(
    () =>
      submissions.filter(
        (s) =>
          (s.recordStatus === "ACTIVE" && (s.stage === 8 || s.stage === 9)) ||
          s.recordStatus === "REJECTED",
      ),
    [submissions],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (chipFilter === "T8" && row.stage !== 8) return false;
      if (chipFilter === "T9" && row.stage !== 9) return false;
      if (chipFilter === "rejected" && row.recordStatus !== "REJECTED")
        return false;
      if (!q) return true;
      const hay = `${row.displayNo} ${row.applicantName} ${row.disbursementNo || ""}`;
      return hay.toLowerCase().includes(q);
    });
  }, [rows, search, chipFilter]);

  const boardDirty = Boolean(
    boardRow &&
      (decision ||
        reasonCode ||
        note.trim() ||
        approvedAmount !== initialAmount),
  );

  function showToast(message) {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }

  function openBoard(row) {
    const amount = formatAmountInput(row.requestedAmount || "");
    setBoardRow(row);
    setDecision("");
    setApprovedAmount(amount);
    setInitialAmount(amount);
    setReasonCode("");
    setNote("");
    setFieldErrors({});
    setSummary([]);
    setAttempted(false);
    setActionError(null);
  }

  function closeBoard() {
    if (saving) return;
    setBoardRow(null);
    setFieldErrors({});
    setSummary([]);
    setAttempted(false);
  }

  function requestCloseBoard() {
    if (saving) return;
    if (!boardDirty) {
      closeBoard();
      return;
    }
    setLeaveGuard(true);
  }

  function fieldMessage(field, forSubmit) {
    if (field === "decision" && forSubmit && !decision) {
      return "Pilih keputusan direksi.";
    }
    if (field === "amount" && decision === "APPROVED") {
      if (!approvedAmount.trim()) {
        return forSubmit ? "Isi nominal disetujui, contoh 15.000.000." : null;
      }
      if (!parsedAmount) {
        return "Nominal disetujui wajib lebih besar dari 0.";
      }
    }
    if (field === "reason" && forSubmit && decision === "REJECTED" && !reasonCode) {
      return "Pilih kode alasan penolakan.";
    }
    if (field === "note" && decision === "REJECTED") {
      if (!note.trim()) {
        return forSubmit ? "Isi catatan penolakan." : null;
      }
    }
    return null;
  }

  function collectErrors(forSubmit) {
    const fields = ["decision"];
    if (decision === "APPROVED") fields.push("amount");
    if (decision === "REJECTED") fields.push("reason", "note");
    const next = {};
    const nextSummary = [];
    fields.forEach((field) => {
      const message = fieldMessage(field, forSubmit);
      if (message) {
        next[field] = message;
        nextSummary.push({ id: FIELD_IDS[field], message });
      }
    });
    return { next, nextSummary };
  }

  function requestBoardDecision() {
    setActionError(null);
    setAttempted(true);
    const { next, nextSummary } = collectErrors(true);
    setFieldErrors(next);
    setSummary(nextSummary);
    if (nextSummary.length) return;
    if (!canDecide) {
      setActionError("Hanya direksi yang dapat memutuskan pengajuan ini.");
      return;
    }
    setConfirm({ kind: "board" });
  }

  async function handleBoardDecision() {
    if (!boardRow) return;
    setSaving(true);
    setBusyId(boardRow.id);
    try {
      if (decision === "APPROVED") {
        await boardDecide(boardRow.id, "APPROVED", {
          approvedAmount: parsedAmount,
        });
        if (note.trim()) {
          await addNote(boardRow.id, `Catatan direksi: ${note.trim()}`);
        }
        showToast(
          `${boardRow.displayNo} disetujui direksi, ${formatRupiah(parsedAmount)}, dan lanjut ke berkas pencairan tahap 9.`,
        );
      } else if (decision === "DEFERRED") {
        await boardDecide(boardRow.id, "DEFERRED");
        if (note.trim()) {
          await addNote(boardRow.id, `Ditunda direksi: ${note.trim()}`);
        }
        showToast(`${boardRow.displayNo} ditunda direksi. Surat tetap di tahap 8.`);
      } else if (decision === "RETURNED") {
        await boardDecide(boardRow.id, "RETURNED");
        if (note.trim()) {
          await addNote(boardRow.id, `Dikembalikan direksi: ${note.trim()}`);
        }
        showToast(
          `${boardRow.displayNo} dikembalikan ke review risiko DBG, tahap 7.`,
        );
      } else {
        await boardDecide(boardRow.id, "REJECTED", {
          rejectionReasonCode: reasonCode,
          rejectionNotes: note.trim(),
        });
        showToast(`${boardRow.displayNo} ditolak direksi dan diarsipkan.`);
      }
      setConfirm(null);
      closeBoard();
    } catch (err) {
      setConfirm(null);
      setActionError(
        staffError(
          err,
          "Keputusan direksi gagal disimpan. Status berkas tidak berubah. Coba lagi dari baris yang sama.",
        ),
      );
    } finally {
      setSaving(false);
      setBusyId(null);
    }
  }

  function requestUploadDocs(row) {
    setActionError(null);
    setConfirm({ kind: "upload", row });
  }

  async function handleUploadDocs() {
    const row = confirm?.row;
    if (!row) return;
    setSaving(true);
    setBusyId(row.id);
    try {
      await uploadDocs(row.id);
      setConfirm(null);
      showToast(`${row.displayNo} dikirim ke review berkas pencairan, tahap 10.`);
    } catch (err) {
      setConfirm(null);
      setActionError(
        staffError(
          err,
          "Berkas gagal dikirim ke tahap 10. Status tidak berubah. Coba lagi dari baris yang sama.",
        ),
      );
    } finally {
      setSaving(false);
      setBusyId(null);
    }
  }

  async function runConfirm() {
    if (confirm?.kind === "board") await handleBoardDecision();
    if (confirm?.kind === "upload") await handleUploadDocs();
  }

  const confirmCopy = (() => {
    if (confirm?.kind === "board" && boardRow) {
      if (decision === "APPROVED") {
        return {
          title: `Setujui ${boardRow.displayNo}?`,
          impact: `${boardRow.applicantName} disetujui ${formatRupiah(parsedAmount)} dan lanjut ke berkas pencairan tahap 9.`,
          confirmLabel: "Setujui pengajuan",
          tone: "primary",
        };
      }
      if (decision === "DEFERRED") {
        return {
          title: `Tunda ${boardRow.displayNo}?`,
          impact: `${boardRow.applicantName} tetap di tahap 8. Keputusan ini tercatat di riwayat berkas.`,
          confirmLabel: "Tunda pengajuan",
          tone: "primary",
        };
      }
      if (decision === "RETURNED") {
        return {
          title: `Kembalikan ${boardRow.displayNo}?`,
          impact: `${boardRow.applicantName} kembali ke review risiko DBG, tahap 7.`,
          confirmLabel: "Kembalikan ke tahap 7",
          tone: "destructive",
        };
      }
      return {
        title: `Tolak ${boardRow.displayNo}?`,
        impact: `${boardRow.applicantName} ditolak direksi dan diarsipkan.`,
        confirmLabel: "Tolak pengajuan",
        tone: "destructive",
      };
    }
    if (confirm?.kind === "upload" && confirm.row) {
      return {
        title: `Kirim ${confirm.row.displayNo} ke tahap 10?`,
        impact: `${confirm.row.applicantName}, ${formatRupiah(confirm.row.requestedAmount)}, masuk review berkas pencairan.`,
        confirmLabel: "Kirim ke tahap 10",
        tone: "primary",
      };
    }
    return {
      title: "",
      impact: "",
      confirmLabel: "Lanjutkan",
      tone: "primary",
    };
  })();

  const showBoardModal = Boolean(boardRow) && !confirm && !leaveGuard;
  const t8Count = rows.filter(
    (r) => r.stage === 8 && r.recordStatus === "ACTIVE",
  ).length;
  const t9Count = rows.filter(
    (r) => r.stage === 9 && r.recordStatus === "ACTIVE",
  ).length;
  const rejectedCount = rows.filter((r) => r.recordStatus === "REJECTED").length;

  function rowBusy(row) {
    return busyId === row.id;
  }

  function renderActions(row, stacked) {
    const isRejected = row.recordStatus === "REJECTED";
    const busy = rowBusy(row);
    return (
      <div className={stacked ? "ops-mobile-actions" : "ops-actions-cell"}>
        {row.stage === 8 && !isRejected ? (
          <Button
            variant="primary"
            disabled={!canDecide || Boolean(busyId)}
            onClick={() => openBoard(row)}
          >
            Putuskan
          </Button>
        ) : null}
        {row.stage === 9 && !isRejected ? (
          <Button
            variant="primary"
            disabled={!canUploadDocs || Boolean(busyId)}
            loading={busy}
            pendingLabel="Mengirim berkas"
            onClick={() => requestUploadDocs(row)}
          >
            Kirim ke tahap 10
          </Button>
        ) : null}
        <Button
          variant="secondary"
          onClick={() => navigate(`/pengajuan/${row.slug}`)}
        >
          {isRejected ? "Riwayat" : "Detail"}
        </Button>
      </div>
    );
  }

  return (
    <div className="ops-page direksi-page">
      <div className="ops-back-row">
        <button
          type="button"
          className="ops-back-pill"
          onClick={() => navigate("/dashboard")}
        >
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Kembali ke
          dashboard
        </button>
        <span className="ops-access-pill">Direksi dan PIC asesmen, tahap 8–9</span>
      </div>

      <div className="ops-title-block">
        <h1 className="ops-title">Antrean direksi dan berkas</h1>
        <p className="ops-subtitle">
          Direksi memutuskan di tahap 8. PIC mengirim berkas pencairan ke review
          berkas tahap 10.
        </p>
        <p className="ops-access-pill ops-only-mobile">
          Direksi dan PIC asesmen, tahap 8–9
        </p>
      </div>

      {actionError ? (
        <InlineAlert
          tone="error"
          title="Tindakan belum tersimpan"
          recovery="Periksa isian atau koneksi, lalu coba lagi dari baris yang sama. Status berkas tidak berubah."
        >
          {actionError}
        </InlineAlert>
      ) : null}

      <div className="ops-filter-bar">
        <div className="ops-search-box">
          <Search
            size={16}
            className="ops-search-icon"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            type="search"
            className="ops-search-input"
            placeholder="Cari nomor atau pemohon"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Cari berkas direksi"
          />
        </div>

        <div className="ops-chip-row">
          <button
            type="button"
            className={`ops-chip ${chipFilter === "all" ? "is-active" : ""}`}
            onClick={() => setChipFilter("all")}
          >
            Semua ({rows.length})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === "T8" ? "is-active" : ""}`}
            onClick={() => setChipFilter("T8")}
          >
            Keputusan direksi ({t8Count})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === "T9" ? "is-active" : ""}`}
            onClick={() => setChipFilter("T9")}
          >
            Berkas pencairan ({t9Count})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === "rejected" ? "is-active" : ""}`}
            onClick={() => setChipFilter("rejected")}
          >
            Ditolak ({rejectedCount})
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingStateCard
          title="Memuat berkas direksi dan pencairan"
          description="Mengambil surat tahap 8 sampai 9 dari server HCD."
        />
      ) : error ? (
        <ErrorStateCard
          title="Data direksi dan berkas gagal dimuat"
          description={error}
          recovery="Periksa sesi atau koneksi, lalu muat ulang antrean."
          actionLabel="Coba lagi"
          onRetry={refresh}
        />
      ) : filtered.length === 0 ? (
        <EmptyStateCard
          title={
            rows.length === 0
              ? "Belum ada surat di tahap 8 sampai 9"
              : "Tidak ada surat yang cocok"
          }
          description={
            rows.length === 0
              ? "Surat masuk ke tahap ini setelah asmen unit meneruskan hasil review risiko ke direksi."
              : "Filter yang dipilih belum menemukan berkas."
          }
          recovery={
            rows.length === 0
              ? "Tunggu asmen unit meneruskan berkas, atau muat ulang antrean."
              : "Ubah kata kunci atau reset filter untuk melihat semua surat."
          }
          actionLabel={rows.length > 0 && filtersActive ? "Reset filter" : "Muat ulang"}
          onReset={
            rows.length > 0 && filtersActive
              ? () => {
                  setSearch("");
                  setChipFilter("all");
                }
              : refresh
          }
        />
      ) : (
        <>
          <div className="ops-table-card ops-table-wrap">
            <table className="ops-table">
              <thead>
                <tr>
                  <th>Nomor penyaluran dan pemohon</th>
                  <th>Unit dan plafon</th>
                  <th>Tahap saat ini</th>
                  <th>Nomor penyaluran dan SLA</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const isRejected = row.recordStatus === "REJECTED";
                  return (
                    <tr key={row.id}>
                      <td>
                        <div className="ops-code" title={row.displayNo}>
                          {row.displayNo}
                        </div>
                        <div className="ops-strong direksi-ellipsis" title={row.applicantName}>
                          {row.applicantName}
                        </div>
                      </td>
                      <td>
                        <div className="ops-subline">
                          Unit {row.unitCode || "—"} ·{" "}
                          {row.picName || "PIC belum tercatat"}
                        </div>
                        <div className="ops-strong">
                          {formatRupiah(row.requestedAmount)}
                        </div>
                      </td>
                      <td>
                        <StatusBadge tone={statusTone(row)}>
                          {statusLabel(row)}
                        </StatusBadge>
                        <div className="ops-subline">
                          {row.stage === 8
                            ? "Menunggu keputusan direksi"
                            : isRejected
                              ? "Diarsipkan"
                              : "Berkas pencairan"}
                        </div>
                      </td>
                      <td>
                        <div className="ops-strong">
                          {row.disbursementNo || "Belum diisi"}
                        </div>
                        <div
                          className={`ops-sla${
                            row.slaStatus === "overdue"
                              ? " is-overdue"
                              : row.slaStatus === "warning"
                                ? " is-warning"
                                : row.slaStatus === "done"
                                  ? " is-done"
                                  : ""
                          }`}
                        >
                          {row.slaBadge}
                        </div>
                        <div className="ops-subline">{row.slaDetail}</div>
                      </td>
                      <td>{renderActions(row, false)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="ops-mobile-cards">
            {filtered.map((row) => {
              const isRejected = row.recordStatus === "REJECTED";
              return (
                <div key={row.id} className="ops-mobile-card">
                  <div className="ops-mobile-top">
                    <div>
                      <div className="ops-code" title={row.displayNo}>
                        {row.displayNo}
                      </div>
                      <div className="ops-strong direksi-ellipsis" title={row.applicantName}>
                        {row.applicantName}
                      </div>
                    </div>
                    <StatusBadge tone={statusTone(row)}>
                      {isRejected ? "Ditolak" : `Tahap ${row.stage}`}
                    </StatusBadge>
                  </div>
                  <div className="ops-mobile-meta">
                    <span>
                      Unit {row.unitCode || "—"} ·{" "}
                      {formatRupiah(row.requestedAmount)}
                    </span>
                    <span
                      className={`ops-sla${
                        row.slaStatus === "overdue"
                          ? " is-overdue"
                          : row.slaStatus === "warning"
                            ? " is-warning"
                            : row.slaStatus === "done"
                              ? " is-done"
                              : ""
                      }`}
                    >
                      {row.slaBadge || row.slaDetail}
                    </span>
                  </div>
                  {renderActions(row, true)}
                </div>
              );
            })}
          </div>
        </>
      )}

      {showBoardModal ? (
        <Modal
          title={`Keputusan direksi ${boardRow.displayNo}`}
          eyebrow="Tahap 8, direksi"
          subtitle={
            <>
              {boardRow.applicantName} · Unit {boardRow.unitCode || "—"} · usulan{" "}
              {formatRupiah(boardRow.requestedAmount)}
            </>
          }
          onClose={requestCloseBoard}
          closeOnBackdrop={false}
          labelledBy="direksi-board-title"
        >
          <Form
            errors={summary}
            summaryTitle="Periksa keputusan direksi berikut"
            submitting={saving}
            onSubmit={requestBoardDecision}
          >
            <p className="direksi-required-legend">Kolom bertanda * wajib diisi.</p>
            <FormField
              id={FIELD_IDS.decision}
              label="Keputusan direksi"
              required
              helper="Pilih keputusan sebelum menyimpan."
              error={fieldErrors.decision}
            >
              <PlaceholderSelect
                value={decision}
                onChange={(value) => {
                  setDecision(value);
                  setFieldErrors((prev) => {
                    const next = { ...prev };
                    delete next.decision;
                    return next;
                  });
                }}
                placeholder="Pilih keputusan"
                options={DECISION_OPTIONS}
                required
              />
            </FormField>

            {decision === "APPROVED" ? (
              <FormField
                id={FIELD_IDS.amount}
                label="Nominal disetujui"
                required
                helper="Boleh memakai titik ribuan. Nilai terbaca ditampilkan di bawah."
                error={fieldErrors.amount}
              >
                <input
                  type="text"
                  inputMode="numeric"
                  className="ui-input"
                  value={approvedAmount}
                  onChange={(e) =>
                    setApprovedAmount(formatAmountInput(e.target.value))
                  }
                  onBlur={() => {
                    if (approvedAmount.trim() || attempted) {
                      const message = fieldMessage("amount", true);
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        if (message) next.amount = message;
                        else delete next.amount;
                        return next;
                      });
                    }
                  }}
                  placeholder="Contoh: 15.000.000"
                />
              </FormField>
            ) : null}

            {decision === "APPROVED" ? (
              <p className="direksi-amount-readout">
                Nilai terbaca: {formatRupiah(parsedAmount)}
              </p>
            ) : null}

            {decision === "REJECTED" ? (
              <FormField
                id={FIELD_IDS.reason}
                label="Kode alasan penolakan"
                required
                error={fieldErrors.reason}
              >
                <PlaceholderSelect
                  value={reasonCode}
                  onChange={setReasonCode}
                  placeholder="Pilih alasan penolakan"
                  options={BOARD_REASONS}
                  required
                />
              </FormField>
            ) : null}

            <FormField
              id={FIELD_IDS.note}
              label="Catatan direksi"
              required={decision === "REJECTED"}
              optional={decision !== "REJECTED"}
              helper={
                decision === "REJECTED"
                  ? "Catatan penolakan wajib diisi."
                  : "Contoh: disetujui sesuai rekomendasi tim DBG."
              }
              error={fieldErrors.note}
            >
              <textarea
                className="ui-textarea"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                onBlur={() => {
                  if (decision === "REJECTED" && (note.trim() || attempted)) {
                    const message = fieldMessage("note", true);
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      if (message) next.note = message;
                      else delete next.note;
                      return next;
                    });
                  }
                }}
                placeholder="Contoh: disetujui sesuai rekomendasi tim DBG."
              />
            </FormField>

            <div className="modal-summary">
              <div className="modal-summary-item">
                <dt>Nomor penyaluran</dt>
                <dd>{boardRow.disbursementNo || "Belum diisi"}</dd>
              </div>
              <div className="modal-summary-item">
                <dt>Jatuh tempo tahap 8</dt>
                <dd>
                  {boardRow.stageDueDate ? formatDate(boardRow.stageDueDate) : "—"}
                </dd>
              </div>
            </div>

            {!canDecide ? (
              <InlineAlert
                tone="warning"
                title="Keputusan terkunci"
                recovery="Masuk dengan akun Direksi untuk menyimpan keputusan tahap 8."
              >
                Hanya direksi yang dapat memutuskan pengajuan ini.
              </InlineAlert>
            ) : null}

            <div className="modal-actions">
              <Button
                variant="secondary"
                onClick={requestCloseBoard}
                disabled={saving}
              >
                Batal
              </Button>
              <Button
                variant={
                  decision === "REJECTED" || decision === "RETURNED"
                    ? "destructive"
                    : "primary"
                }
                type="submit"
                loading={saving}
                pendingLabel="Menyimpan keputusan"
                disabled={!canDecide}
              >
                Simpan keputusan
              </Button>
            </div>
          </Form>
        </Modal>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirmCopy.title}
        impact={confirmCopy.impact}
        confirmLabel={confirmCopy.confirmLabel}
        tone={confirmCopy.tone}
        busy={saving}
        onCancel={() => {
          if (!saving) setConfirm(null);
        }}
        onConfirm={runConfirm}
      />

      <ConfirmDialog
        open={leaveGuard}
        title="Tinggalkan isian yang belum disimpan?"
        impact="Perubahan di dialog keputusan akan hilang jika Anda menutupnya sekarang."
        confirmLabel="Tinggalkan isian"
        cancelLabel="Tetap di dialog"
        tone="destructive"
        onCancel={() => setLeaveGuard(false)}
        onConfirm={() => {
          setLeaveGuard(false);
          closeBoard();
        }}
      />

      {toast ? (
        <div className="ui-toast" role="status">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
