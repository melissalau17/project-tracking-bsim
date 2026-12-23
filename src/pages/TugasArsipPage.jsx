import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, CheckCircle2, ExternalLink, Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useHcd } from "../context/HcdContext";
import Modal from "../components/Modal";
import PlaceholderSelect from "../components/PlaceholderSelect";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingStateCard,
} from "../components/UiStateCards";
import {
  STAGE_BY_ORDER,
  formatDate,
  formatRupiah,
  hasAnyRole,
  recordStatusLabel,
  relativeTime,
  unitOptionLabel,
} from "../lib/hcd";
import "../styles/tugas.css";

const REJECTION_REASONS = [
  {
    value: "SYARAT_TIDAK_TERPENUHI",
    label: "Persyaratan administrasi tidak terpenuhi",
  },
  { value: "DOKUMEN_TIDAK_VALID", label: "Dokumen pendukung tidak valid" },
  { value: "PROPOSAL_GANDA", label: "Proposal ganda pada tahun berjalan" },
  { value: "TIDAK_SESUAI_PROGRAM", label: "Tidak sesuai kriteria program" },
  {
    value: "TIDAK_SESUAI_KEBIJAKAN",
    label: "Tidak sesuai kebijakan penyaluran",
  },
];

const TABS = [
  { key: "ALL", label: "Semua tugas", test: () => true },
  { key: "T12", label: "Disposisi DBG", test: (s) => s.stage <= 2 },
  {
    key: "T34",
    label: "Unit & PIC",
    test: (s) => s.stage === 3 || s.stage === 4,
  },
  {
    key: "T56",
    label: "PIC & Asmen",
    test: (s) => s.stage === 5 || s.stage === 6,
  },
  { key: "T7", label: "Risiko DBG", test: (s) => s.stage === 7 },
  { key: "T8", label: "Direksi", test: (s) => s.stage === 8 },
  { key: "T910", label: "Berkas & FSG", test: (s) => s.stage >= 9 },
];

// Where a stage is actually worked on, when the queue itself only needs to
// point the officer at the right workspace.
const WORKSPACE_BY_STAGE = {
  5: { to: "/asesmen", label: "Buka Asesmen" },
  6: { to: "/asesmen", label: "Buka Review Asesmen" },
  7: { to: "/review-risiko", label: "Buka Review Risiko" },
  8: { to: "/direksi-berkas", label: "Buka Keputusan Direksi" },
  9: { to: "/direksi-berkas", label: "Buka Berkas Pencairan" },
};

export default function TugasArsipPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [taskSearch, setTaskSearch] = useState("");
  const globalSearch = taskSearch.trim().toLowerCase();

  const {
    submissions,
    units,
    picCandidates,
    settings,
    loading,
    error,
    refresh,
    transition,
    assignPic,
    dispatchUnit,
    submitAssessment,
    forwardToBoard,
    handOffFsg,
    markDisbursed,
    rejectSubmission,
    reopenApplication,
  } = useHcd();

  const [activeTab, setActiveTab] = useState("ALL");
  const [unitChoice, setUnitChoice] = useState({});
  const [picChoice, setPicChoice] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);
  const [actionError, setActionError] = useState(null);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectForm, setRejectForm] = useState({
    reasonCode: REJECTION_REASONS[0].value,
    notes: "",
  });
  const [reopenTarget, setReopenTarget] = useState(null);
  const [reopenReason, setReopenReason] = useState("");

  function showToast(message, tone = "success") {
    setToast({ message, tone });
    window.setTimeout(() => setToast(null), 3600);
  }

  const queue = useMemo(() => {
    return submissions.filter((row) => {
      if (row.recordStatus !== "ACTIVE") return false;
      if (row.financeStatus === "PAID") return false;
      if (globalSearch) {
        const hay =
          `${row.displayNo} ${row.applicantName} ${row.subject} ${row.picName || ""}`.toLowerCase();
        if (!hay.includes(globalSearch)) return false;
      }
      return true;
    });
  }, [submissions, globalSearch]);

  const archive = useMemo(() => {
    return submissions.filter((row) => {
      if (row.recordStatus !== "REJECTED") return false;
      if (globalSearch) {
        const hay =
          `${row.displayNo} ${row.applicantName} ${row.subject}`.toLowerCase();
        if (!hay.includes(globalSearch)) return false;
      }
      return true;
    });
  }, [submissions, globalSearch]);

  const activeTabDef = TABS.find((tab) => tab.key === activeTab);
  const visible =
    activeTab === "ARCHIVE"
      ? []
      : queue.filter(activeTabDef?.test || (() => true));

  function countsFor(test) {
    return queue.filter(test).length;
  }

  function canWork(stage) {
    const meta = STAGE_BY_ORDER.get(stage);
    return meta ? hasAnyRole(user, [meta.role]) : false;
  }

  async function run(id, fn, successMessage) {
    setBusyId(id);
    setActionError(null);
    try {
      await fn();
      if (successMessage) showToast(successMessage);
    } catch (err) {
      setActionError(err?.message || "Tindakan ditolak server.");
    } finally {
      setBusyId(null);
    }
  }

  function openDetail(row) {
    navigate(`/pengajuan/${row.slug}`);
  }

  async function handleReject(event) {
    event.preventDefault();
    if (!rejectTarget) return;
    if (!rejectForm.notes.trim()) {
      setActionError("Catatan penolakan wajib diisi.");
      return;
    }
    const target = rejectTarget;
    setBusyId(target.id);
    setActionError(null);
    try {
      await rejectSubmission(
        target.id,
        user?.fullName,
        rejectForm.notes.trim(),
        rejectForm.reasonCode,
      );
      setRejectTarget(null);
      setRejectForm({ reasonCode: REJECTION_REASONS[0].value, notes: "" });
      showToast(`${target.displayNo} dipindahkan ke arsip ditolak.`);
    } catch (err) {
      setActionError(err?.message || "Penolakan ditolak server.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReopen(event) {
    event.preventDefault();
    if (!reopenTarget) return;
    if (!reopenReason.trim()) {
      setActionError("Alasan buka kembali wajib diisi.");
      return;
    }
    const target = reopenTarget;
    setBusyId(target.id);
    setActionError(null);
    try {
      await reopenApplication(target.id, reopenReason.trim());
      setReopenTarget(null);
      setReopenReason("");
      showToast(`${target.displayNo} dibuka kembali ke Tahap 5.`);
    } catch (err) {
      setActionError(err?.message || "Buka kembali ditolak server.");
    } finally {
      setBusyId(null);
    }
  }

  function renderActions(row) {
    const stage = row.stage;
    const busy = busyId === row.id;
    const allowed = canWork(stage);

    if (stage === 1) {
      return (
        <button
          type="button"
          className="task-btn-primary"
          disabled={busy || !allowed}
          onClick={() =>
            run(
              row.id,
              () => transition(row.id, { action: "RECEIVE_UNIT" }),
              `${row.displayNo} masuk Tahap 2.`,
            )
          }
        >
          {busy ? "Memproses…" : "Terima surat → Tahap 2"}
        </button>
      );
    }

    if (stage === 2) {
      const value = unitChoice[row.id] || row.unitId || "";
      return (
        <div className="task-control-row">
          <div className="task-select-wrap">
            <PlaceholderSelect
              value={value}
              onChange={(unitId) =>
                setUnitChoice((prev) => ({ ...prev, [row.id]: unitId }))
              }
              ariaLabel="Pilih unit tujuan"
              disabled={!allowed}
              placeholder="— pilih unit —"
              options={units.map((unit) => ({
                value: unit.id,
                label: unitOptionLabel(unit),
              }))}
            />
          </div>
          <button
            type="button"
            className="task-btn-primary"
            disabled={busy || !allowed || !value}
            onClick={() =>
              run(
                row.id,
                () => dispatchUnit(row.id, value),
                `${row.displayNo} didisposisikan ke unit tujuan.`,
              )
            }
          >
            {busy ? "Memproses…" : "Disposisi ke unit"}
          </button>
        </div>
      );
    }

    if (stage === 3) {
      const value = picChoice[row.id] || "";
      return (
        <div className="task-control-row">
          <div className="task-select-wrap">
            <PlaceholderSelect
              value={value}
              onChange={(picId) =>
                setPicChoice((prev) => ({ ...prev, [row.id]: picId }))
              }
              ariaLabel="Pilih PIC asesmen"
              disabled={!allowed}
              placeholder="— pilih PIC —"
              options={picCandidates.map((pic) => ({
                value: pic.id,
                disabled: !pic.available,
                label: `${pic.name} — ${pic.activeAssignments}/${pic.capacity}${
                  pic.available
                    ? ""
                    : pic.availabilityStatus === "ON_LEAVE"
                      ? " (cuti)"
                      : " (penuh)"
                }`,
              }))}
            />
          </div>
          <button
            type="button"
            className="task-btn-primary"
            disabled={busy || !allowed || !value}
            onClick={() =>
              run(
                row.id,
                () => assignPic(row.id, value),
                `${row.displayNo} ditugaskan ke PIC terpilih.`,
              )
            }
          >
            {busy ? "Memproses…" : "Tunjuk PIC"}
          </button>
        </div>
      );
    }

    if (stage === 4) {
      return (
        <button
          type="button"
          className="task-btn-primary"
          disabled={busy || !allowed}
          onClick={() =>
            run(
              row.id,
              () => submitAssessment(row.id),
              `${row.displayNo} diterima PIC, masuk Tahap 5 (Asesmen).`,
            )
          }
        >
          {busy ? "Memproses…" : "PIC terima tugas → Tahap 5"}
        </button>
      );
    }

    if (stage === 6 && row.riskReviewStatus === "PASSED") {
      return (
        <button
          type="button"
          className="task-btn-primary"
          disabled={busy || !allowed}
          onClick={() =>
            run(
              row.id,
              () => forwardToBoard(row.id),
              `${row.displayNo} diteruskan ke Direksi (Tahap 8).`,
            )
          }
        >
          {busy ? "Memproses…" : "Teruskan ke Direksi → Tahap 8"}
        </button>
      );
    }

    if (stage === 10) {
      if (row.financeStatus === "NONE") {
        return (
          <button
            type="button"
            className="task-btn-primary"
            disabled={busy || !allowed}
            onClick={() =>
              run(
                row.id,
                () => handOffFsg(row.id),
                `${row.displayNo} diserahkan ke FSG.`,
              )
            }
          >
            {busy ? "Memproses…" : "Serah terima ke FSG"}
          </button>
        );
      }
      return (
        <button
          type="button"
          className="task-btn-amber"
          disabled={busy || !hasAnyRole(user, ["FSG_OFFICER", "DBG_OFFICER"])}
          onClick={() =>
            run(
              row.id,
              () => markDisbursed(row.id),
              `${row.displayNo} ditandai PAID.`,
            )
          }
        >
          {busy ? "Memproses…" : "Tandai dana cair (PAID)"}
        </button>
      );
    }

    const workspace = WORKSPACE_BY_STAGE[stage];
    if (workspace) {
      return (
        <button
          type="button"
          className="task-btn-primary"
          disabled={!allowed}
          onClick={() => navigate(workspace.to)}
        >
          {workspace.label}
        </button>
      );
    }

    return (
      <button
        type="button"
        className="task-btn-primary"
        onClick={() => openDetail(row)}
      >
        Buka detail
      </button>
    );
  }

  return (
    <main className="tugas-page">
      <header className="tugas-header">
        <h1 className="tugas-title">Antrean tugas dan arsip ditolak</h1>
        <p className="tugas-subtitle">
          {queue.length} surat aktif menunggu tindakan. Setiap tindakan langsung
          dikirim ke server HCD, dan surat berpindah tahap sesuai mesin
          transisi.
          {settings.picMaxActiveAssignments
            ? ` Batas PIC aktif ${settings.picMaxActiveAssignments} surat per petugas.`
            : ""}
        </p>
      </header>

      {toast ? (
        <div
          className={`ops-toast ${toast.tone === "error" ? "is-error" : ""}`}
          role="status"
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

      <div className="tugas-search-wrap">
        <Search
          size={16}
          className="tugas-search-icon"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <input
          type="search"
          className="tugas-search-input"
          value={taskSearch}
          onChange={(e) => setTaskSearch(e.target.value)}
          placeholder="Cari nomor surat, pemohon, atau PIC"
          aria-label="Cari antrean tugas"
        />
      </div>

      <div className="tugas-tabs-desktop" role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`tugas-tab ${activeTab === tab.key ? "is-active" : ""}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label} ({countsFor(tab.test)})
          </button>
        ))}
        <button
          type="button"
          className={`tugas-tab is-archive ${activeTab === "ARCHIVE" ? "is-active-archive" : ""}`}
          onClick={() => setActiveTab("ARCHIVE")}
        >
          Arsip ditolak ({archive.length})
        </button>
      </div>

      <div
        className={`tugas-grid ${activeTab === "ARCHIVE" ? "is-archive-only" : ""}`}
      >
        {activeTab !== "ARCHIVE" ? (
          <section aria-label="Antrean Tugas Aktif">
            <h2 className="tugas-section-heading">Menunggu tindakan</h2>
            <div className="tugas-cards-stack">
              {loading ? (
                <LoadingStateCard
                  title="Memuat antrean tugas…"
                  description="Mengambil surat aktif dari server."
                  progress={50}
                />
              ) : error ? (
                <ErrorStateCard
                  title="Antrean tugas gagal dimuat"
                  description={error}
                  actionLabel="Coba lagi"
                  onRetry={refresh}
                />
              ) : visible.length === 0 ? (
                <EmptyStateCard
                  title="Tidak ada tugas pada filter ini"
                  description="Ubah tab atau kata kunci untuk melihat antrean lain."
                  recovery={null}
                  onReset={() => {
                    setActiveTab("ALL");
                    setTaskSearch("");
                  }}
                  actionLabel="Tampilkan semua tugas"
                />
              ) : (
                visible.map((row) => {
                  const meta = STAGE_BY_ORDER.get(row.stage);
                  const canRejectHere =
                    [1, 6, 8].includes(row.stage) && canWork(row.stage);
                  return (
                    <article key={row.id} className="task-card">
                      <div className="task-card-top">
                        <div className="task-badges">
                          <button
                            type="button"
                            className="task-id-link"
                            onClick={() => openDetail(row)}
                          >
                            {row.displayNo}
                          </button>
                          <span
                            className={`task-stage-text ${
                              row.slaStatus === "overdue"
                                ? "is-overdue"
                                : row.slaStatus === "warning"
                                  ? "is-warning"
                                  : "is-normal"
                            }`}
                          >
                            Tahap {row.stage}: {meta.name}
                          </span>
                          <span className="task-role-text">{meta.roleLabel}</span>
                        </div>
                        <span
                          className={`task-time-note ${
                            row.slaStatus === "overdue"
                              ? "is-overdue"
                              : row.slaStatus === "warning"
                                ? "is-warning"
                                : ""
                          }`}
                        >
                          {row.slaBadge}
                        </span>
                      </div>

                      <h3
                        className="task-title"
                        onClick={() => openDetail(row)}
                      >
                        {row.applicantName} | {row.subject}
                      </h3>

                      <p className="task-desc">
                        Unit {row.unitCode || "—"} · {row.amountLabel} · PIC:{" "}
                        {row.picName || "belum ditunjuk"} · Masuk{" "}
                        {formatDate(row.receivedDate)}
                        {row.stageDueDate
                          ? ` · Jatuh tempo ${formatDate(row.stageDueDate)}`
                          : ""}
                        {row.stageEnteredAt
                          ? ` · Tahap berjalan ${relativeTime(row.stageEnteredAt)}`
                          : ""}
                      </p>

                      <div className="task-actions-row">
                        {renderActions(row)}
                        <button
                          type="button"
                          className="task-btn-outline"
                          onClick={() => openDetail(row)}
                        >
                          Detail
                        </button>
                        {canRejectHere ? (
                          <button
                            type="button"
                            className="task-btn-danger"
                            onClick={() => {
                              setActionError(null);
                              setRejectTarget(row);
                            }}
                          >
                            Tolak
                          </button>
                        ) : null}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        ) : null}

        <section aria-label="Arsip Pengajuan Ditolak">
          <h2 className="tugas-section-heading">
            Arsip pengajuan ditolak ({archive.length})
          </h2>
          <div className="archive-cards-grid">
            {archive.length === 0 ? (
              <EmptyStateCard
                title="Belum ada pengajuan ditolak"
                description="Surat yang ditolak akan muncul di arsip ini."
                recovery={null}
              />
            ) : (
              archive.map((row) => (
                <article key={row.id} className="archive-card">
                  <div className="archive-card-top">
                    <button
                      type="button"
                      className="archive-id-link"
                      onClick={() => openDetail(row)}
                    >
                      {row.displayNo}
                    </button>
                    <span className="archive-badge">
                      Ditolak di Tahap {row.stage}
                    </span>
                  </div>

                  <h3 className="archive-title" onClick={() => openDetail(row)}>
                    {row.applicantName} | {row.subject}
                  </h3>

                  <p className="archive-reason">
                    Unit {row.unitCode || "—"} ·{" "}
                    {formatRupiah(row.requestedAmount)}
                  </p>

                  <p className="archive-meta">
                    Terakhir di tahap ini {relativeTime(row.stageEnteredAt)} ·
                    status {recordStatusLabel(row.recordStatus)}
                  </p>

                  <button
                    type="button"
                    className="archive-btn"
                    disabled={!hasAnyRole(user, ["ADMIN_BSIM", "ASMEN"])}
                    onClick={() => {
                      setActionError(null);
                      setReopenReason("");
                      setReopenTarget(row);
                    }}
                  >
                    Buka kembali (ke Tahap 5)
                  </button>
                  <button
                    type="button"
                    className="archive-btn"
                    onClick={() => openDetail(row)}
                  >
                    <ExternalLink size={16} strokeWidth={1.5} aria-hidden="true" />{" "}
                    Lihat rincian
                  </button>
                </article>
              ))
            )}
          </div>
        </section>
      </div>

      <footer className="dash-footer only-desktop-flex">
        <div>Portal penyaluran HCD | BSI Maslahat</div>
        <Link to="/portal-publik" className="dash-footer-link">
          Buka lacak status pemohon
        </Link>
      </footer>

      {rejectTarget ? (
        <Modal
          title={`Tolak pengajuan ${rejectTarget.displayNo}`}
          subtitle={`Tahap ${rejectTarget.stage}. Status surat akan menjadi Ditolak sampai dibuka kembali.`}
          eyebrow="Penolakan"
          size="narrow"
          onClose={() => setRejectTarget(null)}
        >
          <form className="modal-form-grid" onSubmit={handleReject}>
            <label className="modal-field">
              <span>Kode alasan penolakan</span>
              <select
                value={rejectForm.reasonCode}
                onChange={(e) =>
                  setRejectForm((prev) => ({
                    ...prev,
                    reasonCode: e.target.value,
                  }))
                }
              >
                {REJECTION_REASONS.map((reason) => (
                  <option key={reason.value} value={reason.value}>
                    {reason.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="modal-field">
              <span>Catatan penolakan (wajib)</span>
              <textarea
                rows={3}
                value={rejectForm.notes}
                onChange={(e) =>
                  setRejectForm((prev) => ({ ...prev, notes: e.target.value }))
                }
                placeholder="Jelaskan bagian yang tidak memenuhi syarat."
                required
              />
            </label>
            {actionError ? (
              <div className="modal-alert is-danger">
                <AlertTriangle size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>{actionError}</span>
              </div>
            ) : null}
            <div className="modal-actions">
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={() => setRejectTarget(null)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="modal-btn-danger"
                disabled={busyId === rejectTarget.id}
              >
                {busyId === rejectTarget.id ? "Menyimpan…" : "Konfirmasi tolak"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {reopenTarget ? (
        <Modal
          title={`Buka kembali ${reopenTarget.displayNo}`}
          subtitle="Reopen selalu mendarat di Tahap 5 (Asesmen PIC), bukan di tahap asal penolakan."
          eyebrow="Buka kembali"
          size="narrow"
          onClose={() => setReopenTarget(null)}
        >
          <form className="modal-form-grid" onSubmit={handleReopen}>
            <label className="modal-field">
              <span>Alasan (wajib)</span>
              <textarea
                rows={3}
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="Contoh: dokumen legalitas sudah dilengkapi pemohon."
                required
              />
            </label>
            {actionError ? (
              <div className="modal-alert is-danger">
                <AlertTriangle size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>{actionError}</span>
              </div>
            ) : null}
            <div className="modal-actions">
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={() => setReopenTarget(null)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="modal-btn-primary"
                disabled={busyId === reopenTarget.id}
              >
                {busyId === reopenTarget.id ? "Memproses…" : "Buka kembali"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </main>
  );
}
