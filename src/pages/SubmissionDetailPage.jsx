import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  RefreshCw,
  ShieldAlert,
  Upload,
} from "lucide-react";
import { useHcd } from "../context/HcdContext";
import { useAuth } from "../context/AuthContext";
import Modal from "../components/Modal";
import ConfirmDialog from "../components/ConfirmDialog";
import Button from "../components/Button";
import Form from "../components/Form";
import FormField from "../components/FormField";
import PlaceholderSelect from "../components/PlaceholderSelect";
import InlineAlert from "../components/InlineAlert";
import PageHeader from "../components/PageHeader";
import StatusPill from "../components/StatusPill";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingStateCard,
} from "../components/UiStateCards";
import {
  STAGES,
  STAGE_BY_ORDER,
  channelLabel,
  financeStatusLabel,
  formatDate,
  formatDateTime,
  formatRupiah,
  hasAnyRole,
  isSuperAdmin,
  relativeTime,
  roleLabelOf,
  unitOptionLabel,
} from "../lib/hcd";
import "../styles/detail.css";

// Rejection reason vocabulary used by the three documented rejection doors
// (tahap 1, tahap 6, tahap 8). The API stores the code as a free string.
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

function formatBytes(value) {
  const size = Number(value);
  if (!Number.isFinite(size) || size <= 0) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function categoryLabel(category) {
  const labels = {
    SURAT: "Surat",
    BERKAS_T9: "Berkas pencairan",
    LAMPIRAN: "Lampiran",
  };
  return labels[category] || category || "Berkas";
}

function isPreviewable(mimeType, filename) {
  const mime = String(mimeType || "").toLowerCase();
  const name = String(filename || "").toLowerCase();
  return (
    mime === "application/pdf" ||
    mime.startsWith("image/") ||
    name.endsWith(".pdf") ||
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg") ||
    name.endsWith(".png")
  );
}

function normalizeKey(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function daysBetween(startValue, endValue = new Date()) {
  if (!startValue) return null;
  const start = new Date(startValue);
  if (Number.isNaN(start.getTime())) return null;
  const diff = new Date(endValue).getTime() - start.getTime();
  if (diff < 0) return 0;
  return Math.max(0, Math.round(diff / 86400000));
}

function timelineStateFor(order, stage, isRejected, slaStatus) {
  if (order < stage) return "done";
  if (order > stage) return "upcoming";
  if (isRejected || slaStatus === "overdue") return "alert";
  return "active";
}

function staffError(err, fallback) {
  const msg = typeof err?.message === "string" ? err.message.trim() : "";
  if (!msg || /\/api\/|https?:\/\//i.test(msg)) return fallback;
  return msg;
}

const STAGE_FIELD_IDS = {
  unitId: "detail-unit",
  picId: "detail-pic",
  score: "detail-score",
  decision: "detail-decision",
  disbursementNo: "detail-disbursement",
  approvedAmount: "detail-amount",
  reasonCode: "detail-reason",
  notes: "detail-notes",
};

export default function SubmissionDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    submissions,
    loading,
    error,
    units,
    picCandidates,
    usersById,
    auditLogs,
    settings,
    transition,
    findSubmission,
    listNotes,
    listDocuments,
    addNote,
    revealBankAccount,
    uploadDocument,
    fetchDocumentFile,
    submitApplication,
    patchApplication,
    rejectSubmission,
    reopenApplication,
    stageOverride,
    deleteApplication,
    refresh,
    refreshing,
    lastSyncedAt,
  } = useHcd();

  const [notes, setNotes] = useState([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState(null);
  const [notesVersion, setNotesVersion] = useState(0);
  const [noteInput, setNoteInput] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const [documents, setDocuments] = useState([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [documentsError, setDocumentsError] = useState(null);
  const [documentsVersion, setDocumentsVersion] = useState(0);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [openingDocId, setOpeningDocId] = useState(null);
  const [viewer, setViewer] = useState(null);
  const viewerUrlRef = useRef(null);

  const [bankState, setBankState] = useState({
    status: "idle",
    number: null,
    message: null,
  });

  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [toast, setToast] = useState(null);

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectForm, setRejectForm] = useState({
    reasonCode: "",
    notes: "",
  });
  const [rejectErrors, setRejectErrors] = useState({});
  const [rejectSummary, setRejectSummary] = useState([]);

  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState("");
  const [reopenError, setReopenError] = useState(null);

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [editReason, setEditReason] = useState("");
  const [editErrors, setEditErrors] = useState({});
  const [editSummary, setEditSummary] = useState([]);

  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideForm, setOverrideForm] = useState({ stage: "", reason: "" });
  const [overrideErrors, setOverrideErrors] = useState({});
  const [overrideSummary, setOverrideSummary] = useState([]);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");
  const [deleteError, setDeleteError] = useState(null);

  const [act, setAct] = useState({
    unitId: "",
    picId: "",
    score: "",
    categoryId: "",
    decision: "",
    disbursementNo: "",
    approvedAmount: "",
    reasonCode: "",
    notes: "",
  });
  const [stageErrors, setStageErrors] = useState({});
  const [stageSummary, setStageSummary] = useState([]);
  const [pendingConfirm, setPendingConfirm] = useState(null);
  const [leaveTarget, setLeaveTarget] = useState(null);
  const [uploadError, setUploadError] = useState(null);
  const [noteError, setNoteError] = useState(null);

  const showToast = useCallback((message) => {
    setToast({ message, tone: "success" });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // ---------------------------------------------------------------------
  // Resolve the record from the URL slug. Slugs are registration numbers
  // with "/" flattened to "-", but raw UUIDs and registration numbers are
  // also accepted so old links keep working.
  // ---------------------------------------------------------------------
  const item = useMemo(() => {
    if (!slug) return null;
    let raw = slug;
    try {
      raw = decodeURIComponent(slug);
    } catch {
      raw = slug;
    }
    const candidates = [raw, raw.replace(/-/g, "/"), slug];
    for (const candidate of candidates) {
      const found = findSubmission(candidate);
      if (found) return found;
    }
    const key = normalizeKey(raw);
    return submissions.find((row) => normalizeKey(row.slug) === key) || null;
  }, [slug, findSubmission, submissions]);

  const applicationId = item?.id || null;

  // Notes -----------------------------------------------------------------
  useEffect(() => {
    let alive = true;
    if (!applicationId) {
      setNotes([]);
      return () => {
        alive = false;
      };
    }
    setNotesLoading(true);
    setNotesError(null);
    listNotes(applicationId)
      .then((rows) => {
        if (alive) setNotes(Array.isArray(rows) ? rows : []);
      })
      .catch((err) => {
        if (!alive) return;
        setNotes([]);
        setNotesError(
          staffError(err, "Gagal memuat catatan internal."),
        );
      })
      .finally(() => {
        if (alive) setNotesLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [applicationId, listNotes, notesVersion]);

  useEffect(() => {
    setBankState({ status: "idle", number: null, message: null });
    setActionError(null);
    setViewer((current) => {
      if (current?.url) URL.revokeObjectURL(current.url);
      return null;
    });
    setAct({
      unitId: item?.unitId || "",
      picId: item?.assignedPicId || "",
      score: "",
      categoryId: "",
      decision: "",
      disbursementNo: "",
      approvedAmount: "",
      reasonCode: "",
      notes: "",
    });
    setStageErrors({});
    setStageSummary([]);
    setPendingConfirm(null);
    setLeaveTarget(null);
    setUploadError(null);
    setNoteError(null);
  }, [applicationId, item?.unitId, item?.assignedPicId]);

  useEffect(() => {
    let alive = true;
    if (!applicationId) {
      setDocuments([]);
      setDocumentsError(null);
      return () => {
        alive = false;
      };
    }
    setDocumentsLoading(true);
    setDocumentsError(null);
    listDocuments(applicationId)
      .then((rows) => {
        if (alive) setDocuments(Array.isArray(rows) ? rows : []);
      })
      .catch((err) => {
        if (!alive) return;
        setDocuments([]);
        setDocumentsError(
          staffError(err, "Gagal memuat berkas pengajuan."),
        );
      })
      .finally(() => {
        if (alive) setDocumentsLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [applicationId, listDocuments, documentsVersion]);

  useEffect(() => {
    viewerUrlRef.current = viewer?.url || null;
  }, [viewer]);

  useEffect(() => {
    return () => {
      if (viewerUrlRef.current) URL.revokeObjectURL(viewerUrlRef.current);
    };
  }, []);

  const can = useCallback((roles) => hasAnyRole(user, roles), [user]);

  const timeline = useMemo(() => {
    if (!item) return [];
    return STAGES.map((stage) => {
      const state = timelineStateFor(
        stage.order,
        item.stage,
        item.isRejected,
        item.slaStatus,
      );
      let meta = "Menunggu giliran";
      if (state === "done") meta = "Selesai";
      if (state === "active" || state === "alert") {
        const parts = [];
        if (item.stageEnteredAt)
          parts.push(`Masuk ${formatDate(item.stageEnteredAt)}`);
        if (item.picName) parts.push(item.picName);
        if (item.stageDueDate)
          parts.push(`jatuh tempo ${formatDate(item.stageDueDate)}`);
        meta = parts.join(" | ") || "Sedang berjalan";
      }
      return {
        ...stage,
        state,
        meta,
        duration:
          state === "done"
            ? "Selesai"
            : state === "alert"
              ? item.isRejected
                ? "Ditolak"
                : item.slaBadge || "Terlambat"
              : state === "active"
                ? "Berjalan"
                : "—",
      };
    });
  }, [item]);

  const relatedAudit = useMemo(() => {
    if (!item) return [];
    const keys = [
      normalizeKey(item.registrationNo),
      normalizeKey(item.id),
    ].filter(Boolean);
    return (auditLogs || [])
      .filter((log) => {
        const haystack = normalizeKey(
          `${log.detail || ""} ${JSON.stringify(log.newValues || {})} ${JSON.stringify(
            log.oldValues || {},
          )}`,
        );
        return keys.some((key) => key && haystack.includes(key));
      })
      .slice(0, 8);
  }, [auditLogs, item]);

  const elapsedDays = daysBetween(item?.receivedDate);
  const activePic = item?.assignedPicId
    ? usersById.get(item.assignedPicId)
    : null;

  // ---------------------------------------------------------------------
  // Mutations
  // ---------------------------------------------------------------------
  const runAction = useCallback(
    async (fn, successMessage) => {
      setBusy(true);
      setActionError(null);
      try {
        await fn();
        if (successMessage) showToast(successMessage);
        setNotesVersion((v) => v + 1);
      } catch (err) {
        setActionError(
          staffError(
            err,
            "Tindakan gagal disimpan. Status berkas tidak berubah. Coba lagi dari kartu tindakan.",
          ),
        );
      } finally {
        setBusy(false);
      }
    },
    [showToast],
  );

  async function handleSaveNote(event) {
    event.preventDefault();
    const body = noteInput.trim();
    if (!applicationId) return;
    if (!body) {
      setNoteError("Tulis catatan sebelum menyimpan.");
      return;
    }
    setSavingNote(true);
    setNoteError(null);
    try {
      await addNote(applicationId, body);
      setNoteInput("");
      setNotesVersion((v) => v + 1);
      showToast("Catatan internal tersimpan.");
    } catch (err) {
      setNoteError(
        staffError(err, "Catatan gagal disimpan. Isi catatan tetap ada. Coba lagi."),
      );
    } finally {
      setSavingNote(false);
    }
  }

  async function handleRevealBank() {
    setBankState({ status: "loading", number: null, message: null });
    try {
      const number = await revealBankAccount(applicationId);
      if (!number) {
        setBankState({
          status: "empty",
          number: null,
          message: "Pengajuan ini belum memiliki data rekening penerima.",
        });
        return;
      }
      setBankState({ status: "revealed", number, message: null });
      showToast("Nomor rekening ditampilkan. Akses ini tercatat di audit log.");
    } catch (err) {
      const message = staffError(err, "Gagal membuka nomor rekening.");
      if (/tidak ditemukan|not found/i.test(message)) {
        setBankState({
          status: "empty",
          number: null,
          message: "Pengajuan ini belum memiliki data rekening penerima.",
        });
      } else if (/tidak berhak|forbidden|403/i.test(message)) {
        setBankState({
          status: "denied",
          number: null,
          message:
            "Peran Anda tidak memiliki izin melihat rekening penuh (canViewUnmaskedBank).",
        });
      } else {
        setBankState({
          status: "error",
          number: null,
          message: `${message} Nomor rekening tetap tersembunyi. Coba lihat lagi.`,
        });
      }
    }
  }

  async function handleUploadFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !applicationId) return;
    if (file.size > 15 * 1024 * 1024) {
      setUploadError(
        `${file.name} melebihi batas 15 MB. Pilih berkas yang lebih kecil.`,
      );
      return;
    }
    setUploadingDoc(true);
    setUploadError(null);
    try {
      await uploadDocument(applicationId, file, "SURAT");
      setDocumentsVersion((v) => v + 1);
      showToast(`Berkas ${file.name} tersimpan di server.`);
    } catch (err) {
      setUploadError(
        staffError(
          err,
          `Berkas ${file.name} gagal diunggah. Pilih PDF, JPG, atau PNG maksimal 15 MB, lalu coba lagi.`,
        ),
      );
    } finally {
      setUploadingDoc(false);
    }
  }

  function closeViewer() {
    setViewer((current) => {
      if (current?.url) URL.revokeObjectURL(current.url);
      return null;
    });
  }

  async function openDocumentFile(doc, mode) {
    if (!applicationId || !doc?.id) return;
    setOpeningDocId(doc.id);
    try {
      const file = await fetchDocumentFile(applicationId, doc.id);
      const url = URL.createObjectURL(file.blob);
      if (mode === "download") {
        const link = document.createElement("a");
        link.href = url;
        link.download = doc.filename || "berkas";
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast(`Berkas ${doc.filename} diunduh.`);
        return;
      }
      setViewer((current) => {
        if (current?.url) URL.revokeObjectURL(current.url);
        return {
          id: doc.id,
          filename: doc.filename,
          mimeType: file.mimeType || doc.mimeType || "",
          url,
        };
      });
    } catch (err) {
      setActionError(
        staffError(
          err,
          mode === "download"
            ? "Berkas gagal diunduh. Coba lagi dari daftar lampiran."
            : "Berkas gagal dibuka. Coba lagi dari daftar lampiran.",
        ),
      );
    } finally {
      setOpeningDocId(null);
    }
  }

  function requestReject() {
    const next = {};
    const summary = [];
    if (!rejectForm.reasonCode) {
      next.reasonCode = "Pilih kode alasan penolakan.";
      summary.push({ id: "detail-reject-reason", message: next.reasonCode });
    }
    if (!rejectForm.notes.trim()) {
      next.notes = "Catatan penolakan wajib diisi.";
      summary.push({ id: "detail-reject-notes", message: next.notes });
    }
    setRejectErrors(next);
    setRejectSummary(summary);
    if (summary.length) return;
    setPendingConfirm({
      title: `Tolak ${item.displayNo}?`,
      impact: `${item.applicantName}, ${item.amountLabel}, diarsipkan dan SLA berhenti.`,
      confirmLabel: "Tolak pengajuan",
      tone: "destructive",
      run: handleReject,
    });
  }

  async function handleReject() {
    setBusy(true);
    setActionError(null);
    try {
      await rejectSubmission(
        applicationId,
        user?.fullName,
        rejectForm.notes.trim(),
        rejectForm.reasonCode,
      );
      setPendingConfirm(null);
      setRejectOpen(false);
      setRejectForm({ reasonCode: "", notes: "" });
      setRejectErrors({});
      setRejectSummary([]);
      setNotesVersion((v) => v + 1);
      showToast(`${item.displayNo} ditandai REJECTED.`);
    } catch (err) {
      setPendingConfirm(null);
      setActionError(
        staffError(
          err,
          "Penolakan gagal disimpan. Status berkas tidak berubah. Coba lagi dari dialog tolak.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  function requestReopen() {
    if (!reopenReason.trim()) {
      setReopenError("Alasan buka kembali wajib diisi.");
      return;
    }
    setReopenError(null);
    setActionError(null);
    setPendingConfirm({
      title: `Buka kembali ${item.displayNo}?`,
      impact: `${item.applicantName}, ${item.amountLabel}, kembali ke Tahap 5, asesmen PIC.`,
      confirmLabel: "Buka kembali",
      tone: "primary",
      run: handleReopen,
    });
  }

  async function handleReopen() {
    setBusy(true);
    setActionError(null);
    try {
      await reopenApplication(applicationId, reopenReason.trim());
      setPendingConfirm(null);
      setReopenOpen(false);
      setReopenReason("");
      setReopenError(null);
      setNotesVersion((v) => v + 1);
      showToast(`${item.displayNo} dibuka kembali ke Tahap 5.`);
    } catch (err) {
      setPendingConfirm(null);
      setActionError(
        staffError(
          err,
          "Buka kembali gagal. Status arsip tidak berubah. Coba lagi dari dialog buka kembali.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  function requestEditSave() {
    const next = {};
    const summary = [];
    if (!editReason.trim()) {
      next.reason = "Alasan koreksi wajib diisi agar tercatat di audit log.";
      summary.push({ id: "detail-edit-reason", message: next.reason });
    }
    if (
      editForm.letterDate &&
      editForm.receivedDate &&
      editForm.letterDate > editForm.receivedDate
    ) {
      next.letterDate = "Tanggal surat tidak boleh setelah tanggal diterima.";
      summary.push({ id: "detail-edit-letter-date", message: next.letterDate });
    }
    setEditErrors(next);
    setEditSummary(summary);
    if (summary.length) return;
    setActionError(null);
    setPendingConfirm({
      title: `Simpan koreksi ${item.displayNo}?`,
      impact: `${item.applicantName}, ${item.amountLabel}, data surat diperbarui dan alasan tercatat di audit log.`,
      confirmLabel: "Simpan koreksi",
      tone: "primary",
      run: handleEditSave,
    });
  }

  async function handleEditSave() {
    setBusy(true);
    setActionError(null);
    try {
      await patchApplication(applicationId, {
        ...editForm,
        applicantAddress: String(editForm.applicantAddress || "").trim() || null,
        documentsComplete: Boolean(editForm.documentsComplete),
      });
      await addNote(
        applicationId,
        `Koreksi data intake oleh ${user?.fullName || "staf"}: ${editReason.trim()}`,
      );
      setPendingConfirm(null);
      setEditOpen(false);
      setEditReason("");
      setEditErrors({});
      setEditSummary([]);
      setNotesVersion((v) => v + 1);
      showToast("Koreksi data surat tersimpan.");
    } catch (err) {
      setPendingConfirm(null);
      setActionError(
        staffError(
          err,
          "Koreksi gagal disimpan. Data surat tidak berubah. Coba lagi dari dialog koreksi.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  function requestOverride() {
    const next = {};
    const summary = [];
    if (!overrideForm.stage) {
      next.stage = "Pilih tahap tujuan sebelum memindahkan.";
      summary.push({ id: "detail-override-stage", message: next.stage });
    }
    if (!overrideForm.reason.trim()) {
      next.reason = "Alasan pemindahan wajib diisi.";
      summary.push({ id: "detail-override-reason", message: next.reason });
    }
    setOverrideErrors(next);
    setOverrideSummary(summary);
    if (summary.length) return;
    setActionError(null);
    setPendingConfirm({
      title: `Pindahkan ${item.displayNo} ke tahap ${overrideForm.stage}?`,
      impact: `${item.applicantName}, ${item.amountLabel}, tahap berubah tanpa mesin transisi.`,
      confirmLabel: "Pindahkan tahap",
      tone: "destructive",
      run: handleOverride,
    });
  }

  async function handleOverride() {
    setBusy(true);
    setActionError(null);
    try {
      await stageOverride(
        applicationId,
        Number(overrideForm.stage),
        overrideForm.reason.trim(),
      );
      setPendingConfirm(null);
      setOverrideOpen(false);
      setOverrideForm({ stage: "", reason: "" });
      setOverrideErrors({});
      setOverrideSummary([]);
      setNotesVersion((v) => v + 1);
      showToast(
        `Tahap ${item.displayNo} dipindahkan ke tahap ${overrideForm.stage}.`,
      );
    } catch (err) {
      setPendingConfirm(null);
      setActionError(
        staffError(
          err,
          "Pemindahan tahap gagal. Tahap berkas tidak berubah. Coba lagi dari dialog pindah tahap.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  function requestDelete() {
    if (!deleteReason.trim()) {
      setDeleteError("Alasan penghapusan wajib diisi.");
      return;
    }
    setDeleteError(null);
    setActionError(null);
    setPendingConfirm({
      title: `Hapus ${item.displayNo}?`,
      impact: `${item.applicantName}, ${item.amountLabel}, disembunyikan dari portal. Jejak audit tetap tersimpan.`,
      confirmLabel: "Hapus surat",
      tone: "destructive",
      run: handleDelete,
    });
  }

  async function handleDelete() {
    setBusy(true);
    setActionError(null);
    try {
      await deleteApplication(applicationId, deleteReason.trim());
      setPendingConfirm(null);
      setDeleteOpen(false);
      setDeleteReason("");
      setDeleteError(null);
      navigate("/dashboard");
    } catch (err) {
      setPendingConfirm(null);
      setActionError(
        staffError(
          err,
          "Penghapusan gagal. Surat tetap ada di portal. Coba lagi dari dialog hapus.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  function openEdit() {
    setActionError(null);
    setEditReason("");
    setEditErrors({});
    setEditSummary([]);
    setEditForm({
      applicantName: item.applicantName || "",
      applicantEmail: item.applicantEmail || "",
      applicantPhone: item.applicantPhone || "",
      applicantAddress: item.applicantAddress || "",
      documentsComplete: Boolean(item.documentsComplete),
      applicantLetterNo: item.applicantLetterNo || "",
      letterDate: item.letterDate || "",
      receivedDate: item.receivedDate || "",
      receivedChannel: item.receivedChannel || "EMAIL",
      referenceName: item.referenceName || "",
      subject: item.subject === "—" ? "" : item.subject || "",
      requestedAmount: item.requestedAmount || "",
      unitId: item.unitId || "",
    });
    setEditOpen(true);
  }

  // ---------------------------------------------------------------------
  // Stage action form
  // ---------------------------------------------------------------------
  const stageMeta = STAGE_BY_ORDER.get(item?.stage || 1);
  const canActThisStage = item ? hasAnyRole(user, [stageMeta.role]) : false;
  const canRejectHere =
    item && !item.isRejected && [1, 6, 8].includes(item.stage);
  const canEditHere =
    item &&
    (isSuperAdmin(user) || can(["ADMIN_BSIM"])) &&
    (item.isDraft || item.stage <= 2);

  function collectStageErrors() {
    const next = {};
    const summary = [];
    const add = (field, message) => {
      next[field] = message;
      summary.push({ id: STAGE_FIELD_IDS[field], message });
    };
    if (item.stage === 2 && !act.unitId) add("unitId", "Pilih unit tujuan lebih dulu.");
    if (item.stage === 3 && !act.picId) add("picId", "Pilih PIC asesmen lebih dulu.");
    if (item.stage === 5) {
      const score = Number(act.score);
      if (act.score === "" || !Number.isFinite(score) || score < 0 || score > 100) {
        add("score", "Skor asesmen wajib angka 0 sampai 100.");
      }
    }
    if (item.stage === 6 && item.riskReviewStatus !== "PASSED") {
      if (!act.decision) add("decision", "Pilih keputusan review asesmen.");
      if (act.decision === "APPROVED" && !act.disbursementNo.trim()) {
        add("disbursementNo", "Nomor penyaluran wajib diisi untuk menyetujui hasil asesmen.");
      }
      if (act.decision === "REJECTED" && !act.reasonCode) {
        add("reasonCode", "Pilih kode alasan penolakan.");
      }
      if ((act.decision === "REJECTED" || act.decision === "REVISION") && !act.notes.trim()) {
        add("notes", act.decision === "REJECTED" ? "Catatan penolakan wajib diisi." : "Isi catatan revisi untuk PIC.");
      }
    }
    if (item.stage === 7) {
      if (!act.decision) add("decision", "Pilih hasil review risiko.");
      if (act.decision === "RETURNED" && !act.notes.trim()) {
        add("notes", "Isi catatan revisi untuk unit.");
      }
    }
    if (item.stage === 8) {
      if (!act.decision) add("decision", "Pilih keputusan Direksi.");
      if (act.decision === "APPROVED") {
        const amount = Number(act.approvedAmount);
        if (!Number.isFinite(amount) || amount <= 0) {
          add("approvedAmount", "Nominal yang disetujui wajib lebih besar dari 0.");
        }
      }
      if (act.decision === "REJECTED" && !act.reasonCode) {
        add("reasonCode", "Pilih kode alasan penolakan.");
      }
      if (act.decision === "REJECTED" && !act.notes.trim()) {
        add("notes", "Catatan penolakan wajib diisi.");
      }
    }
    return { next, summary };
  }

  function stageConfirmCopy() {
    const who = `${item.applicantName}, ${item.amountLabel}`;
    if (item.stage === 1) {
      return {
        title: `Terima ${item.displayNo}?`,
        impact: `${who}, surat masuk Tahap 2, distribusi DBG.`,
        confirmLabel: "Terima surat",
        tone: "primary",
      };
    }
    if (item.stage === 2) {
      return {
        title: `Disposisi ${item.displayNo} ke unit?`,
        impact: `${who}, surat masuk Tahap 3 pada unit tujuan.`,
        confirmLabel: "Disposisi ke unit",
        tone: "primary",
      };
    }
    if (item.stage === 3) {
      return {
        title: `Tunjuk PIC untuk ${item.displayNo}?`,
        impact: `${who}, unit menerima surat dan PIC ditetapkan.`,
        confirmLabel: "Tunjuk PIC",
        tone: "primary",
      };
    }
    if (item.stage === 4) {
      return {
        title: `Terima penugasan ${item.displayNo}?`,
        impact: `${who}, surat masuk Tahap 5, asesmen, tanpa skor.`,
        confirmLabel: "Terima penugasan",
        tone: "primary",
      };
    }
    if (item.stage === 5) {
      return {
        title: `Kirim hasil asesmen ${item.displayNo}?`,
        impact: `${who}, skor ${act.score}, masuk Review Asmen Tahap 6.`,
        confirmLabel: "Kirim hasil",
        tone: "primary",
      };
    }
    if (item.stage === 6 && item.riskReviewStatus === "PASSED") {
      return {
        title: `Teruskan ${item.displayNo} ke Direksi?`,
        impact: `${who}, membuka Tahap 8, keputusan Direksi.`,
        confirmLabel: "Teruskan ke Direksi",
        tone: "primary",
      };
    }
    if (item.stage === 6 && act.decision === "REVISION") {
      return {
        title: `Kembalikan ${item.displayNo} ke PIC?`,
        impact: `${who}, kembali ke asesmen PIC, Tahap 5.`,
        confirmLabel: "Kembalikan ke PIC",
        tone: "destructive",
      };
    }
    if (item.stage === 6 && act.decision === "REJECTED") {
      return {
        title: `Tolak ${item.displayNo}?`,
        impact: `${who}, diarsipkan dan SLA berhenti.`,
        confirmLabel: "Tolak pengajuan",
        tone: "destructive",
      };
    }
    if (item.stage === 6) {
      return {
        title: `Setujui asesmen ${item.displayNo}?`,
        impact: `${who}, nomor penyaluran ${act.disbursementNo.trim()}, masuk Review Risiko Tahap 7.`,
        confirmLabel: "Setujui asesmen",
        tone: "primary",
      };
    }
    if (item.stage === 7 && act.decision === "RETURNED") {
      return {
        title: `Kembalikan ${item.displayNo} untuk revisi risiko?`,
        impact: `${who}, kembali ke Tahap 6. Pengajuan ke Direksi ditahan.`,
        confirmLabel: "Minta revisi",
        tone: "destructive",
      };
    }
    if (item.stage === 7) {
      return {
        title: `Tandai ${item.displayNo} lolos risiko?`,
        impact: `${who}, kembali ke asmen unit di Tahap 6.`,
        confirmLabel: "Tandai lolos",
        tone: "primary",
      };
    }
    if (item.stage === 8 && act.decision === "REJECTED") {
      return {
        title: `Tolak ${item.displayNo} di Direksi?`,
        impact: `${who}, diarsipkan dan SLA berhenti.`,
        confirmLabel: "Tolak pengajuan",
        tone: "destructive",
      };
    }
    if (item.stage === 8 && act.decision === "RETURNED") {
      return {
        title: `Kembalikan ${item.displayNo} ke Review Risiko?`,
        impact: `${who}, kembali ke Tahap 7.`,
        confirmLabel: "Kembalikan ke risiko",
        tone: "destructive",
      };
    }
    if (item.stage === 8 && act.decision === "DEFERRED") {
      return {
        title: `Tunda keputusan ${item.displayNo}?`,
        impact: `${who}, tetap di Tahap 8.`,
        confirmLabel: "Tunda keputusan",
        tone: "primary",
      };
    }
    if (item.stage === 8) {
      return {
        title: `Setujui ${item.displayNo} di Direksi?`,
        impact: `${who}, nominal ${formatRupiah(act.approvedAmount)}, lanjut ke Tahap 9.`,
        confirmLabel: "Setujui Direksi",
        tone: "primary",
      };
    }
    if (item.stage === 9) {
      return {
        title: `Tandai berkas ${item.displayNo} lengkap?`,
        impact: `${who}, surat masuk Tahap 10.`,
        confirmLabel: "Tandai lengkap",
        tone: "primary",
      };
    }
    return {
      title: `Serahkan ${item.displayNo} ke FSG?`,
      impact: `${who}, status keuangan menjadi Diserahkan ke FSG. Tahap tetap 10.`,
      confirmLabel: "Serahkan ke FSG",
      tone: "primary",
    };
  }

  function executeStageAction() {
    if (item.stage === 1) {
      return runAction(
        () => transition(applicationId, { action: "RECEIVE_UNIT" }),
        `${item.displayNo} diterima dan diteruskan ke Tahap 2 (Distribusi).`,
      );
    }
    if (item.stage === 2) {
      return runAction(
        () =>
          transition(applicationId, {
            action: "ROUTE_UNIT",
            unitId: act.unitId,
          }),
        `${item.displayNo} didisposisikan ke unit tujuan.`,
      );
    }
    if (item.stage === 3) {
      return runAction(
        () =>
          transition(applicationId, {
            action: "ASSIGN_PIC",
            picUserId: act.picId,
          }),
        `${item.displayNo} diterima unit dan PIC ditetapkan.`,
      );
    }
    if (item.stage === 4) {
      return runAction(
        () => transition(applicationId, { action: "SUBMIT_ASSESSMENT" }),
        `Penugasan diterima. ${item.displayNo} masuk Tahap 5 (Asesmen).`,
      );
    }
    if (item.stage === 5) {
      const score = Number(act.score);
      const payload = { action: "SUBMIT_ASSESSMENT", score };
      if (act.categoryId.trim()) payload.programCategoryId = act.categoryId.trim();
      return runAction(async () => {
        await transition(applicationId, payload);
        if (act.notes.trim())
          await addNote(applicationId, `Hasil asesmen: ${act.notes.trim()}`);
      }, `${item.displayNo} dikirim ke Review Asmen (Tahap 6) dengan skor ${score}.`);
    }
    if (item.stage === 6 && item.riskReviewStatus === "PASSED") {
      return runAction(async () => {
        await transition(applicationId, { action: "FORWARD_TO_BOARD" });
        if (act.notes.trim())
          await addNote(applicationId, `Catatan Asmen: ${act.notes.trim()}`);
      }, `${item.displayNo} diteruskan ke Direksi (Tahap 8).`);
    }
    if (item.stage === 6) {
      const payload = { action: "REVIEW_ASSESSMENT", decision: act.decision };
      if (act.decision === "APPROVED") payload.disbursementNo = act.disbursementNo.trim();
      if (act.decision === "REJECTED") {
        payload.rejectionReasonCode = act.reasonCode;
        payload.rejectionNotes = act.notes.trim();
      }
      return runAction(async () => {
        await transition(applicationId, payload);
        if (act.notes.trim() && act.decision !== "REJECTED") {
          await addNote(
            applicationId,
            `Review asesmen ${act.decision}: ${act.notes.trim()}`,
          );
        }
      }, `Keputusan review asesmen ${act.decision} tersimpan.`);
    }
    if (item.stage === 7) {
      return runAction(async () => {
        await transition(applicationId, {
          action: "REVIEW_RISK",
          decision: act.decision,
        });
        if (act.notes.trim())
          await addNote(
            applicationId,
            `Catatan risiko ${act.decision}: ${act.notes.trim()}`,
          );
      }, `Review risiko ${act.decision} tersimpan.`);
    }
    if (item.stage === 8 && act.decision === "APPROVED") {
      const amount = Number(act.approvedAmount);
      return runAction(
        async () => {
          await transition(applicationId, {
            action: "BOARD_DECIDE",
            decision: "APPROVED",
            approvedAmount: amount,
          });
          if (act.notes.trim())
            await addNote(applicationId, `Catatan Direksi: ${act.notes.trim()}`);
        },
        `${item.displayNo} disetujui Direksi (${formatRupiah(amount)}) dan lanjut ke Tahap 9.`,
      );
    }
    if (item.stage === 8) {
      const payload = { action: "BOARD_DECIDE", decision: act.decision };
      if (act.decision === "REJECTED") {
        payload.rejectionReasonCode = act.reasonCode;
        payload.rejectionNotes = act.notes.trim();
      }
      return runAction(async () => {
        await transition(applicationId, payload);
        if (act.notes.trim() && act.decision !== "REJECTED") {
          await addNote(
            applicationId,
            `Keputusan Direksi ${act.decision}: ${act.notes.trim()}`,
          );
        }
      }, `Keputusan Direksi ${act.decision} tersimpan.`);
    }
    if (item.stage === 9) {
      return runAction(
        () => transition(applicationId, { action: "UPLOAD_DOCS" }),
        `Berkas pencairan ditandai lengkap. ${item.displayNo} masuk Tahap 10.`,
      );
    }
    if (item.stage === 10) {
      return runAction(
        () => transition(applicationId, { action: "HAND_OFF_FSG" }),
        `${item.displayNo} diserahkan ke FSG (HANDED_OFF). Tahap tetap 10.`,
      );
    }
    return undefined;
  }

  function handleStageSubmit() {
    if (!item) return;
    setActionError(null);
    const { next, summary } = collectStageErrors();
    setStageErrors(next);
    setStageSummary(summary);
    if (summary.length) return;
    const copy = stageConfirmCopy();
    setPendingConfirm({
      ...copy,
      run: async () => {
        await executeStageAction();
        setPendingConfirm(null);
      },
    });
  }

  // ---------------------------------------------------------------------
  // Render states
  // ---------------------------------------------------------------------
  if (!slug) {
    return (
      <main className="detail-page">
        <PageHeader
          backTo="/dashboard"
          backLabel="Kembali ke Daftar Pengajuan"
          title="Detail & Riwayat Pengajuan"
        />
        <section className="detail-card">
          <h2 className="detail-card-title">Pilih pengajuan</h2>
          <p className="detail-meta-line">
            Buka detail dari daftar pengajuan, atau pilih salah satu surat
            terbaru di bawah ini.
          </p>
          <div className="detail-picker">
            {submissions.slice(0, 8).map((row) => (
              <Link
                key={row.id}
                to={`/pengajuan/${row.slug}`}
                className="detail-picker-row"
              >
                <span className="detail-picker-no">{row.displayNo}</span>
                <span className="detail-picker-name">{row.applicantName}</span>
                <span className="detail-picker-stage">{row.stageTitle}</span>
              </Link>
            ))}
            {submissions.length === 0 ? (
              <p className="notes-empty">
                Belum ada pengajuan yang dapat dibuka.
              </p>
            ) : null}
          </div>
        </section>
      </main>
    );
  }

  if (!item && (loading || refreshing)) {
    return (
      <main className="detail-page">
        <PageHeader
          backTo="/dashboard"
          backLabel="Kembali ke Daftar Pengajuan"
          title="Detail & Riwayat Pengajuan"
        />
        <LoadingStateCard
          title="Memuat detail pengajuan"
          description="Mengambil data surat dari server HCD."
        />
      </main>
    );
  }

  if (!item) {
    return (
      <main className="detail-page">
        <PageHeader
          backTo="/dashboard"
          backLabel="Kembali ke Daftar Pengajuan"
          title="Detail & Riwayat Pengajuan"
        />
        {error ? (
          <ErrorStateCard
            title="Detail pengajuan gagal dimuat"
            description={staffError({ message: error }, "Data surat belum dapat diambil.")}
            recovery="Periksa sesi atau koneksi, lalu muat ulang data."
            actionLabel="Muat ulang data"
            onRetry={() => refresh()}
          />
        ) : (
          <EmptyStateCard
            title="Pengajuan tidak ditemukan"
            description={`Nomor ${slug} tidak ada di daftar yang dapat Anda buka.`}
            recovery="Kembali ke daftar pengajuan, atau muat ulang data."
            actionLabel="Kembali ke daftar"
            onReset={() => navigate("/dashboard")}
          />
        )}
        <Button variant="secondary" onClick={() => refresh()}>
          Muat ulang data
        </Button>
      </main>
    );
  }

  const financeLabel = financeStatusLabel(item.financeStatus);

  return (
    <main className="detail-page">
      <div className="detail-breadcrumb-row only-desktop-flex">
        <div className="breadcrumb-left">
          <Link to="/dashboard" className="breadcrumb-back-link">
            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Kembali ke Daftar Pengajuan</span>
          </Link>
          <span className="breadcrumb-sep">/</span>
          <span className="breadcrumb-current">Detail {item.displayNo}</span>
        </div>
        <button
          type="button"
          className="detail-btn-teal-outline"
          onClick={() => refresh()}
          disabled={refreshing}
        >
          <RefreshCw size={16}  strokeWidth={1.5}/>
          <span>{refreshing ? "Menyegarkan…" : "Segarkan"}</span>
        </button>
      </div>

      <section className="detail-header-card" aria-label="Ringkasan Pengajuan">
        <div className="detail-header-main">
          <div className="detail-badges">
            <span className="detail-id-badge" title={item.displayNo}>
              {item.displayNo}
            </span>
            <StatusPill
              tone={
                item.isRejected || item.slaStatus === "overdue"
                  ? "amber"
                  : item.slaStatus === "warning"
                    ? "warning"
                    : item.slaStatus === "done"
                      ? "done"
                      : "amber"
              }
            >
              {item.stageTitle}
            </StatusPill>
            <StatusPill
              tone={
                item.slaStatus === "overdue"
                  ? "overdue"
                  : item.slaStatus === "warning"
                    ? "warning"
                    : item.slaStatus === "done"
                      ? "done"
                      : "neutral"
              }
            >
              {item.slaBadge} · {item.slaDetail}
            </StatusPill>
            {item.isRejected ? (
              <StatusPill tone="overdue">Ditolak</StatusPill>
            ) : null}
            {item.riskReviewStatus ? (
              <StatusPill
                tone={item.riskReviewStatus === "PASSED" ? "done" : "warning"}
              >
                Risiko: {item.riskReviewStatus === "PASSED" ? "Lolos" : "Revisi"}
              </StatusPill>
            ) : null}
          </div>

          <h1 className="detail-applicant-title">{item.applicantName}</h1>

          <p className="detail-meta-line">
            {item.subject} &nbsp;|&nbsp; Unit {item.unitCode || "—"} (
            {item.unitName || "belum ada"}) &nbsp;|&nbsp; PIC:{" "}
            {item.picName || "belum ditunjuk"} &nbsp;|&nbsp; {item.amountLabel}
          </p>
          <p className="detail-meta-line">
            Masuk {formatDate(item.receivedDate)} melalui{" "}
            {channelLabel(item.receivedChannel)}
            {elapsedDays !== null ? ` • ${elapsedDays} hari berjalan` : ""}
            {item.stageDueDate
              ? ` • jatuh tempo ${formatDate(item.stageDueDate)}`
              : ""}
          </p>

          <ol className="detail-stage-bar" aria-label="Sepuluh tahap HCD">
            {STAGES.map((stage) => {
              const state = timelineStateFor(
                stage.order,
                item.stage,
                item.isRejected,
                item.slaStatus,
              );
              return (
                <li
                  key={stage.code}
                  className={`detail-stage-seg is-${state}`}
                  title={`Tahap ${stage.order}: ${stage.name}`}
                >
                  <span className="detail-stage-seg-fill" />
                  <span className="detail-stage-seg-label">{stage.order}</span>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="detail-header-actions">
          <button
            type="button"
            className="detail-btn-primary"
            onClick={() =>
              document
                .getElementById("stage-action")
                ?.scrollIntoView({ behavior: "smooth", block: "center" })
            }
          >
            <span>Tindakan Tahap {item.stage}</span>
          </button>

          {canEditHere ? (
            <button
              type="button"
              className="detail-btn-teal-outline"
              onClick={openEdit}
            >
              Edit Data Surat
            </button>
          ) : null}

          {item.isDraft ? (
            <button
              type="button"
              className="detail-btn-teal-outline"
              disabled={busy}
              onClick={() =>
                setPendingConfirm({
                  title: `Ajukan ${item.displayNo}?`,
                  impact: `${item.applicantName}, ${item.amountLabel}, nomor registrasi dan tautan lacak diterbitkan.`,
                  confirmLabel: "Ajukan surat",
                  tone: "primary",
                  run: () =>
                    runAction(
                      () => submitApplication(applicationId),
                      `${item.displayNo} diajukan. Nomor registrasi dan tautan lacak diterbitkan.`,
                    ).then(() => setPendingConfirm(null)),
                })
              }
            >
              Ajukan surat
            </button>
          ) : null}

          {item.isRejected ? (
            <button
              type="button"
              className="detail-btn-teal-outline"
              onClick={() => {
                setActionError(null);
                setReopenReason("");
                setReopenError(null);
                setReopenOpen(true);
              }}
            >
              Buka kembali ke Tahap 5
            </button>
          ) : null}

          {canRejectHere ? (
            <button
              type="button"
              className="detail-btn-danger-outline"
              onClick={() => {
                setActionError(null);
                setRejectForm({ reasonCode: "", notes: "" });
                setRejectErrors({});
                setRejectSummary([]);
                setRejectOpen(true);
              }}
            >
              Tolak Pengajuan
            </button>
          ) : null}

          {isSuperAdmin(user) ? (
            <button
              type="button"
              className="detail-btn-teal-outline"
              onClick={() => {
                setActionError(null);
                setOverrideForm({ stage: String(item.stage), reason: "" });
                setOverrideErrors({});
                setOverrideSummary([]);
                setOverrideOpen(true);
              }}
            >
              Pindahkan tahap (Super Admin)
            </button>
          ) : null}

          {isSuperAdmin(user) && item.financeStatus !== "PAID" ? (
            <button
              type="button"
              className="detail-btn-danger-outline"
              onClick={() => {
                setActionError(null);
                setDeleteReason("");
                setDeleteError(null);
                setDeleteOpen(true);
              }}
            >
              Hapus surat (Super Admin)
            </button>
          ) : null}
        </div>
      </section>

      {actionError &&
      !rejectOpen &&
      !reopenOpen &&
      !editOpen &&
      !overrideOpen &&
      !deleteOpen ? (
        <InlineAlert
          tone="error"
          title="Tindakan belum tersimpan"
          recovery="Periksa isian atau koneksi, lalu coba lagi. Status berkas tidak berubah."
        >
          {actionError}
        </InlineAlert>
      ) : null}

      <div className="detail-main-grid">
          {/* ---------------- Stage action ---------------- */}
          <section
            className="detail-card detail-order-action"
            id="stage-action"
            aria-label="Tindakan tahap berjalan"
          >
            <div className="detail-card-head">
              <h2 className="detail-card-title">
                Tindakan Tahap {item.stage} — {stageMeta.name}
              </h2>
              <span className="detail-total-time">
                Penanggung jawab: {stageMeta.roleLabel}
              </span>
            </div>

            {item.isRejected ? (
              <div className="modal-alert is-danger">
                <ShieldAlert size={16}  strokeWidth={1.5}/>
                <span>
                  Surat ini berstatus REJECTED pada tahap {item.stage}.
                  Satu-satunya jalan maju adalah buka kembali (kembali ke Tahap
                  5) oleh Admin atau Asmen.
                </span>
              </div>
            ) : item.isDraft ? (
              <div className="modal-alert is-warning">
                <AlertTriangle size={16}  strokeWidth={1.5}/>
                <span>
                  Masih DRAFT: belum ada nomor registrasi. Lengkapi telepon,
                  nomor surat, tanggal terima, kanal, perihal, nominal, dan unit
                  sebelum submit.
                </span>
              </div>
            ) : !canActThisStage ? (
              <div className="modal-alert is-info">
                <CheckCircle2 size={16}  strokeWidth={1.5}/>
                <span>
                  Tahap ini ditangani <strong>{stageMeta.roleLabel}</strong>.
                  Anda masuk sebagai <strong>{roleLabelOf(user)}</strong>,
                  sehingga formulir tindakan dinonaktifkan. Kontrol di bawah
                  tetap dapat dipakai untuk koreksi administratif.
                </span>
              </div>
            ) : null}

            {!item.isRejected && !item.isDraft ? (
              <Form
                className="detail-action-form"
                errors={stageSummary}
                summaryTitle="Periksa tindakan tahap berikut"
                submitting={busy}
                onSubmit={handleStageSubmit}
              >
                {canActThisStage ? (
                  <p className="detail-required-legend">
                    Kolom bertanda * wajib diisi.
                  </p>
                ) : null}
                {item.stage === 1 ? (
                  <p className="detail-action-note">
                    Surat sudah ACTIVE di Tahap 1. Terima surat untuk membuka
                    Tahap 2 (Distribusi ke DBG).
                  </p>
                ) : null}

                {item.stage === 2 ? (
                  <FormField
                    id={STAGE_FIELD_IDS.unitId}
                    label="Unit tujuan"
                    required
                    helper="Hanya unit CAG atau CRG yang diterima mesin transisi."
                    error={stageErrors.unitId}
                  >
                    <PlaceholderSelect
                      value={act.unitId}
                      onChange={(unitId) =>
                        setAct((prev) => ({ ...prev, unitId }))
                      }
                      disabled={!canActThisStage}
                      required
                      placeholder="Pilih unit"
                      options={units.map((unit) => ({
                        value: unit.id,
                        label: unitOptionLabel(unit),
                      }))}
                    />
                  </FormField>
                ) : null}

                {item.stage === 3 ? (
                  <FormField
                    id={STAGE_FIELD_IDS.picId}
                    label="PIC asesmen"
                    required
                    helper={`Batas aktif ${settings.picMaxActiveAssignments} surat per PIC. PIC cuti atau penuh tidak dapat dipilih.`}
                    error={stageErrors.picId}
                  >
                    <PlaceholderSelect
                      value={act.picId}
                      onChange={(picId) =>
                        setAct((prev) => ({ ...prev, picId }))
                      }
                      disabled={!canActThisStage}
                      required
                      placeholder="Pilih PIC"
                      options={picCandidates.map((pic) => ({
                        value: pic.id,
                        disabled: !pic.available,
                        label: `${pic.name} — ${pic.activeAssignments}/${pic.capacity} aktif${
                          pic.available
                            ? ""
                            : pic.availabilityStatus === "ON_LEAVE"
                              ? " (cuti)"
                              : " (penuh)"
                        }`,
                      }))}
                    />
                  </FormField>
                ) : null}

                {item.stage === 4 ? (
                  <p className="detail-action-note">
                    PIC menerima penugasan. Panggilan ini sengaja tanpa skor;
                    skor diisi pada Tahap 5.
                  </p>
                ) : null}

                {item.stage === 5 ? (
                  <div className="modal-grid-2">
                    <FormField
                      id={STAGE_FIELD_IDS.score}
                      label="Skor asesmen"
                      required
                      helper="Angka 0 sampai 100. Kosongkan sampai skor benar-benar dinilai."
                      error={stageErrors.score}
                    >
                      <input
                        className="ui-input"
                        type="number"
                        min="0"
                        max="100"
                        value={act.score}
                        onChange={(e) =>
                          setAct((prev) => ({ ...prev, score: e.target.value }))
                        }
                        disabled={!canActThisStage}
                      />
                    </FormField>
                    <FormField
                      id="detail-category"
                      label="ID kategori program"
                      optional
                      helper="Kosongkan bila kategori program belum ditetapkan."
                    >
                      <input
                        className="ui-input"
                        type="text"
                        value={act.categoryId}
                        onChange={(e) =>
                          setAct((prev) => ({
                            ...prev,
                            categoryId: e.target.value,
                          }))
                        }
                        disabled={!canActThisStage}
                        placeholder="UUID kategori program"
                      />
                    </FormField>
                  </div>
                ) : null}

                {item.stage === 6 && item.riskReviewStatus !== "PASSED" ? (
                  <>
                    <FormField
                      id={STAGE_FIELD_IDS.decision}
                      label="Keputusan review asesmen"
                      required
                      helper="Pilih setujui, revisi, atau tolak sebelum menyimpan."
                      error={stageErrors.decision}
                    >
                      <PlaceholderSelect
                        value={act.decision}
                        onChange={(decision) =>
                          setAct((prev) => ({ ...prev, decision }))
                        }
                        disabled={!canActThisStage}
                        required
                        placeholder="Pilih keputusan"
                        options={[
                          {
                            value: "APPROVED",
                            label: "Setujui, lanjut review risiko tahap 7",
                          },
                          {
                            value: "REVISION",
                            label: "Kembalikan ke PIC, tahap 5",
                          },
                          {
                            value: "REJECTED",
                            label: "Tolak pengajuan",
                          },
                        ]}
                      />
                    </FormField>
                    {act.decision === "APPROVED" ? (
                      <FormField
                        id={STAGE_FIELD_IDS.disbursementNo}
                        label="Nomor penyaluran"
                        required
                        helper="Contoh: SALUR-0001"
                        error={stageErrors.disbursementNo}
                      >
                        <input
                          className="ui-input"
                          type="text"
                          value={act.disbursementNo}
                          onChange={(e) =>
                            setAct((prev) => ({
                              ...prev,
                              disbursementNo: e.target.value,
                            }))
                          }
                          disabled={!canActThisStage}
                          placeholder="SALUR-0001"
                        />
                      </FormField>
                    ) : null}
                    {act.decision === "REJECTED" ? (
                      <FormField
                        id={STAGE_FIELD_IDS.reasonCode}
                        label="Kode alasan penolakan"
                        required
                        helper="Pilih alasan yang paling sesuai dengan berkas."
                        error={stageErrors.reasonCode}
                      >
                        <PlaceholderSelect
                          value={act.reasonCode}
                          onChange={(reasonCode) =>
                            setAct((prev) => ({ ...prev, reasonCode }))
                          }
                          disabled={!canActThisStage}
                          required
                          placeholder="Pilih alasan penolakan"
                          options={REJECTION_REASONS}
                        />
                      </FormField>
                    ) : null}
                  </>
                ) : null}

                {item.stage === 6 && item.riskReviewStatus === "PASSED" ? (
                  <div className="modal-alert is-info">
                    <CheckCircle2 size={16}  strokeWidth={1.5}/>
                    <span>
                      Review risiko sudah PASSED dan nomor penyaluran tersimpan.
                      Langkah berikutnya adalah meneruskan surat ke Direksi.
                    </span>
                  </div>
                ) : null}

                {item.stage === 7 ? (
                  <FormField
                    id={STAGE_FIELD_IDS.decision}
                    label="Hasil review risiko"
                    required
                    helper="Pilih lolos atau revisi. Nilai lain tidak sah di tahap ini."
                    error={stageErrors.decision}
                  >
                    <PlaceholderSelect
                      value={act.decision}
                      onChange={(decision) =>
                        setAct((prev) => ({ ...prev, decision }))
                      }
                      disabled={!canActThisStage}
                      required
                      placeholder="Pilih hasil"
                      options={[
                        {
                          value: "PASSED",
                          label: "Lolos, kembali ke tahap 6",
                        },
                        {
                          value: "RETURNED",
                          label: "Revisi, kembali ke tahap 6",
                        },
                      ]}
                    />
                  </FormField>
                ) : null}

                {item.stage === 8 ? (
                  <>
                    <FormField
                      id={STAGE_FIELD_IDS.decision}
                      label="Keputusan Direksi"
                      required
                      helper="Pilih setujui, tunda, kembalikan, atau tolak."
                      error={stageErrors.decision}
                    >
                      <PlaceholderSelect
                        value={act.decision}
                        onChange={(decision) =>
                          setAct((prev) => ({ ...prev, decision }))
                        }
                        disabled={!canActThisStage}
                        required
                        placeholder="Pilih keputusan"
                        options={[
                          {
                            value: "APPROVED",
                            label: "Setujui, lanjut berkas pencairan tahap 9",
                          },
                          {
                            value: "DEFERRED",
                            label: "Tunda, tetap di tahap 8",
                          },
                          {
                            value: "RETURNED",
                            label: "Kembalikan ke review risiko tahap 7",
                          },
                          {
                            value: "REJECTED",
                            label: "Tolak pengajuan",
                          },
                        ]}
                      />
                    </FormField>
                    {act.decision === "APPROVED" ? (
                      <FormField
                        id={STAGE_FIELD_IDS.approvedAmount}
                        label="Nominal disetujui"
                        required
                        helper={`Diajukan pemohon: ${item.amountLabel}. Terbaca ${
                          act.approvedAmount
                            ? formatRupiah(act.approvedAmount)
                            : "belum diisi"
                        }.`}
                        error={stageErrors.approvedAmount}
                      >
                        <input
                          className="ui-input"
                          type="number"
                          min="1"
                          value={act.approvedAmount}
                          onChange={(e) =>
                            setAct((prev) => ({
                              ...prev,
                              approvedAmount: e.target.value,
                            }))
                          }
                          disabled={!canActThisStage}
                        />
                      </FormField>
                    ) : null}
                    {act.decision === "REJECTED" ? (
                      <FormField
                        id={STAGE_FIELD_IDS.reasonCode}
                        label="Kode alasan penolakan"
                        required
                        helper="Pilih alasan yang paling sesuai dengan berkas."
                        error={stageErrors.reasonCode}
                      >
                        <PlaceholderSelect
                          value={act.reasonCode}
                          onChange={(reasonCode) =>
                            setAct((prev) => ({ ...prev, reasonCode }))
                          }
                          disabled={!canActThisStage}
                          required
                          placeholder="Pilih alasan penolakan"
                          options={REJECTION_REASONS}
                        />
                      </FormField>
                    ) : null}
                  </>
                ) : null}

                {item.stage === 9 ? (
                  <div className="detail-action-note">
                    <p>
                      Pemohon mengunggah berkas pencairan lewat portal publik
                      memakai tautan lacak (
                      <code>{item.trackingUid || "belum tersedia"}</code>). PIC
                      menandai berkas lengkap untuk membuka Tahap 10.
                    </p>
                  </div>
                ) : null}

                {item.stage === 10 ? (
                  <div className="detail-action-note">
                    <p>
                      Berkas sudah diverifikasi. Serah terima ke FSG tidak
                      mengubah tahap; hanya status keuangan menjadi Diserahkan
                      ke FSG.
                    </p>
                    <div className="detail-action-row">
                      <Button
                        variant="secondary"
                        disabled={busy || !canActThisStage}
                        onClick={() =>
                          setPendingConfirm({
                            title: `Kembalikan checklist ${item.displayNo}?`,
                            impact: `${item.applicantName}, ${item.amountLabel}, kembali ke Tahap 9.`,
                            confirmLabel: "Kembalikan checklist",
                            tone: "destructive",
                            run: () =>
                              runAction(
                                () =>
                                  transition(applicationId, {
                                    action: "VERIFY_DOCS",
                                  }),
                                `Checklist dikembalikan. ${item.displayNo} kembali ke Tahap 9.`,
                              ).then(() => setPendingConfirm(null)),
                          })
                        }
                      >
                        Kembalikan checklist
                      </Button>
                      {item.financeStatus === "HANDED_OFF" ||
                      item.financeStatus === "PROCESSING" ? (
                        <Button
                          variant="primary"
                          disabled={
                            busy || !can(["FSG_OFFICER", "DBG_OFFICER"])
                          }
                          onClick={() =>
                            setPendingConfirm({
                              title: `Tandai ${item.displayNo} dana cair?`,
                              impact: `${item.applicantName}, ${item.amountLabel}, status keuangan menjadi PAID.`,
                              confirmLabel: "Tandai dana cair",
                              tone: "primary",
                              run: () =>
                                runAction(
                                  () =>
                                    transition(applicationId, {
                                      action: "MARK_DISBURSED",
                                    }),
                                  `${item.displayNo} ditandai PAID.`,
                                ).then(() => setPendingConfirm(null)),
                            })
                          }
                        >
                          Tandai dana cair
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {item.stage !== 10 ? (
                  <FormField
                    id={STAGE_FIELD_IDS.notes}
                    label="Catatan tindakan"
                    required={
                      (item.stage === 6 &&
                        (act.decision === "REJECTED" ||
                          act.decision === "REVISION")) ||
                      (item.stage === 7 && act.decision === "RETURNED") ||
                      (item.stage === 8 && act.decision === "REJECTED")
                    }
                    optional={
                      !(
                        (item.stage === 6 &&
                          (act.decision === "REJECTED" ||
                            act.decision === "REVISION")) ||
                        (item.stage === 7 && act.decision === "RETURNED") ||
                        (item.stage === 8 && act.decision === "REJECTED")
                      )
                    }
                    helper="Tersimpan sebagai catatan internal."
                    error={stageErrors.notes}
                  >
                    <textarea
                      className="ui-textarea"
                      rows={2}
                      value={act.notes}
                      onChange={(e) =>
                        setAct((prev) => ({ ...prev, notes: e.target.value }))
                      }
                      disabled={!canActThisStage}
                      placeholder="Misal: berkas tambahan sudah diverifikasi."
                    />
                  </FormField>
                ) : null}

                <div className="detail-action-row">
                  <Button
                    variant={
                      act.decision === "REJECTED" ||
                      act.decision === "REVISION" ||
                      act.decision === "RETURNED"
                        ? "destructive"
                        : "primary"
                    }
                    type="submit"
                    loading={busy}
                    pendingLabel="Menyimpan"
                    disabled={
                      !canActThisStage ||
                      (item.stage === 10 &&
                        item.financeStatus !== "NONE" &&
                        item.financeStatus !== "HANDED_OFF")
                    }
                  >
                    {submitLabelFor(item)}
                  </Button>
                </div>
              </Form>
            ) : null}
          </section>

        <div className="detail-col-left">
          {/* ---------------- Timeline ---------------- */}
          <section
            className="detail-card detail-order-timeline"
            aria-label="Riwayat Proses HCD"
          >
            <div className="detail-card-head">
              <h2 className="detail-card-title">
                Riwayat Proses HCD (Tahap 1 s.d. 10)
              </h2>
              <span className="detail-total-time">
                {elapsedDays !== null
                  ? `Total waktu berjalan: ${elapsedDays} hari`
                  : "Tanggal terima belum diisi"}
              </span>
            </div>

            <div className="timeline-list">
              {timeline.map((entry) => (
                <div
                  key={entry.order}
                  className={`timeline-item ${
                    entry.state === "active" ? "is-boxed" : ""
                  } ${entry.state === "alert" ? "is-alert-box" : ""}`}
                >
                  <div className="timeline-left">
                    <span className={`timeline-badge is-${entry.state}`}>
                      {entry.order}
                    </span>
                    <div>
                      <div
                        className={`timeline-title ${entry.state === "alert" ? "is-red" : ""}`}
                      >
                        {entry.name}{" "}
                        <span className="timeline-role">
                          ({entry.roleLabel})
                        </span>
                      </div>
                      <div className="timeline-meta">{entry.meta}</div>
                    </div>
                  </div>
                  <span className={`timeline-duration is-${entry.state}`}>
                    {entry.duration}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* ---------------- Notes ---------------- */}
          <section
            className="detail-card detail-order-notes"
            aria-label="Catatan Tim Internal"
          >
            <div className="detail-card-head">
              <h2 className="detail-card-title">Catatan Tim Internal</h2>
              {notesLoading ? (
                <span className="detail-total-time">Memuat…</span>
              ) : null}
            </div>

            <div className="notes-list">
              {notesError ? (
                <div className="notes-empty">
                  <p>
                    Gagal memuat catatan: {notesError} Catatan yang sudah ada
                    tidak diubah. Muat ulang catatan.
                  </p>
                  <button
                    type="button"
                    className="detail-mini-btn"
                    onClick={() => setNotesVersion((v) => v + 1)}
                  >
                    Muat ulang
                  </button>
                </div>
              ) : notes.length === 0 ? (
                <p className="notes-empty">
                  {notesLoading
                    ? "Mengambil catatan dari server…"
                    : "Belum ada catatan internal untuk pengajuan ini."}
                </p>
              ) : (
                notes.map((note) => {
                  const author = usersById.get(note.authorUserId);
                  return (
                    <div key={note.id} className="note-item">
                      <div className="note-meta">
                        {author?.fullName || "Staf HCD"} &nbsp;|&nbsp;{" "}
                        {formatDateTime(note.createdAt)}
                      </div>
                      <p className="note-content">{note.body}</p>
                    </div>
                  );
                })
              )}
            </div>

            <form className="note-form" onSubmit={handleSaveNote}>
              <input
                type="text"
                className="note-input"
                placeholder="Tulis catatan untuk PIC, Asisten Manajer, Tim DBG, atau Direksi..."
                value={noteInput}
                onChange={(e) => {
                  setNoteInput(e.target.value);
                  if (noteError) setNoteError(null);
                }}
                aria-label="Tulis catatan tim internal"
              />
              <button
                type="submit"
                className="note-submit-btn"
                disabled={savingNote}
              >
                {savingNote ? "Menyimpan…" : "Simpan Catatan"}
              </button>
            </form>
            {noteError ? (
              <InlineAlert
                tone="error"
                title="Catatan belum tersimpan"
                recovery="Tulis catatan, lalu simpan lagi."
              >
                {noteError}
              </InlineAlert>
            ) : null}
          </section>
        </div>

        <div className="detail-col-right">
          {/* ---------------- Finance & bank ---------------- */}
          <section
            className="detail-card detail-order-fsg"
            aria-label="Status Pencairan dan Rekening Penerima"
          >
            <h2 className="detail-card-title">
              Status Pencairan &amp; Rekening Penerima
            </h2>

            <div className="docs-list">
              <div className="doc-row is-highlighted">
                <span className="doc-name">Tahap berjalan</span>
                <span className="doc-meta is-bold">{item.stageTitle}</span>
              </div>
              <div className="doc-row is-highlighted">
                <span className="doc-name is-teal-text">Status keuangan</span>
                <span className="doc-meta is-bold is-teal-text">
                  {financeLabel}
                </span>
              </div>
              <div className="doc-row is-highlighted">
                <span className="doc-name">Nomor penyaluran</span>
                <span className="doc-meta is-bold">
                  {item.disbursementNo || "belum terbit"}
                </span>
              </div>
              <div className="doc-row is-highlighted">
                <span className="doc-name">Nominal diajukan</span>
                <span className="doc-meta is-bold">{item.amountLabel}</span>
              </div>
              <div className="doc-row is-highlighted">
                <span className="doc-name">Rekening penerima</span>
                <div className="detail-inline-row">
                  <span className="doc-meta is-bold">
                    {bankState.status === "revealed"
                      ? bankState.number
                      : bankState.status === "loading"
                        ? "Membuka…"
                        : "•••• tersembunyi"}
                  </span>
                  <button
                    type="button"
                    className="detail-mini-btn"
                    onClick={handleRevealBank}
                    disabled={
                      bankState.status === "loading" ||
                      bankState.status === "revealed"
                    }
                  >
                    <Eye size={16}  strokeWidth={1.5}/>
                    <span>
                      {bankState.status === "revealed" ? "Terbuka" : "Lihat"}
                    </span>
                  </button>
                </div>
              </div>
              {bankState.message ? (
                <p className="detail-mini-note">{bankState.message}</p>
              ) : null}
            </div>
          </section>

          {/* ---------------- Documents ---------------- */}
          <section
            className="detail-card detail-order-docs"
            aria-label="Berkas lampiran"
          >
            <div className="detail-card-head">
              <h2 className="detail-card-title">
                Berkas Lampiran
                {documents.length > 0 ? (
                  <span className="detail-doc-count">{documents.length}</span>
                ) : null}
              </h2>
              <label className="detail-mini-btn">
                <Upload size={16} strokeWidth={1.5} />
                <span>{uploadingDoc ? "Mengunggah…" : "Unggah"}</span>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handleUploadFile}
                  disabled={uploadingDoc}
                  className="detail-file-input"
                />
              </label>
            </div>

            {documentsLoading ? (
              <p className="detail-mini-note">Memuat berkas pengajuan…</p>
            ) : documentsError ? (
              <div className="detail-doc-empty">
                <p className="detail-mini-note">
                  {documentsError} Daftar berkas tidak berubah. Muat ulang
                  berkas.
                </p>
                <button
                  type="button"
                  className="detail-mini-btn"
                  onClick={() => setDocumentsVersion((v) => v + 1)}
                >
                  Muat ulang
                </button>
              </div>
            ) : documents.length === 0 ? (
              <div className="detail-doc-empty">
                <FileText size={16} strokeWidth={1.5} />
                <p>Belum ada berkas pada pengajuan ini</p>
              </div>
            ) : (
              <div className="detail-doc-list">
                {documents.map((doc) => {
                  const meta = [
                    categoryLabel(doc.category),
                    formatBytes(doc.sizeBytes),
                    doc.uploadedAt ? relativeTime(doc.uploadedAt) : "",
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  const busy = openingDocId === doc.id;
                  return (
                    <div key={doc.id} className="detail-doc-item">
                      <FileText size={16} strokeWidth={1.5} />
                      <div className="detail-doc-body">
                        <strong>{doc.filename}</strong>
                        <span>{meta}</span>
                      </div>
                      <div className="detail-doc-actions">
                        {isPreviewable(doc.mimeType, doc.filename) ? (
                          <button
                            type="button"
                            className="detail-mini-btn"
                            disabled={busy}
                            onClick={() => openDocumentFile(doc, "view")}
                          >
                            <Eye size={16} strokeWidth={1.5} />
                            <span>{busy ? "Membuka…" : "Lihat"}</span>
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="detail-mini-btn"
                          disabled={busy}
                          onClick={() => openDocumentFile(doc, "download")}
                        >
                          <Download size={16} strokeWidth={1.5} />
                          <span>Unduh</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <p className="detail-mini-note">
              PDF, JPG, atau PNG, maksimal 15 MB
            </p>
            {uploadError ? (
              <InlineAlert
                tone="error"
                title="Berkas belum terunggah"
                recovery="Pilih PDF, JPG, atau PNG maksimal 15 MB, lalu unggah lagi."
              >
                {uploadError}
              </InlineAlert>
            ) : null}
          </section>

          {/* ---------------- Audit trail ---------------- */}
          <section
            className="detail-card detail-order-audit"
            aria-label="Jejak audit terkait"
          >
            <div className="detail-card-head">
              <h2 className="detail-card-title">Jejak Audit Terkait</h2>
              <Link to="/audit-log" className="detail-footer-link">
                <span>Semua log</span>
                <ExternalLink size={16}  strokeWidth={1.5}/>
              </Link>
            </div>
            {relatedAudit.length === 0 ? (
              <p className="detail-mini-note">
                Belum ada entri audit yang menyebut surat ini. Log audit
                menyimpan 200 baris terbaru, jadi entri lama bisa sudah
                tergeser.
              </p>
            ) : (
              <div className="detail-doc-list">
                {relatedAudit.map((log) => (
                  <div key={log.id} className="detail-doc-item">
                    <div className="detail-doc-body">
                      <strong>{log.actor.replace(/_/g, " ")}</strong>
                      <span>
                        {log.detail} • {log.timeDesktop}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {lastSyncedAt ? (
              <p className="detail-mini-note">
                Data tersinkron {relativeTime(lastSyncedAt)}.
              </p>
            ) : null}
          </section>

          {/* ---------------- Applicant & letter ---------------- */}
          <section
            className="detail-card detail-order-info"
            aria-label="Informasi Pemohon dan Asal Surat"
          >
            <h2 className="detail-card-title">
              Informasi Pemohon &amp; Asal Surat
            </h2>
            <dl className="info-rows">
              <div className="info-row">
                <dt>No. registrasi</dt>
                <dd>{item.registrationNo || "belum terbit (DRAFT)"}</dd>
              </div>
              <div className="info-row">
                <dt>No. surat asal</dt>
                <dd>{item.applicantLetterNo || "—"}</dd>
              </div>
              <div className="info-row">
                <dt>Tanggal surat</dt>
                <dd>{formatDate(item.letterDate)}</dd>
              </div>
              <div className="info-row">
                <dt>Diterima</dt>
                <dd>
                  {formatDate(item.receivedDate)} via{" "}
                  {channelLabel(item.receivedChannel)}
                </dd>
              </div>
              <div className="info-row">
                <dt>Nama referensi</dt>
                <dd>{item.referenceName || "—"}</dd>
              </div>
              <div className="info-row">
                <dt>Alamat</dt>
                <dd>{item.applicantAddress || "—"}</dd>
              </div>
              <div className="info-row">
                <dt>Dokumen lengkap</dt>
                <dd>{item.documentsComplete ? "Ya" : "Tidak"}</dd>
              </div>
              <div className="info-row">
                <dt>Unit</dt>
                <dd>
                  {item.unitCode || "—"}
                  {item.unitName ? ` (${item.unitName})` : ""}
                </dd>
              </div>
              <div className="info-row">
                <dt>PIC</dt>
                <dd>{activePic?.fullName || "belum ditunjuk"}</dd>
              </div>
              <div className="info-row">
                <dt>Kontak</dt>
                <dd>
                  {item.applicantPhone || "—"}
                  {item.applicantEmail ? ` · ${item.applicantEmail}` : ""}
                </dd>
              </div>
              <div className="info-row">
                <dt>Perihal</dt>
                <dd>{item.subject}</dd>
              </div>
              <div className="info-row">
                <dt>Tautan lacak publik</dt>
                <dd>
                  {item.trackingUid ? (
                    <code>{item.trackingUid}</code>
                  ) : (
                    "belum tersedia"
                  )}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      <footer className="detail-footer only-tablet-desktop-flex">
        <div>Portal Penyaluran HCD &nbsp;|&nbsp; BSI Maslahat</div>
        <div>© 2026 BSI Maslahat</div>
      </footer>

      {/* ------------------------- Reject ------------------------- */}
      {rejectOpen && !pendingConfirm && leaveTarget !== "reject" ? (
        <Modal
          title={`Tolak pengajuan ${item.displayNo}`}
          subtitle={`Tahap ${item.stage}. Penolakan mengarsipkan surat sampai dibuka kembali.`}
          eyebrow="Penolakan"
          tone="destructive"
          size="narrow"
          closeOnBackdrop={false}
          onClose={() => {
            if (busy) return;
            if (rejectForm.reasonCode || rejectForm.notes.trim()) {
              setLeaveTarget("reject");
              return;
            }
            setRejectOpen(false);
          }}
        >
          <Form
            errors={rejectSummary}
            summaryTitle="Periksa isian penolakan berikut"
            submitting={busy}
            onSubmit={requestReject}
          >
            {actionError ? (
              <InlineAlert
                tone="error"
                title="Tindakan belum tersimpan"
                recovery="Periksa koneksi, lalu coba lagi dari dialog ini. Status berkas tidak berubah."
              >
                {actionError}
              </InlineAlert>
            ) : null}
            <p className="detail-required-legend">Kolom bertanda * wajib diisi.</p>
            <FormField
              id="detail-reject-reason"
              label="Kode alasan penolakan"
              required
              helper="Pilih alasan yang paling sesuai dengan berkas."
              error={rejectErrors.reasonCode}
            >
              <PlaceholderSelect
                value={rejectForm.reasonCode}
                onChange={(reasonCode) =>
                  setRejectForm((prev) => ({ ...prev, reasonCode }))
                }
                placeholder="Pilih alasan penolakan"
                options={REJECTION_REASONS}
                required
              />
            </FormField>
            <FormField
              id="detail-reject-notes"
              label="Catatan penolakan"
              required
              helper="Jelaskan bagian yang tidak memenuhi syarat."
              error={rejectErrors.notes}
            >
              <textarea
                className="ui-textarea"
                rows={3}
                value={rejectForm.notes}
                onChange={(e) =>
                  setRejectForm((prev) => ({ ...prev, notes: e.target.value }))
                }
                placeholder="Jelaskan bagian yang tidak memenuhi syarat."
              />
            </FormField>
            <div className="modal-actions">
              <Button
                variant="secondary"
                onClick={() => {
                  if (busy) return;
                  if (rejectForm.reasonCode || rejectForm.notes.trim()) {
                    setLeaveTarget("reject");
                    return;
                  }
                  setRejectOpen(false);
                }}
              >
                Batal (Esc)
              </Button>
              <Button
                variant="destructive"
                type="submit"
                loading={busy}
                pendingLabel="Menyimpan"
              >
                Lanjut konfirmasi
              </Button>
            </div>
          </Form>
        </Modal>
      ) : null}

      {/* ------------------------- Reopen ------------------------- */}
      {reopenOpen && !pendingConfirm && leaveTarget !== "reopen" ? (
        <Modal
          title={`Buka kembali ${item.displayNo}`}
          subtitle="Surat kembali ke Tahap 5, asesmen PIC, bukan ke tahap asal penolakan."
          eyebrow="Buka kembali"
          tone="primary"
          size="narrow"
          closeOnBackdrop={false}
          onClose={() => {
            if (busy) return;
            if (reopenReason.trim()) {
              setLeaveTarget("reopen");
              return;
            }
            setReopenOpen(false);
          }}
        >
          <Form
            errors={
              reopenError
                ? [{ id: "detail-reopen-reason", message: reopenError }]
                : []
            }
            summaryTitle="Periksa isian buka kembali berikut"
            submitting={busy}
            onSubmit={requestReopen}
          >
            {actionError ? (
              <InlineAlert
                tone="error"
                title="Tindakan belum tersimpan"
                recovery="Periksa koneksi, lalu coba lagi dari dialog ini. Status arsip tidak berubah."
              >
                {actionError}
              </InlineAlert>
            ) : null}
            <FormField
              id="detail-reopen-reason"
              label="Alasan buka kembali"
              required
              helper="Contoh: dokumen legalitas sudah dilengkapi pemohon."
              error={reopenError}
            >
              <textarea
                className="ui-textarea"
                rows={3}
                value={reopenReason}
                onChange={(e) => {
                  setReopenReason(e.target.value);
                  if (reopenError) setReopenError(null);
                }}
                placeholder="Contoh: dokumen legalitas sudah dilengkapi pemohon."
              />
            </FormField>
            <div className="modal-actions">
              <Button
                variant="secondary"
                onClick={() => {
                  if (busy) return;
                  if (reopenReason.trim()) {
                    setLeaveTarget("reopen");
                    return;
                  }
                  setReopenOpen(false);
                }}
              >
                Batal (Esc)
              </Button>
              <Button variant="primary" type="submit" loading={busy} pendingLabel="Memproses">
                Lanjut konfirmasi
              </Button>
            </div>
          </Form>
        </Modal>
      ) : null}

      {/* ------------------------- Edit intake ------------------------- */}
      {editOpen && !pendingConfirm && leaveTarget !== "edit" ? (
        <Modal
          title={`Koreksi data surat ${item.displayNo}`}
          subtitle="Koreksi hanya berlaku untuk DRAFT atau ACTIVE di Tahap 1–2. Isi unit tujuan agar pengajuan berikutnya lengkap."
          eyebrow="Koreksi DBG"
          tone="primary"
          size="wide"
          closeOnBackdrop={false}
          onClose={() => {
            if (busy) return;
            if (editReason.trim()) {
              setLeaveTarget("edit");
              return;
            }
            setEditOpen(false);
          }}
        >
          <Form
            className="modal-form-grid"
            errors={editSummary}
            summaryTitle="Periksa isian koreksi berikut"
            submitting={busy}
            onSubmit={requestEditSave}
          >
            {actionError ? (
              <InlineAlert
                tone="error"
                title="Tindakan belum tersimpan"
                recovery="Periksa koneksi, lalu coba lagi dari dialog koreksi. Data surat tidak berubah."
              >
                {actionError}
              </InlineAlert>
            ) : null}
            <div className="modal-grid-2">
              <label className="modal-field">
                <span>Nama pemohon</span>
                <input
                  type="text"
                  value={editForm.applicantName || ""}
                  onChange={(e) =>
                    setEditForm((p) => ({
                      ...p,
                      applicantName: e.target.value,
                    }))
                  }
                  required
                />
              </label>
              <label className="modal-field">
                <span>Email pemohon</span>
                <input
                  type="email"
                  value={editForm.applicantEmail || ""}
                  onChange={(e) =>
                    setEditForm((p) => ({
                      ...p,
                      applicantEmail: e.target.value,
                    }))
                  }
                  required
                />
              </label>
              <label className="modal-field">
                <span>Telepon</span>
                <input
                  type="text"
                  value={editForm.applicantPhone || ""}
                  onChange={(e) =>
                    setEditForm((p) => ({
                      ...p,
                      applicantPhone: e.target.value,
                    }))
                  }
                />
              </label>
              <label className="modal-field">
                <span>Alamat pemohon</span>
                <input
                  type="text"
                  value={editForm.applicantAddress || ""}
                  onChange={(e) =>
                    setEditForm((p) => ({
                      ...p,
                      applicantAddress: e.target.value,
                    }))
                  }
                />
              </label>
              <label className="modal-field">
                <span>Dokumen lengkap</span>
                <select
                  value={editForm.documentsComplete ? "yes" : "no"}
                  onChange={(e) =>
                    setEditForm((p) => ({
                      ...p,
                      documentsComplete: e.target.value === "yes",
                    }))
                  }
                >
                  <option value="no">Tidak</option>
                  <option value="yes">Ya</option>
                </select>
              </label>
              <label className="modal-field">
                <span>No. surat asal</span>
                <input
                  type="text"
                  value={editForm.applicantLetterNo || ""}
                  onChange={(e) =>
                    setEditForm((p) => ({
                      ...p,
                      applicantLetterNo: e.target.value,
                    }))
                  }
                />
              </label>
              <FormField
                id="detail-edit-letter-date"
                label="Tanggal surat"
                optional
                error={editErrors.letterDate}
              >
                <input
                  className="ui-input"
                  type="date"
                  value={editForm.letterDate || ""}
                  onChange={(e) => {
                    setEditForm((p) => ({ ...p, letterDate: e.target.value }));
                    if (editErrors.letterDate) {
                      setEditErrors((prev) => ({ ...prev, letterDate: undefined }));
                      setEditSummary((prev) =>
                        prev.filter((item) => item.id !== "detail-edit-letter-date"),
                      );
                    }
                  }}
                />
              </FormField>
              <label className="modal-field">
                <span>Tanggal diterima</span>
                <input
                  type="date"
                  value={editForm.receivedDate || ""}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, receivedDate: e.target.value }))
                  }
                />
              </label>
              <label className="modal-field">
                <span>Nama referensi</span>
                <input
                  type="text"
                  value={editForm.referenceName || ""}
                  onChange={(e) =>
                    setEditForm((p) => ({
                      ...p,
                      referenceName: e.target.value,
                    }))
                  }
                />
              </label>
              <label className="modal-field">
                <span>Kanal diterima</span>
                <select
                  value={editForm.receivedChannel || "EMAIL"}
                  onChange={(e) =>
                    setEditForm((p) => ({
                      ...p,
                      receivedChannel: e.target.value,
                    }))
                  }
                >
                  <option value="EMAIL">Email</option>
                  <option value="WALK_IN">Datang langsung</option>
                  <option value="POSTAL">Pos / Kurir</option>
                  <option value="ONLINE">Formulir online</option>
                </select>
              </label>
              <label className="modal-field">
                <span>Nominal diajukan (Rp)</span>
                <input
                  type="number"
                  min="0"
                  value={editForm.requestedAmount || ""}
                  onChange={(e) =>
                    setEditForm((p) => ({
                      ...p,
                      requestedAmount: e.target.value,
                    }))
                  }
                />
              </label>
              <label className="modal-field">
                <span>Unit tujuan</span>
                <PlaceholderSelect
                  value={editForm.unitId || ""}
                  onChange={(unitId) => setEditForm((p) => ({ ...p, unitId }))}
                  placeholder="— pilih unit —"
                  options={units.map((unit) => ({
                    value: unit.id,
                    label: unitOptionLabel(unit),
                  }))}
                />
              </label>
            </div>
            <label className="modal-field">
              <span>Perihal</span>
              <input
                type="text"
                value={editForm.subject || ""}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, subject: e.target.value }))
                }
              />
            </label>
            <FormField
              id="detail-edit-reason"
              label="Alasan koreksi"
              required
              helper="Wajib, dicatat sebagai catatan internal."
              error={editErrors.reason}
            >
              <textarea
                className="ui-textarea"
                rows={2}
                value={editReason}
                onChange={(e) => {
                  setEditReason(e.target.value);
                  if (editErrors.reason) {
                    setEditErrors((prev) => ({ ...prev, reason: undefined }));
                    setEditSummary((prev) =>
                      prev.filter((item) => item.id !== "detail-edit-reason"),
                    );
                  }
                }}
                placeholder="Contoh: perbaikan nominal sesuai surat asal."
              />
            </FormField>
            {editForm.requestedAmount ? (
              <p className="detail-mini-note">
                Nominal terbaca {formatRupiah(editForm.requestedAmount)}.
              </p>
            ) : null}
            <div className="modal-actions">
              <Button
                variant="secondary"
                onClick={() => {
                  if (busy) return;
                  if (editReason.trim()) {
                    setLeaveTarget("edit");
                    return;
                  }
                  setEditOpen(false);
                }}
              >
                Batal (Esc)
              </Button>
              <Button variant="primary" type="submit" loading={busy} pendingLabel="Menyimpan">
                Lanjut konfirmasi
              </Button>
            </div>
          </Form>
        </Modal>
      ) : null}

      {/* ------------------------- Stage override ------------------------- */}
      {overrideOpen && !pendingConfirm && leaveTarget !== "override" ? (
        <Modal
          title={`Pindahkan tahap ${item.displayNo}`}
          subtitle="Hanya Super Admin. Perpindahan manual tidak melewati mesin transisi."
          eyebrow="Super Admin"
          tone="destructive"
          size="narrow"
          closeOnBackdrop={false}
          onClose={() => {
            if (busy) return;
            if (overrideForm.reason.trim()) {
              setLeaveTarget("override");
              return;
            }
            setOverrideOpen(false);
          }}
        >
          <Form
            errors={overrideSummary}
            summaryTitle="Periksa isian pindah tahap berikut"
            submitting={busy}
            onSubmit={requestOverride}
          >
            {actionError ? (
              <InlineAlert
                tone="error"
                title="Tindakan belum tersimpan"
                recovery="Periksa koneksi, lalu coba lagi dari dialog ini. Tahap berkas tidak berubah."
              >
                {actionError}
              </InlineAlert>
            ) : null}
            <FormField
              id="detail-override-stage"
              label="Tahap tujuan"
              required
              helper="Pilih tahap tujuan sebelum memindahkan."
              error={overrideErrors.stage}
            >
              <PlaceholderSelect
                value={overrideForm.stage}
                onChange={(stage) => {
                  setOverrideForm((p) => ({ ...p, stage }));
                  if (overrideErrors.stage) {
                    setOverrideErrors((prev) => ({ ...prev, stage: undefined }));
                    setOverrideSummary((prev) =>
                      prev.filter((item) => item.id !== "detail-override-stage"),
                    );
                  }
                }}
                placeholder="Pilih tahap tujuan"
                options={STAGES.map((stage) => ({
                  value: String(stage.order),
                  label: `Tahap ${stage.order}, ${stage.name}`,
                }))}
                required
              />
            </FormField>
            <FormField
              id="detail-override-reason"
              label="Alasan"
              required
              helper="1 sampai 500 karakter."
              error={overrideErrors.reason}
            >
              <textarea
                className="ui-textarea"
                rows={3}
                value={overrideForm.reason}
                onChange={(e) => {
                  setOverrideForm((p) => ({ ...p, reason: e.target.value }));
                  if (overrideErrors.reason) {
                    setOverrideErrors((prev) => ({ ...prev, reason: undefined }));
                    setOverrideSummary((prev) =>
                      prev.filter((item) => item.id !== "detail-override-reason"),
                    );
                  }
                }}
                maxLength={500}
              />
            </FormField>
            <div className="modal-actions">
              <Button
                variant="secondary"
                onClick={() => {
                  if (busy) return;
                  if (overrideForm.reason.trim()) {
                    setLeaveTarget("override");
                    return;
                  }
                  setOverrideOpen(false);
                }}
              >
                Batal (Esc)
              </Button>
              <Button
                variant="destructive"
                type="submit"
                loading={busy}
                pendingLabel="Memindahkan"
              >
                Lanjut konfirmasi
              </Button>
            </div>
          </Form>
        </Modal>
      ) : null}

      {deleteOpen && !pendingConfirm && leaveTarget !== "delete" ? (
        <Modal
          title={`Hapus ${item.displayNo}`}
          subtitle="Hanya Super Admin. Surat disembunyikan dari portal, tetapi jejak audit tetap tersimpan."
          eyebrow="Super Admin"
          tone="destructive"
          size="narrow"
          closeOnBackdrop={false}
          onClose={() => {
            if (busy) return;
            if (deleteReason.trim()) {
              setLeaveTarget("delete");
              return;
            }
            setDeleteOpen(false);
          }}
        >
          <Form
            errors={
              deleteError
                ? [{ id: "detail-delete-reason", message: deleteError }]
                : []
            }
            summaryTitle="Periksa isian penghapusan berikut"
            submitting={busy}
            onSubmit={requestDelete}
          >
            {actionError ? (
              <InlineAlert
                tone="error"
                title="Tindakan belum tersimpan"
                recovery="Periksa koneksi, lalu coba lagi dari dialog ini. Surat tetap ada di portal."
              >
                {actionError}
              </InlineAlert>
            ) : null}
            <FormField
              id="detail-delete-reason"
              label="Alasan penghapusan"
              required
              helper="1 sampai 500 karakter."
              error={deleteError}
            >
              <textarea
                className="ui-textarea"
                rows={3}
                value={deleteReason}
                onChange={(e) => {
                  setDeleteReason(e.target.value);
                  if (deleteError) setDeleteError(null);
                }}
                maxLength={500}
              />
            </FormField>
            <div className="modal-actions">
              <Button
                variant="secondary"
                onClick={() => {
                  if (busy) return;
                  if (deleteReason.trim()) {
                    setLeaveTarget("delete");
                    return;
                  }
                  setDeleteOpen(false);
                }}
              >
                Batal (Esc)
              </Button>
              <Button
                variant="destructive"
                type="submit"
                loading={busy}
                pendingLabel="Menghapus"
              >
                Lanjut konfirmasi
              </Button>
            </div>
          </Form>
        </Modal>
      ) : null}

      {viewer ? (
        <Modal
          title={viewer.filename || "Berkas pengajuan"}
          subtitle="Pratinjau berkas yang dilampirkan pada surat ini"
          eyebrow="Berkas"
          size="wide"
          onClose={closeViewer}
        >
          <div className="detail-viewer">
            {String(viewer.mimeType).startsWith("image/") ||
            /\.(jpe?g|png)$/i.test(viewer.filename || "") ? (
              <img
                className="detail-viewer-image"
                src={viewer.url}
                alt={viewer.filename || "Berkas pengajuan"}
              />
            ) : (
              <iframe
                className="detail-viewer-frame"
                title={viewer.filename || "Berkas pengajuan"}
                src={viewer.url}
              />
            )}
          </div>
          <div className="modal-actions">
            <button
              type="button"
              className="modal-btn-secondary"
              onClick={closeViewer}
            >
              Tutup
            </button>
            <a
              className="modal-btn-primary"
              href={viewer.url}
              download={viewer.filename || "berkas"}
            >
              Unduh
            </a>
          </div>
        </Modal>
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title}
        impact={pendingConfirm?.impact}
        confirmLabel={pendingConfirm?.confirmLabel}
        tone={pendingConfirm?.tone}
        busy={busy}
        onCancel={() => {
          if (!busy) setPendingConfirm(null);
        }}
        onConfirm={() => pendingConfirm?.run?.()}
      />

      <ConfirmDialog
        open={Boolean(leaveTarget)}
        title="Tinggalkan isian yang belum disimpan?"
        impact="Perubahan di dialog ini akan hilang jika Anda menutupnya sekarang."
        confirmLabel="Tinggalkan isian"
        cancelLabel="Tetap di dialog"
        tone="destructive"
        onCancel={() => setLeaveTarget(null)}
        onConfirm={() => {
          if (leaveTarget === "reject") {
            setRejectOpen(false);
            setRejectForm({ reasonCode: "", notes: "" });
          }
          if (leaveTarget === "reopen") {
            setReopenOpen(false);
            setReopenReason("");
            setReopenError(null);
          }
          if (leaveTarget === "edit") {
            setEditOpen(false);
            setEditReason("");
            setEditErrors({});
            setEditSummary([]);
          }
          if (leaveTarget === "override") {
            setOverrideOpen(false);
            setOverrideForm({ stage: "", reason: "" });
            setOverrideErrors({});
            setOverrideSummary([]);
          }
          if (leaveTarget === "delete") {
            setDeleteOpen(false);
            setDeleteReason("");
            setDeleteError(null);
          }
          setLeaveTarget(null);
        }}
      />

      {toast ? (
        <div className="ui-toast" role="status">
          {toast.message}
        </div>
      ) : null}
    </main>
  );
}

function submitLabelFor(item) {
  switch (item.stage) {
    case 1:
      return "Terima surat → Tahap 2";
    case 2:
      return "Disposisi ke unit → Tahap 3";
    case 3:
      return "Tunjuk PIC → Tahap 4";
    case 4:
      return "PIC terima penugasan → Tahap 5";
    case 5:
      return "Kirim hasil asesmen → Tahap 6";
    case 6:
      return item.riskReviewStatus === "PASSED"
        ? "Teruskan ke Direksi → Tahap 8"
        : "Simpan keputusan review asesmen";
    case 7:
      return "Simpan hasil review risiko";
    case 8:
      return "Simpan keputusan Direksi";
    case 9:
      return "Berkas lengkap → Tahap 10";
    case 10:
      return "Serah terima ke FSG";
    default:
      return "Simpan";
  }
}
