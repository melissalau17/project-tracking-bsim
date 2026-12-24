import { useEffect, useMemo, useState } from "react";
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
import InlineAlert from "../components/InlineAlert";
import StatusBadge from "../components/StatusBadge";
import { formatDate, formatRupiah, hasAnyRole } from "../lib/hcd";
import "../styles/ops-pages.css";
import "../styles/unit-cag-crg.css";

function staffError(err, fallback) {
  const message = String(err?.message || "").trim();
  if (!message || /\/api\/|https?:\/\//i.test(message)) return fallback;
  return message;
}

export default function UnitCagCrgPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    submissions,
    picCandidates,
    assignPic,
    loading,
    error,
    refresh,
    settings,
  } = useHcd();

  const [search, setSearch] = useState("");
  const [chipFilter, setChipFilter] = useState("all");
  const [assignTarget, setAssignTarget] = useState(null);
  const [selectedPicId, setSelectedPicId] = useState("");
  const [assignError, setAssignError] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [toast, setToast] = useState(null);
  const [pendingConfirm, setPendingConfirm] = useState(null);
  const [leaveOpen, setLeaveOpen] = useState(false);

  const canAssign = hasAnyRole(user, ["ASMEN", "ADMIN_BSIM"]);
  const saving = Boolean(savingId);
  const filterActive = Boolean(search.trim()) || chipFilter !== "all";

  const unitRows = useMemo(() => {
    return submissions
      .filter((s) => s.recordStatus === "ACTIVE")
      .filter((s) => s.unitCode === "CAG" || s.unitCode === "CRG" || !s.unitCode)
      .filter((s) => s.stage === 3 || s.stage === 4)
      .filter((s) => !s.isCompleted);
  }, [submissions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unitRows.filter((row) => {
      if (chipFilter === "T3" && row.stage !== 3) return false;
      if (chipFilter === "T4" && row.stage !== 4) return false;
      if (chipFilter === "overdue" && row.slaStatus !== "overdue") return false;
      if (!q) return true;
      const hay = `${row.displayNo} ${row.applicantName} ${row.unitCode || ""} ${row.picName || ""}`;
      return hay.toLowerCase().includes(q);
    });
  }, [unitRows, search, chipFilter]);

  const waitingCount = unitRows.filter((r) => r.stage === 3).length;

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function showToast(message) {
    setToast({ message });
  }

  function openAssignModal(row) {
    setActionError(null);
    setAssignError(null);
    setSelectedPicId("");
    setAssignTarget(row);
  }

  function closeAssignModal() {
    if (saving) return;
    if (selectedPicId) {
      setLeaveOpen(true);
      return;
    }
    setAssignTarget(null);
    setAssignError(null);
  }

  function requestAssign() {
    if (!assignTarget) return;
    if (!selectedPicId) {
      setAssignError("Pilih PIC asesmen sebelum menugaskan.");
      return;
    }
    const pic = picCandidates.find((item) => item.id === selectedPicId);
    setAssignError(null);
    setPendingConfirm({
      title: `Tunjuk ${pic?.name || "PIC"} untuk ${assignTarget.displayNo}?`,
      impact: `${assignTarget.applicantName}, ${formatRupiah(assignTarget.requestedAmount)}, pindah ke Tahap 4. Manager unit menerima notifikasi.`,
      confirmLabel: "Tunjuk PIC",
      tone: "primary",
      run: handleConfirmAssign,
    });
  }

  async function handleConfirmAssign() {
    if (!assignTarget || !selectedPicId) return;
    setSavingId(assignTarget.id);
    setActionError(null);
    try {
      await assignPic(assignTarget.id, selectedPicId);
      const pic = picCandidates.find((item) => item.id === selectedPicId);
      showToast(
        `PIC ${pic?.name || "terpilih"} ditugaskan ke ${assignTarget.displayNo} (Tahap 4). Notifikasi terkirim.`,
      );
      setPendingConfirm(null);
      setAssignTarget(null);
      setSelectedPicId("");
    } catch (err) {
      setPendingConfirm(null);
      setActionError(
        staffError(
          err,
          "Penunjukan PIC gagal disimpan. Surat tetap di Tahap 3. Coba lagi dari dialog tunjuk PIC.",
        ),
      );
    } finally {
      setSavingId(null);
    }
  }

  const candidatesForTarget = useMemo(() => {
    if (!assignTarget) return picCandidates;
    const sameUnit = picCandidates.filter((p) => p.unitId === assignTarget.unitId);
    return sameUnit.length ? sameUnit : picCandidates;
  }, [assignTarget, picCandidates]);

  function slaTone(row) {
    if (row.slaStatus === "overdue") return "overdue";
    if (row.slaStatus === "warning") return "warning";
    if (row.slaStatus === "done") return "done";
    return "neutral";
  }

  function rowActions(row) {
    const busy = savingId === row.id;
    return (
      <>
        {row.stage === 3 ? (
          <Button
            variant="primary"
            disabled={!canAssign || busy}
            title={
              canAssign
                ? "Tunjuk PIC asesmen"
                : "Hanya Asmen unit yang dapat menunjuk PIC"
            }
            onClick={() => openAssignModal(row)}
          >
            Tunjuk PIC
          </Button>
        ) : (
          <Button variant="primary" onClick={() => navigate("/asesmen")}>
            Buka asesmen
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={() => navigate(`/pengajuan/${row.slug}`)}
        >
          Detail
        </Button>
      </>
    );
  }

  return (
    <div className="ops-page unit-cag-page">
      <div className="ops-back-row">
        <button
          type="button"
          className="ops-back-pill"
          onClick={() => navigate("/dashboard")}
        >
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Kembali ke
          dashboard
        </button>
        <span className="ops-access-pill">Asmen unit, tahap 3–4</span>
      </div>

      <div className="ops-header-row">
        <div className="ops-title-block">
          <h1 className="ops-title">Antrean unit CAG / CRG</h1>
          <p className="ops-subtitle">
            Terima disposisi, lalu tunjuk PIC asesmen untuk setiap berkas.
          </p>
          <p className="ops-access-pill ops-only-mobile">Asmen unit, tahap 3–4</p>
        </div>
        <div className="ops-header-actions">
          <Button
            variant="primary"
            disabled={!canAssign || waitingCount === 0 || loading}
            onClick={() => setChipFilter("T3")}
            title={
              waitingCount === 0
                ? "Tidak ada surat yang menunggu penunjukan PIC"
                : "Tampilkan surat yang menunggu penunjukan PIC"
            }
          >
            {waitingCount > 0
              ? `Tunjuk PIC (${waitingCount} menunggu)`
              : "Tunjuk PIC"}
          </Button>
        </div>
      </div>

      {actionError && !assignTarget ? (
        <InlineAlert
          tone="error"
          title="Tindakan belum tersimpan"
          recovery="Periksa isian atau koneksi, lalu coba lagi. Status berkas tidak berubah."
        >
          {actionError}
        </InlineAlert>
      ) : null}

      <div className="ops-filter-bar">
        <div className="ops-search-box">
          <label className="unit-search-label" htmlFor="unit-search">
            Cari surat
          </label>
          <Search
            size={16}
            className="ops-search-icon"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            id="unit-search"
            type="search"
            className="ops-search-input"
            placeholder="Cari nomor atau pemohon"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="ops-chip-row" role="group" aria-label="Filter antrean unit">
          <button
            type="button"
            className={`ops-chip ${chipFilter === "all" ? "is-active" : ""}`}
            aria-pressed={chipFilter === "all"}
            onClick={() => setChipFilter("all")}
          >
            Semua ({unitRows.length})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === "T3" ? "is-active" : ""}`}
            aria-pressed={chipFilter === "T3"}
            onClick={() => setChipFilter("T3")}
          >
            Terima unit ({unitRows.filter((r) => r.stage === 3).length})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === "T4" ? "is-active" : ""}`}
            aria-pressed={chipFilter === "T4"}
            onClick={() => setChipFilter("T4")}
          >
            PIC ditunjuk ({unitRows.filter((r) => r.stage === 4).length})
          </button>
          <button
            type="button"
            className={`ops-chip is-danger ${chipFilter === "overdue" ? "is-active" : ""}`}
            aria-pressed={chipFilter === "overdue"}
            onClick={() => setChipFilter("overdue")}
          >
            SLA overdue ({unitRows.filter((r) => r.slaStatus === "overdue").length})
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingStateCard
          title="Memuat antrean unit CAG / CRG…"
          description="Mengambil surat pada tahap 3-4 dari server HCD."
          progress={45}
        />
      ) : error ? (
        <ErrorStateCard
          title="Antrean unit gagal dimuat"
          description={staffError(
            { message: error },
            "Antrean unit belum bisa dimuat.",
          )}
          actionLabel="Coba lagi"
          onRetry={refresh}
        />
      ) : filtered.length === 0 ? (
        <EmptyStateCard
          title={
            unitRows.length === 0
              ? "Belum ada surat di unit CAG / CRG"
              : "Tidak ada surat yang cocok"
          }
          description={
            unitRows.length === 0
              ? "Surat akan muncul di sini setelah Tim DBG mendisposisikannya ke unit CAG atau CRG (Tahap 3)."
              : "Filter yang dipilih belum menemukan berkas. Reset filter untuk melihat semua surat unit."
          }
          recovery={
            unitRows.length === 0
              ? "Muat ulang jika surat baru saja didisposisikan ke unit."
              : "Ubah kata kunci atau reset filter untuk menampilkan daftar lengkap."
          }
          actionLabel={unitRows.length === 0 ? "Muat ulang" : "Reset filter"}
          onReset={
            unitRows.length === 0
              ? refresh
              : filterActive
                ? () => {
                    setSearch("");
                    setChipFilter("all");
                  }
                : undefined
          }
        />
      ) : (
        <>
          <div className="ops-table-card ops-table-wrap">
            <table className="ops-table">
              <thead>
                <tr>
                  <th>Surat dan pemohon</th>
                  <th>Unit dan nominal</th>
                  <th>Asmen dan manager</th>
                  <th>Status tahap</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="ops-code">{row.displayNo}</div>
                      <div
                        className="ops-strong unit-ellipsis"
                        title={row.applicantName}
                      >
                        {row.applicantName}
                      </div>
                      <div className="ops-subline">
                        Surat asal {row.applicantLetterNo || "—"} · masuk{" "}
                        {formatDate(row.receivedDate)}
                      </div>
                    </td>
                    <td>
                      <div className="ops-strong">
                        {row.unitCode || "—"} · {formatRupiah(row.requestedAmount)}
                      </div>
                      <div className="ops-subline unit-ellipsis" title={row.subject}>
                        {row.subject}
                      </div>
                    </td>
                    <td>
                      <div className="ops-subline">
                        {row.stage === 3
                          ? `Manager dan asmen ${row.unitCode || "unit"} terinfo`
                          : row.picName
                            ? `PIC ${row.picName} · manager ${row.unitCode} terinfo`
                            : "PIC belum tercatat"}
                      </div>
                    </td>
                    <td>
                      <StatusBadge tone={row.stage === 4 ? "done" : "warning"}>
                        {row.stage === 3
                          ? `Terima unit · ${formatDate(row.stageEnteredAt)}`
                          : `PIC ditunjuk · ${formatDate(row.stageEnteredAt)}`}
                      </StatusBadge>
                      <div className="ops-subline">
                        <StatusBadge tone={slaTone(row)}>
                          {row.slaBadge || row.slaDetail}
                        </StatusBadge>
                      </div>
                    </td>
                    <td>
                      <div className="ops-actions-cell ui-table-actions">
                        {rowActions(row)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="ops-mobile-cards">
            {filtered.map((row) => (
              <div key={row.id} className="ops-mobile-card">
                <div className="ops-mobile-top">
                  <div>
                    <div className="ops-code">
                      {row.displayNo} · {row.unitCode || "—"} ·{" "}
                      {formatRupiah(row.requestedAmount)}
                    </div>
                    <div className="ops-strong">{row.applicantName}</div>
                  </div>
                  <StatusBadge tone={row.stage === 4 ? "done" : "warning"}>
                    {row.stage === 3 ? "Terima unit" : "PIC ditunjuk"}
                  </StatusBadge>
                </div>
                <div className="ops-mobile-meta">
                  <span>
                    {row.stage === 3
                      ? `Manager dan asmen ${row.unitCode || "unit"} terinfo`
                      : `PIC ${row.picName || "—"}`}
                  </span>
                  <span>{row.slaDetail}</span>
                </div>
                <div className="ops-mobile-actions">{rowActions(row)}</div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="ops-info-strip">
        <strong>Beban PIC asesmen aktif:</strong>{" "}
        {picCandidates.length === 0
          ? "Belum ada pengguna dengan peran PIC asesmen pada direktori."
          : picCandidates
              .slice(0, 4)
              .map(
                (p) =>
                  `${p.name} (${p.activeAssignments}/${p.capacity}${
                    p.availabilityStatus === "ON_LEAVE" ? " · cuti" : ""
                  })`,
              )
              .join(" · ")}
        {" · "}
        Batas aktif {settings.picMaxActiveAssignments} berkas per PIC, peringatan
        pada {settings.picWarningThreshold} berkas.
      </div>

      {assignTarget && !pendingConfirm && !leaveOpen ? (
        <Modal
          title={`Penunjukan PIC asesmen (${assignTarget.displayNo})`}
          eyebrow="Tahap 4, tunjuk PIC"
          tone="primary"
          subtitle={
            <>
              Pilih PIC untuk <strong>{assignTarget.applicantName}</strong>. Hanya
              PIC unit {assignTarget.unitCode || "terkait"} yang tersedia yang
              dapat ditugaskan.
            </>
          }
          closeOnBackdrop={false}
          onClose={closeAssignModal}
        >
          <Form
            errors={
              assignError
                ? [{ id: "unit-assign-pic", message: assignError }]
                : []
            }
            summaryTitle="Periksa isian penunjukan PIC berikut"
            submitting={saving}
            onSubmit={requestAssign}
          >
            {actionError ? (
              <InlineAlert
                tone="error"
                title="Tindakan belum tersimpan"
                recovery="Periksa koneksi, lalu coba lagi dari dialog ini. Surat tetap di Tahap 3."
              >
                {actionError}
              </InlineAlert>
            ) : null}
            <p className="unit-required-legend">Kolom bertanda * wajib diisi.</p>
            <div className="modal-summary">
              <div className="modal-summary-item">
                <dt>Surat asal</dt>
                <dd>{assignTarget.applicantLetterNo || "—"}</dd>
              </div>
              <div className="modal-summary-item">
                <dt>Unit tujuan</dt>
                <dd>
                  {assignTarget.unitCode || "—"} · {assignTarget.unitName || "—"}
                </dd>
              </div>
              <div className="modal-summary-item">
                <dt>Nominal usulan</dt>
                <dd>{formatRupiah(assignTarget.requestedAmount)}</dd>
              </div>
              <div className="modal-summary-item">
                <dt>SLA tahap 3</dt>
                <dd>{assignTarget.slaDetail}</dd>
              </div>
            </div>

            {candidatesForTarget.length === 0 ? (
              <InlineAlert
                tone="warning"
                title="PIC belum tersedia"
                recovery="Tambahkan PIC melalui menu Manajemen user sebelum menunjuk PIC."
              >
                Belum ada pengguna berperan PIC asesmen.
              </InlineAlert>
            ) : (
              <FormField
                id="unit-assign-pic"
                label="PIC asesmen"
                required
                helper="Pilih PIC yang tersedia. PIC tidak dipilih otomatis."
                error={assignError}
              >
                <div
                  className="modal-choice-list"
                  role="radiogroup"
                  aria-labelledby="unit-assign-pic"
                >
                  {candidatesForTarget.map((pic) => {
                    const disabled = !pic.available;
                    return (
                      <button
                        key={pic.id}
                        type="button"
                        className={`modal-choice ${selectedPicId === pic.id ? "is-selected" : ""}`}
                        aria-pressed={selectedPicId === pic.id}
                        onClick={() => {
                          setSelectedPicId(pic.id);
                          if (assignError) setAssignError(null);
                        }}
                        disabled={disabled}
                      >
                        <span className="modal-choice-name">
                          <strong>{pic.name}</strong>
                          <span>{pic.email}</span>
                        </span>
                        <span className="modal-choice-meta">
                          {pic.availabilityStatus === "ON_LEAVE"
                            ? "Cuti"
                            : `${pic.activeAssignments}/${pic.capacity} berkas`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </FormField>
            )}

            <InlineAlert
              tone="info"
              title="Dampak penunjukan"
              recovery="Konfirmasi berikutnya menyebut berkas, nominal, dan PIC."
            >
              Surat pindah ke Tahap 4 setelah Anda mengonfirmasi.
            </InlineAlert>

            <div className="modal-actions">
              <Button
                variant="secondary"
                onClick={closeAssignModal}
                disabled={saving}
              >
                Batal (Esc)
              </Button>
              <Button
                variant="primary"
                type="submit"
                loading={saving}
                pendingLabel="Menyimpan"
                disabled={!canAssign}
              >
                Lanjut konfirmasi
              </Button>
            </div>
          </Form>
        </Modal>
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title}
        impact={pendingConfirm?.impact}
        confirmLabel={pendingConfirm?.confirmLabel}
        tone={pendingConfirm?.tone}
        busy={saving}
        onCancel={() => {
          if (!saving) setPendingConfirm(null);
        }}
        onConfirm={() => pendingConfirm?.run?.()}
      />

      <ConfirmDialog
        open={leaveOpen}
        title="Tinggalkan isian yang belum disimpan?"
        impact="Pilihan PIC di dialog ini akan hilang jika Anda menutupnya sekarang."
        confirmLabel="Tinggalkan isian"
        cancelLabel="Tetap di dialog"
        tone="destructive"
        onCancel={() => setLeaveOpen(false)}
        onConfirm={() => {
          setAssignTarget(null);
          setSelectedPicId("");
          setAssignError(null);
          setLeaveOpen(false);
        }}
      />

      {toast ? (
        <div className="ui-toast" role="status">
          {toast.message}
        </div>
      ) : null}
    </div>
  );
}
