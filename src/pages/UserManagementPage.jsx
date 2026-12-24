import React, { useEffect, useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useHcd } from "../context/HcdContext";
import { ROLE_LABELS } from "../lib/hcd";
import {
  defaultStaffPassword,
  roleNeedsHomeUnit,
  staffUnitLabel,
} from "../lib/staffAccount";
import { adminApi, applicationsApi, getAccessToken } from "../services/api";
import Form from "../components/Form";
import FormField from "../components/FormField";
import PlaceholderSelect from "../components/PlaceholderSelect";
import ConfirmDialog from "../components/ConfirmDialog";
import Button from "../components/Button";
import InlineAlert from "../components/InlineAlert";
import Modal from "../components/Modal";
import PageHeader from "../components/PageHeader";
import KpiCard from "../components/KpiCard";
import StatusPill from "../components/StatusPill";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingStateCard,
} from "../components/UiStateCards";
import "../styles/users.css";

const CREATE_IDS = {
  name: "users-create-name",
  email: "users-create-email",
  role: "users-create-role",
  unit: "users-create-unit",
  status: "users-create-status",
};

const EDIT_IDS = {
  role: "users-edit-role",
  unit: "users-edit-unit",
};

const HOLIDAY_IDS = {
  date: "users-holiday-date",
  label: "users-holiday-label",
};

function staffError(err, fallback) {
  const message = String(err?.message || err || "").trim();
  if (!message || /\/api\/|https?:\/\//i.test(message)) return fallback;
  return message;
}

function roleLabel(code) {
  return ROLE_LABELS[code] || code || "Staf";
}

function unitLabel(unit, roleCodes = []) {
  return staffUnitLabel(unit, roleCodes);
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

const MATRIX_ROLE_ORDER = [
  "SUPER_ADMIN",
  "ADMIN_BSIM",
  "DBG_OFFICER",
  "ASMEN",
  "PIC_ASESMEN",
  "DIREKSI",
  "FSG_OFFICER",
  "EXECUTIVE_VIEWER",
];

const MATRIX_ROLE_SHORT = {
  SUPER_ADMIN: "Super Admin",
  ADMIN_BSIM: "Admin",
  DBG_OFFICER: "DBG",
  ASMEN: "Asmen",
  PIC_ASESMEN: "PIC",
  DIREKSI: "Direksi",
  FSG_OFFICER: "FSG",
  EXECUTIVE_VIEWER: "Eksekutif",
};

const RESOURCE_LABELS = {
  INPUT_SURAT: "Input Surat Masuk Baru (Tahap 1)",
  LETTER_INTAKE: "Input Surat Masuk Baru (Tahap 1)",
  DISPOSISI_DBG: "Disposisi DBG (T2), Terima Unit & Tunjuk PIC (T3 s.d. T4)",
  DISPOSITION: "Disposisi DBG (T2), Terima Unit & Tunjuk PIC (T3 s.d. T4)",
  ASESMEN: "Asesmen PIC (T5), Review Asmen (T6) & Review Risiko DBG (T7)",
  ASSESSMENT: "Asesmen PIC (T5), Review Asmen (T6) & Review Risiko DBG (T7)",
  BANK_ACCOUNT: "Lihat Nomor Rekening Penuh (Tanpa Disamarkan)",
  UNMASKED_BANK: "Lihat Nomor Rekening Penuh (Tanpa Disamarkan)",
  VIEW_BANK: "Lihat Nomor Rekening Penuh (Tanpa Disamarkan)",
  DIREKSI: "Update Direksi (T8), Berkas (T9), Review T10 & Status Cair FSG",
  DIREKSI_BERKAS: "Update Direksi (T8), Berkas (T9), Review T10 & Status Cair FSG",
  SLA_AUDIT: "Setup SLA Awal (T1-T10), Laporan & Audit Log",
  ADMIN_SETUP: "Setup SLA Awal (T1-T10), Laporan & Audit Log",
};

function formatShortDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

function isBankResource(code) {
  const key = String(code || "").toUpperCase();
  return (
    key.includes("BANK") ||
    key.includes("REKENING") ||
    key.includes("UNMASK") ||
    key.includes("ACCOUNT")
  );
}

function matrixRoleLabel(code) {
  return MATRIX_ROLE_SHORT[code] || roleLabel(code);
}

function mapStaffUser(user, unitsById, picMax = 6) {
  const parts = (user.fullName || "Staf BSIM").split(/\s+/);
  const initials = parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
  const roleCodes = user.roleCodes || [];
  const primaryRole = roleCodes[0] || "STAFF";
  const unit = unitsById.get(user.unitId) || null;
  const isLeave = user.availabilityStatus === "ON_LEAVE";
  const isDelegated = Boolean(user.delegateUserId);
  const roleText = roleCodes.map(roleLabel).join(", ") || roleLabel(primaryRole);
  const assignmentCount = Number(
    user.activeAssignments ?? user.assignmentCount ?? user.workload,
  );
  const capacity = Number(user.capacity ?? picMax) || picMax;
  const isPic = roleCodes.some((code) => String(code).includes("PIC"));
  const hasWorkload = isPic && Number.isFinite(assignmentCount);
  const leaveShort = formatShortDate(user.leaveUntil);
  const statusNote = isLeave
    ? `Cuti s.d. ${leaveShort || user.leaveUntil || "-"}`
    : hasWorkload
      ? `Beban ${assignmentCount}/${capacity}`
      : `${roleText}, ${unit ? unit.code : unitLabel(null, roleCodes)}`;
  return {
    id: user.id,
    name: user.fullName,
    shortName: parts.slice(0, 2).join(" "),
    initials: initials || "BS",
    email: user.email,
    role: roleText,
    roleCodes,
    roleIds: user.roleIds || [],
    unitId: user.unitId || "",
    unitLabel: unitLabel(unit, roleCodes),
    leaveUntil: user.leaveUntil || "",
    status: isLeave ? "Cuti" : user.isActive ? "Aktif" : "Nonaktif",
    statusNote,
    pillLabel: isLeave
      ? statusNote
      : hasWorkload
        ? statusNote
        : user.isActive
          ? "Aktif"
          : "Nonaktif",
    tabletLabel: `${user.fullName}, ${roleText}, ${user.email}`,
    tabletBadge: isLeave ? "Cuti" : "Aktif",
    tone:
      isLeave || isDelegated
        ? "leave"
        : hasWorkload
          ? "load"
          : primaryRole.includes("DBG")
            ? "dbg"
            : "normal",
  };
}

function permissionSummary(grant) {
  const flags = [];
  if (grant.canView) flags.push("Lihat");
  if (grant.canCreate) flags.push("Buat");
  if (grant.canUpdate) flags.push("Ubah");
  if (grant.canApprove) flags.push("Setujui");
  if (grant.canExport) flags.push("Ekspor");
  if (grant.canViewUnmaskedBank) flags.push("Rekening penuh");
  return flags.join(", ") || "Tidak ada izin";
}

function grantCellLabel(grant, resourceCode) {
  if (!grant) return isBankResource(resourceCode) ? "****" : "—";
  if (isBankResource(resourceCode)) {
    return grant.canViewUnmaskedBank ? "Penuh (T10)" : "****";
  }
  if (grant.canViewUnmaskedBank) return "Penuh";
  if (grant.canApprove || grant.canCreate || grant.canUpdate) return "Ya";
  if (grant.canView) return "Lihat";
  if (grant.canExport) return "Ekspor";
  return "—";
}

function resourceLabel(code) {
  const mapped = RESOURCE_LABELS[String(code || "").toUpperCase()];
  if (mapped) return mapped;
  if (isBankResource(code)) {
    return "Lihat Nomor Rekening Penuh (Tanpa Disamarkan)";
  }
  return String(code || "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function pillTone(user) {
  if (user.tone === "leave" || user.tone === "load") return "amber";
  if (user.status === "Nonaktif") return "red";
  return "mint";
}

export default function UserManagementPage() {
  const { user: activeUser } = useAuth();
  const {
    settings,
    appendAudit,
    slaConfigs,
    holidays,
    saveSlaConfigs,
    addHoliday,
    deleteHoliday,
    updateAppSettings,
  } = useHcd();
  const [users, setUsers] = useState([]);
  const [units, setUnits] = useState([]);
  const [apiRoles, setApiRoles] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [rolePerms, setRolePerms] = useState([]);
  const [rolePermsById, setRolePermsById] = useState({});
  const [loadError, setLoadError] = useState("");
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [userSearch, setUserSearch] = useState("");
  const [localSla, setLocalSla] = useState(slaConfigs);
  const [slaErrors, setSlaErrors] = useState({});
  const [actionError, setActionError] = useState(null);

  useEffect(() => {
    setLocalSla(slaConfigs);
  }, [slaConfigs]);

  const unitsById = useMemo(
    () => new Map(units.map((unit) => [unit.id, unit])),
    [units],
  );

  async function loadDirectory({ silent = false } = {}) {
    if (!getAccessToken()) {
      setUsers([]);
      setUnits([]);
      setApiRoles([]);
      setRolePerms([]);
      setRolePermsById({});
      setLoadError(
        "Masuk dengan akun Super Admin agar daftar user, peran, dan unit dimuat dari server.",
      );
      setDirectoryLoading(false);
      return;
    }
    if (!silent) setDirectoryLoading(true);
    setLoadError("");
    try {
      const [userList, roleList, unitList] = await Promise.all([
        adminApi.listUsers(),
        adminApi.listRoles(),
        applicationsApi.listUnits(),
      ]);
      const nextUnits = Array.isArray(unitList) ? unitList : [];
      const nextRoles = Array.isArray(roleList) ? roleList : [];
      const unitMap = new Map(nextUnits.map((unit) => [unit.id, unit]));
      setUnits(nextUnits);
      setApiRoles(nextRoles);
      setUsers(
        (Array.isArray(userList) ? userList : []).map((user) =>
          mapStaffUser(user, unitMap, settings?.picMaxActiveAssignments || 6),
        ),
      );
      const permEntries = await Promise.all(
        nextRoles.map(async (role) => {
          try {
            const perms = await adminApi.getRolePermissions(role.id);
            return [role.id, Array.isArray(perms) ? perms : []];
          } catch {
            return [role.id, []];
          }
        }),
      );
      const nextPermsById = Object.fromEntries(permEntries);
      setRolePermsById(nextPermsById);
      const firstRoleId = selectedRoleId || nextRoles[0]?.id || "";
      if (firstRoleId) {
        setSelectedRoleId(firstRoleId);
        setRolePerms(nextPermsById[firstRoleId] || []);
      } else {
        setRolePerms([]);
      }
    } catch (err) {
      setLoadError(staffError(err, "Gagal memuat data user dari server."));
    } finally {
      if (!silent) setDirectoryLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    loadDirectory().catch((err) => {
      if (!active) return;
      setLoadError(staffError(err, "Gagal memuat data user dari server."));
      setDirectoryLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [newHolDate, setNewHolDate] = useState("");
  const [newHolLabel, setNewHolLabel] = useState("");
  const [holidayErrors, setHolidayErrors] = useState({});
  const [holidaySummary, setHolidaySummary] = useState([]);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [editRoleId, setEditRoleId] = useState("");
  const [editUnitId, setEditUnitId] = useState("");
  const [editErrors, setEditErrors] = useState({});
  const [editSummary, setEditSummary] = useState([]);

  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRoleId, setNewRoleId] = useState("");
  const [newUnitId, setNewUnitId] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newStatus, setNewStatus] = useState("Aktif");
  const [createdAccount, setCreatedAccount] = useState(null);
  const [createErrors, setCreateErrors] = useState({});
  const [createSummary, setCreateSummary] = useState([]);
  const [createAttempted, setCreateAttempted] = useState(false);

  const [toastMsg, setToastMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [leaveGuard, setLeaveGuard] = useState(null);

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  const selectedCreateRole = apiRoles.find((role) => role.id === newRoleId);
  const selectedEditRole = apiRoles.find((role) => role.id === editRoleId);
  const createNeedsUnit = roleNeedsHomeUnit(selectedCreateRole?.code);
  const editNeedsUnit = roleNeedsHomeUnit(selectedEditRole?.code);

  const totalAccounts = users.length;
  const leaveCount = users.filter((user) => user.tone === "leave").length;
  const activeCount = users.filter((user) => user.status === "Aktif").length;
  const picMax = settings?.picMaxActiveAssignments || 6;
  const picWarn = settings?.picWarningThreshold || 5;

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((user) =>
      `${user.name} ${user.email} ${user.role} ${user.unitLabel} ${user.status}`
        .toLowerCase()
        .includes(q),
    );
  }, [users, userSearch]);

  const roleOptions = apiRoles.map((role) => ({
    value: role.id,
    label: roleLabel(role.code),
  }));
  const unitOptions = units.map((unit) => ({
    value: unit.id,
    label: unitLabel(unit),
  }));

  function unitIdForRole(roleCode, currentUnitId) {
    if (!roleNeedsHomeUnit(roleCode)) return "";
    if (currentUnitId && units.some((unit) => unit.id === currentUnitId)) {
      return currentUnitId;
    }
    return "";
  }

  const createDirty =
    Boolean(newName.trim() || newEmail.trim() || newRoleId || newUnitId) ||
    newStatus !== "Aktif";
  const editDirty = Boolean(
    editingUser &&
      (editRoleId !==
        (apiRoles.find((role) => editingUser.roleCodes.includes(role.code))
          ?.id || "") ||
        editUnitId !== (editingUser.unitId || "")),
  );
  const holidayDirty = Boolean(newHolDate.trim() || newHolLabel.trim());

  function openCreateModal() {
    setNewName("");
    setNewEmail("");
    setNewRoleId("");
    setNewUnitId("");
    setNewPassword("");
    setNewStatus("Aktif");
    setCreatedAccount(null);
    setCreateErrors({});
    setCreateSummary([]);
    setCreateAttempted(false);
    setActionError(null);
    setAddModalOpen(true);
  }

  function refreshPassword(email = newEmail) {
    setNewPassword(defaultStaffPassword(email));
  }

  function createFieldMessage(field, forSubmit) {
    if (field === "name") {
      if (!newName.trim()) {
        return forSubmit ? "Isi nama lengkap staf." : null;
      }
    }
    if (field === "email") {
      if (!newEmail.trim()) {
        return forSubmit ? "Isi email kantor, contoh junaedi@bsimaslahat.or.id." : null;
      }
      if (!isValidEmail(newEmail)) {
        return "Email belum valid. Gunakan format nama@domain.tld.";
      }
    }
    if (field === "role" && forSubmit && !newRoleId) {
      return "Pilih peran staf.";
    }
    if (field === "unit" && forSubmit && createNeedsUnit && !newUnitId) {
      return "Pilih unit CAG atau CRG untuk peran ini.";
    }
    return null;
  }

  function collectCreateErrors(forSubmit) {
    const fields = ["name", "email"];
    if (forSubmit) fields.push("role", "unit");
    const next = {};
    const summary = [];
    fields.forEach((field) => {
      const message = createFieldMessage(field, forSubmit);
      if (message) {
        next[field] = message;
        summary.push({ id: CREATE_IDS[field], message });
      }
    });
    return { next, summary };
  }

  function requestCreateAccount() {
    setActionError(null);
    setCreateAttempted(true);
    const { next, summary } = collectCreateErrors(true);
    setCreateErrors(next);
    setCreateSummary(summary);
    if (summary.length) return;
    if (!getAccessToken()) {
      setActionError(
        "Masuk dengan akun Super Admin agar akun tersimpan di server.",
      );
      return;
    }
    setConfirm({ kind: "create" });
  }

  async function handleAddUser() {
    const cleanName = newName.trim();
    const email = newEmail.trim().toLowerCase();
    const password = newPassword || defaultStaffPassword(email);
    const body = {
      fullName: cleanName,
      email,
      identityProvider: "LOCAL",
      password,
      roleIds: [newRoleId],
    };
    if (createNeedsUnit) body.unitId = newUnitId;

    setBusy(true);
    try {
      const created = await adminApi.createUser(body);
      if (newStatus === "Cuti" && created?.id) {
        await adminApi.updateUserLeave(created.id, {
          availabilityStatus: "ON_LEAVE",
          leaveUntil: "2026-12-31",
          delegateUserId: null,
        });
      }
      await loadDirectory({ silent: true });
      setCreatedAccount({
        name: cleanName,
        email,
        password,
        role: roleLabel(selectedCreateRole?.code),
        unit: unitLabel(
          createNeedsUnit
            ? units.find((unit) => unit.id === newUnitId)
            : null,
          selectedCreateRole?.code ? [selectedCreateRole.code] : [],
        ),
      });
      appendAudit({
        actor: activeUser.name,
        module: "User & RBAC",
        category: "STAGE",
        detail: `Menambahkan akun ${cleanName} (${roleLabel(selectedCreateRole?.code)}).`,
        result: "Sukses",
        tone: "blue",
      });
      setConfirm(null);
      showToast(`Akun ${cleanName} tersimpan di server.`);
    } catch (err) {
      setConfirm(null);
      setActionError(
        staffError(
          err,
          "Gagal menambah akun (hanya SUPER_ADMIN yang diizinkan).",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  function openEditUser(target) {
    const matchedRole =
      apiRoles.find((role) => target.roleCodes.includes(role.code)) ||
      apiRoles[0];
    setEditingUser(target);
    setEditRoleId(matchedRole?.id || "");
    setEditUnitId(unitIdForRole(matchedRole?.code, target.unitId));
    setEditErrors({});
    setEditSummary([]);
    setActionError(null);
  }

  function collectEditErrors() {
    const next = {};
    const summary = [];
    if (!editRoleId) {
      next.role = "Pilih peran staf.";
      summary.push({ id: EDIT_IDS.role, message: next.role });
    }
    if (editNeedsUnit && !editUnitId) {
      next.unit = "Pilih unit CAG atau CRG untuk peran ini.";
      summary.push({ id: EDIT_IDS.unit, message: next.unit });
    }
    return { next, summary };
  }

  function requestSaveAssignment() {
    setActionError(null);
    const { next, summary } = collectEditErrors();
    setEditErrors(next);
    setEditSummary(summary);
    if (summary.length) return;
    if (!editingUser || !getAccessToken()) {
      setActionError("Masuk dengan akun Super Admin agar peran tersimpan.");
      return;
    }
    setConfirm({ kind: "edit" });
  }

  async function handleSaveAssignment() {
    const body = { roleIds: [editRoleId] };
    body.unitId = editNeedsUnit ? editUnitId || null : null;
    setBusy(true);
    try {
      await adminApi.updateUser(editingUser.id, body);
      await loadDirectory({ silent: true });
      setConfirm(null);
      setEditingUser(null);
      showToast(`Peran dan unit ${editingUser.name} diperbarui.`);
    } catch (err) {
      setConfirm(null);
      setActionError(staffError(err, "Gagal memperbarui peran dan unit."));
    } finally {
      setBusy(false);
    }
  }

  function requestToggleUserStatus() {
    if (!editingUser) return;
    if (!getAccessToken()) {
      setActionError("Masuk dengan akun Super Admin agar status cuti tersimpan.");
      return;
    }
    setConfirm({ kind: "leave" });
  }

  async function handleToggleUserStatus() {
    const target = editingUser;
    const goingLeave = target.tone !== "leave";
    setBusy(true);
    try {
      await adminApi.updateUserLeave(target.id, {
        availabilityStatus: goingLeave ? "ON_LEAVE" : "ACTIVE",
        leaveUntil: goingLeave ? "2026-12-31" : null,
        delegateUserId: null,
      });
      await loadDirectory({ silent: true });
    } catch (err) {
      setConfirm(null);
      setActionError(
        staffError(err, "Gagal memperbarui status cuti di server."),
      );
      setBusy(false);
      return;
    }

    setConfirm(null);
    setEditingUser(null);
    appendAudit({
      actor: activeUser.name,
      module: "User & RBAC",
      category: "STAGE",
      detail: `Memperbarui status kehadiran ${target.name}.`,
      result: "Sukses",
      tone: "blue",
    });
    showToast(`Status kehadiran ${target.name} diperbarui.`);
    setBusy(false);
  }

  async function handleRoleSwitch(nextRoleId) {
    setSelectedRoleId(nextRoleId);
    if (!nextRoleId || !getAccessToken()) return;
    if (rolePermsById[nextRoleId]) {
      setRolePerms(rolePermsById[nextRoleId]);
      return;
    }
    try {
      const perms = await adminApi.getRolePermissions(nextRoleId);
      const nextPerms = Array.isArray(perms) ? perms : [];
      setRolePerms(nextPerms);
      setRolePermsById((prev) => ({ ...prev, [nextRoleId]: nextPerms }));
    } catch (err) {
      setRolePerms([]);
      setActionError(staffError(err, "Gagal memuat izin peran."));
    }
  }

  const matrixRoles = useMemo(() => {
    return [...apiRoles].sort((left, right) => {
      const leftIndex = MATRIX_ROLE_ORDER.indexOf(left.code);
      const rightIndex = MATRIX_ROLE_ORDER.indexOf(right.code);
      const leftRank = leftIndex === -1 ? MATRIX_ROLE_ORDER.length : leftIndex;
      const rightRank = rightIndex === -1 ? MATRIX_ROLE_ORDER.length : rightIndex;
      return leftRank - rightRank;
    });
  }, [apiRoles]);

  const matrixResources = useMemo(() => {
    const codes = [];
    const seen = new Set();
    matrixRoles.forEach((role) => {
      (rolePermsById[role.id] || []).forEach((grant) => {
        if (!grant?.resourceCode || seen.has(grant.resourceCode)) return;
        seen.add(grant.resourceCode);
        codes.push(grant.resourceCode);
      });
    });
    return codes;
  }, [matrixRoles, rolePermsById]);

  async function handleSaveRbac() {
    setActionError(null);
    setBusy(true);
    try {
      await updateAppSettings(
        {
          picMaxActiveAssignments: settings?.picMaxActiveAssignments || 6,
          picWarningThreshold: settings?.picWarningThreshold || 5,
        },
        activeUser.name,
      );
      showToast(`Batas PIC ${picMax} berkas disimpan.`);
    } catch (err) {
      setActionError(
        staffError(
          err,
          "Hanya SUPER_ADMIN yang dapat mengubah pengaturan RBAC.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  function slaFieldMessage(stage, key, value) {
    const number = Number(value);
    if (!Number.isInteger(number) || number < 1 || number > 365) {
      return `Tahap ${stage} ${key === "target" ? "target" : "peringatan"} harus 1 sampai 365 hari.`;
    }
    return null;
  }

  function updateSlaField(stage, key, value) {
    setLocalSla((prev) =>
      prev.map((cfg) => (cfg.stage === stage ? { ...cfg, [key]: value } : cfg)),
    );
    const errorKey = `${stage}-${key}`;
    if (!slaErrors[errorKey]) return;
    const message = slaFieldMessage(stage, key, value);
    const next = { ...slaErrors };
    if (message) next[errorKey] = message;
    else delete next[errorKey];
    setSlaErrors(next);
    if (!Object.keys(next).length) {
      setActionError((current) =>
        current === "Perbaiki target SLA yang ditandai, lalu simpan lagi."
          ? null
          : current,
      );
    }
  }

  function blurSlaField(stage, key, value) {
    const message = slaFieldMessage(stage, key, value);
    const errorKey = `${stage}-${key}`;
    setSlaErrors((prev) => {
      const next = { ...prev };
      if (message) next[errorKey] = message;
      else delete next[errorKey];
      return next;
    });
  }

  function handleSaveSla() {
    const next = {};
    localSla.forEach((cfg) => {
      const targetMsg = slaFieldMessage(cfg.stage, "target", cfg.target);
      const warnMsg = slaFieldMessage(cfg.stage, "warn", cfg.warn);
      if (targetMsg) next[`${cfg.stage}-target`] = targetMsg;
      if (warnMsg) next[`${cfg.stage}-warn`] = warnMsg;
    });
    setSlaErrors(next);
    if (Object.keys(next).length) {
      setActionError("Perbaiki target SLA yang ditandai, lalu simpan lagi.");
      return;
    }
    setActionError(null);
    saveSlaConfigs(
      localSla.map((cfg) => ({
        ...cfg,
        target: Number(cfg.target),
        warn: Number(cfg.warn),
      })),
      activeUser.name,
    );
    showToast("Konfigurasi SLA 10 tahap disimpan.");
  }

  function collectHolidayErrors() {
    const next = {};
    const summary = [];
    if (!newHolDate.trim()) {
      next.date = "Isi tanggal libur, contoh 17 Agu 2027.";
      summary.push({ id: HOLIDAY_IDS.date, message: next.date });
    }
    if (!newHolLabel.trim()) {
      next.label = "Isi keterangan hari libur.";
      summary.push({ id: HOLIDAY_IDS.label, message: next.label });
    }
    return { next, summary };
  }

  function requestAddHoliday() {
    const { next, summary } = collectHolidayErrors();
    setHolidayErrors(next);
    setHolidaySummary(summary);
    if (summary.length) return;
    addHoliday(newHolDate, newHolLabel, activeUser.name);
    setHolidayModalOpen(false);
    setNewHolDate("");
    setNewHolLabel("");
    setHolidayErrors({});
    setHolidaySummary([]);
    showToast("Tanggal libur ditambahkan.");
  }

  function requestCloseCreate() {
    if (createdAccount || !createDirty) {
      setAddModalOpen(false);
      return;
    }
    setLeaveGuard("create");
  }

  function requestCloseEdit() {
    if (!editDirty) {
      setEditingUser(null);
      return;
    }
    setLeaveGuard("edit");
  }

  function requestCloseHoliday() {
    if (!holidayDirty) {
      setHolidayModalOpen(false);
      return;
    }
    setLeaveGuard("holiday");
  }

  function confirmLeaveGuard() {
    if (leaveGuard === "create") setAddModalOpen(false);
    if (leaveGuard === "edit") setEditingUser(null);
    if (leaveGuard === "holiday") {
      setHolidayModalOpen(false);
      setNewHolDate("");
      setNewHolLabel("");
    }
    setLeaveGuard(null);
  }

  async function runConfirm() {
    if (confirm?.kind === "create") await handleAddUser();
    if (confirm?.kind === "edit") await handleSaveAssignment();
    if (confirm?.kind === "leave") await handleToggleUserStatus();
    if (confirm?.kind === "holiday") {
      deleteHoliday(confirm.holidayDate, activeUser.name);
      setConfirm(null);
      showToast(`Hari libur ${confirm.holidayLabel} dihapus.`);
    }
  }

  const confirmCopy = (() => {
    if (confirm?.kind === "create") {
      const unitText = createNeedsUnit
        ? unitLabel(units.find((unit) => unit.id === newUnitId))
        : "Lintas unit";
      return {
        title: `Buat akun ${newName.trim()}?`,
        impact: `${newEmail.trim().toLowerCase()} mendapat peran ${roleLabel(selectedCreateRole?.code)} di ${unitText}. Status ${newStatus}. Kata sandi awal dibuat otomatis.`,
        confirmLabel: "Buat akun",
        tone: "primary",
      };
    }
    if (confirm?.kind === "edit") {
      const unitText = editNeedsUnit
        ? unitLabel(units.find((unit) => unit.id === editUnitId))
        : "Lintas unit";
      return {
        title: `Ubah peran ${editingUser?.name}?`,
        impact: `Peran menjadi ${roleLabel(selectedEditRole?.code)}, unit ${unitText}. Akses berkas mengikuti peran baru.`,
        confirmLabel: "Simpan peran",
        tone: "primary",
      };
    }
    if (confirm?.kind === "leave") {
      const goingLeave = editingUser?.tone !== "leave";
      return {
        title: goingLeave
          ? `Tandai ${editingUser?.name} cuti?`
          : `Aktifkan kembali ${editingUser?.name}?`,
        impact: goingLeave
          ? `${editingUser?.name} ditandai cuti sampai 2026-12-31. Tugas aktif perlu dialihkan.`
          : `${editingUser?.name} kembali aktif dan dapat menerima tugas.`,
        confirmLabel: goingLeave ? "Tandai cuti" : "Aktifkan akun",
        tone: goingLeave ? "destructive" : "primary",
      };
    }
    if (confirm?.kind === "holiday") {
      return {
        title: `Hapus hari libur ${confirm.holidayDate}?`,
        impact: `${confirm.holidayLabel} tidak lagi dilewati saat menghitung SLA.`,
        confirmLabel: "Hapus hari libur",
        tone: "destructive",
      };
    }
    return {
      title: "",
      impact: "",
      confirmLabel: "Lanjutkan",
      tone: "primary",
    };
  })();

  const showCreateModal = addModalOpen && !confirm && !leaveGuard;
  const showEditModal = Boolean(editingUser) && !confirm && !leaveGuard;
  const showHolidayModal = holidayModalOpen && !confirm && !leaveGuard;

  return (
    <main className="users-page">
      <PageHeader
        backTo="/dashboard"
        title="Manajemen User, RBAC & Setup SLA Awal"
        actions={
          <Button variant="primary" onClick={openCreateModal}>
            <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Tambah User Baru</span>
          </Button>
        }
      />

      {actionError ? (
        <InlineAlert
          tone="error"
          title="Perubahan belum tersimpan"
          recovery="Perbaiki isian atau koneksi, lalu coba lagi. Nilai yang sudah diisi tetap ada."
        >
          {actionError}
        </InlineAlert>
      ) : null}

      {directoryLoading ? (
        <LoadingStateCard
          title="Memuat daftar akun"
          description="Daftar user, peran, dan unit sedang diambil dari server."
        />
      ) : null}

      {!directoryLoading && loadError ? (
        <ErrorStateCard
          title="Daftar akun gagal dimuat"
          description={loadError}
          recovery="Periksa sesi Super Admin atau koneksi, lalu muat ulang daftar."
          actionLabel="Muat ulang"
          onRetry={() => loadDirectory()}
        />
      ) : null}

      <section className="users-kpi-grid" aria-label="Ringkasan akun dan batas PIC">
        <KpiCard
          className="users-kpi-card"
          eyebrow="Akun Terdaftar"
          value={`${totalAccounts} Akun Staf`}
          caption="Admin, DBG, Manager, Asmen, PIC"
        />
        <KpiCard
          className={`users-kpi-card${leaveCount > 0 ? " users-kpi-leave" : ""}`}
          eyebrow="Status Kehadiran"
          value={`${activeCount} Aktif / ${leaveCount} Cuti`}
          caption={
            leaveCount > 0
              ? `${users.find((user) => user.tone === "leave")?.shortName || "Staf"} cuti s.d. ${formatShortDate(users.find((user) => user.tone === "leave")?.leaveUntil) || "tanggal cuti"} (tugas dialihkan)`
              : "Tidak ada staf cuti"
          }
        />
        <KpiCard
          className="users-kpi-card"
          eyebrow="Max Workload PIC"
          value={`${picMax} Berkas / PIC`}
          caption={`Peringatan kuning muncul saat beban >= ${picWarn} berkas`}
        />
        <KpiCard
          className="users-kpi-card users-kpi-bank"
          eyebrow="Akses Rekening Penuh"
          value="Hanya Tim DBG (T10)"
          caption="Peran lain melihat format tersamar (****)"
        />
      </section>

      <div className="users-main-grid">
        <section
          className="users-list-section"
          aria-label="Daftar akun pengguna portal"
        >
          <div className="users-list-head">
            <h2 className="users-card-title">Daftar Akun Pengguna Portal</h2>
            <span className="users-list-count">
              {filteredUsers.length} dari {totalAccounts} akun ditampilkan
            </span>
          </div>

          <div className="users-search-wrap">
            <Search
              size={16}
              className="users-search-icon"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              type="search"
              className="users-search-input"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Cari nama staf, email @bsimaslahat.or.id, atau peran..."
              aria-label="Cari akun pengguna"
            />
          </div>

          {!directoryLoading && !loadError && users.length === 0 ? (
            <EmptyStateCard
              title="Belum ada akun staf"
              description="Server belum mengembalikan akun pengguna."
              recovery="Tambah user untuk membuat akun pertama, atau muat ulang daftar."
              actionLabel="Tambah user"
              onReset={openCreateModal}
            />
          ) : null}

          {!directoryLoading && !loadError && users.length > 0 && filteredUsers.length === 0 ? (
            <EmptyStateCard
              title="Tidak ada akun yang cocok"
              description="Pencarian ini tidak menemukan nama, email, peran, atau unit."
              recovery="Ubah kata kunci atau reset pencarian untuk melihat semua akun."
              actionLabel="Reset pencarian"
              onReset={() => setUserSearch("")}
            />
          ) : null}

          <div className="users-cards-stack">
            {filteredUsers.map((user) => (
              <button
                key={user.id}
                type="button"
                className={`user-row-card is-${user.tone}`}
                onClick={() => openEditUser(user)}
              >
                <div className="user-row-left">
                  <span className="user-row-avatar" aria-hidden="true">
                    {user.initials}
                  </span>

                  <div className="user-row-info only-desktop-block">
                    <div className="user-row-name" title={user.name}>
                      {user.name}
                    </div>
                    <div
                      className={`user-row-meta${user.tone === "leave" ? " is-leave" : ""}`}
                      title={`${user.email} | ${user.role}`}
                    >
                      {user.email} | {user.role}
                    </div>
                  </div>

                  <div className="user-row-tablet-text only-tablet-inline" title={user.tabletLabel}>
                    {user.tabletLabel}
                  </div>

                  <div className="user-row-info only-mobile-block">
                    <div className="user-row-name" title={user.name}>
                      {user.shortName}, {user.role}
                    </div>
                    <div className={`user-row-mob-sub is-${user.tone}`}>
                      {user.statusNote}
                    </div>
                  </div>
                </div>

                <StatusPill tone={pillTone(user)} className="user-row-status">
                  {user.pillLabel || user.status}
                </StatusPill>
              </button>
            ))}
          </div>
        </section>

        <section
          className="users-rbac-card"
          aria-label="Matriks hak akses role"
        >
          <div className="users-rbac-head">
            <h2 className="users-card-title">Matriks Hak Akses Role (RBAC)</h2>
            <span className="users-audit-pill">
              Perubahan tercatat di Log Aktivitas
            </span>
          </div>

          <div className="users-table-scroll" tabIndex={0}>
            <table className="users-rbac-table">
              <thead>
                <tr>
                  <th>Aksi / Modul</th>
                  {matrixRoles.map((role) => (
                    <th key={role.id}>{matrixRoleLabel(role.code)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrixResources.length === 0 ? (
                  <tr>
                    <td colSpan={Math.max(matrixRoles.length + 1, 1)}>
                      Belum ada baris izin tersimpan dari server.
                    </td>
                  </tr>
                ) : (
                  matrixResources.map((resourceCode) => (
                    <tr
                      key={resourceCode}
                      className={isBankResource(resourceCode) ? "is-bank-row" : ""}
                    >
                      <td className="rbac-module-cell">{resourceLabel(resourceCode)}</td>
                      {matrixRoles.map((role) => {
                        const grant = (rolePermsById[role.id] || []).find(
                          (row) => row.resourceCode === resourceCode,
                        );
                        const label = grantCellLabel(grant, resourceCode);
                        return (
                          <td
                            key={role.id}
                            className={
                              label === "Ya" ||
                              label === "Penuh" ||
                              label === "Penuh (T10)"
                                ? "users-rbac-yes"
                                : "users-rbac-muted"
                            }
                          >
                            {label}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {apiRoles.length > 0 && (
            <div className="users-perm-box">
              <strong>Izin peran dari server</strong>
              <select
                value={selectedRoleId}
                onChange={(e) => handleRoleSwitch(e.target.value)}
                aria-label="Pilih peran"
              >
                {apiRoles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {roleLabel(role.code)}
                  </option>
                ))}
              </select>
              {rolePerms.length === 0 ? (
                <span>Belum ada baris izin tersimpan untuk peran ini.</span>
              ) : (
                <ul className="users-perm-list">
                  {rolePerms.map((grant) => (
                    <li key={grant.resourceCode}>
                      {resourceLabel(grant.resourceCode)}: {permissionSummary(grant)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="users-rbac-footer">
            <div>
              <div className="users-rbac-foot-title">
                Konfigurasi SLA & Batas PIC
              </div>
              <p className="users-rbac-foot-desc">
                Per tahap (T1-T10) diset di sla_configs (default awal 1 hari
                kerja, rentang 1-365; melewati Sabtu, Minggu, dan
                holiday_calendars). Batas beban: {picMax} berkas/PIC.
              </p>
            </div>
            <Button
              variant="primary"
              loading={busy}
              pendingLabel="Menyimpan RBAC & SLA Awal"
              onClick={handleSaveRbac}
            >
              Simpan RBAC & SLA Awal
            </Button>
          </div>
        </section>
      </div>

      <section
        className="users-sla-setup-grid"
        aria-label="Setup SLA dan kalender libur"
      >
        <div className="users-sla-card">
          <div className="users-sla-head">
            <div>
              <h2 className="users-card-title">
                Konfigurasi Target SLA 10 Tahap (sla_configs)
              </h2>
              <p className="users-sla-sub">
                Kontrak BE PUT /api/v1/sla-configs · Rentang 1-365 hari kerja
                (seed awal: 1 hr)
              </p>
            </div>
            <Button variant="primary" onClick={handleSaveSla}>
              Simpan SLA
            </Button>
          </div>

          <div className="sla-configs-cols">
            {[localSla.slice(0, 5), localSla.slice(5, 10)].map(
              (half, colIdx) => (
                <div key={colIdx} className="sla-config-table">
                  <div className="sla-config-hdr">
                    <span>{colIdx === 0 ? "Tahap (1-5)" : "Tahap (6-10)"}</span>
                    <span>Target</span>
                    <span>Warn</span>
                  </div>
                  {half.map((cfg) => (
                    <div key={cfg.stage} className="sla-config-row">
                      <span className="sla-cfg-name">
                        {cfg.stage}. {cfg.name}
                      </span>
                      <label className="sla-cfg-field">
                        <input
                          type="number"
                          min={1}
                          max={365}
                          value={cfg.target}
                          onChange={(e) =>
                            updateSlaField(cfg.stage, "target", e.target.value)
                          }
                          onBlur={(e) =>
                            blurSlaField(cfg.stage, "target", e.target.value)
                          }
                          className={`sla-cfg-input${slaErrors[`${cfg.stage}-target`] ? " is-invalid" : ""}`}
                          aria-label={`Target hari tahap ${cfg.stage}`}
                          aria-invalid={Boolean(slaErrors[`${cfg.stage}-target`])}
                        />
                        <span className="sla-cfg-unit" aria-hidden="true">
                          hr
                        </span>
                      </label>
                      <label className="sla-cfg-field">
                        <input
                          type="number"
                          min={1}
                          max={365}
                          value={cfg.warn}
                          onChange={(e) =>
                            updateSlaField(cfg.stage, "warn", e.target.value)
                          }
                          onBlur={(e) =>
                            blurSlaField(cfg.stage, "warn", e.target.value)
                          }
                          className={`sla-cfg-input${slaErrors[`${cfg.stage}-warn`] ? " is-invalid" : ""}`}
                          aria-label={`Peringatan hari tahap ${cfg.stage}`}
                          aria-invalid={Boolean(slaErrors[`${cfg.stage}-warn`])}
                        />
                        <span className="sla-cfg-unit" aria-hidden="true">
                          hr
                        </span>
                      </label>
                    </div>
                  ))}
                </div>
              ),
            )}
          </div>
          {Object.keys(slaErrors).length ? (
            <InlineAlert
              tone="error"
              title="Target SLA belum valid"
              recovery="Isi angka 1 sampai 365 pada kolom yang ditandai, lalu simpan lagi."
            >
              {Object.values(slaErrors)[0]}
            </InlineAlert>
          ) : null}
          <p className="sla-cfg-foot">
            Jam SLA dihitung per hari kerja (WIB +07:00). Ditolak, Ditunda
            Direksi, &amp; Handoff FSG menghentikan jam otomatis.
          </p>
        </div>

        <div className="users-sla-card users-holiday-card">
          <div className="users-sla-head">
            <h2 className="users-card-title">Kalender Libur (holiday_calendars)</h2>
            <Button
              variant="secondary"
              onClick={() => {
                setHolidayErrors({});
                setHolidaySummary([]);
                setHolidayModalOpen(true);
              }}
            >
              + Tambah
            </Button>
          </div>
          <div className="holidays-list">
            {holidays.length === 0 ? (
              <EmptyStateCard
                title="Belum ada hari libur khusus"
                description="Sabtu dan Minggu tetap dilewati saat menghitung SLA."
                recovery="Tambah tanggal libur nasional atau cuti bersama jika perlu."
                actionLabel="Tambah tanggal"
                onReset={() => setHolidayModalOpen(true)}
              />
            ) : (
              holidays.map((hol) => (
                <div key={hol.id} className="holiday-row">
                  <strong className="holiday-date">{hol.date}</strong>
                  <div className="holiday-row-actions">
                    <span className="holiday-label" title={hol.label}>
                      {hol.label}
                    </span>
                    <Button
                      variant="destructive"
                      onClick={() =>
                        setConfirm({
                          kind: "holiday",
                          holidayDate: hol.holidayDate || hol.date,
                          holidayLabel: hol.label,
                        })
                      }
                    >
                      Hapus
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="holiday-note">
            Sabtu, Minggu &amp; tanggal terdaftar dilewati otomatis oleh cron
            job SLA. DB UTC dikonversi ke WIB (+07:00) di API.
          </div>
        </div>
      </section>

      {showHolidayModal ? (
        <Modal
          title="Tambah tanggal libur"
          eyebrow="Kalender SLA"
          tone="primary"
          onClose={requestCloseHoliday}
          closeOnBackdrop={false}
          labelledBy="hol-title"
        >
          <Form
            errors={holidaySummary}
            summaryTitle="Periksa tanggal libur berikut"
            submitting={busy}
            onSubmit={requestAddHoliday}
          >
            <p className="users-required-legend">Kolom bertanda * wajib diisi.</p>
            <FormField
              id={HOLIDAY_IDS.date}
              label="Tanggal"
              required
              helper="Contoh: 17 Agu 2027."
              error={holidayErrors.date}
            >
              <input
                type="text"
                className="ui-input"
                value={newHolDate}
                onChange={(e) => setNewHolDate(e.target.value)}
                placeholder="Contoh: 17 Agu 2027"
              />
            </FormField>
            <FormField
              id={HOLIDAY_IDS.label}
              label="Keterangan hari libur"
              required
              error={holidayErrors.label}
            >
              <input
                type="text"
                className="ui-input"
                value={newHolLabel}
                onChange={(e) => setNewHolLabel(e.target.value)}
                placeholder="Contoh: HUT RI ke-82"
              />
            </FormField>
            <div className="modal-actions">
              <Button variant="secondary" onClick={requestCloseHoliday}>
                Batal (Esc)
              </Button>
              <Button variant="primary" type="submit" loading={busy} pendingLabel="Menyimpan tanggal">
                Simpan tanggal
              </Button>
            </div>
          </Form>
        </Modal>
      ) : null}

      {showCreateModal ? (
        <Modal
          title="Tambah user dan atur peran"
          eyebrow="Manajemen user"
          tone="primary"
          onClose={requestCloseCreate}
          closeOnBackdrop={false}
          labelledBy="add-usr-title"
        >
          {createdAccount ? (
            <div className="users-created-box">
              <p>
                Akun <strong>{createdAccount.name}</strong> tersimpan.
              </p>
              <p>Email: {createdAccount.email}</p>
              <p>Peran: {createdAccount.role}</p>
              <p>Unit: {createdAccount.unit}</p>
              <p>
                Kata sandi awal: <code>{createdAccount.password}</code>
              </p>
              <div className="modal-actions">
                <Button
                  variant="primary"
                  onClick={() => setAddModalOpen(false)}
                >
                  Selesai
                </Button>
              </div>
            </div>
          ) : (
            <Form
              errors={createSummary}
              summaryTitle="Periksa isian akun berikut"
              submitting={busy}
              onSubmit={requestCreateAccount}
            >
              <p className="users-required-legend">Kolom bertanda * wajib diisi.</p>
              <FormField
                id={CREATE_IDS.name}
                label="Nama lengkap staf"
                required
                error={createErrors.name}
              >
                <input
                  type="text"
                  className="ui-input"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onBlur={() => {
                    if (newName.trim() || createAttempted) {
                      const message = createFieldMessage("name", createAttempted);
                      setCreateErrors((prev) => {
                        const next = { ...prev };
                        if (message) next.name = message;
                        else delete next.name;
                        return next;
                      });
                    }
                  }}
                  placeholder="Contoh: Amil Junaedi"
                />
              </FormField>
              <FormField
                id={CREATE_IDS.email}
                label="Email kantor"
                required
                helper="Format nama@domain.tld. Kata sandi awal dibuat dari email ini."
                error={createErrors.email}
              >
                <input
                  type="email"
                  className="ui-input"
                  value={newEmail}
                  onChange={(e) => {
                    const email = e.target.value;
                    setNewEmail(email);
                    setNewPassword(
                      email.includes("@") ? defaultStaffPassword(email) : "",
                    );
                  }}
                  onBlur={() => {
                    if (newEmail.trim() || createAttempted) {
                      const message = createFieldMessage("email", true);
                      setCreateErrors((prev) => {
                        const next = { ...prev };
                        if (message) next.email = message;
                        else delete next.email;
                        return next;
                      });
                    }
                  }}
                  placeholder="junaedi@bsimaslahat.or.id"
                />
              </FormField>
              <FormField
                id={CREATE_IDS.role}
                label="Peran"
                required
                helper="Pilih peran sebelum menyimpan akun."
                error={createErrors.role}
              >
                <PlaceholderSelect
                  value={newRoleId}
                  onChange={(value) => {
                    const nextRole = apiRoles.find((role) => role.id === value);
                    setNewRoleId(value);
                    setNewUnitId(unitIdForRole(nextRole?.code, newUnitId));
                  }}
                  placeholder="Pilih peran"
                  options={roleOptions}
                  required
                />
              </FormField>
              <FormField
                id={CREATE_IDS.unit}
                label="Unit kerja"
                required={createNeedsUnit}
                optional={!createNeedsUnit}
                helper={
                  createNeedsUnit
                    ? "Unit ini tampil di profil staf saat login pertama."
                    : "Peran ini tidak terikat unit. Pilih DBG, Asmen, atau PIC untuk menetapkan CAG atau CRG."
                }
                error={createErrors.unit}
              >
                <PlaceholderSelect
                  value={createNeedsUnit ? newUnitId : ""}
                  onChange={setNewUnitId}
                  placeholder={createNeedsUnit ? "Pilih unit" : "Lintas unit"}
                  options={unitOptions}
                  disabled={!createNeedsUnit}
                  required={createNeedsUnit}
                />
              </FormField>
              <FormField
                id="users-create-password"
                label="Kata sandi awal"
                helper="Dibuat otomatis. Acak ulang jika perlu disalin ulang."
              >
                <div className="users-password-row">
                  <input
                    type="text"
                    className="ui-input"
                    value={newPassword}
                    readOnly
                    aria-label="Kata sandi awal"
                  />
                  <Button
                    variant="secondary"
                    onClick={() => refreshPassword()}
                  >
                    Acak ulang
                  </Button>
                </div>
              </FormField>
              <FormField
                id={CREATE_IDS.status}
                label="Status kehadiran"
                helper="Cuti memakai tanggal akhir 31 Des 2026."
              >
                <select
                  className="ui-select"
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Cuti">Cuti</option>
                </select>
              </FormField>
              <div className="modal-actions">
                <Button variant="secondary" onClick={requestCloseCreate}>
                  Batal (Esc)
                </Button>
                <Button
                  variant="primary"
                  type="submit"
                  loading={busy}
                  pendingLabel="Menyimpan akun"
                >
                  Simpan akun baru
                </Button>
              </div>
            </Form>
          )}
        </Modal>
      ) : null}

      {showEditModal ? (
        <Modal
          title={editingUser.name}
          eyebrow="Manajemen user"
          subtitle={`${editingUser.email}, ${editingUser.role}, ${editingUser.unitLabel}`}
          tone="primary"
          onClose={requestCloseEdit}
          closeOnBackdrop={false}
          labelledBy="edit-usr-title"
        >
          <Form
            errors={editSummary}
            summaryTitle="Periksa peran dan unit berikut"
            submitting={busy}
            onSubmit={requestSaveAssignment}
          >
            <FormField
              id={EDIT_IDS.role}
              label="Peran"
              required
              error={editErrors.role}
            >
              <PlaceholderSelect
                value={editRoleId}
                onChange={(value) => {
                  const nextRole = apiRoles.find((role) => role.id === value);
                  setEditRoleId(value);
                  setEditUnitId(unitIdForRole(nextRole?.code, editUnitId));
                }}
                placeholder="Pilih peran"
                options={roleOptions}
                required
              />
            </FormField>
            <FormField
              id={EDIT_IDS.unit}
              label="Unit kerja"
              required={editNeedsUnit}
              optional={!editNeedsUnit}
              helper={
                editNeedsUnit
                  ? "Unit ini dipakai staf saat login dan saat melihat berkas unit."
                  : "Peran ini tidak terikat unit."
              }
              error={editErrors.unit}
            >
              <PlaceholderSelect
                value={editNeedsUnit ? editUnitId : ""}
                onChange={setEditUnitId}
                placeholder={editNeedsUnit ? "Pilih unit" : "Lintas unit"}
                options={unitOptions}
                disabled={!editNeedsUnit}
                required={editNeedsUnit}
              />
            </FormField>
            <div className="users-edit-actions">
              <Button
                variant="destructive"
                loading={busy}
                pendingLabel="Memperbarui status"
                onClick={requestToggleUserStatus}
              >
                {editingUser.tone === "leave"
                  ? "Aktifkan kembali akun"
                  : "Tandai cuti dan alihkan tugas"}
              </Button>
              <div className="modal-actions">
                <Button variant="secondary" onClick={requestCloseEdit}>
                  Batal (Esc)
                </Button>
                <Button
                  variant="primary"
                  type="submit"
                  loading={busy}
                  pendingLabel="Menyimpan peran"
                >
                  Simpan peran dan unit
                </Button>
              </div>
            </div>
          </Form>
        </Modal>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirmCopy.title}
        impact={confirmCopy.impact}
        confirmLabel={confirmCopy.confirmLabel}
        tone={confirmCopy.tone}
        busy={busy}
        onCancel={() => {
          if (!busy) setConfirm(null);
        }}
        onConfirm={runConfirm}
      />

      <ConfirmDialog
        open={Boolean(leaveGuard)}
        title="Tinggalkan isian yang belum disimpan?"
        impact="Perubahan di dialog ini akan hilang jika Anda menutupnya sekarang."
        confirmLabel="Tinggalkan isian"
        cancelLabel="Tetap di dialog"
        tone="destructive"
        onCancel={() => setLeaveGuard(null)}
        onConfirm={confirmLeaveGuard}
      />

      {toastMsg ? (
        <div className="ui-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </main>
  );
}
