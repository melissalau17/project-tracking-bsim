import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "./AuthContext";
import {
  adminApi,
  applicationsApi,
  auditApi,
  getAccessToken,
  notificationsApi,
  reportsApi,
} from "../services/api";
import {
  formatDate,
  formatDateTime,
  mapApplication,
  relativeTime,
  sortApplications,
  stageCodeFromOrder,
  summarize,
} from "../lib/hcd";

const HcdContext = createContext(null);

function staffError(err, fallback) {
  const message = String(err?.message || err || "").trim();
  if (!message || /\/api\/|https?:\/\//i.test(message)) return fallback;
  return message;
}

const EMPTY_SUMMARY = {
  active: 0,
  assessment: 0,
  disbursementDocs: 0,
  disbursement: 0,
  overdue: 0,
  rejected: 0,
  drafts: 0,
};

const NOTIFICATION_CATEGORY = {
  ROUTE_UNIT: "Disposisi Unit",
  ASSIGN_PIC: "Disposisi Unit",
  RECEIVE_UNIT: "Perubahan Tahap",
  SUBMIT: "Perubahan Tahap",
  REVIEW_ASSESSMENT: "Perubahan Tahap",
  REVIEW_RISK: "Perubahan Tahap",
  FORWARD_TO_BOARD: "Perubahan Tahap",
  BOARD_DECIDE: "Perubahan Tahap",
  UPLOAD_DOCS: "Perubahan Tahap",
  VERIFY_DOCS: "Perubahan Tahap",
  HAND_OFF_FSG: "Update FSG",
  MARK_DISBURSED: "Update FSG",
  REJECT: "Penolakan",
  REOPEN: "Perubahan Tahap",
  SLA_OVERDUE: "SLA Overdue",
  SLA_WARNING: "SLA Overdue",
  APPLICATION_SUBMITTED: "Perubahan Tahap",
  UNIT_ROUTED: "Disposisi Unit",
  PIC_ASSIGNED: "Disposisi Unit",
  ASSESSMENT_SUBMITTED: "Perubahan Tahap",
  ASSESSMENT_REVISED: "Perubahan Tahap",
  ASSESSMENT_APPROVED: "Perubahan Tahap",
  RISK_PASSED: "Perubahan Tahap",
  BOARD_DECIDED: "Perubahan Tahap",
  DOCS_REQUESTED: "Update FSG",
  HANDED_OFF: "Update FSG",
  FUNDS_DISBURSED: "Update FSG",
  APPLICATION_REJECTED: "Penolakan",
};

function mapNotification(row) {
  const eventType = String(row.eventType || "INFO");
  const category = NOTIFICATION_CATEGORY[eventType] || "Perubahan Tahap";
  const isDanger = category === "SLA Overdue" || category === "Penolakan";
  const haystack = `${row.title || ""} ${row.body || ""}`;
  const regMatch = /HCD\/\d{4}\/\d{3,}/.exec(haystack);
  return {
    id: row.id,
    category,
    eventType,
    title: row.title || eventType,
    detail: row.body || "",
    time: relativeTime(row.createdAt),
    createdAt: row.createdAt,
    unread: !row.readAt,
    readAt: row.readAt || null,
    tone: isDanger ? "red" : category === "Update FSG" ? "teal" : "teal",
    submissionId: regMatch ? regMatch[0] : null,
  };
}

function auditCategoryOf(action) {
  if (action.includes("REJECT")) return "REJECT_WBS";
  if (action.includes("BANK")) return "ACCOUNT";
  if (action.includes("UPDATE") || action.includes("EDIT")) return "EDIT_DBG";
  if (action.startsWith("AUTH")) return "AUTH";
  return "STAGE";
}

// Human labels for the actions the server writes into the audit trail.
const AUDIT_LABELS = {
  AUTH_LOGIN: "Masuk sistem",
  AUTH_LOGOUT: "Keluar sistem",
  AUTH_LOGIN_FAILED: "Percobaan masuk gagal",
  AUTH_PASSWORD_RESET: "Reset kata sandi",
  APPLICATION_CREATED: "Draf surat dibuat",
  APPLICATION_SUBMITTED: "Surat diajukan",
  APPLICATION_UPDATED: "Koreksi data intake",
  APPLICATION_TRANSITION: "Perpindahan tahap",
  APPLICATION_REJECTED: "Pengajuan ditolak",
  APPLICATION_REOPENED: "Pengajuan dibuka kembali",
  APPLICATION_DELETED: "Surat dihapus",
  STAGE_OVERRIDE: "Tahap dipindahkan manual",
  NOTE_ADDED: "Catatan internal ditambahkan",
  DOCUMENT_UPLOADED: "Berkas diunggah",
  DOCUMENT_DOWNLOADED: "Berkas diunduh",
  BANK_ACCOUNT_REVEALED: "Rekening penuh dibuka",
  USER_CREATED: "Pengguna dibuat",
  USER_UPDATED: "Pengguna diperbarui",
  USER_LEAVE_UPDATED: "Status cuti pengguna diubah",
  ROLE_PERMISSIONS_UPDATED: "Matriks peran diubah",
  SETTINGS_UPDATED: "Pengaturan sistem diubah",
  SLA_CONFIG_UPDATED: "Konfigurasi SLA diubah",
  HOLIDAY_CREATED: "Hari libur ditambahkan",
  HOLIDAY_DELETED: "Hari libur dihapus",
  FINANCE_IMPORT_COMMITTED: "Impor Baiqcore di-commit",
  WBS_TICKET_CREATED: "Tiket WBS dibuat",
};

function auditLabelOf(action) {
  if (AUDIT_LABELS[action]) return AUDIT_LABELS[action];
  return action
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function registrationNoFromAudit(row) {
  const direct = row.newValues?.registrationNo || row.oldValues?.registrationNo;
  if (direct) return direct;
  const match = /HCD\/\d{4}\/\d{3,}/.exec(String(row.description || ""));
  return match ? match[0] : null;
}

function mapAudit(row) {
  const action = String(row.action || "ACTIVITY");
  const createdAt = row.createdAt ? new Date(row.createdAt) : null;
  const timeDesktop = createdAt ? formatDateTime(createdAt) : "—";
  const category = auditCategoryOf(action);
  return {
    id: row.id,
    createdAt: row.createdAt,
    timeDesktop,
    timeTablet: timeDesktop,
    timeMobile: createdAt ? relativeTime(createdAt) : "—",
    actor: auditLabelOf(action),
    actorTablet: auditLabelOf(action),
    actorShort: auditLabelOf(action),
    initials: action.slice(0, 2).toUpperCase(),
    action,
    module: auditLabelOf(action),
    moduleTablet: auditLabelOf(action),
    category,
    detail: row.description || auditLabelOf(action),
    detailMobile: row.description || auditLabelOf(action),
    oldValues: row.oldValues || null,
    newValues: row.newValues || null,
    submissionId: registrationNoFromAudit(row),
    result: action.includes("FAILED")
      ? "Gagal"
      : category === "REJECT_WBS"
        ? "Ditolak"
        : "Sukses",
    ip: "—",
    tone:
      category === "REJECT_WBS"
        ? "red"
        : action.includes("FAILED")
          ? "amber"
          : category === "ACCOUNT"
            ? "mint"
            : "blue",
  };
}

export function HcdProvider({ children }) {
  const { isAuthenticated, user, hasToken } = useAuth();

  const [applications, setApplications] = useState([]);
  const [units, setUnits] = useState([]);
  const [users, setUsers] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [slaConfigs, setSlaConfigs] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [settings, setSettings] = useState({
    picMaxActiveAssignments: 6,
    picWarningThreshold: 5,
    staffSessionHours: 8,
    publicLookupLimit: 5,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [accessDenied, setAccessDenied] = useState([]);

  const inFlight = useRef(null);

  const unitsById = useMemo(
    () => new Map(units.map((u) => [u.id, u])),
    [units],
  );
  const unitsByCode = useMemo(
    () => new Map(units.map((u) => [u.code, u])),
    [units],
  );
  const usersById = useMemo(
    () => new Map(users.map((u) => [u.id, u])),
    [users],
  );

  const submissions = useMemo(
    () =>
      sortApplications(
        applications.map((dto) =>
          mapApplication(dto, { unitsById, usersById }),
        ),
      ),
    [applications, unitsById, usersById],
  );

  const summary = useMemo(() => {
    if (!submissions.length) return EMPTY_SUMMARY;
    return summarize(submissions);
  }, [submissions]);

  /**
   * Pulls every collection the portal renders. Optional collections are
   * permission-gated on the server, so a 403 only marks the module as
   * unavailable instead of breaking the whole screen.
   */
  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (!getAccessToken()) {
      setLoading(false);
      return;
    }
    if (inFlight.current) return inFlight.current;

    if (!silent) setRefreshing(true);

    const denied = [];

    async function optional(label, promise, fallback) {
      try {
        const value = await promise;
        return value ?? fallback;
      } catch (err) {
        if (err?.statusCode === 403 || err?.statusCode === 401) {
          denied.push(label);
          return fallback;
        }
        throw err;
      }
    }

    const task = (async () => {
      try {
        const [unitList, appList, summaryRes] = await Promise.all([
          optional("units", applicationsApi.listUnits(), []),
          applicationsApi.listApplications({ includeRejected: true }),
          applicationsApi.getSummary().catch(() => null),
        ]);

        setUnits(Array.isArray(unitList) ? unitList : []);
        setApplications(Array.isArray(appList) ? appList : []);

        const [
          userList,
          notifList,
          auditList,
          slaList,
          holidayList,
          settingsRes,
        ] = await Promise.all([
          optional("users", adminApi.listUsers(), []),
          optional("notifications", notificationsApi.list(), []),
          optional("audit", auditApi.listAuditLogs(), []),
          optional("sla", adminApi.getSlaConfigs(), []),
          optional("holidays", adminApi.listHolidays(), []),
          optional("settings", adminApi.getSettings(), null),
        ]);

        setUsers(Array.isArray(userList) ? userList : []);
        setNotifications(
          Array.isArray(notifList) ? notifList.map(mapNotification) : [],
        );
        setAuditLogs(Array.isArray(auditList) ? auditList.map(mapAudit) : []);
        setSlaConfigs(
          Array.isArray(slaList)
            ? slaList.map((row) => ({
                stageCode: row.stageCode,
                stage: row.stageOrder,
                name: row.stageName,
                target: row.targetBusinessDays,
                warn: row.warningThresholdDays,
                escalateToRole: row.escalateToRole || null,
                publicStepCode: row.publicStepCode,
                publicStepName: row.publicStepName,
              }))
            : [],
        );
        setHolidays(
          Array.isArray(holidayList)
            ? holidayList.map((h) => ({
                holidayDate: h.holidayDate,
                date: formatDate(h.holidayDate),
                label: h.description,
              }))
            : [],
        );
        if (
          settingsRes &&
          typeof settingsRes.picMaxActiveAssignments === "number"
        ) {
          setSettings(settingsRes);
        }

        setAccessDenied(denied);
        setError(null);
        setLastSyncedAt(new Date());
        if (summaryRes && typeof summaryRes.active === "number") {
          // Summary endpoint is authoritative for KPI counts when available.
          setApplications((prev) => prev);
        }
      } catch (err) {
        setError(staffError(err, "Gagal memuat data dari server."));
      } finally {
        setLoading(false);
        setRefreshing(false);
        inFlight.current = null;
      }
    })();

    inFlight.current = task;
    return task;
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setApplications([]);
      setUnits([]);
      setUsers([]);
      setNotifications([]);
      setAuditLogs([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    refresh();
  }, [isAuthenticated, user?.id, user?.isGuest, hasToken, refresh]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const timer = window.setInterval(() => {
      if (!getAccessToken()) return;
      notificationsApi
        .list()
        .then((list) => {
          setNotifications(Array.isArray(list) ? list.map(mapNotification) : []);
        })
        .catch(() => null);
    }, 20000);
    return () => window.clearInterval(timer);
  }, [isAuthenticated, hasToken]);

  const loadUnits = useCallback(async () => {
    const unitList = await applicationsApi.listUnits();
    const normalized = Array.isArray(unitList) ? unitList : [];
    setUnits(normalized);
    return normalized;
  }, []);

  // -------------------------------------------------------------------------
  // Lookup helpers
  // -------------------------------------------------------------------------

  const findSubmission = useCallback(
    (idOrSlugOrNo) => {
      if (!idOrSlugOrNo) return null;
      const needle = String(idOrSlugOrNo);
      return (
        submissions.find((s) => s.id === needle) ||
        submissions.find((s) => s.registrationNo === needle) ||
        submissions.find((s) => s.applicantLetterNo === needle) ||
        submissions.find((s) => s.slug === needle) ||
        null
      );
    },
    [submissions],
  );

  const getSubmission = useCallback(
    async (idOrSlugOrNo) => {
      const local = findSubmission(idOrSlugOrNo);
      if (local) return local;
      const dto = await applicationsApi.getApplication(idOrSlugOrNo);
      return mapApplication(dto, { unitsById, usersById });
    },
    [findSubmission, unitsById, usersById],
  );

  // -------------------------------------------------------------------------
  // Mutations — every write hits the API then re-syncs from the server
  // -------------------------------------------------------------------------

  const resolveId = useCallback(
    (idOrSlugOrNo) => findSubmission(idOrSlugOrNo)?.id || idOrSlugOrNo,
    [findSubmission],
  );

  const transition = useCallback(
    async (idOrSlugOrNo, payload) => {
      const id = resolveId(idOrSlugOrNo);
      const result = await applicationsApi.transitionApplication(id, payload);
      await refresh({ silent: true });
      return result;
    },
    [refresh, resolveId],
  );

  const patchApplication = useCallback(
    async (idOrSlugOrNo, payload) => {
      const id = resolveId(idOrSlugOrNo);
      const result = await applicationsApi.updateApplication(id, payload);
      await refresh({ silent: true });
      return result;
    },
    [refresh, resolveId],
  );

  const createApplication = useCallback(
    async (payload) => {
      const created = await applicationsApi.createApplication(payload);
      await refresh({ silent: true });
      return created;
    },
    [refresh],
  );

  const submitApplication = useCallback(
    async (idOrSlugOrNo) => {
      const id = resolveId(idOrSlugOrNo);
      const result = await applicationsApi.submitApplication(id);
      await refresh({ silent: true });
      return result;
    },
    [refresh, resolveId],
  );

  const reopenApplication = useCallback(
    async (idOrSlugOrNo, reason) => {
      const id = resolveId(idOrSlugOrNo);
      const result = await applicationsApi.reopenApplication(id, reason);
      await refresh({ silent: true });
      return result;
    },
    [refresh, resolveId],
  );

  const addNote = useCallback(
    async (idOrSlugOrNo, body) => {
      const id = resolveId(idOrSlugOrNo);
      const result = await applicationsApi.addNote(id, body);
      return result;
    },
    [resolveId],
  );

  const listNotes = useCallback(
    (idOrSlugOrNo) => applicationsApi.listNotes(resolveId(idOrSlugOrNo)),
    [resolveId],
  );

  const revealBankAccount = useCallback(
    async (idOrSlugOrNo) => {
      const res = await applicationsApi.revealBankAccount(
        resolveId(idOrSlugOrNo),
      );
      return res?.accountNumber || null;
    },
    [resolveId],
  );

  const uploadDocument = useCallback(
    async (idOrSlugOrNo, file, category = "SURAT") => {
      const res = await applicationsApi.uploadDocument(
        resolveId(idOrSlugOrNo),
        file,
        file.name,
        category,
      );
      await refresh({ silent: true });
      return res;
    },
    [refresh, resolveId],
  );

  const listDocuments = useCallback(
    async (idOrSlugOrNo) => {
      const res = await applicationsApi.listDocuments(resolveId(idOrSlugOrNo));
      return Array.isArray(res?.documents) ? res.documents : [];
    },
    [resolveId],
  );

  const downloadDocument = useCallback(
    async (idOrSlugOrNo, documentId) => {
      const res = await applicationsApi.getDocumentDownloadUrl(
        resolveId(idOrSlugOrNo),
        documentId,
      );
      return res;
    },
    [resolveId],
  );

  const fetchDocumentFile = useCallback(
    async (idOrSlugOrNo, documentId) => {
      const res = await downloadDocument(idOrSlugOrNo, documentId);
      const url = applicationsApi.getDocumentContentUrl(res?.url);
      if (!url) {
        throw new Error("Server tidak mengembalikan tautan berkas.");
      }
      const fileRes = await fetch(url);
      if (!fileRes.ok) {
        throw new Error("Berkas tidak dapat dibuka. Coba lagi.");
      }
      const blob = await fileRes.blob();
      return {
        blob,
        mimeType: blob.type || fileRes.headers.get("content-type") || "",
      };
    },
    [downloadDocument],
  );

  const exportReport = useCallback(
    (params) => reportsApi.exportApplications(params),
    [],
  );

  // ---- Stage-specific actions (exactly the documented transition bodies) ----

  const dispatchUnit = useCallback(
    (idOrSlugOrNo, unitId) =>
      transition(idOrSlugOrNo, { action: "ROUTE_UNIT", unitId }),
    [transition],
  );

  const assignPic = useCallback(
    (idOrSlugOrNo, picUserId) =>
      transition(idOrSlugOrNo, { action: "ASSIGN_PIC", picUserId }),
    [transition],
  );

  const submitAssessment = useCallback(
    (idOrSlugOrNo, { score, programCategoryId } = {}) => {
      const payload = { action: "SUBMIT_ASSESSMENT" };
      if (score !== undefined && score !== null && score !== "") {
        payload.score = Number(score);
      }
      if (programCategoryId) payload.programCategoryId = programCategoryId;
      return transition(idOrSlugOrNo, payload);
    },
    [transition],
  );

  const reviewAssessment = useCallback(
    (idOrSlugOrNo, decision, extra = {}) =>
      transition(idOrSlugOrNo, {
        action: "REVIEW_ASSESSMENT",
        decision,
        ...extra,
      }),
    [transition],
  );

  const reviewRisk = useCallback(
    (idOrSlugOrNo, decision) =>
      transition(idOrSlugOrNo, { action: "REVIEW_RISK", decision }),
    [transition],
  );

  const forwardToBoard = useCallback(
    (idOrSlugOrNo) => transition(idOrSlugOrNo, { action: "FORWARD_TO_BOARD" }),
    [transition],
  );

  const boardDecide = useCallback(
    (idOrSlugOrNo, decision, extra = {}) =>
      transition(idOrSlugOrNo, { action: "BOARD_DECIDE", decision, ...extra }),
    [transition],
  );

  const uploadDocs = useCallback(
    (idOrSlugOrNo) => transition(idOrSlugOrNo, { action: "UPLOAD_DOCS" }),
    [transition],
  );

  const verifyDocs = useCallback(
    (idOrSlugOrNo) => transition(idOrSlugOrNo, { action: "VERIFY_DOCS" }),
    [transition],
  );

  const handOffFsg = useCallback(
    (idOrSlugOrNo) => transition(idOrSlugOrNo, { action: "HAND_OFF_FSG" }),
    [transition],
  );

  const markDisbursed = useCallback(
    (idOrSlugOrNo) => transition(idOrSlugOrNo, { action: "MARK_DISBURSED" }),
    [transition],
  );

  const rejectApplication = useCallback(
    (idOrSlugOrNo, { action, rejectionReasonCode, rejectionNotes }) =>
      transition(idOrSlugOrNo, {
        action,
        rejectionReasonCode,
        rejectionNotes,
      }),
    [transition],
  );

  const stageOverride = useCallback(
    async (idOrSlugOrNo, stageOrder, reason) => {
      await applicationsApi.stageOverride(
        resolveId(idOrSlugOrNo),
        stageCodeFromOrder(stageOrder),
        reason,
      );
      await refresh({ silent: true });
    },
    [refresh, resolveId],
  );

  const deleteApplication = useCallback(
    async (idOrSlugOrNo, reason) => {
      await applicationsApi.deleteApplication(resolveId(idOrSlugOrNo), reason);
      await refresh({ silent: true });
    },
    [refresh, resolveId],
  );

  // ---- Notifications ----

  const markNotificationRead = useCallback(async (notificationId) => {
    let snapshot = [];
    setNotifications((prev) => {
      snapshot = prev;
      return prev.map((n) =>
        n.id === notificationId
          ? { ...n, unread: false, readAt: n.readAt || new Date().toISOString() }
          : n,
      );
    });
    try {
      await notificationsApi.markRead(notificationId);
    } catch (err) {
      setNotifications(snapshot);
      throw err;
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => n.unread);
    if (unread.length === 0) return;
    const snapshot = notifications;
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, unread: false, readAt: n.readAt || new Date().toISOString() })),
    );
    try {
      await Promise.all(unread.map((n) => notificationsApi.markRead(n.id)));
    } catch (err) {
      try {
        const list = await notificationsApi.list();
        setNotifications(Array.isArray(list) ? list.map(mapNotification) : snapshot);
      } catch {
        setNotifications(snapshot);
      }
      throw err;
    }
  }, [notifications]);

  // ---- Admin: holidays, SLA, settings ----

  const addHoliday = useCallback(
    async (holidayDate, description) => {
      await adminApi.addHoliday(holidayDate, description);
      await refresh({ silent: true });
    },
    [refresh],
  );

  const deleteHoliday = useCallback(
    async (holidayDate) => {
      await adminApi.deleteHoliday(holidayDate);
      await refresh({ silent: true });
    },
    [refresh],
  );

  const saveSlaConfigs = useCallback(
    async (stages) => {
      await adminApi.updateSlaConfigs(stages);
      await refresh({ silent: true });
    },
    [refresh],
  );

  const updateAppSettings = useCallback(async (payload) => {
    const res = await adminApi.updateSettings(payload);
    if (res) setSettings(res);
    return res;
  }, []);

  // ---- Users / PIC helpers ----

  /**
   * Audit entries are generated by the server. Screens that used to push a
   * local row call this to pull the freshly written entries instead.
   */
  const appendAudit = useCallback(async () => {
    try {
      const rows = await auditApi.listAuditLogs();
      setAuditLogs(Array.isArray(rows) ? rows.map(mapAudit) : []);
    } catch {
      // audit trail is best-effort for the caller
    }
  }, []);

  const editSubmissionByDbg = useCallback(
    async (idOrSlugOrNo, updates = {}, actorName = "Tim DBG") => {
      const current = findSubmission(idOrSlugOrNo);
      const payload = {};
      if (updates.applicant) payload.applicantName = updates.applicant;
      if (
        updates.amount !== undefined &&
        updates.amount !== null &&
        updates.amount !== ""
      ) {
        const numeric = Number(String(updates.amount).replace(/[^0-9]/g, ""));
        if (numeric) payload.requestedAmount = numeric;
      }
      if (updates.subject) payload.subject = updates.subject;
      if (updates.unitId) payload.unitId = updates.unitId;
      if (current?.unitId) payload.unitId = payload.unitId || current.unitId;

      if (Object.keys(payload).length) {
        await applicationsApi.updateApplication(
          resolveId(idOrSlugOrNo),
          payload,
        );
      }
      if (updates.reason) {
        await applicationsApi.addNote(
          resolveId(idOrSlugOrNo),
          `Koreksi data oleh ${actorName}: ${updates.reason}`,
        );
      }
      await refresh({ silent: true });
    },
    [findSubmission, refresh, resolveId],
  );

  // ---- Backwards-compatible action names used by older screens ----

  const approveAsmenToDbg = useCallback(
    (idOrSlugOrNo, actorName = "Asmen Unit", disbursementNo) =>
      reviewAssessment(idOrSlugOrNo, "APPROVED", {
        disbursementNo:
          disbursementNo || `SALUR-${Date.now().toString().slice(-4)}`,
      }),
    [reviewAssessment],
  );

  const requestPicRevision = useCallback(
    async (
      idOrSlugOrNo,
      actorName = "Asmen Unit",
      reason = "Lengkapi berkas asesmen.",
    ) => {
      const row = findSubmission(idOrSlugOrNo);
      if (row?.stage === 10) {
        return verifyDocs(idOrSlugOrNo);
      }
      return reviewAssessment(idOrSlugOrNo, "REVISION");
    },
    [findSubmission, reviewAssessment, verifyDocs],
  );

  const rejectSubmission = useCallback(
    async (
      idOrSlugOrNo,
      actorName = "Staf HCD",
      reason = "Persyaratan tidak terpenuhi.",
      reasonCode,
    ) => {
      const row = findSubmission(idOrSlugOrNo);
      const stage = row?.stage || 1;
      const notes =
        reason?.trim() || "Persyaratan administrasi tidak terpenuhi.";
      if (stage === 8) {
        return boardDecide(idOrSlugOrNo, "REJECTED", {
          rejectionReasonCode: reasonCode || "BOARD_REJECTED",
          rejectionNotes: notes,
        });
      }
      if (stage === 6) {
        return reviewAssessment(idOrSlugOrNo, "REJECTED", {
          rejectionReasonCode: reasonCode || "SYARAT_TIDAK_TERPENUHI",
          rejectionNotes: notes,
        });
      }
      return rejectApplication(idOrSlugOrNo, {
        action: "REJECT",
        rejectionReasonCode: reasonCode || "SYARAT_TIDAK_TERPENUHI",
        rejectionNotes: notes,
      });
    },
    [boardDecide, findSubmission, rejectApplication, reviewAssessment],
  );

  const reopenSubmission = useCallback(
    (idOrSlugOrNo, actorName, reason) =>
      reopenApplication(idOrSlugOrNo, reason || "Dokumen dilengkapi."),
    [reopenApplication],
  );

  const handoffToFsg = useCallback(
    (idOrSlugOrNo) => handOffFsg(idOrSlugOrNo),
    [handOffFsg],
  );

  const updateFsgStatus = useCallback(
    async (idOrSlugOrNo, nextStatus) => {
      if (nextStatus === "HANDED_OFF") return handOffFsg(idOrSlugOrNo);
      if (nextStatus === "PAID") return markDisbursed(idOrSlugOrNo);
      return null;
    },
    [handOffFsg, markDisbursed],
  );

  const uploadSubmissionDocument = useCallback(
    (idOrSlugOrNo, file, category = "SURAT") =>
      uploadDocument(idOrSlugOrNo, file, category),
    [uploadDocument],
  );

  const downloadSubmissionDocument = useCallback(
    async (idOrSlugOrNo, documentId) => {
      const res = await downloadDocument(idOrSlugOrNo, documentId);
      if (res?.url) {
        const target = res.url.startsWith("/") ? res.url : res.url;
        window.open(target, "_blank", "noopener,noreferrer");
      }
      return res;
    },
    [downloadDocument],
  );

  const picCandidates = useMemo(() => {
    const max = Number(settings.picMaxActiveAssignments) || 6;
    return users
      .filter((u) => u.isActive !== false)
      .filter((u) => (u.roleCodes || []).includes("PIC_ASESMEN"))
      .map((u) => {
        const load = submissions.filter(
          (s) =>
            s.assignedPicId === u.id &&
            s.recordStatus === "ACTIVE" &&
            s.stage >= 4 &&
            s.stage <= 10 &&
            !s.isCompleted,
        ).length;
        return {
          id: u.id,
          name: u.fullName,
          email: u.email,
          unitId: u.unitId || null,
          availabilityStatus: u.availabilityStatus || "ACTIVE",
          activeAssignments: load,
          capacity: max,
          atCapacity: load >= max,
          available: u.availabilityStatus !== "ON_LEAVE" && load < max,
        };
      })
      .sort((a, b) => a.activeAssignments - b.activeAssignments);
  }, [users, submissions, settings.picMaxActiveAssignments]);

  const value = {
    // collections
    submissions,
    applications,
    summary,
    units,
    unitsById,
    unitsByCode,
    users,
    usersById,
    notifications,
    auditLogs,
    slaConfigs,
    holidays,
    settings,
    picCandidates,

    // status
    loading,
    refreshing,
    error,
    lastSyncedAt,
    accessDenied,
    isLiveBackend: Boolean(lastSyncedAt),

    // reads
    refresh,
    loadUnits,
    findSubmission,
    getSubmission,
    listNotes,
    listDocuments,

    // writes
    transition,
    patchApplication,
    createApplication,
    submitApplication,
    reopenApplication,
    addNote,
    revealBankAccount,
    uploadDocument,
    downloadDocument,
    fetchDocumentFile,
    exportReport,
    stageOverride,
    deleteApplication,

    dispatchUnit,
    assignPic,
    submitAssessment,
    reviewAssessment,
    reviewRisk,
    forwardToBoard,
    boardDecide,
    uploadDocs,
    verifyDocs,
    handOffFsg,
    markDisbursed,
    rejectApplication,

    markNotificationRead,
    markAllNotificationsRead,
    addHoliday,
    deleteHoliday,
    saveSlaConfigs,
    updateAppSettings,

    // compatibility helpers used by older screens
    appendAudit,
    editSubmissionByDbg,
    approveAsmenToDbg,
    requestPicRevision,
    rejectSubmission,
    reopenSubmission,
    handoffToFsg,
    updateFsgStatus,
    uploadSubmissionDocument,
    downloadSubmissionDocument,
  };

  return <HcdContext.Provider value={value}>{children}</HcdContext.Provider>;
}

export function useHcd() {
  const ctx = useContext(HcdContext);
  if (!ctx) {
    throw new Error("useHcd must be used inside HcdProvider");
  }
  return ctx;
}
