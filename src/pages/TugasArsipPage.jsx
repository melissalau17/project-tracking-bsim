import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useHcd } from "../context/HcdContext";
import Modal from "../components/Modal";
import PlaceholderSelect from "../components/PlaceholderSelect";
import ConfirmDialog from "../components/ConfirmDialog";
import Button from "../components/Button";
import Form from "../components/Form";
import FormField from "../components/FormField";
import InlineAlert from "../components/InlineAlert";
import PageHeader from "../components/PageHeader";
import KpiCard from "../components/KpiCard";
import FilterBarCard from "../components/FilterBarCard";
import DenseDataTable, { TableCell } from "../components/DenseDataTable";
import StatusPill from "../components/StatusPill";
import StageProgress10Bar from "../components/StageProgress10Bar";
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

const WORKSPACE_BY_STAGE = {
  5: { to: "/asesmen", label: "Buka Asesmen" },
  6: { to: "/asesmen", label: "Buka Review Asesmen" },
  7: { to: "/review-risiko", label: "Buka Review Risiko" },
  8: { to: "/direksi-berkas", label: "Buka Keputusan Direksi" },
  9: { to: "/direksi-berkas", label: "Buka Berkas Pencairan" },
};

const EMPTY_REJECT = { reasonCode: "", notes: "" };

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

function stageBarSla(status) {
  const tone = slaTone(status);
  if (tone === "overdue") return "overdue";
  if (tone === "warning") return "warning";
  if (tone === "done") return "done";
  return "ok";
}

function unitPills(row) {
  return (
    <span className="tugas-unit-pills">
      <StatusPill tone="neutral">{row.unitCode || "Belum unit"}</StatusPill>
      {row.unitName ? <StatusPill tone="mint">{row.unitName}</StatusPill> : null}
    </span>
  );
}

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
  const [rowError, setRowError] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);
  const [actionError, setActionError] = useState(null);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectForm, setRejectForm] = useState(EMPTY_REJECT);
  const [rejectErrors, setRejectErrors] = useState([]);
  const [reopenTarget, setReopenTarget] = useState(null);
  const [reopenReason, setReopenReason] = useState("");
  const [reopenErrors, setReopenErrors] = useState([]);
  const [pendingConfirm, setPendingConfirm] = useState(null);
  const [leaveOpen, setLeaveOpen] = useState(false);

  const rejectDirty = Boolean(rejectForm.reasonCode || rejectForm.notes.trim());
  const reopenDirty = Boolean(reopenReason.trim());
  const filterActive = Boolean(globalSearch) || activeTab !== "ALL";

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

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

  const activeQueueCount = useMemo(
    () =>
      submissions.filter(
        (row) => row.recordStatus === "ACTIVE" && row.financeStatus !== "PAID",
      ).length,
    [submissions],
  );

  const overdueCount = useMemo(
    () =>
      submissions.filter(
        (row) =>
          row.recordStatus === "ACTIVE" &&
          row.financeStatus !== "PAID" &&
          slaTone(row.slaStatus) === "overdue",
      ).length,
    [submissions],
  );

  const waitingPicCount = useMemo(
    () =>
      submissions.filter(
        (row) =>
          row.recordStatus === "ACTIVE" &&
          row.financeStatus !== "PAID" &&
          (row.stage === 3 || row.stage === 4),
      ).length,
    [submissions],
  );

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

  function showToast(message) {
    setToast(message);
  }

  function openDetail(row) {
    navigate(`/pengajuan/${row.slug}`);
  }

  function resetFilters() {
    setActiveTab("ALL");
    setTaskSearch("");
  }

  async function run(id, fn, successMessage) {
    setBusyId(id);
    setActionError(null);
    try {
      await fn();
      if (successMessage) showToast(successMessage);
      setPendingConfirm(null);
      setRejectTarget(null);
      setRejectForm(EMPTY_REJECT);
      setRejectErrors([]);
      setReopenTarget(null);
      setReopenReason("");
      setReopenErrors([]);
    } catch (err) {
      setPendingConfirm(null);
      setActionError(
        staffError(
          err,
          "Tindakan belum tersimpan. Status surat tidak berubah. Coba lagi.",
        ),
      );
    } finally {
      setBusyId(null);
    }
  }

  function askConfirm(config) {
    setActionError(null);
    setPendingConfirm(config);
  }

  function closeReject() {
    if (busyId) return;
    if (rejectDirty) {
      setLeaveOpen(true);
      return;
    }
    setRejectTarget(null);
    setRejectForm(EMPTY_REJECT);
    setRejectErrors([]);
    setActionError(null);
  }

  function closeReopen() {
    if (busyId) return;
    if (reopenDirty) {
      setLeaveOpen(true);
      return;
    }
    setReopenTarget(null);
    setReopenReason("");
    setReopenErrors([]);
    setActionError(null);
  }

  function requestReject() {
    if (!rejectTarget) return;
    const nextErrors = [];
    if (!rejectForm.reasonCode) {
      nextErrors.push({
        id: "tugas-reject-reason",
        message: "Pilih kode alasan penolakan.",
      });
    }
    if (!rejectForm.notes.trim()) {
      nextErrors.push({
        id: "tugas-reject-notes",
        message: "Catatan penolakan wajib diisi.",
      });
    }
    if (nextErrors.length) {
      setRejectErrors(nextErrors);
      return;
    }
    const target = rejectTarget;
    const reason = REJECTION_REASONS.find(
      (item) => item.value === rejectForm.reasonCode,
    );
    setRejectErrors([]);
    askConfirm({
      title: `Tolak ${target.displayNo}?`,
      impact: `${target.applicantName}, ${target.amountLabel || formatRupiah(target.requestedAmount)}. Surat masuk arsip ditolak. Alasan: ${reason?.label || rejectForm.reasonCode}.`,
      confirmLabel: "Tolak surat",
      tone: "destructive",
      run: () =>
        run(
          target.id,
          () =>
            rejectSubmission(
              target.id,
              user?.fullName,
              rejectForm.notes.trim(),
              rejectForm.reasonCode,
            ),
          `${target.displayNo} dipindahkan ke arsip ditolak.`,
        ),
    });
  }

  function requestReopen() {
    if (!reopenTarget) return;
    if (!reopenReason.trim()) {
      setReopenErrors([
        {
          id: "tugas-reopen-reason",
          message: "Alasan buka kembali wajib diisi.",
        },
      ]);
      return;
    }
    const target = reopenTarget;
    setReopenErrors([]);
    askConfirm({
      title: `Buka kembali ${target.displayNo}?`,
      impact: `${target.applicantName}, ${formatRupiah(target.requestedAmount)}. Surat kembali ke Tahap 5, bukan ke tahap asal penolakan.`,
      confirmLabel: "Buka kembali",
      tone: "primary",
      run: () =>
        run(
          target.id,
          () => reopenApplication(target.id, reopenReason.trim()),
          `${target.displayNo} dibuka kembali ke Tahap 5.`,
        ),
    });
  }

  function renderActions(row) {
    const stage = row.stage;
    const busy = busyId === row.id;
    const allowed = canWork(stage);
    const amount = row.amountLabel || formatRupiah(row.requestedAmount);

    if (stage === 1) {
      return (
        <Button
          variant="primary"
          disabled={!allowed}
          loading={busy}
          pendingLabel="Memproses"
          onClick={() =>
            askConfirm({
              title: `Terima ${row.displayNo}?`,
              impact: `${row.applicantName}, ${amount}, pindah ke Tahap 2.`,
              confirmLabel: "Terima surat",
              tone: "primary",
              run: () =>
                run(
                  row.id,
                  () => transition(row.id, { action: "RECEIVE_UNIT" }),
                  `${row.displayNo} masuk Tahap 2.`,
                ),
            })
          }
        >
          Terima surat
        </Button>
      );
    }

    if (stage === 2) {
      const value = unitChoice[row.id] || row.unitId || "";
      return (
        <div className="task-control-row">
          <div className="task-select-wrap">
            <label className="tugas-inline-label" htmlFor={`tugas-unit-${row.id}`}>
              Unit tujuan
            </label>
            <PlaceholderSelect
              id={`tugas-unit-${row.id}`}
              value={value}
              onChange={(unitId) => {
                setUnitChoice((prev) => ({ ...prev, [row.id]: unitId }));
                setRowError((prev) => ({ ...prev, [row.id]: null }));
              }}
              disabled={!allowed || busy}
              placeholder="Pilih unit"
              options={units.map((unit) => ({
                value: unit.id,
                label: unitOptionLabel(unit),
              }))}
            />
          </div>
          <Button
            variant="primary"
            disabled={!allowed}
            loading={busy}
            pendingLabel="Memproses"
            onClick={() => {
              if (!value) {
                setRowError((prev) => ({
                  ...prev,
                  [row.id]: "Pilih unit tujuan sebelum disposisi.",
                }));
                return;
              }
              const unit = units.find((item) => item.id === value);
              askConfirm({
                title: `Disposisi ${row.displayNo}?`,
                impact: `${row.applicantName}, ${amount}, ke ${unitOptionLabel(unit) || "unit terpilih"}. Surat pindah ke Tahap 3.`,
                confirmLabel: "Disposisi ke unit",
                tone: "primary",
                run: () =>
                  run(
                    row.id,
                    () => dispatchUnit(row.id, value),
                    `${row.displayNo} didisposisikan ke unit tujuan.`,
                  ),
              });
            }}
          >
            Disposisi ke unit
          </Button>
        </div>
      );
    }

    if (stage === 3) {
      const value = picChoice[row.id] || "";
      return (
        <div className="task-control-row">
          <div className="task-select-wrap">
            <label className="tugas-inline-label" htmlFor={`tugas-pic-${row.id}`}>
              PIC asesmen
            </label>
            <PlaceholderSelect
              id={`tugas-pic-${row.id}`}
              value={value}
              onChange={(picId) => {
                setPicChoice((prev) => ({ ...prev, [row.id]: picId }));
                setRowError((prev) => ({ ...prev, [row.id]: null }));
              }}
              disabled={!allowed || busy}
              placeholder="Pilih PIC"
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
          <Button
            variant="primary"
            disabled={!allowed}
            loading={busy}
            pendingLabel="Memproses"
            onClick={() => {
              if (!value) {
                setRowError((prev) => ({
                  ...prev,
                  [row.id]: "Pilih PIC asesmen sebelum menugaskan.",
                }));
                return;
              }
              const pic = picCandidates.find((item) => item.id === value);
              askConfirm({
                title: `Tunjuk ${pic?.name || "PIC"} untuk ${row.displayNo}?`,
                impact: `${row.applicantName}, ${amount}, pindah ke Tahap 4.`,
                confirmLabel: "Tunjuk PIC",
                tone: "primary",
                run: () =>
                  run(
                    row.id,
                    () => assignPic(row.id, value),
                    `${row.displayNo} ditugaskan ke PIC terpilih.`,
                  ),
              });
            }}
          >
            Tunjuk PIC
          </Button>
        </div>
      );
    }

    if (stage === 4) {
      return (
        <Button
          variant="primary"
          disabled={!allowed}
          loading={busy}
          pendingLabel="Memproses"
          onClick={() =>
            askConfirm({
              title: `Terima tugas ${row.displayNo}?`,
              impact: `${row.applicantName}, ${amount}, pindah ke Tahap 5.`,
              confirmLabel: "Terima tugas",
              tone: "primary",
              run: () =>
                run(
                  row.id,
                  () => submitAssessment(row.id),
                  `${row.displayNo} diterima PIC, masuk Tahap 5 (Asesmen).`,
                ),
            })
          }
        >
          PIC terima tugas
        </Button>
      );
    }

    if (stage === 6 && row.riskReviewStatus === "PASSED") {
      return (
        <Button
          variant="primary"
          disabled={!allowed}
          loading={busy}
          pendingLabel="Memproses"
          onClick={() =>
            askConfirm({
              title: `Teruskan ${row.displayNo} ke Direksi?`,
              impact: `${row.applicantName}, ${amount}, pindah ke Tahap 8.`,
              confirmLabel: "Teruskan ke Direksi",
              tone: "primary",
              run: () =>
                run(
                  row.id,
                  () => forwardToBoard(row.id),
                  `${row.displayNo} diteruskan ke Direksi (Tahap 8).`,
                ),
            })
          }
        >
          Teruskan ke Direksi
        </Button>
      );
    }

    if (stage === 10) {
      if (row.financeStatus === "NONE") {
        return (
          <Button
            variant="primary"
            disabled={!allowed}
            loading={busy}
            pendingLabel="Memproses"
            onClick={() =>
              askConfirm({
                title: `Serahkan ${row.displayNo} ke FSG?`,
                impact: `${row.applicantName}, ${amount}. Berkas masuk pantauan FSG.`,
                confirmLabel: "Serahkan ke FSG",
                tone: "primary",
                run: () =>
                  run(
                    row.id,
                    () => handOffFsg(row.id),
                    `${row.displayNo} diserahkan ke FSG.`,
                  ),
              })
            }
          >
            Serah terima ke FSG
          </Button>
        );
      }
      return (
        <Button
          variant="primary"
          disabled={!hasAnyRole(user, ["FSG_OFFICER", "DBG_OFFICER"])}
          loading={busy}
          pendingLabel="Memproses"
          onClick={() =>
            askConfirm({
              title: `Tandai ${row.displayNo} cair?`,
              impact: `${row.applicantName}, ${amount}. Status keuangan menjadi PAID.`,
              confirmLabel: "Tandai cair",
              tone: "destructive",
              run: () =>
                run(
                  row.id,
                  () => markDisbursed(row.id),
                  `${row.displayNo} ditandai PAID.`,
                ),
            })
          }
        >
          Tandai dana cair
        </Button>
      );
    }

    const workspace = WORKSPACE_BY_STAGE[stage];
    if (workspace) {
      return (
        <Button
          variant="primary"
          disabled={!allowed}
          onClick={() => navigate(workspace.to)}
        >
          {workspace.label}
        </Button>
      );
    }

    return (
      <Button variant="primary" onClick={() => openDetail(row)}>
        Buka detail
      </Button>
    );
  }

  function emptyQueue() {
    const noData = activeQueueCount === 0;
    return (
      <EmptyStateCard
        title={
          noData ? "Belum ada tugas aktif" : "Tidak ada tugas pada filter ini"
        }
        description={
          noData
            ? "Surat aktif akan muncul di sini setelah dicatat."
            : "Tab atau kata kunci yang dipilih belum menemukan surat."
        }
        recovery={
          noData
            ? "Muat ulang jika surat baru saja dicatat."
            : "Ubah tab atau reset filter untuk melihat antrean lain."
        }
        actionLabel={noData ? "Muat ulang" : "Tampilkan semua tugas"}
        onReset={noData ? refresh : filterActive ? resetFilters : undefined}
      />
    );
  }

  return (
    <main className="tugas-page">
      <PageHeader
        backTo="/dashboard"
        title="Antrean Tugas dan Arsip Ditolak"
        subtitle={`${activeQueueCount} surat aktif menunggu tindakan. Setiap tindakan meminta konfirmasi sebelum dikirim ke server.${
          settings.picMaxActiveAssignments
            ? ` Batas PIC aktif ${settings.picMaxActiveAssignments} surat per petugas.`
            : ""
        }`}
        accessLabel="Sesuai peran tahap"
      />

      <section className="tugas-kpi-grid" aria-label="Ringkasan antrean tugas">
        <KpiCard
          variant="highlight"
          eyebrow="Tugas Aktif"
          value={`${activeQueueCount} surat`}
          caption="Menunggu tindakan tahap berjalan"
        />
        <KpiCard
          variant={overdueCount > 0 ? "sla" : "default"}
          eyebrow="SLA Overdue"
          value={`${overdueCount} surat`}
          caption="Lewat jatuh tempo tahap"
        />
        <KpiCard
          eyebrow="Unit & PIC"
          value={`${waitingPicCount} surat`}
          caption="Tahap 3-4 tunjuk atau terima PIC"
        />
        <KpiCard
          eyebrow="Arsip Ditolak"
          value={`${archive.length} surat`}
          caption="Dapat dibuka kembali oleh peran berwenang"
        />
      </section>

      {actionError && !rejectTarget && !reopenTarget ? (
        <InlineAlert
          tone="error"
          title="Tindakan belum tersimpan"
          recovery="Periksa isian atau koneksi, lalu coba lagi. Status berkas tidak berubah."
        >
          {actionError}
        </InlineAlert>
      ) : null}

      <FilterBarCard
        searchValue={taskSearch}
        onSearchChange={setTaskSearch}
        searchPlaceholder="Cari nomor surat, pemohon, atau PIC..."
        searchLabel="Cari nomor surat, pemohon, atau PIC"
        tabs={[
          ...TABS.map((tab) => ({
            id: tab.key,
            label: `${tab.label} (${countsFor(tab.test)})`,
          })),
          {
            id: "ARCHIVE",
            label: `Arsip ditolak (${archive.length})`,
            tone: "overdue",
          },
        ]}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />

      {activeTab !== "ARCHIVE" ? (
        <section aria-label="Antrean Tugas Aktif">
          <h2 className="tugas-section-heading">Menunggu tindakan</h2>
          {loading ? (
            <LoadingStateCard
              title="Memuat antrean tugas…"
              description="Mengambil surat aktif dari server."
              progress={50}
            />
          ) : error ? (
            <ErrorStateCard
              title="Antrean tugas gagal dimuat"
              description={staffError(
                error,
                "Antrean tugas belum bisa dimuat.",
              )}
              actionLabel="Coba lagi"
              onRetry={refresh}
            />
          ) : visible.length === 0 ? (
            emptyQueue()
          ) : (
            <>
              <div className="only-desktop-block">
                <DenseDataTable
                  columns={[
                    {
                      key: "surat",
                      header: "Surat / No. Penyaluran",
                      render: (row) => (
                        <TableCell
                          primary={
                            <StatusPill tone="mint" className="ui-tabular">
                              {row.displayNo}
                            </StatusPill>
                          }
                          caption={
                            <span className="ui-tabular">
                              Masuk {formatDate(row.receivedDate)}
                            </span>
                          }
                        />
                      ),
                    },
                    {
                      key: "pemohon",
                      header: "Pemohon & Program Bantuan",
                      render: (row) => (
                        <TableCell
                          primary={row.applicantName}
                          caption={row.subject}
                        />
                      ),
                    },
                    {
                      key: "unit",
                      header: "Unit & Pengajuan",
                      render: (row) => (
                        <TableCell
                          primary={unitPills(row)}
                          caption={
                            <span className="ui-tabular">{row.amountLabel}</span>
                          }
                        />
                      ),
                    },
                    {
                      key: "tahap",
                      header: "Tahap (1-10)",
                      render: (row) => {
                        const meta = STAGE_BY_ORDER.get(row.stage);
                        return (
                          <TableCell
                            primary={`Tahap ${row.stage} dari 10: ${meta?.name || "—"}`}
                            caption={
                              <span className="tugas-stage-meta">
                                <StageProgress10Bar
                                  currentStage={row.stage}
                                  sla={stageBarSla(row.slaStatus)}
                                />
                                {meta?.roleLabel ? (
                                  <span>{meta.roleLabel}</span>
                                ) : null}
                              </span>
                            }
                          />
                        );
                      },
                    },
                    {
                      key: "pic",
                      header: "PIC Saat Ini",
                      render: (row) => (
                        <TableCell
                          primary={row.picName || "Belum ditunjuk"}
                          caption={
                            row.stageEnteredAt
                              ? relativeTime(row.stageEnteredAt)
                              : null
                          }
                        />
                      ),
                    },
                    {
                      key: "sla",
                      header: "Status SLA",
                      render: (row) => (
                        <TableCell
                          primary={
                            <StatusPill tone={slaTone(row.slaStatus)}>
                              {row.slaBadge}
                            </StatusPill>
                          }
                          caption={
                            row.stageDueDate ? (
                              <span className="ui-tabular">
                                Jatuh tempo {formatDate(row.stageDueDate)}
                              </span>
                            ) : null
                          }
                        />
                      ),
                    },
                    {
                      key: "aksi",
                      header: "Aksi",
                      render: (row) => {
                        const canRejectHere =
                          [1, 6, 8].includes(row.stage) && canWork(row.stage);
                        return (
                          <div className="tugas-row-actions">
                            {rowError[row.id] ? (
                              <InlineAlert
                                tone="error"
                                title="Pilihan belum lengkap"
                                recovery="Pilih unit atau PIC pada baris ini, lalu lanjutkan."
                              >
                                {rowError[row.id]}
                              </InlineAlert>
                            ) : null}
                            {renderActions(row)}
                            <Button
                              variant="secondary"
                              className="ui-table-action"
                              onClick={() => openDetail(row)}
                            >
                              Buka Detail
                            </Button>
                            {canRejectHere ? (
                              <Button
                                variant="destructive"
                                className="task-reject-btn"
                                onClick={() => {
                                  setActionError(null);
                                  setRejectErrors([]);
                                  setRejectForm(EMPTY_REJECT);
                                  setRejectTarget(row);
                                }}
                              >
                                Tolak
                              </Button>
                            ) : null}
                          </div>
                        );
                      },
                    },
                  ]}
                  rows={visible}
                  getRowId={(row) => row.id}
                  getRowClassName={(row) =>
                    slaTone(row.slaStatus) === "overdue" ? "is-rejected" : ""
                  }
                  summary={`Menampilkan ${visible.length} dari ${activeQueueCount} tugas aktif`}
                />
              </div>
              <div className="tugas-cards-stack only-mobile-flex">
                {visible.map((row) => {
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
                            <StatusPill tone="mint" className="ui-tabular">
                              {row.displayNo}
                            </StatusPill>
                          </button>
                          <span className="task-stage-text">
                            Tahap {row.stage} dari 10: {meta.name}
                          </span>
                          <span className="task-role-text">{meta.roleLabel}</span>
                        </div>
                        <StatusPill tone={slaTone(row.slaStatus)}>
                          {row.slaBadge}
                        </StatusPill>
                      </div>
                      <StageProgress10Bar
                        currentStage={row.stage}
                        sla={stageBarSla(row.slaStatus)}
                      />

                      <h3 className="task-title" title={`${row.applicantName} | ${row.subject}`}>
                        {row.applicantName} | {row.subject}
                      </h3>

                      <div className="task-unit-row">{unitPills(row)}</div>
                      <p className="task-desc">
                        <span className="ui-tabular">{row.amountLabel}</span>
                        {" · PIC: "}
                        {row.picName || "belum ditunjuk"}
                        {" · Masuk "}
                        <span className="ui-tabular">
                          {formatDate(row.receivedDate)}
                        </span>
                        {row.stageDueDate ? (
                          <>
                            {" · Jatuh tempo "}
                            <span className="ui-tabular">
                              {formatDate(row.stageDueDate)}
                            </span>
                          </>
                        ) : null}
                        {row.stageEnteredAt
                          ? ` · Tahap berjalan ${relativeTime(row.stageEnteredAt)}`
                          : ""}
                      </p>

                      {rowError[row.id] ? (
                        <InlineAlert
                          tone="error"
                          title="Pilihan belum lengkap"
                          recovery="Pilih unit atau PIC pada kartu ini, lalu lanjutkan."
                        >
                          {rowError[row.id]}
                        </InlineAlert>
                      ) : null}

                      <div className="task-actions-row">
                        {renderActions(row)}
                        <Button
                          variant="secondary"
                          onClick={() => openDetail(row)}
                        >
                          Buka Detail
                        </Button>
                        {canRejectHere ? (
                          <Button
                            variant="destructive"
                            className="task-reject-btn"
                            onClick={() => {
                              setActionError(null);
                              setRejectErrors([]);
                              setRejectForm(EMPTY_REJECT);
                              setRejectTarget(row);
                            }}
                          >
                            Tolak
                          </Button>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>
      ) : null}

      <section aria-label="Arsip Pengajuan Ditolak">
        <h2 className="tugas-section-heading">
          Arsip pengajuan ditolak ({archive.length})
        </h2>
        {archive.length === 0 ? (
          <EmptyStateCard
            title="Belum ada pengajuan ditolak"
            description="Surat yang ditolak akan muncul di arsip ini."
            recovery="Arsip terisi setelah sebuah surat ditolak."
          />
        ) : (
          <>
            <div className="only-desktop-block">
              <DenseDataTable
                columns={[
                  {
                    key: "surat",
                    header: "Surat / No. Penyaluran",
                    render: (row) => (
                      <TableCell
                        primary={
                          <StatusPill tone="mint" className="ui-tabular">
                            {row.displayNo}
                          </StatusPill>
                        }
                        caption={`Ditolak di Tahap ${row.stage} dari 10`}
                      />
                    ),
                  },
                  {
                    key: "pemohon",
                    header: "Pemohon & Program Bantuan",
                    render: (row) => (
                      <TableCell
                        primary={row.applicantName}
                        caption={row.subject}
                      />
                    ),
                  },
                  {
                    key: "unit",
                    header: "Unit & Pengajuan",
                    render: (row) => (
                      <TableCell
                        primary={unitPills(row)}
                        caption={
                          <span className="ui-tabular">
                            {formatRupiah(row.requestedAmount)}
                          </span>
                        }
                      />
                    ),
                  },
                  {
                    key: "status",
                    header: "Status",
                    render: (row) => (
                      <StatusPill tone="overdue">
                        {recordStatusLabel(row.recordStatus)}
                      </StatusPill>
                    ),
                  },
                  {
                    key: "aksi",
                    header: "Aksi",
                    render: (row) => (
                      <div className="tugas-row-actions">
                        <Button
                          variant="secondary"
                          disabled={!hasAnyRole(user, ["ADMIN_BSIM", "ASMEN"])}
                          onClick={() => {
                            setActionError(null);
                            setReopenErrors([]);
                            setReopenReason("");
                            setReopenTarget(row);
                          }}
                        >
                          Buka kembali
                        </Button>
                        <Button
                          variant="secondary"
                          className="ui-table-action"
                          onClick={() => openDetail(row)}
                        >
                          <ExternalLink size={16} strokeWidth={1.5} aria-hidden="true" />{" "}
                          Lihat rincian
                        </Button>
                      </div>
                    ),
                  },
                ]}
                rows={archive}
                getRowId={(row) => row.id}
                getRowClassName={() => "is-rejected"}
                summary={`Menampilkan ${archive.length} pengajuan ditolak`}
              />
            </div>
            <div className="archive-cards-grid only-mobile-grid">
              {archive.map((row) => (
                <article key={row.id} className="archive-card">
                  <div className="archive-card-top">
                    <button
                      type="button"
                      className="archive-id-link"
                      onClick={() => openDetail(row)}
                    >
                      <StatusPill tone="mint" className="ui-tabular">
                        {row.displayNo}
                      </StatusPill>
                    </button>
                    <StatusPill tone="overdue">
                      Ditolak di Tahap {row.stage}
                    </StatusPill>
                  </div>

                  <h3
                    className="archive-title"
                    title={`${row.applicantName} | ${row.subject}`}
                  >
                    {row.applicantName} | {row.subject}
                  </h3>

                  <div className="task-unit-row">{unitPills(row)}</div>
                  <p className="archive-reason ui-tabular">
                    {formatRupiah(row.requestedAmount)}
                  </p>

                  <p className="archive-meta">
                    Terakhir di tahap ini {relativeTime(row.stageEnteredAt)} ·
                    status {recordStatusLabel(row.recordStatus)}
                  </p>

                  <Button
                    variant="secondary"
                    className="archive-btn"
                    disabled={!hasAnyRole(user, ["ADMIN_BSIM", "ASMEN"])}
                    onClick={() => {
                      setActionError(null);
                      setReopenErrors([]);
                      setReopenReason("");
                      setReopenTarget(row);
                    }}
                  >
                    Buka kembali
                  </Button>
                  <Button
                    variant="secondary"
                    className="archive-btn"
                    onClick={() => openDetail(row)}
                  >
                    <ExternalLink size={16} strokeWidth={1.5} aria-hidden="true" />{" "}
                    Lihat rincian
                  </Button>
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      {rejectTarget && !pendingConfirm && !leaveOpen ? (
        <Modal
          title={`Tolak pengajuan ${rejectTarget.displayNo}`}
          subtitle={`${rejectTarget.applicantName}, ${rejectTarget.amountLabel || formatRupiah(rejectTarget.requestedAmount)}. Status surat akan menjadi Ditolak sampai dibuka kembali.`}
          eyebrow="Penolakan"
          tone="destructive"
          size="narrow"
          closeOnBackdrop={false}
          onClose={closeReject}
        >
          <Form
            errors={rejectErrors}
            summaryTitle="Periksa isian penolakan berikut"
            submitting={busyId === rejectTarget.id}
            onSubmit={requestReject}
          >
            {actionError ? (
              <InlineAlert
                tone="error"
                title="Penolakan belum tersimpan"
                recovery="Periksa isian atau koneksi, lalu coba lagi. Surat tetap aktif."
              >
                {actionError}
              </InlineAlert>
            ) : null}
            <p className="tugas-required-legend">Kolom bertanda * wajib diisi.</p>
            <FormField
              id="tugas-reject-reason"
              label="Kode alasan penolakan"
              required
              helper="Alasan tidak dipilih otomatis."
              error={
                rejectErrors.find((item) => item.id === "tugas-reject-reason")
                  ?.message
              }
            >
              <PlaceholderSelect
                value={rejectForm.reasonCode}
                placeholder="Pilih alasan"
                options={REJECTION_REASONS}
                onChange={(reasonCode) => {
                  setRejectForm((prev) => ({ ...prev, reasonCode }));
                  setRejectErrors((prev) =>
                    prev.filter((item) => item.id !== "tugas-reject-reason"),
                  );
                }}
              />
            </FormField>
            <FormField
              id="tugas-reject-notes"
              label="Catatan penolakan"
              required
              helper="Jelaskan bagian yang tidak memenuhi syarat."
              error={
                rejectErrors.find((item) => item.id === "tugas-reject-notes")
                  ?.message
              }
            >
              <textarea
                className="ui-textarea"
                rows={3}
                value={rejectForm.notes}
                onChange={(e) => {
                  setRejectForm((prev) => ({ ...prev, notes: e.target.value }));
                  setRejectErrors((prev) =>
                    prev.filter((item) => item.id !== "tugas-reject-notes"),
                  );
                }}
              />
            </FormField>
            <div className="modal-actions">
              <Button variant="secondary" onClick={closeReject}>
                Batal (Esc)
              </Button>
              <Button
                variant="destructive"
                type="submit"
                loading={busyId === rejectTarget.id}
                pendingLabel="Menyiapkan konfirmasi"
              >
                Lanjut konfirmasi
              </Button>
            </div>
          </Form>
        </Modal>
      ) : null}

      {reopenTarget && !pendingConfirm && !leaveOpen ? (
        <Modal
          title={`Buka kembali ${reopenTarget.displayNo}`}
          subtitle="Reopen selalu mendarat di Tahap 5 (Asesmen PIC), bukan di tahap asal penolakan."
          eyebrow="Buka kembali"
          tone="primary"
          size="narrow"
          closeOnBackdrop={false}
          onClose={closeReopen}
        >
          <Form
            errors={reopenErrors}
            summaryTitle="Periksa isian buka kembali berikut"
            submitting={busyId === reopenTarget.id}
            onSubmit={requestReopen}
          >
            {actionError ? (
              <InlineAlert
                tone="error"
                title="Buka kembali belum tersimpan"
                recovery="Periksa isian atau koneksi, lalu coba lagi. Surat tetap di arsip."
              >
                {actionError}
              </InlineAlert>
            ) : null}
            <p className="tugas-required-legend">Kolom bertanda * wajib diisi.</p>
            <FormField
              id="tugas-reopen-reason"
              label="Alasan"
              required
              helper="Contoh: dokumen legalitas sudah dilengkapi pemohon."
              error={reopenErrors[0]?.message}
            >
              <textarea
                className="ui-textarea"
                rows={3}
                value={reopenReason}
                onChange={(e) => {
                  setReopenReason(e.target.value);
                  if (reopenErrors.length) setReopenErrors([]);
                }}
              />
            </FormField>
            <div className="modal-actions">
              <Button variant="secondary" onClick={closeReopen}>
                Batal (Esc)
              </Button>
              <Button
                variant="primary"
                type="submit"
                loading={busyId === reopenTarget.id}
                pendingLabel="Menyiapkan konfirmasi"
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
        busy={Boolean(busyId)}
        onCancel={() => {
          if (!busyId) setPendingConfirm(null);
        }}
        onConfirm={() => pendingConfirm?.run?.()}
      />

      <ConfirmDialog
        open={leaveOpen}
        title="Tinggalkan isian yang belum disimpan?"
        impact="Isian pada dialog ini akan hilang jika Anda menutupnya sekarang."
        confirmLabel="Tinggalkan isian"
        cancelLabel="Tetap di dialog"
        tone="destructive"
        onCancel={() => setLeaveOpen(false)}
        onConfirm={() => {
          setRejectTarget(null);
          setRejectForm(EMPTY_REJECT);
          setRejectErrors([]);
          setReopenTarget(null);
          setReopenReason("");
          setReopenErrors([]);
          setActionError(null);
          setLeaveOpen(false);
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
