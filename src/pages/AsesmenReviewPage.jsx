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
import "../styles/asesmen-review.css";

const DECISION_OPTIONS = [
  { value: "APPROVED", label: "Setujui, lanjut review risiko tahap 7" },
  { value: "REVISION", label: "Kembalikan ke PIC, tahap 5" },
  { value: "REJECTED", label: "Tolak pengajuan" },
];

const REJECTION_REASONS = [
  { value: "SYARAT_TIDAK_TERPENUHI", label: "Persyaratan administrasi tidak terpenuhi" },
  { value: "DOKUMEN_TIDAK_VALID", label: "Dokumen pendukung tidak valid" },
  { value: "PROPOSAL_GANDA", label: "Proposal ganda pada tahun berjalan" },
  { value: "TIDAK_SESUAI_PROGRAM", label: "Tidak sesuai kriteria program" },
];

const DECISION_COPY = {
  APPROVED: {
    hint: "Menyetujui hasil asesmen beserta nomor penyaluran. Surat masuk review risiko DBG, tahap 7.",
  },
  REVISION: {
    hint: "Mengembalikan hasil asesmen untuk revisi. Surat kembali ke asesmen PIC, tahap 5.",
  },
  REJECTED: {
    hint: "Menolak hasil asesmen. Surat diarsipkan dan SLA berhenti.",
  },
};

const FIELD_IDS = {
  score: "asesmen-score",
  categoryId: "asesmen-category",
  decision: "asesmen-decision",
  disbursementNo: "asesmen-disbursement",
  reasonCode: "asesmen-reason",
  note: "asesmen-note",
};

function staffError(err, fallback) {
  const msg = typeof err?.message === "string" ? err.message.trim() : "";
  if (!msg || /\/api\/|https?:\/\//i.test(msg)) return fallback;
  return msg;
}

function actionKind(row) {
  if (!row) return null;
  if (row.recordStatus === "REJECTED") return "reopen";
  if (row.stage === 4) return "accept";
  if (row.stage === 5) return "score";
  if (row.riskReviewStatus === "PASSED") return "forward";
  return "review";
}

function asesmenStateOf(row) {
  if (row.recordStatus === "REJECTED") {
    return {
      key: "rejected",
      label: "Ditolak, arsip",
      sub: "SLA berhenti",
      tone: "overdue",
    };
  }
  if (row.stage === 4) {
    return {
      key: "t4",
      label: "Menunggu terima tugas",
      sub: "PIC menerima penugasan tanpa skor",
      tone: "warning",
    };
  }
  if (row.stage === 5) {
    return {
      key: "t5",
      label: "Asesmen PIC",
      sub: "Skor 0 sampai 100 dikirim ke asmen",
      tone: "warning",
    };
  }
  if (row.riskReviewStatus === "PASSED") {
    return {
      key: "passed",
      label: "Risiko lolos, siap direksi",
      sub: "Asmen dapat meneruskan ke tahap 8",
      tone: "done",
    };
  }
  return {
    key: "t6",
    label: "Review asmen",
    sub: "Setujui, kembalikan, atau tolak hasil asesmen",
    tone: "warning",
  };
}

export default function AsesmenReviewPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    submissions,
    submitAssessment,
    reviewAssessment,
    forwardToBoard,
    reopenApplication,
    addNote,
    loading,
    error,
    refresh,
  } = useHcd();

  const [search, setSearch] = useState("");
  const [chipFilter, setChipFilter] = useState("all");
  const [actionRow, setActionRow] = useState(null);
  const [reopenTarget, setReopenTarget] = useState(null);
  const [score, setScore] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [decision, setDecision] = useState("");
  const [disbursementNo, setDisbursementNo] = useState("");
  const [reasonCode, setReasonCode] = useState("");
  const [note, setNote] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [summary, setSummary] = useState([]);
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [leaveGuard, setLeaveGuard] = useState(false);

  const canAssess = hasAnyRole(user, ["PIC_ASESMEN"]);
  const canReview = hasAnyRole(user, ["ASMEN"]);
  const canReopen = hasAnyRole(user, ["ASMEN", "ADMIN_BSIM"]);
  const filtersActive = Boolean(search.trim()) || chipFilter !== "all";
  const kind = actionKind(actionRow);

  const rows = useMemo(
    () =>
      submissions.filter(
        (s) =>
          (s.recordStatus === "ACTIVE" && [4, 5, 6].includes(s.stage)) ||
          s.recordStatus === "REJECTED",
      ),
    [submissions],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (chipFilter === "T4" && !(row.stage === 4 && row.recordStatus === "ACTIVE")) {
        return false;
      }
      if (chipFilter === "T5" && !(row.stage === 5 && row.recordStatus === "ACTIVE")) {
        return false;
      }
      if (chipFilter === "T6" && !(row.stage === 6 && row.recordStatus === "ACTIVE")) {
        return false;
      }
      if (chipFilter === "rejected" && row.recordStatus !== "REJECTED") return false;
      if (chipFilter === "overdue" && row.slaStatus !== "overdue") return false;
      if (!q) return true;
      const hay = `${row.displayNo} ${row.disbursementNo || ""} ${row.applicantName} ${row.picName || ""} ${row.subject}`;
      return hay.toLowerCase().includes(q);
    });
  }, [rows, search, chipFilter]);

  const actionDirty = useMemo(() => {
    if (!actionRow) return false;
    if (kind === "accept" || kind === "forward") return Boolean(note.trim());
    if (kind === "score") {
      return Boolean(
        score !== "" ||
          categoryId !== (actionRow.programCategoryId || "") ||
          note.trim(),
      );
    }
    if (kind === "review") {
      return Boolean(
        decision ||
          disbursementNo.trim() !== (actionRow.disbursementNo || "") ||
          reasonCode ||
          note.trim(),
      );
    }
    return false;
  }, [
    actionRow,
    kind,
    note,
    score,
    categoryId,
    decision,
    disbursementNo,
    reasonCode,
  ]);

  const canActOnTarget = Boolean(actionRow) && (
    (kind === "accept" || kind === "score" ? canAssess : false) ||
    ((kind === "review" || kind === "forward") && canReview)
  );

  function showToast(message) {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }

  function openAction(row) {
    setActionRow(row);
    setScore("");
    setCategoryId(row.programCategoryId || "");
    setDecision("");
    setDisbursementNo(row.disbursementNo || "");
    setReasonCode("");
    setNote("");
    setFieldErrors({});
    setSummary([]);
    setAttempted(false);
    setActionError(null);
    setConfirmOpen(false);
    setLeaveGuard(false);
  }

  function closeAction(force = false) {
    if (saving && !force) return;
    setActionRow(null);
    setScore("");
    setCategoryId("");
    setDecision("");
    setDisbursementNo("");
    setReasonCode("");
    setNote("");
    setFieldErrors({});
    setSummary([]);
    setAttempted(false);
    setConfirmOpen(false);
    setLeaveGuard(false);
  }

  function requestCloseAction() {
    if (saving) return;
    if (!actionDirty) {
      closeAction();
      return;
    }
    setLeaveGuard(true);
  }

  function fieldMessage(field, forSubmit) {
    if (kind === "score" && field === "score") {
      const numericScore = Number(score);
      if (forSubmit && score === "") return "Isi skor asesmen 0 sampai 100.";
      if (
        score !== "" &&
        (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > 100)
      ) {
        return "Skor asesmen wajib berupa angka 0 sampai 100.";
      }
    }
    if (kind === "review" && field === "decision" && forSubmit && !decision) {
      return "Pilih keputusan review asesmen.";
    }
    if (
      kind === "review" &&
      field === "disbursementNo" &&
      decision === "APPROVED" &&
      forSubmit &&
      !disbursementNo.trim()
    ) {
      return "Nomor penyaluran wajib diisi untuk menyetujui hasil asesmen.";
    }
    if (
      kind === "review" &&
      field === "reasonCode" &&
      decision === "REJECTED" &&
      forSubmit &&
      !reasonCode
    ) {
      return "Pilih kode alasan penolakan.";
    }
    if (kind === "review" && field === "note") {
      if (decision === "REJECTED" && !note.trim()) {
        return forSubmit ? "Catatan penolakan wajib diisi." : null;
      }
      if (decision === "REVISION" && !note.trim()) {
        return forSubmit ? "Isi catatan revisi untuk PIC." : null;
      }
    }
    return null;
  }

  function collectErrors(forSubmit) {
    const fields = [];
    if (kind === "score") fields.push("score");
    if (kind === "review") {
      fields.push("decision");
      if (decision === "APPROVED") fields.push("disbursementNo");
      if (decision === "REJECTED") fields.push("reasonCode", "note");
      if (decision === "REVISION") fields.push("note");
    }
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

  function requestAction() {
    setActionError(null);
    setAttempted(true);
    const { next, nextSummary } = collectErrors(true);
    setFieldErrors(next);
    setSummary(nextSummary);
    if (nextSummary.length) return;
    if (!canActOnTarget) {
      setActionError(
        kind === "accept" || kind === "score"
          ? "Hanya PIC asesmen yang ditugaskan dapat menyimpan tindakan tahap ini."
          : "Hanya asmen unit yang dapat menyimpan review asesmen tahap 6.",
      );
      return;
    }
    setConfirmOpen(true);
  }

  async function submitAction() {
    if (!actionRow) return;
    setSaving(true);
    setBusyId(actionRow.id);
    try {
      if (kind === "accept") {
        await submitAssessment(actionRow.id);
        if (note.trim()) {
          await addNote(actionRow.id, `PIC menerima penugasan: ${note.trim()}`);
        }
        showToast(
          `${actionRow.displayNo} diterima PIC. Surat masuk tahap 5, asesmen, tanpa skor.`,
        );
      } else if (kind === "score") {
        const numericScore = Number(score);
        await submitAssessment(actionRow.id, {
          score: numericScore,
          programCategoryId: categoryId.trim() || undefined,
        });
        if (note.trim()) {
          await addNote(actionRow.id, `Hasil asesmen PIC: ${note.trim()}`);
        }
        showToast(
          `${actionRow.displayNo} dikirim ke review asmen, tahap 6, dengan skor ${numericScore}.`,
        );
      } else if (kind === "forward") {
        await forwardToBoard(actionRow.id);
        if (note.trim()) {
          await addNote(actionRow.id, `Diteruskan ke Direksi: ${note.trim()}`);
        }
        showToast(`${actionRow.displayNo} diteruskan ke direksi, tahap 8.`);
      } else {
        const payload =
          decision === "APPROVED"
            ? { disbursementNo: disbursementNo.trim() }
            : decision === "REJECTED"
              ? {
                  rejectionReasonCode: reasonCode,
                  rejectionNotes: note.trim(),
                }
              : {};
        await reviewAssessment(actionRow.id, decision, payload);
        if (note.trim() && decision !== "REJECTED") {
          await addNote(
            actionRow.id,
            `Catatan review asesmen (${decision}): ${note.trim()}`,
          );
        }
        showToast(
          decision === "APPROVED"
            ? `${actionRow.displayNo} disetujui dan diteruskan ke review risiko DBG, tahap 7.`
            : decision === "REVISION"
              ? `${actionRow.displayNo} dikembalikan ke PIC untuk revisi, tahap 5.`
              : `${actionRow.displayNo} ditolak dan diarsipkan.`,
        );
      }
      setConfirmOpen(false);
      closeAction(true);
    } catch (err) {
      setConfirmOpen(false);
      setActionError(
        staffError(
          err,
          "Hasil asesmen gagal disimpan. Status berkas tidak berubah. Coba lagi dari baris yang sama.",
        ),
      );
    } finally {
      setSaving(false);
      setBusyId(null);
    }
  }

  async function submitReopen() {
    if (!reopenTarget) return;
    setSaving(true);
    setBusyId(reopenTarget.id);
    try {
      await reopenApplication(reopenTarget.id, "Dokumen dilengkapi oleh pemohon.");
      showToast(`${reopenTarget.displayNo} dibuka kembali ke tahap 5, asesmen PIC.`);
      setReopenTarget(null);
    } catch (err) {
      setReopenTarget(null);
      setActionError(
        staffError(
          err,
          "Berkas gagal dibuka kembali. Status arsip tidak berubah. Coba lagi dari baris yang sama.",
        ),
      );
    } finally {
      setSaving(false);
      setBusyId(null);
    }
  }

  const confirmCopy = (() => {
    const no = actionRow?.displayNo || "";
    const who = actionRow?.applicantName || "";
    const amount = formatRupiah(actionRow?.requestedAmount);
    if (kind === "accept") {
      return {
        title: `Terima penugasan ${no}?`,
        impact: `${who}, ${amount}, masuk tahap 5, asesmen, tanpa skor.`,
        confirmLabel: "Terima tugas",
        tone: "primary",
      };
    }
    if (kind === "score") {
      return {
        title: `Kirim hasil asesmen ${no}?`,
        impact: `${who}, ${amount}, skor ${score}, masuk review asmen tahap 6.`,
        confirmLabel: "Kirim hasil",
        tone: "primary",
      };
    }
    if (kind === "forward") {
      return {
        title: `Teruskan ${no} ke direksi?`,
        impact: `${who}, ${amount}, membuka tahap 8, keputusan direksi.`,
        confirmLabel: "Teruskan ke direksi",
        tone: "primary",
      };
    }
    if (decision === "REVISION") {
      return {
        title: `Kembalikan ${no} ke PIC?`,
        impact: `${who}, ${amount}, kembali ke asesmen PIC, tahap 5.`,
        confirmLabel: "Kembalikan ke PIC",
        tone: "destructive",
      };
    }
    if (decision === "REJECTED") {
      return {
        title: `Tolak ${no}?`,
        impact: `${who}, ${amount}, diarsipkan dan SLA berhenti.`,
        confirmLabel: "Tolak pengajuan",
        tone: "destructive",
      };
    }
    return {
      title: `Setujui asesmen ${no}?`,
      impact: `${who}, ${amount}, nomor penyaluran ${disbursementNo.trim()}, masuk review risiko DBG, tahap 7.`,
      confirmLabel: "Setujui asesmen",
      tone: "primary",
    };
  })();

  const showActionModal =
    Boolean(actionRow) && !confirmOpen && !leaveGuard;
  const submitLabel =
    kind === "accept"
      ? "Terima tugas"
      : kind === "score"
        ? "Kirim hasil"
        : kind === "forward"
          ? "Teruskan ke direksi"
          : "Simpan keputusan";

  function renderActions(row, stacked) {
    const busy = busyId === row.id;
    const rowKind = actionKind(row);
    return (
      <div className={stacked ? "ops-mobile-actions" : "ops-actions-cell"}>
        {rowKind === "reopen" ? (
          <Button
            variant="secondary"
            disabled={!canReopen || Boolean(busyId)}
            loading={busy}
            pendingLabel="Membuka kembali"
            title={
              canReopen
                ? "Buka kembali berkas yang ditolak"
                : "Hanya asmen atau admin yang dapat membuka kembali berkas"
            }
            onClick={() => setReopenTarget(row)}
          >
            Buka kembali
          </Button>
        ) : (
          <Button
            variant="primary"
            disabled={
              Boolean(busyId) ||
              (rowKind === "accept" || rowKind === "score" ? !canAssess : !canReview)
            }
            loading={busy}
            pendingLabel="Menyimpan"
            onClick={() => openAction(row)}
          >
            {rowKind === "accept"
              ? "Terima tugas"
              : rowKind === "score"
                ? "Input hasil"
                : rowKind === "forward"
                  ? "Teruskan ke direksi"
                  : "Review asesmen"}
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={() => navigate(`/pengajuan/${row.slug}`)}
        >
          Detail
        </Button>
      </div>
    );
  }

  return (
    <div className="ops-page asesmen-review-page">
      <div className="ops-back-row">
        <button
          type="button"
          className="ops-back-pill"
          onClick={() => navigate("/dashboard")}
        >
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Kembali ke
          dashboard
        </button>
        <span className="ops-access-pill">PIC asesmen dan asmen unit, tahap 4–6</span>
      </div>

      <div className="ops-title-block">
        <h1 className="ops-title">Antrean asesmen dan review</h1>
        <p className="ops-subtitle">
          PIC menerima tugas, mengirim skor, lalu asmen unit menyetujui atau
          mengembalikan berkas.
        </p>
        <p className="ops-access-pill ops-only-mobile">
          PIC asesmen dan asmen unit, tahap 4–6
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
            aria-label="Cari berkas asesmen"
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
            className={`ops-chip ${chipFilter === "T4" ? "is-active" : ""}`}
            onClick={() => setChipFilter("T4")}
          >
            Terima tugas ({rows.filter((r) => r.stage === 4 && r.recordStatus === "ACTIVE").length})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === "T5" ? "is-active" : ""}`}
            onClick={() => setChipFilter("T5")}
          >
            Asesmen PIC ({rows.filter((r) => r.stage === 5 && r.recordStatus === "ACTIVE").length})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === "T6" ? "is-active" : ""}`}
            onClick={() => setChipFilter("T6")}
          >
            Review asmen ({rows.filter((r) => r.stage === 6 && r.recordStatus === "ACTIVE").length})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === "rejected" ? "is-active" : ""}`}
            onClick={() => setChipFilter("rejected")}
          >
            Ditolak ({rows.filter((r) => r.recordStatus === "REJECTED").length})
          </button>
          <button
            type="button"
            className={`ops-chip is-danger ${chipFilter === "overdue" ? "is-active" : ""}`}
            onClick={() => setChipFilter("overdue")}
          >
            SLA overdue ({rows.filter((r) => r.slaStatus === "overdue").length})
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingStateCard
          title="Memuat antrean asesmen"
          description="Mengambil surat tahap 4 sampai 6 dari server HCD."
        />
      ) : error ? (
        <ErrorStateCard
          title="Antrean asesmen gagal dimuat"
          description={error}
          recovery="Periksa sesi atau koneksi, lalu muat ulang antrean."
          actionLabel="Coba lagi"
          onRetry={refresh}
        />
      ) : filtered.length === 0 ? (
        <EmptyStateCard
          title={
            rows.length === 0
              ? "Belum ada surat pada asesmen"
              : "Tidak ada surat yang cocok"
          }
          description={
            rows.length === 0
              ? "Surat masuk ke tahap ini setelah asmen unit menunjuk PIC di tahap 4."
              : "Filter yang dipilih belum menemukan berkas."
          }
          recovery={
            rows.length === 0
              ? "Tunggu asmen unit menunjuk PIC, atau muat ulang antrean."
              : "Ubah kata kunci atau reset filter untuk melihat semua surat."
          }
          actionLabel={
            rows.length > 0 && filtersActive ? "Reset filter" : "Muat ulang"
          }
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
                  <th>No. surat dan penyaluran</th>
                  <th>Pemohon dan unit</th>
                  <th>Tahap dan PIC</th>
                  <th>Hasil dan SLA</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const state = asesmenStateOf(row);
                  return (
                    <tr key={row.id}>
                      <td>
                        <div className="ops-code" title={row.displayNo}>
                          {row.displayNo}
                        </div>
                        <div className="ops-subline">
                          Asal: {row.applicantLetterNo || "—"}
                          {row.disbursementNo
                            ? ` · ${row.disbursementNo}`
                            : ""}
                        </div>
                      </td>
                      <td>
                        <div
                          className="ops-strong asesmen-ellipsis"
                          title={row.applicantName}
                        >
                          {row.applicantName}
                        </div>
                        <div className="ops-subline">
                          Unit {row.unitCode || "—"} ·{" "}
                          {formatRupiah(row.requestedAmount)}
                        </div>
                      </td>
                      <td>
                        <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
                        <div className="ops-subline">
                          {row.picName ? `PIC: ${row.picName}` : "PIC belum tercatat"}
                        </div>
                      </td>
                      <td>
                        <div
                          className={`ops-sla${
                            row.recordStatus === "REJECTED" ||
                            row.slaStatus === "overdue"
                              ? " is-overdue"
                              : row.slaStatus === "warning"
                                ? " is-warning"
                                : row.slaStatus === "done"
                                  ? " is-done"
                                  : ""
                          }`}
                        >
                          {row.recordStatus === "REJECTED"
                            ? "Ditolak, SLA berhenti"
                            : row.slaBadge}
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
              const state = asesmenStateOf(row);
              return (
                <div key={row.id} className="ops-mobile-card">
                  <div className="ops-mobile-top">
                    <div>
                      <div className="ops-code" title={row.displayNo}>
                        {row.displayNo}
                      </div>
                      <div
                        className="ops-strong asesmen-ellipsis"
                        title={row.applicantName}
                      >
                        {row.applicantName}
                      </div>
                    </div>
                    <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
                  </div>
                  <div className="ops-mobile-meta">
                    <span>
                      Unit {row.unitCode || "—"} ·{" "}
                      {formatRupiah(row.requestedAmount)}
                    </span>
                    <span
                      className={`ops-sla${
                        row.recordStatus === "REJECTED" ||
                        row.slaStatus === "overdue"
                          ? " is-overdue"
                          : row.slaStatus === "warning"
                            ? " is-warning"
                            : row.slaStatus === "done"
                              ? " is-done"
                              : ""
                      }`}
                    >
                      {row.recordStatus === "REJECTED"
                        ? "Ditolak, SLA berhenti"
                        : row.slaBadge}
                    </span>
                  </div>
                  {renderActions(row, true)}
                </div>
              );
            })}
          </div>
        </>
      )}

      {showActionModal ? (
        <Modal
          title={
            kind === "accept"
              ? `Terima penugasan ${actionRow.displayNo}`
              : kind === "score"
                ? `Input hasil asesmen ${actionRow.displayNo}`
                : kind === "forward"
                  ? `Teruskan ke direksi ${actionRow.displayNo}`
                  : `Review asesmen ${actionRow.displayNo}`
          }
          eyebrow={
            kind === "accept"
              ? "Tahap 4, PIC asesmen"
              : kind === "score"
                ? "Tahap 5, PIC asesmen"
                : kind === "forward"
                  ? "Tahap 6, risiko sudah lolos"
                  : "Tahap 6, asmen unit"
          }
          subtitle={
            <>
              {actionRow.applicantName} · Unit {actionRow.unitCode || "—"}
            </>
          }
          onClose={requestCloseAction}
          closeOnBackdrop={false}
          labelledBy="asesmen-action-title"
        >
          <Form
            errors={summary}
            summaryTitle="Periksa isian asesmen berikut"
            submitting={saving}
            onSubmit={requestAction}
          >
            <div className="modal-summary">
              <div className="modal-summary-item">
                <dt>Nominal usulan</dt>
                <dd>{formatRupiah(actionRow.requestedAmount)}</dd>
              </div>
              <div className="modal-summary-item">
                <dt>Jatuh tempo</dt>
                <dd>
                  {actionRow.stageDueDate
                    ? formatDate(actionRow.stageDueDate)
                    : "—"}
                </dd>
              </div>
              <div className="modal-summary-item">
                <dt>PIC</dt>
                <dd>{actionRow.picName || "—"}</dd>
              </div>
              <div className="modal-summary-item">
                <dt>Nomor penyaluran</dt>
                <dd>{actionRow.disbursementNo || "Belum diisi"}</dd>
              </div>
            </div>

            {canActOnTarget ? (
              <p className="asesmen-required-legend">
                Kolom bertanda * wajib diisi.
              </p>
            ) : null}

            {kind === "accept" ? (
              <>
                <InlineAlert
                  tone="info"
                  title="Penugasan tanpa skor"
                  recovery="Skor diisi setelah surat masuk tahap 5."
                >
                  PIC menerima penugasan tanpa skor. Surat berpindah ke tahap 5,
                  asesmen.
                </InlineAlert>
                <FormField
                  id={FIELD_IDS.note}
                  label="Catatan penerimaan tugas"
                  optional
                  helper="Contoh: survei lapangan dijadwalkan pekan depan."
                >
                  <textarea
                    className="ui-textarea"
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Contoh: survei lapangan dijadwalkan pekan depan."
                  />
                </FormField>
              </>
            ) : null}

            {kind === "score" ? (
              <>
                <FormField
                  id={FIELD_IDS.score}
                  label="Skor asesmen"
                  required
                  helper="Angka 0 sampai 100. Kosongkan sampai skor benar-benar dinilai."
                  error={fieldErrors.score}
                >
                  <input
                    className="ui-input"
                    type="number"
                    min="0"
                    max="100"
                    inputMode="numeric"
                    value={score}
                    onChange={(e) => {
                      setScore(e.target.value);
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.score;
                        return next;
                      });
                    }}
                    onBlur={() => {
                      if (score !== "" || attempted) {
                        const message = fieldMessage("score", attempted);
                        setFieldErrors((prev) => {
                          const next = { ...prev };
                          if (message) next.score = message;
                          else delete next.score;
                          return next;
                        });
                      }
                    }}
                  />
                </FormField>
                <FormField
                  id={FIELD_IDS.categoryId}
                  label="ID kategori program"
                  optional
                  helper="Kosongkan bila kategori program belum ditetapkan."
                >
                  <input
                    className="ui-input"
                    type="text"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    placeholder="UUID kategori program"
                  />
                </FormField>
                <FormField
                  id={FIELD_IDS.note}
                  label="Catatan hasil asesmen"
                  optional
                  helper="Contoh: Survei lapangan selesai, RAB sesuai."
                >
                  <textarea
                    className="ui-textarea"
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Contoh: Survei lapangan selesai, RAB sesuai."
                  />
                </FormField>
              </>
            ) : null}

            {kind === "forward" ? (
              <>
                <InlineAlert
                  tone="info"
                  title="Risiko sudah lolos"
                  recovery="Meneruskan ke direksi membuka tahap 8."
                >
                  Review risiko sudah lolos dan nomor penyaluran tersimpan.
                  Meneruskan ke direksi membuka tahap 8, keputusan direksi.
                </InlineAlert>
                <FormField
                  id={FIELD_IDS.note}
                  label="Catatan untuk direksi"
                  optional
                  helper="Contoh: risiko rendah, rekomendasi lanjut."
                >
                  <textarea
                    className="ui-textarea"
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Contoh: risiko rendah, rekomendasi lanjut."
                  />
                </FormField>
              </>
            ) : null}

            {kind === "review" ? (
              <>
                <FormField
                  id={FIELD_IDS.decision}
                  label="Keputusan review asesmen"
                  required
                  helper="Pilih setujui, revisi, atau tolak sebelum menyimpan."
                  error={fieldErrors.decision}
                >
                  <PlaceholderSelect
                    value={decision}
                    onChange={(value) => {
                      setDecision(value);
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.decision;
                        if (value !== "APPROVED") delete next.disbursementNo;
                        if (value !== "REJECTED") delete next.reasonCode;
                        if (value !== "REJECTED" && value !== "REVISION") {
                          delete next.note;
                        }
                        return next;
                      });
                    }}
                    placeholder="Pilih keputusan"
                    options={DECISION_OPTIONS}
                    required
                  />
                </FormField>

                {decision ? (
                  <p className="asesmen-decision-hint">
                    {DECISION_COPY[decision]?.hint}
                  </p>
                ) : null}

                {decision === "APPROVED" ? (
                  <FormField
                    id={FIELD_IDS.disbursementNo}
                    label="Nomor penyaluran"
                    required
                    helper="Contoh: SALUR-0001"
                    error={fieldErrors.disbursementNo}
                  >
                    <input
                      className="ui-input"
                      type="text"
                      value={disbursementNo}
                      onChange={(e) => {
                        setDisbursementNo(e.target.value);
                        setFieldErrors((prev) => {
                          const next = { ...prev };
                          delete next.disbursementNo;
                          return next;
                        });
                      }}
                      onBlur={() => {
                        if (disbursementNo.trim() || attempted) {
                          const message = fieldMessage("disbursementNo", true);
                          setFieldErrors((prev) => {
                            const next = { ...prev };
                            if (message) next.disbursementNo = message;
                            else delete next.disbursementNo;
                            return next;
                          });
                        }
                      }}
                      placeholder="SALUR-0001"
                    />
                  </FormField>
                ) : null}

                {decision === "REJECTED" ? (
                  <FormField
                    id={FIELD_IDS.reasonCode}
                    label="Kode alasan penolakan"
                    required
                    helper="Pilih alasan yang paling sesuai dengan berkas."
                    error={fieldErrors.reasonCode}
                  >
                    <PlaceholderSelect
                      value={reasonCode}
                      onChange={(value) => {
                        setReasonCode(value);
                        setFieldErrors((prev) => {
                          const next = { ...prev };
                          delete next.reasonCode;
                          return next;
                        });
                      }}
                      placeholder="Pilih alasan penolakan"
                      options={REJECTION_REASONS}
                      required
                    />
                  </FormField>
                ) : null}

                {decision ? (
                  <FormField
                    id={FIELD_IDS.note}
                    label="Catatan review"
                    required={decision === "REJECTED" || decision === "REVISION"}
                    optional={decision === "APPROVED"}
                    helper={
                      decision === "REJECTED"
                        ? "Catatan penolakan wajib agar arsip menjelaskan alasan."
                        : decision === "REVISION"
                          ? "Catatan revisi wajib agar PIC tahu apa yang harus diperbaiki."
                          : "Catatan untuk PIC atau unit."
                    }
                    error={fieldErrors.note}
                  >
                    <textarea
                      className="ui-textarea"
                      rows={3}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      onBlur={() => {
                        if (
                          (decision === "REJECTED" || decision === "REVISION") &&
                          (note.trim() || attempted)
                        ) {
                          const message = fieldMessage("note", true);
                          setFieldErrors((prev) => {
                            const next = { ...prev };
                            if (message) next.note = message;
                            else delete next.note;
                            return next;
                          });
                        }
                      }}
                      placeholder="Catatan untuk PIC / unit."
                    />
                  </FormField>
                ) : null}
              </>
            ) : null}

            {!canAssess && (kind === "accept" || kind === "score") ? (
              <InlineAlert
                tone="warning"
                title="Tindakan terkunci"
                recovery="Masuk dengan akun PIC asesmen yang ditugaskan."
              >
                Hanya PIC asesmen yang ditugaskan dapat menyimpan tahap ini.
              </InlineAlert>
            ) : null}
            {!canReview && (kind === "review" || kind === "forward") ? (
              <InlineAlert
                tone="warning"
                title="Tindakan terkunci"
                recovery="Masuk dengan akun asmen unit untuk menyimpan review tahap 6."
              >
                Hanya asmen unit yang dapat menyetujui hasil asesmen.
              </InlineAlert>
            ) : null}

            <div className="modal-actions">
              <Button
                variant="secondary"
                onClick={requestCloseAction}
                disabled={saving}
              >
                Batal
              </Button>
              {canActOnTarget ? (
                <Button
                  variant={
                    decision === "REJECTED" || decision === "REVISION"
                      ? "destructive"
                      : "primary"
                  }
                  type="submit"
                  loading={saving}
                  pendingLabel="Menyimpan"
                >
                  {submitLabel}
                </Button>
              ) : null}
            </div>
          </Form>
        </Modal>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        title={confirmCopy.title}
        impact={confirmCopy.impact}
        confirmLabel={confirmCopy.confirmLabel}
        tone={confirmCopy.tone}
        busy={saving}
        onCancel={() => {
          if (!saving) setConfirmOpen(false);
        }}
        onConfirm={submitAction}
      />

      <ConfirmDialog
        open={Boolean(reopenTarget)}
        title={`Buka kembali ${reopenTarget?.displayNo}?`}
        impact={`${reopenTarget?.applicantName || ""}, ${formatRupiah(reopenTarget?.requestedAmount)}, kembali ke tahap 5, asesmen PIC.`}
        confirmLabel="Buka kembali"
        tone="primary"
        busy={saving}
        onCancel={() => {
          if (!saving) setReopenTarget(null);
        }}
        onConfirm={submitReopen}
      />

      <ConfirmDialog
        open={leaveGuard}
        title="Tinggalkan isian yang belum disimpan?"
        impact="Perubahan di dialog asesmen akan hilang jika Anda menutupnya sekarang."
        confirmLabel="Tinggalkan isian"
        cancelLabel="Tetap di dialog"
        tone="destructive"
        onCancel={() => setLeaveGuard(false)}
        onConfirm={() => {
          setLeaveGuard(false);
          closeAction();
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
