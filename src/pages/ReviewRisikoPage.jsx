import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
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
import PageHeader from "../components/PageHeader";
import FilterBarCard from "../components/FilterBarCard";
import DenseDataTable, { TableCell } from "../components/DenseDataTable";
import StatusPill from "../components/StatusPill";
import { formatDate, formatRupiah, hasAnyRole } from "../lib/hcd";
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
      label: "Menunggu Keputusan DBG",
      sub: "Asesmen PIC & Asmen OK",
      tone: "warning",
    };
  }
  if (row.riskReviewStatus === "PASSED") {
    return {
      key: "passed",
      label: "Lolos · Kembali ke Asmen (T6)",
      sub: "Lanjut pengajuan Direksi (T8)",
      tone: "done",
    };
  }
  if (row.riskReviewStatus === "RETURNED") {
    return {
      key: "returned",
      label: "Revisi ke Unit",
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
  const passedCount = rows.filter(
    (r) => r.riskReviewStatus === "PASSED",
  ).length;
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

  function slaTone(row) {
    if (row.slaStatus === "overdue") return "overdue";
    if (row.slaStatus === "warning") return "warning";
    if (row.slaStatus === "done") return "done";
    return "neutral";
  }

  function renderActions(row, stacked) {
    const state = riskStateOf(row);
    const busy = busyId === row.id;
    return (
      <div
        className={stacked ? "risiko-mobile-actions" : "risiko-actions"}
        onClick={(event) => event.stopPropagation()}
      >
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
          className="ui-table-action"
          onClick={() => navigate(`/pengajuan/${row.slug}`)}
        >
          Buka Detail
        </Button>
      </div>
    );
  }

  const tableColumns = [
    {
      key: "letter",
      header: "No. Penyaluran & Pemohon",
      render: (row) => {
        const selected = selectedRow?.id === row.id;
        return (
          <TableCell
            primary={
              <span className="risiko-id-pill ui-tabular" title={row.displayNo}>
                {row.displayNo}
                {selected ? " · Terpilih" : ""}
              </span>
            }
            caption={
              <span className="risiko-ellipsis" title={row.applicantName}>
                {row.applicantName}
              </span>
            }
          />
        );
      },
    },
    {
      key: "unit",
      header: "Unit & Nominal",
      render: (row) => (
        <TableCell
          primary={`Unit ${row.unitCode || "—"} · ${row.picName || "PIC belum tercatat"}`}
          caption={
            <span className="ui-tabular">
              {formatRupiah(row.requestedAmount)}
            </span>
          }
        />
      ),
    },
    {
      key: "result",
      header: "Hasil Review DBG (T7)",
      render: (row) => {
        const state = riskStateOf(row);
        return (
          <TableCell
            primary={<StatusPill tone={state.tone}>{state.label}</StatusPill>}
            caption={state.sub}
          />
        );
      },
    },
    {
      key: "sla",
      header: "SLA Tahap 7 (WIB)",
      render: (row) => (
        <TableCell
          primary={
            <span className={`risiko-sla is-${slaTone(row)}`}>
              {row.slaBadge}
            </span>
          }
          caption={row.slaDetail}
        />
      ),
    },
    {
      key: "action",
      header: "Aksi",
      render: (row) => renderActions(row, false),
    },
  ];

  return (
    <main className="risiko-review-page">
      <PageHeader
        backTo="/dashboard"
        backLabel="Kembali ke Dashboard Penyaluran"
        title="Review Risiko Tim DBG (Tahap 7)"
        subtitle="Kajian risiko pengajuan oleh Tim DBG. Hasil lulus dikembalikan ke Asmen Unit (jam SLA T6 dihitung ulang)."
        accessLabel="Tim DBG (Tahap 7)"
      />

      {actionError ? (
        <InlineAlert
          tone="error"
          title="Tindakan belum tersimpan"
          recovery="Periksa isian atau koneksi, lalu coba lagi dari baris yang sama. Status berkas tidak berubah."
        >
          {actionError}
        </InlineAlert>
      ) : null}

      <FilterBarCard
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari No. Penyaluran, lembaga pemohon, atau unit..."
        searchLabel="Cari nomor penyaluran, lembaga pemohon, atau unit"
        tabs={[
          { id: "all", label: `Semua (${rows.length})` },
          {
            id: "pending",
            label: `Menunggu Review DBG (${pendingCount})`,
          },
          {
            id: "passed",
            label: `Lolos (Kembali Asmen) (${passedCount})`,
          },
          {
            id: "returned",
            label: `Revisi (${returnedCount})`,
          },
        ]}
        activeTab={chipFilter}
        onTabChange={setChipFilter}
      />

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
          <section
            className="risiko-table-card risiko-only-desktop"
            aria-label="Tabel antrean review risiko"
          >
            <DenseDataTable
              columns={tableColumns}
              rows={filtered}
              getRowId={(row) => row.id}
              selectedId={selectedRow?.id}
              onRowSelect={(id) => setSelectedId(id)}
              summary={`Menampilkan ${filtered.length} dari ${rows.length} berkas`}
            />
          </section>

          <section
            className="risiko-cards risiko-only-mobile"
            aria-label="Daftar kartu review risiko"
          >
            {filtered.map((row) => {
              const state = riskStateOf(row);
              const selected = selectedRow?.id === row.id;
              return (
                <article
                  key={row.id}
                  className={`risiko-card${selected ? " is-selected" : ""}`}
                  onClick={() => setSelectedId(row.id)}
                >
                  <div className="risiko-card-top">
                    <div>
                      <div
                        className="risiko-id-pill ui-tabular"
                        title={row.displayNo}
                      >
                        {row.displayNo}
                        {selected ? " · Terpilih" : ""}
                      </div>
                      <div
                        className="risiko-card-title risiko-ellipsis"
                        title={row.applicantName}
                      >
                        {row.applicantName}
                      </div>
                    </div>
                    <StatusPill tone={state.tone}>{state.label}</StatusPill>
                  </div>
                  <div className="risiko-card-meta">
                    <span>
                      Unit {row.unitCode || "—"} ·{" "}
                      {formatRupiah(row.requestedAmount)}
                    </span>
                    <span className={`risiko-sla is-${slaTone(row)}`}>
                      {row.slaBadge}
                    </span>
                  </div>
                  {renderActions(row, true)}
                </article>
              );
            })}
          </section>
        </>
      )}

      {selectedRow ? (
        <section className="risiko-editor-card" aria-label="Berkas terpilih">
          <h2 className="risiko-editor-title">
            Keputusan Review Risiko DBG: {selectedRow.displayNo} (
            {selectedRow.applicantName})
          </h2>
          <p className="risiko-editor-note">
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
          <div className="risiko-editor-buttons">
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
              Buka Detail
            </Button>
          </div>
        </section>
      ) : null}

      {showReviewModal ? (
        <Modal
          title={`Review risiko ${reviewTarget.displayNo}`}
          eyebrow="Tahap 7, tim DBG"
          tone="primary"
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
                Batal (Esc)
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
    </main>
  );
}
