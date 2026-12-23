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
import PlaceholderSelect from "../components/PlaceholderSelect";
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

function timelineStateFor(order, stage, isRejected) {
  if (order < stage) return "done";
  if (order > stage) return "upcoming";
  return isRejected ? "alert" : "active";
}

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
    reasonCode: REJECTION_REASONS[0].value,
    notes: "",
  });

  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [editReason, setEditReason] = useState("");

  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideForm, setOverrideForm] = useState({ stage: "", reason: "" });

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");

  const [act, setAct] = useState({
    unitId: "",
    picId: "",
    score: "",
    categoryId: "",
    decision: "",
    disbursementNo: "",
    approvedAmount: "",
    notes: "",
  });

  const showToast = useCallback((message, tone = "success") => {
    setToast({ message, tone });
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
        setNotesError(err?.message || "Gagal memuat catatan internal.");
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
      notes: "",
    });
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
        setDocumentsError(err?.message || "Gagal memuat berkas pengajuan.");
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
      const state = timelineStateFor(stage.order, item.stage, item.isRejected);
      let meta = "Menunggu giliran";
      if (state === "done") meta = "Selesai";
      if (state === "active") {
        const parts = [];
        if (item.stageEnteredAt)
          parts.push(`Masuk ${formatDate(item.stageEnteredAt)}`);
        if (item.stageDueDate)
          parts.push(`jatuh tempo ${formatDate(item.stageDueDate)}`);
        meta = parts.join(" • ") || "Sedang berjalan";
      }
      return {
        ...stage,
        state,
        meta,
        duration:
          state === "done"
            ? "Selesai"
            : state === "active"
              ? item.isRejected
                ? "Ditolak"
                : "Berjalan"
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
        setActionError(err?.message || "Tindakan ditolak server.");
      } finally {
        setBusy(false);
      }
    },
    [showToast],
  );

  async function handleSaveNote(event) {
    event.preventDefault();
    const body = noteInput.trim();
    if (!body || !applicationId) return;
    setSavingNote(true);
    try {
      await addNote(applicationId, body);
      setNoteInput("");
      setNotesVersion((v) => v + 1);
      showToast("Catatan internal tersimpan.");
    } catch (err) {
      showToast(err?.message || "Gagal menyimpan catatan.", "error");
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
      const message = err?.message || "Gagal membuka nomor rekening.";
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
        setBankState({ status: "error", number: null, message });
      }
    }
  }

  async function handleUploadFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !applicationId) return;
    if (file.size > 15 * 1024 * 1024) {
      showToast("Ukuran berkas melebihi 15 MB.", "error");
      return;
    }
    setUploadingDoc(true);
    try {
      await uploadDocument(applicationId, file, "SURAT");
      setDocumentsVersion((v) => v + 1);
      showToast(`Berkas ${file.name} tersimpan di server.`);
    } catch (err) {
      showToast(err?.message || "Gagal mengunggah berkas.", "error");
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
      showToast(
        err?.message ||
          (mode === "download"
            ? "Gagal mengunduh berkas."
            : "Gagal membuka berkas."),
        "error",
      );
    } finally {
      setOpeningDocId(null);
    }
  }

  async function handleReject(event) {
    event.preventDefault();
    if (!rejectForm.notes.trim()) {
      setActionError("Catatan penolakan wajib diisi.");
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      await rejectSubmission(
        applicationId,
        user?.fullName,
        rejectForm.notes.trim(),
        rejectForm.reasonCode,
      );
      setRejectOpen(false);
      setRejectForm({ reasonCode: REJECTION_REASONS[0].value, notes: "" });
      setNotesVersion((v) => v + 1);
      showToast(`${item.displayNo} ditandai REJECTED.`);
    } catch (err) {
      setActionError(err?.message || "Penolakan ditolak server.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReopen(event) {
    event.preventDefault();
    if (!reopenReason.trim()) {
      setActionError("Alasan buka kembali wajib diisi.");
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      await reopenApplication(applicationId, reopenReason.trim());
      setReopenOpen(false);
      setReopenReason("");
      setNotesVersion((v) => v + 1);
      showToast(`${item.displayNo} dibuka kembali ke Tahap 5.`);
    } catch (err) {
      setActionError(err?.message || "Buka kembali ditolak server.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEditSave(event) {
    event.preventDefault();
    if (!editReason.trim()) {
      setActionError("Alasan koreksi wajib diisi agar tercatat di audit log.");
      return;
    }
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
      setEditOpen(false);
      setEditReason("");
      setNotesVersion((v) => v + 1);
      showToast("Koreksi data surat tersimpan.");
    } catch (err) {
      setActionError(err?.message || "Koreksi data ditolak server.");
    } finally {
      setBusy(false);
    }
  }

  async function handleOverride(event) {
    event.preventDefault();
    if (!overrideForm.stage || !overrideForm.reason.trim()) {
      setActionError("Tahap tujuan dan alasan wajib diisi.");
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      await stageOverride(
        applicationId,
        Number(overrideForm.stage),
        overrideForm.reason.trim(),
      );
      setOverrideOpen(false);
      setOverrideForm({ stage: "", reason: "" });
      setNotesVersion((v) => v + 1);
      showToast(
        `Tahap ${item.displayNo} dipindahkan ke tahap ${overrideForm.stage}.`,
      );
    } catch (err) {
      setActionError(err?.message || "Pemindahan tahap ditolak server.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(event) {
    event.preventDefault();
    if (!deleteReason.trim()) {
      setActionError("Alasan penghapusan wajib diisi.");
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      await deleteApplication(applicationId, deleteReason.trim());
      setDeleteOpen(false);
      setDeleteReason("");
      navigate("/dashboard");
    } catch (err) {
      setActionError(err?.message || "Penghapusan surat ditolak server.");
    } finally {
      setBusy(false);
    }
  }

  function openEdit() {
    setActionError(null);
    setEditReason("");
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

  function handleStageSubmit(event) {
    event.preventDefault();
    if (!item) return;

    if (item.stage === 1) {
      runAction(
        () => transition(applicationId, { action: "RECEIVE_UNIT" }),
        `${item.displayNo} diterima dan diteruskan ke Tahap 2 (Distribusi).`,
      );
      return;
    }

    if (item.stage === 2) {
      if (!act.unitId) {
        setActionError("Pilih unit tujuan (CAG atau CRG) lebih dulu.");
        return;
      }
      runAction(
        () =>
          transition(applicationId, {
            action: "ROUTE_UNIT",
            unitId: act.unitId,
          }),
        `${item.displayNo} didisposisikan ke unit tujuan.`,
      );
      return;
    }

    if (item.stage === 3) {
      if (!act.picId) {
        setActionError("Pilih PIC asesmen lebih dulu.");
        return;
      }
      runAction(
        () =>
          transition(applicationId, {
            action: "ASSIGN_PIC",
            picUserId: act.picId,
          }),
        `${item.displayNo} diterima unit dan PIC ditetapkan.`,
      );
      return;
    }

    if (item.stage === 4) {
      runAction(
        () => transition(applicationId, { action: "SUBMIT_ASSESSMENT" }),
        `Penugasan diterima. ${item.displayNo} masuk Tahap 5 (Asesmen).`,
      );
      return;
    }

    if (item.stage === 5) {
      const score = Number(act.score);
      if (
        !Number.isFinite(score) ||
        act.score === "" ||
        score < 0 ||
        score > 100
      ) {
        setActionError("Skor asesmen wajib angka 0 sampai 100.");
        return;
      }
      const payload = { action: "SUBMIT_ASSESSMENT", score };
      if (act.categoryId.trim())
        payload.programCategoryId = act.categoryId.trim();
      runAction(async () => {
        await transition(applicationId, payload);
        if (act.notes.trim())
          await addNote(applicationId, `Hasil asesmen: ${act.notes.trim()}`);
      }, `${item.displayNo} dikirim ke Review Asmen (Tahap 6) dengan skor ${score}.`);
      return;
    }

    if (item.stage === 6) {
      if (item.riskReviewStatus === "PASSED") {
        runAction(async () => {
          await transition(applicationId, { action: "FORWARD_TO_BOARD" });
          if (act.notes.trim())
            await addNote(applicationId, `Catatan Asmen: ${act.notes.trim()}`);
        }, `${item.displayNo} diteruskan ke Direksi (Tahap 8).`);
        return;
      }
      if (!act.decision) {
        setActionError("Pilih keputusan review asesmen.");
        return;
      }
      if (act.decision === "APPROVED" && !act.disbursementNo.trim()) {
        setActionError(
          "Nomor penyaluran wajib diisi untuk menyetujui hasil asesmen.",
        );
        return;
      }
      if (act.decision === "REJECTED" && !act.notes.trim()) {
        setActionError("Catatan penolakan wajib diisi.");
        return;
      }
      const payload = { action: "REVIEW_ASSESSMENT", decision: act.decision };
      if (act.decision === "APPROVED")
        payload.disbursementNo = act.disbursementNo.trim();
      if (act.decision === "REJECTED") {
        payload.rejectionReasonCode = REJECTION_REASONS[0].value;
        payload.rejectionNotes = act.notes.trim();
      }
      runAction(async () => {
        await transition(applicationId, payload);
        if (act.notes.trim() && act.decision !== "REJECTED") {
          await addNote(
            applicationId,
            `Review asesmen ${act.decision}: ${act.notes.trim()}`,
          );
        }
      }, `Keputusan review asesmen ${act.decision} tersimpan.`);
      return;
    }

    if (item.stage === 7) {
      if (!act.decision) {
        setActionError("Pilih hasil review risiko (PASSED atau RETURNED).");
        return;
      }
      runAction(async () => {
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
      return;
    }

    if (item.stage === 8) {
      if (!act.decision) {
        setActionError("Pilih keputusan Direksi.");
        return;
      }
      if (act.decision === "APPROVED") {
        const amount = Number(act.approvedAmount);
        if (!Number.isFinite(amount) || amount <= 0) {
          setActionError("Nominal yang disetujui wajib lebih besar dari 0.");
          return;
        }
        runAction(
          async () => {
            await transition(applicationId, {
              action: "BOARD_DECIDE",
              decision: "APPROVED",
              approvedAmount: amount,
            });
            if (act.notes.trim())
              await addNote(
                applicationId,
                `Catatan Direksi: ${act.notes.trim()}`,
              );
          },
          `${item.displayNo} disetujui Direksi (${formatRupiah(amount)}) dan lanjut ke Tahap 9.`,
        );
        return;
      }
      if (act.decision === "REJECTED" && !act.notes.trim()) {
        setActionError("Catatan penolakan wajib diisi.");
        return;
      }
      const payload = { action: "BOARD_DECIDE", decision: act.decision };
      if (act.decision === "REJECTED") {
        payload.rejectionReasonCode = REJECTION_REASONS[0].value;
        payload.rejectionNotes = act.notes.trim();
      }
      runAction(async () => {
        await transition(applicationId, payload);
        if (act.notes.trim() && act.decision !== "REJECTED") {
          await addNote(
            applicationId,
            `Keputusan Direksi ${act.decision}: ${act.notes.trim()}`,
          );
        }
      }, `Keputusan Direksi ${act.decision} tersimpan.`);
      return;
    }

    if (item.stage === 9) {
      runAction(
        () => transition(applicationId, { action: "UPLOAD_DOCS" }),
        `Berkas pencairan ditandai lengkap. ${item.displayNo} masuk Tahap 10.`,
      );
      return;
    }

    if (item.stage === 10) {
      runAction(
        () => transition(applicationId, { action: "HAND_OFF_FSG" }),
        `${item.displayNo} diserahkan ke FSG (HANDED_OFF). Tahap tetap 10.`,
      );
    }
  }

  // ---------------------------------------------------------------------
  // Render states
  // ---------------------------------------------------------------------
  if (!slug) {
    return (
      <main className="detail-page">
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
        <div className="ui-state-card is-loading">
          <div className="ui-state-title">Memuat detail pengajuan…</div>
          <p className="ui-state-desc">Mengambil data surat dari server HCD.</p>
        </div>
      </main>
    );
  }

  if (!item) {
    return (
      <main className="detail-page">
        <div className="ui-state-card is-empty">
          <div className="ui-state-title">Pengajuan tidak ditemukan</div>
          <p className="ui-state-desc">
            Nomor <strong>{slug}</strong> tidak ada di server, atau Anda tidak
            memiliki akses ke surat ini. Surat yang ditolak hanya muncul bila
            daftar dimuat dengan
            <code> includeRejected=true</code>.
          </p>
          {error ? <p className="ui-state-desc">{error}</p> : null}
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="ui-state-btn is-teal"
              onClick={() => navigate("/dashboard")}
            >
              Kembali ke daftar
            </button>
            <button
              type="button"
              className="ui-state-btn"
              onClick={() => refresh()}
            >
              Muat ulang data
            </button>
          </div>
        </div>
      </main>
    );
  }

  const financeLabel = financeStatusLabel(item.financeStatus);

  return (
    <main className="detail-page">
      <div className="detail-breadcrumb-row only-desktop-flex">
        <div className="breadcrumb-left">
          <Link to="/dashboard" className="breadcrumb-back-link">
            <ArrowLeft size={16}  strokeWidth={1.5}/>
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
            <span className="detail-id-badge">{item.displayNo}</span>
            <span className={`detail-stage-badge is-${item.slaStatus}`}>
              {item.stageTitle}
            </span>
            <span className={`detail-sla-badge is-${item.slaStatus}`}>
              {item.slaBadge} • {item.slaDetail}
            </span>
            {item.isRejected ? (
              <span className="detail-stage-badge is-rejected">Ditolak</span>
            ) : null}
            {item.riskReviewStatus ? (
              <span className="detail-stage-badge is-normal">
                Risiko: {item.riskReviewStatus}
              </span>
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
                runAction(
                  () => submitApplication(applicationId),
                  `${item.displayNo} diajukan. Nomor registrasi dan tautan lacak diterbitkan.`,
                )
              }
            >
              Ajukan surat (submit)
            </button>
          ) : null}

          {item.isRejected ? (
            <button
              type="button"
              className="detail-btn-teal-outline"
              onClick={() => {
                setActionError(null);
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
                setDeleteOpen(true);
              }}
            >
              Hapus surat (Super Admin)
            </button>
          ) : null}
        </div>
      </section>

      {actionError ? (
        <div className="ops-toast is-error" role="alert">
          <AlertTriangle size={16}  strokeWidth={1.5}/>
          <span>{actionError}</span>
        </div>
      ) : null}

      <div className="detail-main-grid">
        <div className="detail-col-left">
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
              <form className="detail-action-form" onSubmit={handleStageSubmit}>
                {item.stage === 1 ? (
                  <p className="detail-action-note">
                    Surat sudah ACTIVE di Tahap 1. Terima surat untuk membuka
                    Tahap 2 (Distribusi ke DBG).
                  </p>
                ) : null}

                {item.stage === 2 ? (
                  <label className="modal-field">
                    <span>Unit tujuan (ROUTE_UNIT)</span>
                    <PlaceholderSelect
                      value={act.unitId}
                      onChange={(unitId) =>
                        setAct((prev) => ({ ...prev, unitId }))
                      }
                      disabled={!canActThisStage}
                      required
                      placeholder="— pilih unit —"
                      options={units.map((unit) => ({
                        value: unit.id,
                        label: unitOptionLabel(unit),
                      }))}
                    />
                    <span className="modal-field-hint">
                      Hanya unit CAG atau CRG yang diterima mesin transisi.
                    </span>
                  </label>
                ) : null}

                {item.stage === 3 ? (
                  <label className="modal-field">
                    <span>PIC asesmen (ASSIGN_PIC)</span>
                    <PlaceholderSelect
                      value={act.picId}
                      onChange={(picId) =>
                        setAct((prev) => ({ ...prev, picId }))
                      }
                      disabled={!canActThisStage}
                      required
                      placeholder="— pilih PIC —"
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
                    <span className="modal-field-hint">
                      Batas aktif {settings.picMaxActiveAssignments} surat per
                      PIC. PIC cuti atau penuh akan ditolak dengan
                      PIC_UNAVAILABLE.
                    </span>
                  </label>
                ) : null}

                {item.stage === 4 ? (
                  <p className="detail-action-note">
                    PIC menerima penugasan. Panggilan ini sengaja tanpa skor;
                    skor diisi pada Tahap 5.
                  </p>
                ) : null}

                {item.stage === 5 ? (
                  <div className="modal-grid-2">
                    <label className="modal-field">
                      <span>Skor asesmen (0–100)</span>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={act.score}
                        onChange={(e) =>
                          setAct((prev) => ({ ...prev, score: e.target.value }))
                        }
                        disabled={!canActThisStage}
                        placeholder="80"
                        required
                      />
                    </label>
                    <label className="modal-field">
                      <span>ID kategori program (opsional)</span>
                      <input
                        type="text"
                        value={act.categoryId}
                        onChange={(e) =>
                          setAct((prev) => ({
                            ...prev,
                            categoryId: e.target.value,
                          }))
                        }
                        disabled={!canActThisStage}
                        placeholder="uuid kategori"
                      />
                    </label>
                  </div>
                ) : null}

                {item.stage === 6 && item.riskReviewStatus !== "PASSED" ? (
                  <>
                    <label className="modal-field">
                      <span>Keputusan review asesmen</span>
                      <PlaceholderSelect
                        value={act.decision}
                        onChange={(decision) =>
                          setAct((prev) => ({ ...prev, decision }))
                        }
                        disabled={!canActThisStage}
                        required
                        placeholder="— pilih keputusan —"
                        options={[
                          {
                            value: "APPROVED",
                            label: "APPROVED — lanjut Review Risiko (Tahap 7)",
                          },
                          {
                            value: "REVISION",
                            label: "REVISION — kembalikan ke PIC (Tahap 5)",
                          },
                          {
                            value: "REJECTED",
                            label: "REJECTED — tolak pengajuan",
                          },
                        ]}
                      />
                    </label>
                    {act.decision === "APPROVED" ? (
                      <label className="modal-field">
                        <span>Nomor penyaluran (wajib)</span>
                        <input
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
                          required
                        />
                      </label>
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
                  <label className="modal-field">
                    <span>Hasil review risiko</span>
                    <PlaceholderSelect
                      value={act.decision}
                      onChange={(decision) =>
                        setAct((prev) => ({ ...prev, decision }))
                      }
                      disabled={!canActThisStage}
                      required
                      placeholder="— pilih hasil —"
                      options={[
                        {
                          value: "PASSED",
                          label: "PASSED — kembali ke Tahap 6 (risiko lolos)",
                        },
                        {
                          value: "RETURNED",
                          label: "RETURNED — kembalikan ke Tahap 6",
                        },
                      ]}
                    />
                    <span className="modal-field-hint">
                      APPROVED bukan nilai yang sah di tahap ini; mesin akan
                      menjawab 409 INVALID_TRANSITION.
                    </span>
                  </label>
                ) : null}

                {item.stage === 8 ? (
                  <>
                    <label className="modal-field">
                      <span>Keputusan Direksi</span>
                      <PlaceholderSelect
                        value={act.decision}
                        onChange={(decision) =>
                          setAct((prev) => ({ ...prev, decision }))
                        }
                        disabled={!canActThisStage}
                        required
                        placeholder="— pilih keputusan —"
                        options={[
                          {
                            value: "APPROVED",
                            label:
                              "APPROVED — lanjut Berkas Pencairan (Tahap 9)",
                          },
                          {
                            value: "DEFERRED",
                            label: "DEFERRED — tunda, tetap di Tahap 8",
                          },
                          {
                            value: "RETURNED",
                            label:
                              "RETURNED — kembali ke Review Risiko (Tahap 7)",
                          },
                          {
                            value: "REJECTED",
                            label: "REJECTED — tolak pengajuan",
                          },
                        ]}
                      />
                    </label>
                    {act.decision === "APPROVED" ? (
                      <label className="modal-field">
                        <span>Nominal disetujui (approvedAmount)</span>
                        <input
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
                          placeholder={String(item.requestedAmount || 1500000)}
                          required
                        />
                        <span className="modal-field-hint">
                          Diajukan pemohon: {item.amountLabel}
                        </span>
                      </label>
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
                      <button
                        type="button"
                        className="modal-btn-secondary"
                        disabled={busy || !canActThisStage}
                        onClick={() =>
                          runAction(
                            () =>
                              transition(applicationId, {
                                action: "VERIFY_DOCS",
                              }),
                            `Checklist dikembalikan. ${item.displayNo} kembali ke Tahap 9.`,
                          )
                        }
                      >
                        Kembalikan checklist (VERIFY_DOCS)
                      </button>
                      {item.financeStatus === "HANDED_OFF" ||
                      item.financeStatus === "PROCESSING" ? (
                        <button
                          type="button"
                          className="modal-btn-primary"
                          disabled={
                            busy || !can(["FSG_OFFICER", "DBG_OFFICER"])
                          }
                          onClick={() =>
                            runAction(
                              () =>
                                transition(applicationId, {
                                  action: "MARK_DISBURSED",
                                }),
                              `${item.displayNo} ditandai PAID.`,
                            )
                          }
                        >
                          Tandai dana cair (PAID)
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {item.stage !== 10 ? (
                  <label className="modal-field">
                    <span>
                      Catatan tindakan (opsional, tersimpan sebagai catatan
                      internal)
                    </span>
                    <textarea
                      rows={2}
                      value={act.notes}
                      onChange={(e) =>
                        setAct((prev) => ({ ...prev, notes: e.target.value }))
                      }
                      disabled={!canActThisStage}
                      placeholder="Misal: berkas tambahan sudah diverifikasi."
                    />
                  </label>
                ) : null}

                <div className="detail-action-row">
                  <button
                    type="submit"
                    className="modal-btn-primary"
                    disabled={
                      busy ||
                      !canActThisStage ||
                      (item.stage === 10 &&
                        item.financeStatus !== "NONE" &&
                        item.financeStatus !== "HANDED_OFF")
                    }
                  >
                    {busy ? "Menyimpan…" : submitLabelFor(item)}
                  </button>
                </div>
              </form>
            ) : null}
          </section>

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
                  ? `${elapsedDays} hari sejak surat diterima`
                  : "Tanggal terima belum diisi"}
              </span>
            </div>

            <div className="timeline-list">
              {timeline.map((entry) => (
                <div
                  key={entry.order}
                  className={`timeline-item ${entry.state === "active" ? "is-boxed" : ""} ${
                    entry.state === "alert" ? "is-alert-box" : ""
                  }`}
                >
                  <div className="timeline-left">
                    <span className={`timeline-badge is-${entry.state}`}>
                      {entry.order}
                    </span>
                    <div>
                      <div
                        className={`timeline-title ${entry.state === "alert" ? "is-red" : ""}`}
                      >
                        {entry.name}
                        <span className="timeline-role">
                          {" "}
                          · {entry.roleLabel}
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
                <p className="notes-empty">
                  Gagal memuat catatan: {notesError}
                </p>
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
                placeholder="Tulis catatan untuk PIC, Asisten Manajer, Tim DBG, atau Direksi…"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                aria-label="Tulis catatan tim internal"
              />
              <button
                type="submit"
                className="note-submit-btn"
                disabled={savingNote || !noteInput.trim()}
              >
                {savingNote ? "Menyimpan…" : "Simpan Catatan"}
              </button>
            </form>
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
              <div className="doc-row">
                <span className="doc-name">Tahap berjalan</span>
                <span className="doc-meta is-bold">{item.stageTitle}</span>
              </div>
              <div className="doc-row is-highlighted">
                <span className="doc-name is-teal-text">Status keuangan</span>
                <span className="doc-meta is-bold is-teal-text">
                  {financeLabel}
                </span>
              </div>
              <div className="doc-row">
                <span className="doc-name">Nomor penyaluran</span>
                <span className="doc-meta is-bold">
                  {item.disbursementNo || "belum terbit"}
                </span>
              </div>
              <div className="doc-row">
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
                <p className="detail-mini-note">{documentsError}</p>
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
        </div>
      </div>

      <footer className="detail-footer only-tablet-desktop-flex">
        <div>Portal Penyaluran HCD &nbsp;|&nbsp; BSI Maslahat</div>
        <div>© 2026 BSI Maslahat</div>
      </footer>

      {/* ------------------------- Reject ------------------------- */}
      {rejectOpen ? (
        <Modal
          title={`Tolak pengajuan ${item.displayNo}`}
          subtitle={`Tahap ${item.stage}. Penolakan mengubah recordStatus menjadi REJECTED dan menutup jalur maju sampai surat dibuka kembali.`}
          eyebrow="Penolakan"
          size="narrow"
          onClose={() => setRejectOpen(false)}
        >
          <form className="modal-form-grid" onSubmit={handleReject}>
            <label className="modal-field">
              <span>Kode alasan (rejectionReasonCode)</span>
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
                <AlertTriangle size={16}  strokeWidth={1.5}/>
                <span>{actionError}</span>
              </div>
            ) : null}
            <div className="modal-actions">
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={() => setRejectOpen(false)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="modal-btn-danger"
                disabled={busy}
              >
                {busy ? "Menyimpan…" : "Konfirmasi tolak"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {/* ------------------------- Reopen ------------------------- */}
      {reopenOpen ? (
        <Modal
          title={`Buka kembali ${item.displayNo}`}
          subtitle="Endpoint reopen selalu mendaratkan surat di Tahap 5, bukan di tahap asal penolakan."
          eyebrow="Buka kembali"
          size="narrow"
          onClose={() => setReopenOpen(false)}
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
                <AlertTriangle size={16}  strokeWidth={1.5}/>
                <span>{actionError}</span>
              </div>
            ) : null}
            <div className="modal-actions">
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={() => setReopenOpen(false)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="modal-btn-primary"
                disabled={busy}
              >
                {busy ? "Memproses…" : "Buka kembali"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {/* ------------------------- Edit intake ------------------------- */}
      {editOpen ? (
        <Modal
          title={`Koreksi data surat ${item.displayNo}`}
          subtitle="PATCH hanya berlaku untuk DRAFT atau ACTIVE di Tahap 1–2. Sertakan unitId agar submit berikutnya tidak gagal DRAFT_INCOMPLETE."
          eyebrow="Koreksi DBG"
          size="wide"
          onClose={() => setEditOpen(false)}
        >
          <form className="modal-form-grid" onSubmit={handleEditSave}>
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
              <label className="modal-field">
                <span>Tanggal surat</span>
                <input
                  type="date"
                  value={editForm.letterDate || ""}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, letterDate: e.target.value }))
                  }
                />
              </label>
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
            <label className="modal-field">
              <span>
                Alasan koreksi (wajib, dicatat sebagai catatan internal)
              </span>
              <textarea
                rows={2}
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="Contoh: perbaikan nominal sesuai surat asal."
                required
              />
            </label>
            {actionError ? (
              <div className="modal-alert is-danger">
                <AlertTriangle size={16}  strokeWidth={1.5}/>
                <span>{actionError}</span>
              </div>
            ) : null}
            <div className="modal-actions">
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={() => setEditOpen(false)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="modal-btn-primary"
                disabled={busy}
              >
                {busy ? "Menyimpan…" : "Simpan koreksi"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {/* ------------------------- Stage override ------------------------- */}
      {overrideOpen ? (
        <Modal
          title="Pindahkan tahap surat"
          subtitle="Hanya Super Admin. Perpindahan manual tidak melewati mesin transisi, jadi periksa kelengkapan data sebelum memindahkan."
          eyebrow="Super Admin"
          size="narrow"
          onClose={() => setOverrideOpen(false)}
        >
          <form className="modal-form-grid" onSubmit={handleOverride}>
            <label className="modal-field">
              <span>Tahap tujuan</span>
              <select
                value={overrideForm.stage}
                onChange={(e) =>
                  setOverrideForm((p) => ({ ...p, stage: e.target.value }))
                }
                required
              >
                {STAGES.map((stage) => (
                  <option key={stage.code} value={stage.order}>
                    Tahap {stage.order} — {stage.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="modal-field">
              <span>Alasan (1–500 karakter)</span>
              <textarea
                rows={3}
                value={overrideForm.reason}
                onChange={(e) =>
                  setOverrideForm((p) => ({ ...p, reason: e.target.value }))
                }
                maxLength={500}
                required
              />
            </label>
            {actionError ? (
              <div className="modal-alert is-danger">
                <AlertTriangle size={16}  strokeWidth={1.5}/>
                <span>{actionError}</span>
              </div>
            ) : null}
            <div className="modal-actions">
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={() => setOverrideOpen(false)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="modal-btn-primary"
                disabled={busy}
              >
                {busy ? "Memindahkan…" : "Pindahkan tahap"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {deleteOpen ? (
        <Modal
          title="Hapus surat"
          subtitle="Hanya Super Admin. Surat disembunyikan dari portal, tetapi jejak audit tetap tersimpan."
          eyebrow="Super Admin"
          size="narrow"
          onClose={() => setDeleteOpen(false)}
        >
          <form className="modal-form-grid" onSubmit={handleDelete}>
            <label className="modal-field">
              <span>Alasan (1–500 karakter)</span>
              <textarea
                rows={3}
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                maxLength={500}
                required
              />
            </label>
            {actionError ? (
              <div className="modal-alert is-danger">
                <AlertTriangle size={16}  strokeWidth={1.5}/>
                <span>{actionError}</span>
              </div>
            ) : null}
            <div className="modal-actions">
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={() => setDeleteOpen(false)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="modal-btn-primary"
                disabled={busy}
              >
                {busy ? "Menghapus…" : "Hapus surat"}
              </button>
            </div>
          </form>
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

      {toast ? (
        <div className="dash-toast" role="status">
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
