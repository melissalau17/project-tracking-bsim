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
import "../styles/review-risiko.css";

const DECISION_OPTIONS = [
  { value: "PASSED", label: "Lolos risiko, kembalikan ke asmen" },
  { value: "RETURNED", label: "Minta revisi ke unit CAG / CRG" },
];

const DECISION_COPY = {
  PASSED: {
    hint: "Surat kembali ke tahap 6 dengan hasil lolos. Asmen dapat meneruskan ke direksi.",
  },
  RETURNED: {
    hint: "Surat kembali ke tahap 6 dengan hasil revisi. Pengajuan ke direksi ditahan.",
  },
};

const FIELD_IDS = {
  decision: "risiko-decision",
  note: "risiko-note",
};

function staffError(err, fallback) {
  const msg = typeof err?.message === "string" ? err.message.trim() : "";
  if (!msg || /\/api\/|https?:\/\//i.test(msg)) return fallback;
  return msg;
}

function riskStateOf(row) {
  if (row.stage === 7) {
    return {
      key: "pending",
      label: "Menunggu keputusan DBG",
      sub: "Asesmen PIC dan Asmen sudah disetujui",
      tone: "warning",
    };
  }
  if (row.riskReviewStatus === "PASSED") {
    return {
      key: "passed",
      label: "Lolos, kembali ke asmen tahap 6",
      sub: "Siap diajukan ke direksi, tahap 8",
      tone: "done",
    };
  }
  if (row.riskReviewStatus === "RETURNED") {
    return {
      key: "returned",
      label: "Revisi ke unit",
      sub: "Menahan pengajuan ke direksi",
      tone: "warning",
    };
  }
  return {
    key: "other",
    label: `Tahap ${row.stage}, ${row.stageMeta?.name || "Review risiko"}`,
    sub: "Belum masuk review risiko",
    tone: "neutral",
  };
}

export default function ReviewRisikoPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { submissions, reviewRisk, addNote, loading, error, refresh } =
    useHcd();

  const [search, setSearch] = useState("");
  const [chipFilter, setChipFilter] = useState("all");
  const [selectedId, setSelectedId] = useState(null);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [decision, setDecision] = useState("");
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

  const canReview = hasAnyRole(user, ["DBG_OFFICER"]);
  const filtersActive = Boolean(search.trim()) || chipFilter !== "all";
  const canDecideTarget =
    Boolean(reviewTarget) && reviewTarget.stage === 7 && canReview;
  const reviewDirty = Boolean(decision || note.trim());

  const rows = useMemo(
    () =>
      submissions.filter(
        (s) =>
          s.recordStatus === "ACTIVE" &&
          (s.stage === 7 || (s.stage === 6 && Boolean(s.riskReviewStatus))),
      ),
    [submissions],
  );

  const selectedRow = useMemo(
    () =>
      rows.find((r) => r.id === selectedId) ||
      rows.find((r) => r.stage === 7) ||
      rows[0] ||
      null,
    [rows, selectedId],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      const state = riskStateOf(row);
      if (chipFilter === "pending" && state.key !== "pending") return false;
      if (chipFilter === "passed" && state.key !== "passed") return false;
      if (chipFilter === "returned" && state.key !== "returned") return false;
      if (!q) return true;
      const hay = `${row.displayNo} ${row.disbursementNo || ""} ${row.applicantName} ${row.unitCode || ""} ${row.picName || ""}`;
      return hay.toLowerCase().includes(q);
    });
  }, [rows, search, chipFilter]);

  const pendingCount = rows.filter((r) => r.stage === 7).length;
  const passedCount = rows.filter((r) => r.riskReviewStatus === "PASSED").length;
  const returnedCount = rows.filter(
    (r) => r.riskReviewStatus === "RETURNED",
  ).length;

  function showToast(message) {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }

  function openReview(row) {
    setSelectedId(row.id);
    setReviewTarget(row);
    setDecision("");
    setNote("");
    setFieldErrors({});
    setSummary([]);
    setAttempted(false);
    setActionError(null);
  }

  function closeReview() {
    if (saving) return;
    setReviewTarget(null);
    setNote("");
    setDecision("");
    setFieldErrors({});
    setSummary([]);
    setAttempted(false);
  }

  function requestCloseReview() {
    if (saving) return;
    if (!reviewDirty || reviewTarget?.stage !== 7) {
      closeReview();
      return;
    }
    setLeaveGuard(true);
  }

  function fieldMessage(field, forSubmit) {
    if (field === "decision" && forSubmit && !decision) {
      return "Pilih keputusan review risiko.";
    }
    if (field === "note" && decision === "RETURNED" && !note.trim()) {
      return forSubmit ? "Isi catatan revisi untuk unit." : null;
    }
    return null;
  }

  function collectErrors(forSubmit) {
    const fields = ["decision"];
    if (decision === "RETURNED") fields.push("note");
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

  function requestDecision() {
    setActionError(null);
    setAttempted(true);
    const { next, nextSummary } = collectErrors(true);
    setFieldErrors(next);
    setSummary(nextSummary);
    if (nextSummary.length) return;
    if (!canDecideTarget) {
      setActionError(
        "Hanya surat tahap 7 yang dapat diputuskan oleh Tim DBG di layar ini.",
      );
      return;
    }
    setConfirmOpen(true);
  }

  async function submitDecision() {
    if (!reviewTarget) return;
    setSaving(true);
    setBusyId(reviewTarget.id);
    try {
      await reviewRisk(reviewTarget.id, decision);
      if (note.trim()) {
        await addNote(
          reviewTarget.id,
          `Catatan review risiko DBG, ${decision === "PASSED" ? "lolos" : "revisi"}: ${note.trim()}`,
        );
      }
      showToast(
        decision === "PASSED"
          ? `${reviewTarget.displayNo} lolos risiko dan dikembalikan ke asmen unit, tahap 6.`
          : `${reviewTarget.displayNo} dikembalikan ke unit untuk revisi, tahap 6.`,
      );
      setConfirmOpen(false);
      closeReview();
    } catch (err) {
      setConfirmOpen(false);
      setActionError(
        staffError(
          err,
          "Keputusan review risiko gagal disimpan. Status berkas tidak berubah. Coba lagi dari baris yang sama.",
        ),
      );
    } finally {
      setSaving(false);
      setBusyId(null);
    }
  }

  const confirmCopy =
    decision === "RETURNED"
      ? {
          title: `Kembalikan ${reviewTarget?.displayNo} untuk revisi?`,
          impact: `${reviewTarget?.applicantName}, ${formatRupiah(reviewTarget?.requestedAmount)}, kembali ke unit di tahap 6. Pengajuan ke direksi ditahan.`,
          confirmLabel: "Minta revisi",
          tone: "destructive",
        }
      : {
          title: `Tandai ${reviewTarget?.displayNo} lolos risiko?`,
          impact: `${reviewTarget?.applicantName}, ${formatRupiah(reviewTarget?.requestedAmount)}, kembali ke asmen unit di tahap 6.`,
          confirmLabel: "Tandai lolos",
          tone: "primary",
        };

  const showReviewModal = Boolean(reviewTarget) && !confirmOpen && !leaveGuard;

  function renderActions(row, stacked) {
    const state = riskStateOf(row);
    const busy = busyId === row.id;
    return (
      <div className={stacked ? "ops-mobile-actions" : "ops-actions-cell"}>
        {state.key === "pending" ? (
          <Button
            variant="primary"
            disabled={!canReview || Boolean(busyId)}
            loading={busy}
            pendingLabel="Menyimpan keputusan"
            title={
              canReview
                ? "Buka form keputusan review risiko"
                : "Hanya Tim DBG yang dapat meninjau risiko"
            }
            onClick={() => openReview(row)}
          >
            Tinjau
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => openReview(row)}>
            Lihat hasil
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
    <div className="ops-page risiko-review-page">
      <div className="ops-back-row">
        <button
          type="button"
          className="ops-back-pill"
          onClick={() => navigate("/dashboard")}
        >
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Kembali ke
          dashboard
        </button>
        <span className="ops-access-pill">Tim DBG, tahap 7</span>
      </div>

      <div className="ops-title-block">
        <h1 className="ops-title">Antrean review risiko</h1>
        <p className="ops-subtitle">
          Tim DBG meninjau risiko pengajuan. Hasil lolos kembali ke asmen unit di
          tahap 6, lalu jam SLA tahap 6 dihitung ulang.
        </p>
        <p className="ops-access-pill ops-only-mobile">Tim DBG, tahap 7</p>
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
            aria-label="Cari berkas review risiko"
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
            className={`ops-chip ${chipFilter === "pending" ? "is-active" : ""}`}
            onClick={() => setChipFilter("pending")}
          >
            Menunggu review DBG ({pendingCount})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === "passed" ? "is-active" : ""}`}
            onClick={() => setChipFilter("passed")}
          >
            Lolos ({passedCount})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === "returned" ? "is-active" : ""}`}
            onClick={() => setChipFilter("returned")}
          >
            Dikembalikan ({returnedCount})
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingStateCard
          title="Memuat antrean review risiko"
          description="Mengambil surat tahap 7 dan riwayat hasil risiko dari server HCD."
        />
      ) : error ? (
        <ErrorStateCard
          title="Antrean review risiko gagal dimuat"
          description={error}
          recovery="Periksa sesi atau koneksi, lalu muat ulang antrean."
          actionLabel="Coba lagi"
          onRetry={refresh}
        />
      ) : filtered.length === 0 ? (
        <EmptyStateCard
          title={
            rows.length === 0
              ? "Belum ada surat pada review risiko"
              : "Tidak ada surat yang cocok"
          }
          description={
            rows.length === 0
              ? "Surat masuk ke tahap ini setelah asmen unit menyetujui asesmen di tahap 6."
              : "Filter yang dipilih belum menemukan berkas."
          }
          recovery={
            rows.length === 0
              ? "Tunggu asmen unit meneruskan berkas, atau muat ulang antrean."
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
                  <th>Nomor penyaluran dan pemohon</th>
                  <th>Unit dan nominal</th>
                  <th>Hasil review DBG</th>
                  <th>SLA tahap 7</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const state = riskStateOf(row);
                  const isSel = selectedRow?.id === row.id;
                  return (
                    <tr
                      key={row.id}
                      className={`is-selectable ${isSel ? "is-selected" : ""}`}
                      onClick={() => setSelectedId(row.id)}
                    >
                      <td>
                        <div className="ops-code" title={row.displayNo}>
                          {row.displayNo}
                          {isSel ? " · Terpilih" : ""}
                        </div>
                        <div
                          className="ops-strong risiko-ellipsis"
                          title={row.applicantName}
                        >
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
                        <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
                        <div className="ops-subline">{state.sub}</div>
                      </td>
                      <td>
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
                      <td onClick={(e) => e.stopPropagation()}>
                        {renderActions(row, false)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="ops-mobile-cards">
            {filtered.map((row) => {
              const state = riskStateOf(row);
              return (
                <div
                  key={row.id}
                  className={`ops-mobile-card ${selectedRow?.id === row.id ? "is-selected" : ""}`}
                  onClick={() => setSelectedId(row.id)}
                >
                  <div className="ops-mobile-top">
                    <div>
                      <div className="ops-code" title={row.displayNo}>
                        {row.displayNo}
                      </div>
                      <div
                        className="ops-strong risiko-ellipsis"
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
                    </span>
                  </div>
                  <div onClick={(e) => e.stopPropagation()}>
                    {renderActions(row, true)}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {selectedRow ? (
        <section className="ops-editor-card">
          <h2 className="ops-editor-title">
            Berkas terpilih {selectedRow.displayNo}, {selectedRow.applicantName}
          </h2>
          <p className="ops-editor-note">
            Unit {selectedRow.unitCode || "—"} ·{" "}
            {formatRupiah(selectedRow.requestedAmount)}.{" "}
            {selectedRow.stage === 7
              ? "Buka form tinjau untuk memilih lolos atau revisi. Keputusan tidak disimpan dari kartu ini."
              : `Surat saat ini berada di tahap ${selectedRow.stage}${
                  selectedRow.riskReviewStatus === "PASSED"
                    ? ", risiko lolos"
                    : selectedRow.riskReviewStatus === "RETURNED"
                      ? ", risiko dikembalikan"
                      : ""
                }. Hanya surat tahap 7 yang dapat diputuskan di layar ini.`}
          </p>
          <div className="ops-editor-buttons">
            <Button
              variant={selectedRow.stage === 7 ? "primary" : "secondary"}
              disabled={selectedRow.stage === 7 && !canReview}
              onClick={() => openReview(selectedRow)}
            >
              {selectedRow.stage === 7 ? "Buka form tinjau" : "Lihat hasil"}
            </Button>
            <Button
              variant="secondary"
              onClick={() => navigate(`/pengajuan/${selectedRow.slug}`)}
            >
              Detail
            </Button>
          </div>
        </section>
      ) : null}

      {showReviewModal ? (
        <Modal
          title={`Review risiko ${reviewTarget.displayNo}`}
          eyebrow="Tahap 7, tim DBG"
          subtitle={
            <>
              {reviewTarget.applicantName} · Unit {reviewTarget.unitCode || "—"}
            </>
          }
          onClose={requestCloseReview}
          closeOnBackdrop={false}
          labelledBy="risiko-review-title"
        >
          <Form
            errors={summary}
            summaryTitle="Periksa keputusan review risiko berikut"
            submitting={saving}
            onSubmit={requestDecision}
          >
            <div className="modal-summary">
              <div className="modal-summary-item">
                <dt>Nominal usulan</dt>
                <dd>{formatRupiah(reviewTarget.requestedAmount)}</dd>
              </div>
              <div className="modal-summary-item">
                <dt>Nomor penyaluran</dt>
                <dd>{reviewTarget.disbursementNo || "Belum diisi"}</dd>
              </div>
              <div className="modal-summary-item">
                <dt>PIC asesmen</dt>
                <dd>{reviewTarget.picName || "—"}</dd>
              </div>
              <div className="modal-summary-item">
                <dt>Jatuh tempo tahap 7</dt>
                <dd>
                  {reviewTarget.stageDueDate
                    ? formatDate(reviewTarget.stageDueDate)
                    : "—"}
                </dd>
              </div>
            </div>

            {canDecideTarget ? (
              <>
                <p className="risiko-required-legend">
                  Kolom bertanda * wajib diisi.
                </p>
                <FormField
                  id={FIELD_IDS.decision}
                  label="Keputusan review risiko"
                  required
                  helper="Pilih lolos atau revisi sebelum menyimpan."
                  error={fieldErrors.decision}
                >
                  <PlaceholderSelect
                    value={decision}
                    onChange={(value) => {
                      setDecision(value);
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.decision;
                        if (value !== "RETURNED") delete next.note;
                        return next;
                      });
                    }}
                    placeholder="Pilih keputusan"
                    options={DECISION_OPTIONS}
                    required
                  />
                </FormField>

                {decision ? (
                  <p className="risiko-decision-hint">
                    {DECISION_COPY[decision]?.hint}
                  </p>
                ) : null}

                <FormField
                  id={FIELD_IDS.note}
                  label="Catatan kajian"
                  required={decision === "RETURNED"}
                  optional={decision !== "RETURNED"}
                  helper={
                    decision === "RETURNED"
                      ? "Catatan revisi wajib agar unit tahu apa yang harus diperbaiki."
                      : "Contoh: legalitas dan RAB sudah sesuai, layak dilanjutkan ke direksi."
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
                        decision === "RETURNED" &&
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
                    placeholder="Contoh: legalitas dan RAB sudah sesuai, layak dilanjutkan ke direksi."
                  />
                </FormField>
              </>
            ) : null}

            {!canReview ? (
              <InlineAlert
                tone="warning"
                title="Keputusan terkunci"
                recovery="Masuk dengan akun Tim DBG untuk menyimpan review risiko tahap 7."
              >
                Hanya tim DBG yang dapat memutuskan review risiko.
              </InlineAlert>
            ) : null}

            {reviewTarget.stage !== 7 ? (
              <InlineAlert
                tone="warning"
                title="Keputusan sudah tercatat"
                recovery="Buka Detail untuk melihat riwayat. Keputusan hanya dapat diubah dari tahap 7."
              >
                Surat ini sudah berada di tahap {reviewTarget.stage}
                {reviewTarget.riskReviewStatus === "PASSED"
                  ? " dengan hasil lolos"
                  : reviewTarget.riskReviewStatus === "RETURNED"
                    ? " dengan hasil revisi"
                    : ""}
                .
              </InlineAlert>
            ) : null}

            <div className="modal-actions">
              <Button
                variant="secondary"
                onClick={requestCloseReview}
                disabled={saving}
              >
                Batal
              </Button>
              {canDecideTarget ? (
                <Button
                  variant={decision === "RETURNED" ? "destructive" : "primary"}
                  type="submit"
                  loading={saving}
                  pendingLabel="Menyimpan keputusan"
                >
                  Simpan keputusan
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
        onConfirm={submitDecision}
      />

      <ConfirmDialog
        open={leaveGuard}
        title="Tinggalkan isian yang belum disimpan?"
        impact="Perubahan di dialog review risiko akan hilang jika Anda menutupnya sekarang."
        confirmLabel="Tinggalkan isian"
        cancelLabel="Tetap di dialog"
        tone="destructive"
        onCancel={() => setLeaveGuard(false)}
        onConfirm={() => {
          setLeaveGuard(false);
          closeReview();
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
