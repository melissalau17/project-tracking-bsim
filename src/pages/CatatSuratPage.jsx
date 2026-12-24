import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import { FileText, Upload } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useHcd } from "../context/HcdContext";
import { CHANNELS, formatRupiah, hasAnyRole } from "../lib/hcd";
import Form from "../components/Form";
import FormField from "../components/FormField";
import PlaceholderSelect from "../components/PlaceholderSelect";
import ConfirmDialog from "../components/ConfirmDialog";
import Button from "../components/Button";
import InlineAlert from "../components/InlineAlert";
import PageHeader from "../components/PageHeader";
import "../styles/catat.css";

const DRAFT_STORAGE_KEY = "bsim_catat_surat_draft";
const MAX_FILE_BYTES = 15 * 1024 * 1024;
const ALLOWED_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"];

const EARLY_REJECTION_REASONS = [
  { value: "SURAT_TIDAK_VALID", label: "Surat permohonan tidak valid" },
  { value: "BUKAN_PEMOHON_HCD", label: "Bukan pemohon program HCD" },
  { value: "DOKUMEN_TIDAK_LENGKAP", label: "Dokumen tidak lengkap" },
];

function staffError(err, fallback) {
  const message = String(err?.message || err || "").trim();
  if (!message || /\/api\/|https?:\/\//i.test(message)) return fallback;
  return message;
}

const FIELD_IDS = {
  applicantName: "catat-applicant-name",
  applicantEmail: "catat-applicant-email",
  applicantPhone: "catat-applicant-phone",
  unitId: "catat-unit-id",
  applicantLetterNo: "catat-letter-no",
  letterDate: "catat-letter-date",
  receivedDate: "catat-received-date",
  receivedChannel: "catat-received-channel",
  subject: "catat-subject",
  requestedAmount: "catat-amount",
  rejectReason: "catat-reject-reason",
};

function loadInitialDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore malformed draft
  }
  return null;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function parseAmount(value) {
  return Number(String(value || "").replace(/[^0-9]/g, "")) || 0;
}

function digitsOnly(value) {
  return String(value || "").replace(/\D/g, "");
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

function snapshotState({
  form,
  rejectEarlyMode,
  rejectReason,
  rejectCode,
  documentsComplete,
  pendingFiles,
}) {
  return JSON.stringify({
    form,
    rejectEarlyMode,
    rejectReason,
    rejectCode,
    documentsComplete,
    files: pendingFiles.map((file) => `${file.name}:${file.size}`),
  });
}

export default function CatatSuratPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    createApplication,
    patchApplication,
    submitApplication,
    transition,
    uploadDocument,
    units,
    loadUnits,
    refresh,
  } = useHcd();

  const savedDraft = loadInitialDraft();
  const canCreate = hasAnyRole(user, ["ADMIN_BSIM"]);
  const allowLeaveRef = useRef(false);

  const [unitsLoading, setUnitsLoading] = useState(false);
  const [unitsError, setUnitsError] = useState(null);

  const fetchUnitsList = useCallback(async () => {
    setUnitsLoading(true);
    setUnitsError(null);
    try {
      const list = await loadUnits();
      if (!list.length) {
        setUnitsError("Belum ada unit aktif. Muat ulang daftar unit.");
      }
    } catch (err) {
      setUnitsError(
        err?.statusCode === 401 || err?.statusCode === 403
          ? "Gagal memuat unit. Masuk dengan akun staf Admin atau DBG."
          : staffError(err, "Gagal memuat daftar unit. Coba muat ulang."),
      );
    } finally {
      setUnitsLoading(false);
    }
  }, [loadUnits]);

  useEffect(() => {
    fetchUnitsList();
  }, [fetchUnitsList]);

  const [form, setForm] = useState({
    applicantName: savedDraft?.applicantName || "",
    applicantEmail: savedDraft?.applicantEmail || "",
    applicantPhone: savedDraft?.applicantPhone || "",
    applicantAddress: savedDraft?.applicantAddress || "",
    applicantLetterNo: savedDraft?.applicantLetterNo || "",
    letterDate: savedDraft?.letterDate || todayIso(),
    receivedDate: savedDraft?.receivedDate || todayIso(),
    receivedChannel: savedDraft?.receivedChannel || "EMAIL",
    referenceName: savedDraft?.referenceName || "",
    subject: savedDraft?.subject || "",
    requestedAmount: savedDraft?.requestedAmount || "",
    unitId: savedDraft?.unitId || "",
  });
  const [rejectEarlyMode, setRejectEarlyMode] = useState(
    Boolean(savedDraft?.rejectEarlyMode),
  );
  const [rejectReason, setRejectReason] = useState(
    savedDraft?.rejectReason || "",
  );
  const [rejectCode, setRejectCode] = useState(
    savedDraft?.rejectCode || "SURAT_TIDAK_VALID",
  );
  const [documentsComplete, setDocumentsComplete] = useState(
    Boolean(savedDraft?.documentsComplete),
  );
  const [pendingFiles, setPendingFiles] = useState([]);
  const [fileDragOver, setFileDragOver] = useState(false);
  const [savedDraftId, setSavedDraftId] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [summaryErrors, setSummaryErrors] = useState([]);
  const [serverError, setServerError] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [confirmKind, setConfirmKind] = useState(null);
  const [leaveTarget, setLeaveTarget] = useState(null);

  const initialSnapshot = useRef(
    snapshotState({
      form: {
        applicantName: savedDraft?.applicantName || "",
        applicantEmail: savedDraft?.applicantEmail || "",
        applicantPhone: savedDraft?.applicantPhone || "",
        applicantAddress: savedDraft?.applicantAddress || "",
        applicantLetterNo: savedDraft?.applicantLetterNo || "",
        letterDate: savedDraft?.letterDate || todayIso(),
        receivedDate: savedDraft?.receivedDate || todayIso(),
        receivedChannel: savedDraft?.receivedChannel || "EMAIL",
        referenceName: savedDraft?.referenceName || "",
        subject: savedDraft?.subject || "",
        requestedAmount: savedDraft?.requestedAmount || "",
        unitId: savedDraft?.unitId || "",
      },
      rejectEarlyMode: Boolean(savedDraft?.rejectEarlyMode),
      rejectReason: savedDraft?.rejectReason || "",
      rejectCode: savedDraft?.rejectCode || "SURAT_TIDAK_VALID",
      documentsComplete: Boolean(savedDraft?.documentsComplete),
      pendingFiles: [],
    }),
  );

  const dirty = useMemo(
    () =>
      snapshotState({
        form,
        rejectEarlyMode,
        rejectReason,
        rejectCode,
        documentsComplete,
        pendingFiles,
      }) !== initialSnapshot.current,
    [
      form,
      rejectEarlyMode,
      rejectReason,
      rejectCode,
      documentsComplete,
      pendingFiles,
    ],
  );

  const parsedAmount = parseAmount(form.requestedAmount);

  function persistLocalDraft(next = {}) {
    localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({
        ...form,
        rejectEarlyMode,
        rejectReason,
        rejectCode,
        documentsComplete,
        ...next,
      }),
    );
  }

  useEffect(() => {
    persistLocalDraft();
  }, [form, rejectEarlyMode, rejectReason, rejectCode, documentsComplete]);

  useEffect(() => {
    if (!dirty) return undefined;
    function onBeforeUnload(event) {
      if (allowLeaveRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    if (!dirty) return undefined;
    function onClick(event) {
      if (allowLeaveRef.current) return;
      const link = event.target.closest?.("a[href]");
      if (!link) return;
      const href = link.getAttribute("href");
      if (!href || href.startsWith("#") || link.target === "_blank") return;
      if (
        /^https?:\/\//i.test(href) &&
        !href.startsWith(window.location.origin)
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setLeaveTarget(href);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [dirty]);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  function fieldMessage(field, forSubmit) {
    if (field === "applicantName" && !form.applicantName.trim()) {
      return "Isi nama pemohon atau lembaga.";
    }
    if (field === "applicantEmail") {
      if (!form.applicantEmail.trim()) {
        return forSubmit
          ? "Isi email pemohon, contoh humas@yayasan.or.id."
          : null;
      }
      if (!isValidEmail(form.applicantEmail)) {
        return "Email belum valid. Gunakan format nama@domain.tld.";
      }
    }
    if (field === "applicantPhone") {
      const digits = digitsOnly(form.applicantPhone);
      if (!form.applicantPhone.trim()) {
        return forSubmit
          ? "Isi nomor telepon pemohon sebelum surat diajukan."
          : null;
      }
      if (digits.length < 8 || digits.length > 15) {
        return "Nomor telepon harus 8 sampai 15 digit. Contoh: 081234567890.";
      }
    }
    if (field === "unitId" && forSubmit && !form.unitId) {
      return "Pilih unit tujuan CAG atau CRG.";
    }
    if (
      field === "applicantLetterNo" &&
      forSubmit &&
      !form.applicantLetterNo.trim()
    ) {
      return "Isi nomor surat asal, contoh 024/YAN/2026.";
    }
    if (field === "receivedDate" && forSubmit && !form.receivedDate) {
      return "Isi tanggal surat diterima.";
    }
    if (field === "letterDate" || field === "receivedDate") {
      if (
        form.letterDate &&
        form.receivedDate &&
        form.letterDate > form.receivedDate
      ) {
        return "Tanggal surat tidak boleh setelah tanggal diterima.";
      }
    }
    if (field === "subject" && !form.subject.trim()) {
      return "Isi perihal permohonan bantuan.";
    }
    if (field === "requestedAmount") {
      if (!String(form.requestedAmount).trim()) {
        return forSubmit ? "Isi nominal pengajuan lebih besar dari 0." : null;
      }
      if (parsedAmount <= 0) {
        return "Nominal harus lebih besar dari 0. Ketik angka, spasi, atau titik ribuan.";
      }
    }
    if (
      field === "rejectReason" &&
      forSubmit &&
      rejectEarlyMode &&
      !rejectReason.trim()
    ) {
      return "Isi catatan penolakan untuk arsip dan audit log.";
    }
    return null;
  }

  function validateField(field, forSubmit = submitAttempted) {
    const message = fieldMessage(field, forSubmit);
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (message) next[field] = message;
      else delete next[field];
      return next;
    });
    return message;
  }

  function collectErrors(forSubmit) {
    const fields = [
      "applicantName",
      "applicantEmail",
      "subject",
      "applicantPhone",
      "requestedAmount",
      "letterDate",
      "receivedDate",
    ];
    if (forSubmit) {
      fields.push("unitId", "applicantLetterNo");
      if (rejectEarlyMode) fields.push("rejectReason");
    }
    const next = {};
    const summary = [];
    fields.forEach((field) => {
      const message = fieldMessage(field, forSubmit);
      if (message) {
        next[field] = message;
        summary.push({ id: FIELD_IDS[field], message });
      }
    });
    return { next, summary };
  }

  function buildPayload() {
    return {
      applicantName: form.applicantName.trim(),
      applicantEmail: form.applicantEmail.trim(),
      applicantPhone: form.applicantPhone.trim() || undefined,
      applicantAddress: form.applicantAddress.trim() || undefined,
      documentsComplete,
      applicantLetterNo: form.applicantLetterNo.trim() || undefined,
      letterDate: form.letterDate || undefined,
      receivedDate: form.receivedDate || undefined,
      receivedChannel: form.receivedChannel,
      referenceName: form.referenceName.trim() || undefined,
      subject: form.subject.trim(),
      requestedAmount: parsedAmount || 0,
      unitId: form.unitId || undefined,
    };
  }

  function addPendingFiles(fileList) {
    const next = [];
    for (const file of Array.from(fileList || [])) {
      const typeOk =
        ALLOWED_FILE_TYPES.includes(file.type) ||
        /\.(pdf|jpe?g|png)$/i.test(file.name);
      if (!typeOk) {
        setFileError(`Berkas ${file.name} ditolak. Unggah PDF, JPG, atau PNG.`);
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setFileError(
          `Ukuran berkas ${file.name} melebihi 15 MB. Pilih berkas yang lebih kecil.`,
        );
        return;
      }
      next.push(file);
    }
    if (next.length) {
      setFileError(null);
      setPendingFiles((prev) => [...prev, ...next]);
    }
  }

  async function persistServerDraft() {
    const payload = buildPayload();
    if (savedDraftId) {
      await patchApplication(savedDraftId, payload);
      return savedDraftId;
    }
    const created = await createApplication(payload);
    const id = created?.id;
    if (!id) throw new Error("Server tidak mengembalikan id draft.");
    setSavedDraftId(id);
    return id;
  }

  async function uploadPendingFiles(applicationId) {
    for (const file of pendingFiles) {
      await uploadDocument(applicationId, file, "SURAT");
    }
    if (pendingFiles.length) setPendingFiles([]);
  }

  async function handleSaveDraft() {
    setServerError(null);
    persistLocalDraft();
    const { next, summary } = collectErrors(false);
    setFieldErrors(next);
    setSummaryErrors(summary);
    if (summary.length) {
      return;
    }
    setBusy(true);
    try {
      const id = await persistServerDraft();
      await uploadPendingFiles(id);
      initialSnapshot.current = snapshotState({
        form,
        rejectEarlyMode,
        rejectReason,
        rejectCode,
        documentsComplete,
        pendingFiles: [],
      });
      showToast(`Draft tersimpan di server (${String(id).slice(0, 8)}).`);
    } catch (err) {
      setServerError(
        staffError(err, "Gagal menyimpan draft ke server. Coba lagi."),
      );
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit() {
    setServerError(null);
    setSubmitAttempted(true);
    const { next, summary } = collectErrors(true);
    setFieldErrors(next);
    setSummaryErrors(summary);
    if (summary.length) return;
    if (!canCreate) {
      setServerError(
        "Hanya Admin BSIM yang dapat mencatat surat masuk. Masuk dengan akun Admin BSIM.",
      );
      return;
    }
    setConfirmKind(rejectEarlyMode ? "reject" : "send");
  }

  async function runConfirmedSubmit() {
    setBusy(true);
    try {
      const draftId = await persistServerDraft();
      await uploadPendingFiles(draftId);
      const submitted = await submitApplication(draftId);

      if (rejectEarlyMode && rejectReason.trim()) {
        await transition(draftId, {
          action: "REJECT",
          rejectionReasonCode: rejectCode,
          rejectionNotes: rejectReason.trim(),
        });
        localStorage.removeItem(DRAFT_STORAGE_KEY);
        allowLeaveRef.current = true;
        await refresh({ silent: true });
        showToast(
          `Surat ${submitted.registrationNo} dicatat dan langsung ditolak (arsip).`,
        );
        navigate(`/pengajuan/${submitted.registrationNo.replace(/\//g, "-")}`);
        return;
      }

      await transition(draftId, { action: "RECEIVE_UNIT" });
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      allowLeaveRef.current = true;
      showToast(`${submitted.registrationNo} terkirim ke Tim DBG (Tahap 2).`);
      navigate(`/pengajuan/${submitted.registrationNo.replace(/\//g, "-")}`);
    } catch (err) {
      setConfirmKind(null);
      setServerError(
        staffError(err, "Gagal mengirim pengajuan ke Tim DBG. Coba lagi."),
      );
    } finally {
      setBusy(false);
    }
  }

  function confirmLeave() {
    const target = leaveTarget;
    setLeaveTarget(null);
    allowLeaveRef.current = true;
    if (!target) return;
    if (target.startsWith("/")) navigate(target);
    else window.location.assign(target);
  }

  const unitOptions = units.map((unit) => ({
    value: unit.id,
    label: `${unit.code} · ${unit.name}`,
  }));

  const confirmCopy =
    confirmKind === "reject"
      ? {
          title: "Tolak surat pada Tahap 1?",
          impact: `${form.applicantName.trim() || "Pemohon"} akan dicatat, ditolak, dan masuk arsip. SLA berhenti. Nominal ${formatRupiah(parsedAmount)}.`,
          confirmLabel: "Tolak dan arsipkan",
          tone: "destructive",
        }
      : {
          title: "Kirim surat ke Tim DBG?",
          impact: `${form.applicantName.trim() || "Pemohon"} masuk antrean Disposisi DBG pada Tahap 2. Nominal ${formatRupiah(parsedAmount)}.`,
          confirmLabel: "Kirim ke Tim DBG",
          tone: "primary",
        };

  return (
    <main className="catat-page">
      <PageHeader
        title="Input Surat Masuk"
        accessLabel="Admin BSIM (Tahap 1)"
      />

      <Form
        className="catat-form-card"
        errors={summaryErrors}
        summaryTitle="Periksa isian surat berikut"
        submitting={busy}
        onSubmit={handleSubmit}
      >
        {serverError ? (
          <InlineAlert
            tone="error"
            title="Surat belum terkirim"
            recovery="Perbaiki isian atau koneksi, lalu coba lagi. Nilai yang sudah diisi tetap ada."
          >
            {serverError}
          </InlineAlert>
        ) : null}

        {!canCreate ? (
          <InlineAlert
            tone="warning"
            title="Akun ini tidak dapat mencatat surat"
            recovery="Masuk sebagai Admin BSIM, lalu buka halaman ini lagi."
          >
            Peran Anda tidak memiliki izin membuat surat.
          </InlineAlert>
        ) : null}

        <h2 className="catat-sec-heading">
          1. Informasi Surat dan Identitas Pemohon
        </h2>

        <div className="catat-row-2">
          <FormField
            id={FIELD_IDS.applicantName}
            label="Nama Pemohon / Lembaga"
            required
            error={fieldErrors.applicantName}
          >
            <input
              type="text"
              className="catat-input"
              value={form.applicantName}
              onChange={(e) => update("applicantName", e.target.value)}
              onBlur={() => {
                if (form.applicantName.trim() || submitAttempted) {
                  validateField("applicantName");
                }
              }}
              placeholder="Contoh: Yayasan Amanah Nusantara"
            />
          </FormField>

          <FormField
            id={FIELD_IDS.applicantEmail}
            label="Email Pemohon"
            required
            helper="Format nama@domain.tld."
            error={fieldErrors.applicantEmail}
          >
            <input
              type="email"
              className="catat-input"
              value={form.applicantEmail}
              onChange={(e) => update("applicantEmail", e.target.value)}
              onBlur={() => {
                if (form.applicantEmail.trim() || submitAttempted) {
                  validateField("applicantEmail");
                }
              }}
              placeholder="humas@yayasan.or.id"
            />
          </FormField>
        </div>

        <div className="catat-row-2">
          <FormField
            id={FIELD_IDS.applicantPhone}
            label="No. Telepon Pemohon"
            required
            helper="8 sampai 15 digit. Contoh: 081234567890."
            error={fieldErrors.applicantPhone}
          >
            <input
              type="tel"
              className="catat-input"
              value={form.applicantPhone}
              onChange={(e) => update("applicantPhone", e.target.value)}
              onBlur={() => {
                if (form.applicantPhone.trim() || submitAttempted) {
                  validateField("applicantPhone", true);
                }
              }}
              placeholder="081234567890"
            />
          </FormField>

          <FormField
            id={FIELD_IDS.unitId}
            label="Unit Tujuan"
            required
            helper={
              unitsLoading
                ? "Daftar unit sedang dimuat."
                : "Pilih CAG atau CRG."
            }
            error={fieldErrors.unitId}
          >
            <PlaceholderSelect
              value={form.unitId}
              onChange={(value) => update("unitId", value)}
              onBlur={() => {
                if (submitAttempted) validateField("unitId", true);
              }}
              placeholder={
                unitsLoading ? "Memuat unit" : "Pilih unit CAG / CRG"
              }
              options={unitOptions}
              disabled={unitsLoading}
              required
            />
          </FormField>
        </div>

        {unitsError ? (
          <InlineAlert
            tone="error"
            title="Daftar unit gagal dimuat"
            recovery="Muat ulang daftar unit sebelum memilih tujuan."
            actionLabel="Muat ulang"
            onAction={fetchUnitsList}
          >
            {unitsError}
          </InlineAlert>
        ) : null}

        <FormField id="catat-address" label="Alamat Pemohon" optional>
          <textarea
            className="catat-input catat-textarea"
            value={form.applicantAddress}
            onChange={(e) => update("applicantAddress", e.target.value)}
            placeholder="Contoh: Jl. Melati No. 10, Jakarta Selatan"
            rows={3}
          />
        </FormField>

        <div className="catat-row-3">
          <FormField
            id={FIELD_IDS.applicantLetterNo}
            label="Nomor Surat Asal"
            required
            helper="Salin nomor pada kop surat."
            error={fieldErrors.applicantLetterNo}
          >
            <input
              type="text"
              className="catat-input"
              value={form.applicantLetterNo}
              onChange={(e) => update("applicantLetterNo", e.target.value)}
              onBlur={() => {
                if (form.applicantLetterNo.trim() || submitAttempted) {
                  validateField("applicantLetterNo", true);
                }
              }}
              placeholder="024/YAN/2026"
            />
          </FormField>

          <FormField
            id={FIELD_IDS.receivedDate}
            label="Tanggal Diterima"
            required
            error={fieldErrors.receivedDate}
          >
            <input
              type="date"
              className="catat-input"
              value={form.receivedDate}
              onChange={(e) => update("receivedDate", e.target.value)}
              onBlur={() => validateField("receivedDate", true)}
            />
          </FormField>

          <FormField
            id={FIELD_IDS.receivedChannel}
            label="Diterima Melalui"
            required
          >
            <select
              className="catat-input"
              value={form.receivedChannel}
              onChange={(e) => update("receivedChannel", e.target.value)}
            >
              {CHANNELS.map((channel) => (
                <option key={channel.value} value={channel.value}>
                  {channel.label}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <div className="catat-row-2">
          <FormField
            id={FIELD_IDS.letterDate}
            label="Tanggal Surat"
            optional
            error={fieldErrors.letterDate}
          >
            <input
              type="date"
              className="catat-input"
              value={form.letterDate}
              onChange={(e) => update("letterDate", e.target.value)}
              onBlur={() => validateField("letterDate", true)}
            />
          </FormField>

          <FormField id="catat-reference" label="Nama Referensi" optional>
            <input
              type="text"
              className="catat-input"
              value={form.referenceName}
              onChange={(e) => update("referenceName", e.target.value)}
              placeholder="Contoh: Nama perekomendasi / pihak perujuk"
            />
          </FormField>
        </div>

        <h2 className="catat-sec-heading">
          2. Keperluan Bantuan & Perkiraan Nominal
        </h2>

        <div className="catat-row-program">
          <FormField
            id={FIELD_IDS.subject}
            label="Perihal Permohonan Bantuan"
            required
            error={fieldErrors.subject}
          >
            <input
              type="text"
              className="catat-input"
              value={form.subject}
              onChange={(e) => update("subject", e.target.value)}
              onBlur={() => {
                if (form.subject.trim() || submitAttempted) {
                  validateField("subject");
                }
              }}
              placeholder="Contoh: Bantuan alat belajar dan beasiswa yatim"
            />
          </FormField>

          <FormField
            id={FIELD_IDS.requestedAmount}
            label="Nominal Diajukan (Rp)"
            required
            helper={
              parsedAmount
                ? `Terbaca ${formatRupiah(parsedAmount)}.`
                : "Ketik angka. Spasi atau titik ribuan boleh dipakai."
            }
            error={fieldErrors.requestedAmount}
          >
            <input
              type="text"
              inputMode="numeric"
              className="catat-input ui-tabular"
              value={form.requestedAmount}
              onChange={(e) => update("requestedAmount", e.target.value)}
              onBlur={() => {
                if (String(form.requestedAmount).trim() || submitAttempted) {
                  validateField("requestedAmount", true);
                }
              }}
              placeholder="Rp 0"
            />
          </FormField>
        </div>

        <h2 className="catat-sec-heading">3. Unggah Dokumen (Opsional)</h2>

        <div className="catat-field">
          <span className="catat-label" id="catat-file-label">
            Berkas Permohonan
          </span>
          <label
            className={`catat-dropzone${fileDragOver ? " is-dragover" : ""}`}
            htmlFor="catat-file-input"
            onDragEnter={(e) => {
              e.preventDefault();
              setFileDragOver(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setFileDragOver(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              if (!e.currentTarget.contains(e.relatedTarget))
                setFileDragOver(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setFileDragOver(false);
              addPendingFiles(e.dataTransfer.files);
            }}
          >
            <input
              id="catat-file-input"
              type="file"
              className="catat-file-input"
              accept=".pdf,.jpg,.jpeg,.png"
              multiple
              aria-labelledby="catat-file-label"
              onChange={(e) => {
                addPendingFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <Upload size={16} strokeWidth={1.5} aria-hidden="true" />
            <span className="catat-dropzone-title">
              Letakkan berkas di sini
            </span>
            <span className="catat-dropzone-action">Pilih berkas</span>
            <span className="catat-dropzone-sub">
              PDF, JPG, atau PNG. Maksimal 15 MB per berkas. Boleh dikosongkan.
            </span>
          </label>
        </div>

        {fileError ? (
          <InlineAlert
            tone="error"
            title="Berkas belum ditambahkan"
            recovery="Pilih PDF, JPG, atau PNG di bawah 15 MB, lalu unggah lagi."
          >
            {fileError}
          </InlineAlert>
        ) : null}

        {pendingFiles.length ? (
          <ul className="catat-file-list">
            {pendingFiles.map((file, index) => (
              <li key={`${file.name}-${file.size}-${index}`}>
                <span className="catat-file-meta">
                  <FileText size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span className="catat-file-name" title={file.name}>
                    {file.name}
                  </span>
                  <span className="catat-file-size">
                    {file.size < 1024
                      ? `${file.size} B`
                      : `${(file.size / 1024).toFixed(0)} KB`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPendingFiles((prev) =>
                      prev.filter((_, itemIndex) => itemIndex !== index),
                    )
                  }
                >
                  Hapus
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <label className="catat-checkbox-row">
          <input
            type="checkbox"
            checked={documentsComplete}
            onChange={(e) => setDocumentsComplete(e.target.checked)}
          />
          <span>Dokumen lengkap</span>
        </label>

        <label className="catat-checkbox-row">
          <input
            type="checkbox"
            checked={rejectEarlyMode}
            onChange={(e) => setRejectEarlyMode(e.target.checked)}
          />
          <span>Tolak surat ini pada Tahap 1 (arsip, SLA berhenti)</span>
        </label>

        {rejectEarlyMode ? (
          <div className="catat-reject-block">
            <div className="catat-row-2">
              <FormField
                id="catat-reject-code"
                label="Kode alasan penolakan"
                required
              >
                <select
                  className="catat-input"
                  value={rejectCode}
                  onChange={(e) => setRejectCode(e.target.value)}
                >
                  {EARLY_REJECTION_REASONS.map((reason) => (
                    <option key={reason.value} value={reason.value}>
                      {reason.label}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField
                id={FIELD_IDS.rejectReason}
                label="Catatan penolakan"
                required
                error={fieldErrors.rejectReason}
              >
                <input
                  type="text"
                  className="catat-input"
                  value={rejectReason}
                  onChange={(e) => {
                    setRejectReason(e.target.value);
                    setFieldErrors((prev) => {
                      if (!prev.rejectReason) return prev;
                      const next = { ...prev };
                      delete next.rejectReason;
                      return next;
                    });
                  }}
                  onBlur={() => {
                    if (rejectReason.trim() || submitAttempted) {
                      validateField("rejectReason", true);
                    }
                  }}
                  placeholder="Alasan penolakan untuk arsip dan audit log"
                />
              </FormField>
            </div>
          </div>
        ) : null}

        <div className="catat-actions">
          <Button
            variant="secondary"
            loading={busy}
            pendingLabel="Menyimpan draft"
            onClick={handleSaveDraft}
          >
            Simpan Draft
          </Button>

          {rejectEarlyMode ? (
            <Button
              variant="destructive"
              type="submit"
              loading={busy}
              pendingLabel="Menolak surat"
            >
              Tolak dan arsipkan
            </Button>
          ) : (
            <Button
              variant="primary"
              type="submit"
              loading={busy}
              pendingLabel="Mengirim ke Tim DBG"
            >
              Simpan & Kirim ke Tim DBG
            </Button>
          )}
        </div>
      </Form>

      {toastMsg ? (
        <div className="ui-toast" role="status">
          {toastMsg}
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirmKind)}
        title={confirmCopy.title}
        impact={confirmCopy.impact}
        confirmLabel={confirmCopy.confirmLabel}
        tone={confirmCopy.tone}
        busy={busy}
        onCancel={() => {
          if (!busy) setConfirmKind(null);
        }}
        onConfirm={runConfirmedSubmit}
      />

      <ConfirmDialog
        open={Boolean(leaveTarget)}
        title="Tinggalkan form surat?"
        impact="Berkas yang belum diunggah akan hilang. Teks form tetap di draft browser."
        confirmLabel="Tinggalkan halaman"
        cancelLabel="Tetap di form"
        tone="destructive"
        onCancel={() => setLeaveTarget(null)}
        onConfirm={confirmLeave}
      />
    </main>
  );
}
