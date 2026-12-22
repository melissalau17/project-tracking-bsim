// Domain helpers for the HCD tracking portal.
// Stage codes, roles and transition actions follow API-USAGE.md + HCD-API-Flow.pdf.

export const STAGES = [
  {
    order: 1,
    code: "STAGE_01_LETTER_INTAKE",
    name: "Input surat",
    short: "Input",
    role: "ADMIN_BSIM",
    roleLabel: "Admin BSIM",
    publicStep: "RECEIVED",
  },
  {
    order: 2,
    code: "STAGE_02_UNIT_ROUTING",
    name: "Distribusi",
    short: "Disposisi",
    role: "DBG_OFFICER",
    roleLabel: "Tim DBG",
    publicStep: "RECEIVED",
  },
  {
    order: 3,
    code: "STAGE_03_UNIT_RECEIVED",
    name: "Terima unit",
    short: "Terima unit",
    role: "ASMEN",
    roleLabel: "Asmen Unit",
    publicStep: "RECEIVED",
  },
  {
    order: 4,
    code: "STAGE_04_PIC_ASSIGNED",
    name: "Tunjuk PIC",
    short: "Tunjuk PIC",
    role: "ASMEN",
    roleLabel: "Asmen Unit",
    publicStep: "RECEIVED",
  },
  {
    order: 5,
    code: "STAGE_05_ASSESSMENT",
    name: "Asesmen",
    short: "Asesmen",
    role: "PIC_ASESMEN",
    roleLabel: "PIC Asesmen",
    publicStep: "TEAM_REVIEW",
  },
  {
    order: 6,
    code: "STAGE_06_ASSESSMENT_REVIEW",
    name: "Review Asmen",
    short: "Review Asmen",
    role: "ASMEN",
    roleLabel: "Asmen Unit",
    publicStep: "TEAM_REVIEW",
  },
  {
    order: 7,
    code: "STAGE_07_RISK_REVIEW",
    name: "Review risiko",
    short: "Risiko DBG",
    role: "DBG_OFFICER",
    roleLabel: "Tim DBG",
    publicStep: "LEADER_APPROVED",
  },
  {
    order: 8,
    code: "STAGE_08_BOARD_DECISION",
    name: "Keputusan Direksi",
    short: "Direksi",
    role: "DIREKSI",
    roleLabel: "Direksi",
    publicStep: "LEADER_APPROVED",
  },
  {
    order: 9,
    code: "STAGE_09_DISBURSEMENT_DOCS",
    name: "Berkas pencairan",
    short: "Berkas",
    role: "PIC_ASESMEN",
    roleLabel: "PIC / Pemohon",
    publicStep: "UPLOAD_DOCS",
  },
  {
    order: 10,
    code: "STAGE_10_DOC_REVIEW",
    name: "Review berkas",
    short: "Review berkas",
    role: "DBG_OFFICER",
    roleLabel: "Tim DBG",
    publicStep: "FINAL_CHECK",
  },
];

export const STAGE_BY_ORDER = new Map(STAGES.map((s) => [s.order, s]));
export const STAGE_BY_CODE = new Map(STAGES.map((s) => [s.code, s]));

export function stageOrderFromCode(code) {
  if (code === null || code === undefined) return 1;
  const byCode = STAGE_BY_CODE.get(String(code));
  if (byCode) return byCode.order;
  const match = /(\d+)/.exec(String(code));
  return match ? Number(match[1]) : 1;
}

export function stageCodeFromOrder(order) {
  return STAGE_BY_ORDER.get(Number(order))?.code || STAGES[0].code;
}

export const CHANNELS = [
  { value: "EMAIL", label: "Email" },
  { value: "WALK_IN", label: "Datang langsung" },
  { value: "POSTAL", label: "Pos / Kurir" },
  { value: "ONLINE", label: "Formulir online" },
];

export function channelLabel(value) {
  return CHANNELS.find((c) => c.value === value)?.label || value || "—";
}

export function unitOptionLabel(unit) {
  const code = String(unit?.code || "").trim();
  if (code) return `Unit ${code}`;
  const name = String(unit?.name || "").trim();
  if (!name) return "";
  return /^unit\b/i.test(name)
    ? name.replace(/^unit\b/i, "Unit")
    : `Unit ${name}`;
}

export const ROLE_LABELS = {
  SUPER_ADMIN: "Super Admin",
  ADMIN_BSIM: "Admin BSIM",
  DBG_OFFICER: "Tim DBG",
  ASMEN: "Asmen Unit",
  PIC_ASESMEN: "PIC Asesmen",
  DIREKSI: "Direksi",
  FSG_OFFICER: "FSG",
  EXECUTIVE_VIEWER: "Eksekutif",
};

export function hasAnyRole(user, codes = []) {
  if (!user) return false;
  const roles = user.roleCodes || [];
  if (roles.includes("SUPER_ADMIN")) return true;
  return codes.some((code) => roles.includes(code));
}

export function isSuperAdmin(user) {
  return Boolean(user?.roleCodes?.includes("SUPER_ADMIN"));
}

export function roleLabelOf(user) {
  const primary = user?.roleCodes?.[0];
  return ROLE_LABELS[primary] || primary || "Staf";
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

export function formatRupiah(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return "Rp 0";
  return `Rp ${numeric.toLocaleString("id-ID")}`;
}

export function formatCompactRupiah(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric === 0) return "Rp 0";
  if (numeric >= 1_000_000_000)
    return `Rp ${(numeric / 1_000_000_000).toFixed(1).replace(".0", "")} M`;
  if (numeric >= 1_000_000)
    return `Rp ${(numeric / 1_000_000).toFixed(1).replace(".0", "")} jt`;
  if (numeric >= 1_000) return `Rp ${(numeric / 1_000).toFixed(0)} rb`;
  return formatRupiah(numeric);
}

const DATE_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDate(value) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return DATE_FORMATTER.format(date);
}

export function formatDateTime(value) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return `${DATE_TIME_FORMATTER.format(date)} WIB`;
}

export function relativeTime(value) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.round(diffMs / 60000);
  if (minutes < 1) return "Baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.round(hours / 24);
  if (days === 1) return "Kemarin";
  if (days < 7) return `${days} hari lalu`;
  return formatDate(date);
}

export function toSubmissionSlug(id) {
  return (id || "").replace(/\//g, "-");
}

export function fromSubmissionSlug(slug) {
  return (slug || "").replace(/-/g, "/");
}

// ---------------------------------------------------------------------------
// Application mapping (DTO -> view model)
// ---------------------------------------------------------------------------

function slaToneOf(dto, stage) {
  if (dto.recordStatus === "REJECTED") return "rejected";
  if (dto.financeStatus === "PAID") return "done";
  if (dto.financeStatus === "HANDED_OFF" || dto.financeStatus === "PROCESSING")
    return "done";
  const raw = String(dto.slaStatus || "ON_TRACK").toUpperCase();
  if (raw.includes("OVERDUE") || raw.includes("BREACH")) return "overdue";
  if (raw.includes("WARN") || raw.includes("RISK")) return "warning";
  return "normal";
}

export function slaLabelOf(dto, stage) {
  if (dto.recordStatus === "REJECTED") return "Ditolak";
  if (dto.financeStatus === "PAID") return "Sudah Cair";
  if (dto.financeStatus === "HANDED_OFF") return "Diserahkan ke FSG";
  if (dto.financeStatus === "PROCESSING") return "Proses Cair (FSG)";
  if (dto.recordStatus === "DRAFT") return "Draft — belum diajukan";
  const raw = String(dto.slaStatus || "ON_TRACK").toUpperCase();
  if (raw.includes("OVERDUE") || raw.includes("BREACH")) return "SLA Overdue";
  if (raw.includes("WARN") || raw.includes("RISK"))
    return "Mendekati jatuh tempo";
  return "Sesuai SLA";
}

export function financeStatusLabel(status) {
  switch (status) {
    case "PAID":
      return "Sudah Cair";
    case "PROCESSING":
      return "Diproses FSG";
    case "HANDED_OFF":
      return "Diserahkan ke FSG";
    case "NONE":
    default:
      return "Belum diserahkan";
  }
}

export function recordStatusLabel(status) {
  switch (status) {
    case "ACTIVE":
      return "Aktif";
    case "DRAFT":
      return "Draft";
    case "REJECTED":
      return "Ditolak";
    default:
      return status || "—";
  }
}

export function mapApplication(
  dto,
  { unitsById = new Map(), usersById = new Map() } = {},
) {
  const stage = stageOrderFromCode(dto.currentStage);
  const stageMeta = STAGE_BY_ORDER.get(stage);
  const unit = dto.unitId ? unitsById.get(dto.unitId) : null;
  const pic = dto.assignedPicId ? usersById.get(dto.assignedPicId) : null;
  const isRejected = dto.recordStatus === "REJECTED";
  const isDraft = dto.recordStatus === "DRAFT";
  const isPaid = dto.financeStatus === "PAID";
  const isHandedOff =
    dto.financeStatus === "HANDED_OFF" || dto.financeStatus === "PROCESSING";
  const displayNo =
    dto.registrationNo ||
    dto.applicantLetterNo ||
    `DRAF ${String(dto.id).slice(0, 8)}`;

  return {
    id: dto.id,
    backendId: dto.id,
    slug: toSubmissionSlug(displayNo),
    registrationNo: dto.registrationNo || null,
    trackingUid: dto.trackingUid || null,
    displayNo,
    recordStatus: dto.recordStatus || "DRAFT",
    isDraft,
    isRejected,
    isPaid,
    isCompleted: isPaid || isHandedOff,

    currentStage: dto.currentStage || null,
    stage,
    stageMeta,
    stageTitle: isRejected
      ? `Ditolak (Tahap ${stage})`
      : `Tahap ${stage}: ${stageMeta.name}`,
    stageShort: `T${stage} ${stageMeta.short}`,

    applicantName: dto.applicantName || "—",
    applicantEmail: dto.applicantEmail || null,
    applicantPhone: dto.applicantPhone || null,
    applicantAddress: dto.applicantAddress || null,
    documentsComplete: Boolean(dto.documentsComplete),
    applicantLetterNo: dto.applicantLetterNo || null,
    letterDate: dto.letterDate || null,
    receivedDate: dto.receivedDate || null,
    receivedChannel: dto.receivedChannel || null,
    referenceName: dto.referenceName || null,
    subject: dto.subject || "—",
    requestedAmount: Number(dto.requestedAmount || 0),
    amountLabel: formatRupiah(dto.requestedAmount),
    amountCompact: formatCompactRupiah(dto.requestedAmount),

    unitId: dto.unitId || null,
    unitCode: unit?.code || null,
    unitName: unit?.name || null,

    financeStatus: dto.financeStatus || "NONE",
    riskReviewStatus: dto.riskReviewStatus || null,
    disbursementNo: dto.disbursementNo || null,
    programCategoryId: dto.programCategoryId || null,

    assignedPicId: dto.assignedPicId || null,
    picName: pic?.fullName || null,
    picAvailability: pic?.availabilityStatus || null,

    slaStatusRaw: dto.slaStatus || "ON_TRACK",
    slaStatus: slaToneOf(dto, stage),
    slaBadge: slaLabelOf(dto, stage),
    stageDueDate: dto.stageDueDate || null,
    stageEnteredAt: dto.stageEnteredAt || null,
    slaDetail: dto.stageDueDate
      ? `Jatuh tempo ${formatDate(dto.stageDueDate)}`
      : "Belum ada jatuh tempo",

    // Aliases kept so every screen can read one consistent shape.
    applicant: dto.applicantName || "—",
    program: dto.subject || "—",
    shortProgram: (dto.subject || "—").slice(0, 40),
    amount: formatRupiah(dto.requestedAmount),
    shortAmount: formatCompactRupiah(dto.requestedAmount),
    unitLabel: unit?.name || "—",
    originLetterNo: dto.applicantLetterNo || "—",
    entryDate: dto.receivedDate ? formatDate(dto.receivedDate) : "—",
    fsgStatus: dto.financeStatus || "NONE",
    rejected: isRejected,
    completed: isPaid || isHandedOff,
    excludeFromTaskQueue: false,
    picCurrentName: pic?.fullName || null,
    documents: [],
    notes: [],
    timeline: [],
  };
}

export function sortApplications(list) {
  return [...list].sort((a, b) => {
    const aTime = a.stageEnteredAt ? new Date(a.stageEnteredAt).getTime() : 0;
    const bTime = b.stageEnteredAt ? new Date(b.stageEnteredAt).getTime() : 0;
    if (aTime !== bTime) return bTime - aTime;
    return String(b.registrationNo || b.id).localeCompare(
      String(a.registrationNo || a.id),
    );
  });
}

export function summarize(list) {
  const active = list.filter((a) => a.recordStatus === "ACTIVE");
  return {
    active: active.length,
    assessment: active.filter((a) => a.stage >= 5 && a.stage <= 7).length,
    disbursementDocs: active.filter((a) => a.stage >= 8 && a.stage <= 10)
      .length,
    disbursement: active.filter(
      (a) =>
        a.financeStatus === "HANDED_OFF" ||
        a.financeStatus === "PROCESSING" ||
        a.financeStatus === "PAID",
    ).length,
    overdue: active.filter((a) => a.slaStatus === "overdue").length,
    rejected: list.filter((a) => a.recordStatus === "REJECTED").length,
    drafts: list.filter((a) => a.recordStatus === "DRAFT").length,
  };
}
