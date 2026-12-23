import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Plus, Search, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useHcd } from "../context/HcdContext";
import { ROLE_LABELS } from "../lib/hcd";
import {
  defaultStaffPassword,
  roleNeedsHomeUnit,
  staffUnitLabel,
} from "../lib/staffAccount";
import { adminApi, applicationsApi, getAccessToken } from "../services/api";
import "../styles/users.css";

function roleLabel(code) {
  return ROLE_LABELS[code] || code || "Staf";
}

function unitLabel(unit, roleCodes = []) {
  return staffUnitLabel(unit, roleCodes);
}

function mapStaffUser(user, unitsById) {
  const parts = (user.fullName || "Staf BSIM").split(/\s+/);
  const initials = parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
  const roleCodes = user.roleCodes || [];
  const primaryRole = roleCodes[0] || "STAFF";
  const unit = unitsById.get(user.unitId) || null;
  const isLeave = user.availabilityStatus === "ON_LEAVE";
  const roleText = roleCodes.map(roleLabel).join(", ") || roleLabel(primaryRole);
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
    status: isLeave ? "Cuti" : user.isActive ? "Aktif" : "Nonaktif",
    statusNote: isLeave
      ? `Cuti s.d. ${user.leaveUntil || "-"}`
      : `${roleText} • ${unit ? unit.code : unitLabel(null, roleCodes)}`,
    tabletLabel: `${user.fullName} (${roleText}) - ${user.email}`,
    tabletBadge: isLeave ? "Cuti" : "Aktif",
    tone: isLeave ? "leave" : primaryRole.includes("DBG") ? "dbg" : "normal",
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
  const [loadError, setLoadError] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [localSla, setLocalSla] = useState(slaConfigs);

  useEffect(() => {
    setLocalSla(slaConfigs);
  }, [slaConfigs]);

  const unitsById = useMemo(
    () => new Map(units.map((unit) => [unit.id, unit])),
    [units],
  );

  async function loadDirectory() {
    if (!getAccessToken()) {
      setUsers([]);
      setUnits([]);
      setApiRoles([]);
      setRolePerms([]);
      setLoadError(
        "Masuk dengan akun Super Admin agar daftar user, peran, dan unit dimuat dari server.",
      );
      return;
    }
    setLoadError("");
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
        mapStaffUser(user, unitMap),
      ),
    );
    const firstRoleId = selectedRoleId || nextRoles[0]?.id || "";
    if (firstRoleId) {
      setSelectedRoleId(firstRoleId);
      const perms = await adminApi.getRolePermissions(firstRoleId);
      setRolePerms(Array.isArray(perms) ? perms : []);
    }
  }

  useEffect(() => {
    let active = true;
    loadDirectory().catch((err) => {
      if (!active) return;
      setLoadError(err?.message || "Gagal memuat data user dari server.");
    });
    return () => {
      active = false;
    };
  }, []);

  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [newHolDate, setNewHolDate] = useState("");
  const [newHolLabel, setNewHolLabel] = useState("");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [editRoleId, setEditRoleId] = useState("");
  const [editUnitId, setEditUnitId] = useState("");

  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRoleId, setNewRoleId] = useState("");
  const [newUnitId, setNewUnitId] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newStatus, setNewStatus] = useState("Aktif");
  const [createdAccount, setCreatedAccount] = useState(null);

  const [toastMsg, setToastMsg] = useState(null);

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

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((user) =>
      `${user.name} ${user.email} ${user.role} ${user.unitLabel} ${user.status}`
        .toLowerCase()
        .includes(q),
    );
  }, [users, userSearch]);

  function unitIdForRole(roleCode, currentUnitId) {
    if (!roleNeedsHomeUnit(roleCode)) return "";
    if (currentUnitId && units.some((unit) => unit.id === currentUnitId)) {
      return currentUnitId;
    }
    return units[0]?.id || "";
  }

  function openCreateModal() {
    const firstRole = apiRoles[0];
    setNewName("");
    setNewEmail("");
    setNewRoleId(firstRole?.id || "");
    setNewUnitId(unitIdForRole(firstRole?.code, units[0]?.id || ""));
    setNewPassword("");
    setNewStatus("Aktif");
    setCreatedAccount(null);
    setAddModalOpen(true);
  }

  function refreshPassword(email = newEmail) {
    setNewPassword(defaultStaffPassword(email));
  }

  async function handleAddUser(e) {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim() || !newRoleId) return;
    if (!getAccessToken()) {
      showToast("Masuk dengan akun Super Admin agar akun tersimpan di server.");
      return;
    }
    if (createNeedsUnit && !newUnitId) {
      showToast("Unit wajib dipilih untuk peran ini.");
      return;
    }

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

    try {
      const created = await adminApi.createUser(body);
      if (newStatus === "Cuti" && created?.id) {
        await adminApi.updateUserLeave(created.id, {
          availabilityStatus: "ON_LEAVE",
          leaveUntil: "2026-12-31",
          delegateUserId: null,
        });
      }
      await loadDirectory();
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
      showToast(`Akun ${cleanName} tersimpan di server.`);
    } catch (err) {
      showToast(
        err?.message ||
          "Gagal menambah akun (hanya SUPER_ADMIN yang diizinkan).",
      );
    }
  }

  function openEditUser(target) {
    const matchedRole =
      apiRoles.find((role) => target.roleCodes.includes(role.code)) ||
      apiRoles[0];
    setEditingUser(target);
    setEditRoleId(matchedRole?.id || "");
    setEditUnitId(unitIdForRole(matchedRole?.code, target.unitId));
  }

  async function handleSaveAssignment() {
    if (!editingUser || !getAccessToken() || !editRoleId) return;
    const body = { roleIds: [editRoleId] };
    body.unitId = editNeedsUnit ? editUnitId || null : null;
    if (editNeedsUnit && !editUnitId) {
      showToast("Unit wajib dipilih untuk peran ini.");
      return;
    }
    try {
      await adminApi.updateUser(editingUser.id, body);
      await loadDirectory();
      setEditingUser(null);
      showToast(`Peran dan unit ${editingUser.name} diperbarui.`);
    } catch (err) {
      showToast(err?.message || "Gagal memperbarui peran dan unit.");
    }
  }

  async function handleToggleUserStatus(target) {
    const goingLeave = target.tone !== "leave";
    if (!getAccessToken()) {
      showToast("Masuk dengan akun Super Admin agar status cuti tersimpan.");
      return;
    }
    try {
      await adminApi.updateUserLeave(target.id, {
        availabilityStatus: goingLeave ? "ON_LEAVE" : "ACTIVE",
        leaveUntil: goingLeave ? "2026-12-31" : null,
        delegateUserId: null,
      });
      await loadDirectory();
    } catch (err) {
      showToast(err?.message || "Gagal memperbarui status cuti di server.");
      return;
    }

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
  }

  async function handleRoleSwitch(nextRoleId) {
    setSelectedRoleId(nextRoleId);
    if (!nextRoleId || !getAccessToken()) return;
    try {
      const perms = await adminApi.getRolePermissions(nextRoleId);
      setRolePerms(Array.isArray(perms) ? perms : []);
    } catch (err) {
      setRolePerms([]);
      showToast(err?.message || "Gagal memuat izin peran.");
    }
  }

  async function handleSaveRbac() {
    try {
      await updateAppSettings(
        {
          picMaxActiveAssignments: settings?.picMaxActiveAssignments || 6,
          picWarningThreshold: settings?.picWarningThreshold || 5,
        },
        activeUser.name,
      );
      showToast("Batas PIC (Maks. 6 berkas) disimpan.");
    } catch (err) {
      showToast(
        err?.message ||
          "Hanya SUPER_ADMIN yang dapat mengubah pengaturan RBAC.",
      );
    }
  }

  return (
    <main className="users-page">
      <div className="users-top-back only-tablet-desktop-block">
        <Link to="/dashboard" className="users-back-pill">
          <ArrowLeft size={16}  strokeWidth={1.5}/>
          <span>Kembali ke Dashboard</span>
        </Link>
      </div>

      <header className="users-header">
        <div>
          <h1 className="users-title">
            <span className="only-desktop-inline">
              Manajemen User, RBAC &amp; Setup SLA Awal
            </span>
            <span className="only-tablet-inline">
              Pengguna, Hak Akses Peran &amp; Batas PIC
            </span>
            <span className="only-mobile-inline">
              Pengguna, Hak Akses &amp; Batas PIC
            </span>
          </h1>
          <p className="users-subtitle only-desktop-block">
            Akun staf disimpan di server. Unit dipilih di sini agar DBG, Asmen,
            dan PIC langsung melihat unit kerjanya saat login pertama. Kata
            sandi awal memakai nama email plus 3-5 karakter acak.
          </p>
        </div>

        <button
          type="button"
          className="users-add-btn only-tablet-desktop-inline-flex"
          onClick={openCreateModal}
        >
          <Plus size={16}  strokeWidth={1.5}/>
          <span className="only-desktop-inline">Tambah User Baru</span>
          <span className="only-tablet-inline">Tambah User</span>
        </button>
      </header>

      {loadError ? (
        <p className="users-load-error" role="alert">
          {loadError}
        </p>
      ) : null}

      <section className="users-mob-intro only-mobile-block">
        <div className="users-mob-intro-title">
          {totalAccounts} Akun ({activeCount} Aktif / {leaveCount} Cuti)
        </div>
        <p className="users-mob-intro-desc">
          Unit diatur saat akun dibuat. DBG, Asmen, dan PIC wajib punya unit
          CAG atau CRG. Nomor rekening penuh khusus Tim DBG pada tahap 10.
        </p>
      </section>

      <section
        className="users-kpi-desktop only-desktop-grid"
        aria-label="Ringkasan Akun & Batas PIC"
      >
        <article className="users-kpi-card">
          <div className="users-kpi-label">AKUN TERDAFTAR</div>
          <div className="users-kpi-val">{totalAccounts} Akun Staff</div>
          <div className="users-kpi-foot">Data langsung dari GET /users</div>
        </article>
        <article className="users-kpi-card">
          <div className="users-kpi-label">STATUS KEHADIRAN</div>
          <div className="users-kpi-val is-amber">
            {activeCount} Aktif / {leaveCount} Cuti
          </div>
          <div className="users-kpi-foot">Status cuti disimpan di server</div>
        </article>
        <article className="users-kpi-card">
          <div className="users-kpi-label">MAX WORKLOAD PIC</div>
          <div className="users-kpi-val is-teal">6 Berkas / PIC</div>
          <div className="users-kpi-foot">
            Peringatan kuning muncul saat beban &gt;= 5 berkas
          </div>
        </article>
        <article className="users-kpi-card">
          <div className="users-kpi-label">AKSES REKENING PENUH</div>
          <div className="users-kpi-val is-teal">Hanya Tim DBG (T10)</div>
          <div className="users-kpi-foot">
            Peran lain melihat format tersamar (**** 8821)
          </div>
        </article>
      </section>

      <section className="users-kpi-tablet only-tablet-grid">
        <article className="users-kpi-card">
          <div className="users-kpi-label">AKUN AKTIF &amp; CUTI</div>
          <div className="users-kpi-val">
            {activeCount} Aktif / {leaveCount} Cuti (Total {totalAccounts})
          </div>
        </article>
        <article className="users-kpi-card">
          <div className="users-kpi-label">BATAS PIC &amp; AKSES REKENING</div>
          <div className="users-kpi-val is-teal">
            Maks 6 Berkas | Rekening: Tim DBG (T10)
          </div>
        </article>
      </section>

      <div className="users-main-grid">
        <section
          className="users-list-section"
          aria-label="Daftar Akun Pengguna Portal"
        >
          <div className="users-list-head only-tablet-desktop-flex">
            <h2 className="users-card-title">
              <span className="only-desktop-inline">
                Daftar Akun Pengguna Portal
              </span>
              <span className="only-tablet-inline">
                Daftar Akun Staf Portal HCD
              </span>
            </h2>
            <span className="users-list-count only-desktop-inline">
              {filteredUsers.length} dari {totalAccounts} akun ditampilkan
            </span>
          </div>

          <div className="users-search-wrap">
            <Search size={16} className="users-search-icon"  strokeWidth={1.5}/>
            <input
              type="search"
              className="users-search-input"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Cari nama staf, email, peran, atau unit..."
              aria-label="Cari akun pengguna"
            />
          </div>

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
                    <div className="user-row-name">{user.name}</div>
                    <div className="user-row-meta">
                      {user.email} &nbsp;|&nbsp; {user.role} &nbsp;|&nbsp;{" "}
                      {user.unitLabel}
                    </div>
                  </div>

                  <div className="user-row-tablet-text only-tablet-inline">
                    {user.tabletLabel}
                  </div>

                  <div className="user-row-info only-mobile-block">
                    <div className="user-row-name">
                      {user.shortName} ({user.role})
                    </div>
                    <div className={`user-row-mob-sub is-${user.tone}`}>
                      {user.statusNote}
                    </div>
                  </div>
                </div>

                <span
                  className={`user-status-pill is-${user.tone} only-tablet-desktop-inline`}
                >
                  <span className="only-desktop-inline">{user.status}</span>
                  <span className="only-tablet-inline">{user.tabletBadge}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section
          className="users-rbac-card only-desktop-flex"
          aria-label="Penugasan peran dan unit"
        >
          <div className="users-rbac-head">
            <h2 className="users-card-title">Penugasan Peran &amp; Unit</h2>
            <span className="users-audit-pill">
              Data peran dan unit dari server
            </span>
          </div>

          <div className="users-table-scroll">
            <table className="users-rbac-table">
              <thead>
                <tr>
                  <th>Staf</th>
                  <th>Peran</th>
                  <th>Unit</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td className="rbac-module-cell">
                      {user.name}
                      <div className="users-rbac-email">{user.email}</div>
                    </td>
                    <td>{user.role}</td>
                    <td>{user.unitLabel}</td>
                    <td>{user.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {apiRoles.length > 0 && (
            <div className="users-perm-box">
              <strong>Izin peran dari server</strong>
              <select
                value={selectedRoleId}
                onChange={(e) => handleRoleSwitch(e.target.value)}
              >
                {apiRoles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.code} — {role.name}
                  </option>
                ))}
              </select>
              {rolePerms.length === 0 ? (
                <span>Belum ada baris izin tersimpan untuk peran ini.</span>
              ) : (
                <ul className="users-perm-list">
                  {rolePerms.map((grant) => (
                    <li key={grant.resourceCode}>
                      {grant.resourceCode}: {permissionSummary(grant)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="users-rbac-footer">
            <div>
              <div className="users-rbac-foot-title">
                Konfigurasi SLA Per Tahap &amp; Batas PIC
              </div>
              <p className="users-rbac-foot-desc">
                Per tahap (T1-T10) diset di konfigurasi SLA. Batas beban: 6
                berkas/PIC.
              </p>
            </div>
            <button
              type="button"
              className="users-save-btn"
              onClick={handleSaveRbac}
            >
              Simpan Batas PIC
            </button>
          </div>
        </section>
      </div>

      <section
        className="users-sla-setup-grid only-tablet-desktop-grid"
        aria-label="Setup SLA dan Kalender Libur"
      >
        <div className="users-sla-card">
          <div className="users-sla-head">
            <div>
              <h2 className="users-card-title">
                Konfigurasi Target SLA 10 Tahap
              </h2>
              <p className="users-sla-sub">
                Kontrak BE PUT /api/v1/sla-configs • Rentang 1-365 hari kerja
                (seed awal: 1 hr)
              </p>
            </div>
            <button
              type="button"
              className="users-save-btn"
              onClick={() => {
                saveSlaConfigs(localSla, activeUser.name);
                showToast("Konfigurasi SLA 10 tahap disimpan.");
              }}
            >
              Simpan SLA
            </button>
          </div>

          <div className="sla-configs-cols">
            {[localSla.slice(0, 5), localSla.slice(5, 10)].map(
              (half, colIdx) => (
                <div key={colIdx} className="sla-config-table">
                  <div className="sla-config-hdr">
                    <span>{colIdx === 0 ? "TAHAP (1-5)" : "TAHAP (6-10)"}</span>
                    <span>TARGET</span>
                    <span>WARN</span>
                  </div>
                  {half.map((cfg) => (
                    <div key={cfg.stage} className="sla-config-row">
                      <span className="sla-cfg-name">
                        {cfg.stage}. {cfg.name}
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={cfg.target}
                        onChange={(e) => {
                          const v = Number(e.target.value) || 1;
                          setLocalSla((prev) =>
                            prev.map((c) =>
                              c.stage === cfg.stage ? { ...c, target: v } : c,
                            ),
                          );
                        }}
                        className="sla-cfg-input"
                        aria-label={`Target hari tahap ${cfg.stage}`}
                      />
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={cfg.warn}
                        onChange={(e) => {
                          const v = Number(e.target.value) || 1;
                          setLocalSla((prev) =>
                            prev.map((c) =>
                              c.stage === cfg.stage ? { ...c, warn: v } : c,
                            ),
                          );
                        }}
                        className="sla-cfg-input"
                        aria-label={`Warn hari tahap ${cfg.stage}`}
                      />
                    </div>
                  ))}
                </div>
              ),
            )}
          </div>
          <p className="sla-cfg-foot">
            Jam SLA dihitung per hari kerja (WIB +07:00). Ditolak, Ditunda
            Direksi, &amp; Handoff FSG menghentikan jam otomatis.
          </p>
        </div>

        <div className="users-sla-card">
          <div className="users-sla-head">
            <h2 className="users-card-title">
              Kalender Libur (holiday_calendars)
            </h2>
            <button
              type="button"
              className="users-hol-add-btn"
              onClick={() => setHolidayModalOpen(true)}
            >
              + Tambah
            </button>
          </div>
          <div className="holidays-list">
            {holidays.map((hol) => (
              <div key={hol.id} className="holiday-row">
                <strong>{hol.date}</strong>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span>{hol.label}</span>
                  <button
                    type="button"
                    onClick={() =>
                      deleteHoliday(
                        hol.holidayDate || hol.date,
                        activeUser.name,
                      )
                    }
                    style={{
                      border: "none",
                      background: "transparent",
                      color: "#dc2626",
                      fontSize: 11,
                      fontWeight: 500,
                      cursor: "pointer",
                    }}
                    title="Hapus hari libur"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="holiday-note">
            Sabtu, Minggu &amp; tanggal terdaftar dilewati otomatis oleh cron
            job SLA. DB UTC dikonversi ke WIB (+07:00) di API.
          </div>
        </div>
      </section>

      {holidayModalOpen ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hol-title"
        >
          <div className="modal-card">
            <div className="modal-head">
              <h2 id="hol-title">Tambah Tanggal Libur</h2>
              <button
                type="button"
                className="popover-close"
                onClick={() => setHolidayModalOpen(false)}
                aria-label="Tutup"
              >
                <X size={16}  strokeWidth={1.5}/>
              </button>
            </div>
            <form
              className="modal-form-grid"
              onSubmit={(e) => {
                e.preventDefault();
                addHoliday(newHolDate, newHolLabel, activeUser.name);
                setHolidayModalOpen(false);
                setNewHolDate("");
                setNewHolLabel("");
                showToast("Tanggal libur ditambahkan ke holiday_calendars.");
              }}
            >
              <label className="modal-field">
                <span>Tanggal</span>
                <input
                  type="text"
                  value={newHolDate}
                  onChange={(e) => setNewHolDate(e.target.value)}
                  placeholder="Contoh: 17 Agu 2027"
                  required
                />
              </label>
              <label className="modal-field">
                <span>Keterangan Hari Libur</span>
                <input
                  type="text"
                  value={newHolLabel}
                  onChange={(e) => setNewHolLabel(e.target.value)}
                  placeholder="Contoh: HUT RI ke-82"
                  required
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="modal-btn-secondary"
                  onClick={() => setHolidayModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="modal-btn-primary">
                  Simpan Tanggal
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <section className="users-tablet-rbac only-tablet-flex">
        <h2 className="users-card-title">Penugasan Peran &amp; Unit</h2>
        {users.map((user) => (
          <div key={user.id} className="tablet-rbac-row">
            <span>
              {user.name} · {user.role}
            </span>
            <span className="is-teal">{user.unitLabel}</span>
          </div>
        ))}
      </section>

      <button
        type="button"
        className="users-add-btn users-btn-full only-mobile-inline-flex"
        onClick={openCreateModal}
      >
        <Plus size={16}  strokeWidth={1.5}/>
        <span>Tambah User &amp; Atur Role (RBAC)</span>
      </button>

      <footer className="dash-footer only-desktop-flex">
        <div>
          Portal Penyaluran Data HCD &nbsp;|&nbsp; BSI Maslahat &nbsp;|&nbsp;
          Data akun dari server
        </div>
        <Link to="/portal-publik" className="dash-footer-link">
          Buka Lacak Status Pemohon (Publik)
        </Link>
      </footer>

      {addModalOpen ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-usr-title"
        >
          <div className="modal-card">
            <div className="modal-head">
              <h2 id="add-usr-title">Tambah User &amp; Atur Role (RBAC)</h2>
              <button
                type="button"
                className="popover-close"
                onClick={() => setAddModalOpen(false)}
                aria-label="Tutup"
              >
                <X size={16}  strokeWidth={1.5}/>
              </button>
            </div>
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
                  <button
                    type="button"
                    className="modal-btn-primary"
                    onClick={() => setAddModalOpen(false)}
                  >
                    Selesai
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleAddUser} className="modal-form-grid">
                <label className="modal-field">
                  <span>Nama Lengkap Staf</span>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Contoh: Amil Junaedi"
                    required
                  />
                </label>
                <label className="modal-field">
                  <span>Email Kantor</span>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => {
                      const email = e.target.value;
                      setNewEmail(email);
                      setNewPassword(
                        email.includes("@") ? defaultStaffPassword(email) : "",
                      );
                    }}
                    placeholder="junaedi@bsimaslahat.or.id"
                    required
                  />
                </label>
                <label className="modal-field">
                  <span>Peran</span>
                  <select
                    value={newRoleId}
                    onChange={(e) => {
                      const nextRoleId = e.target.value;
                      const nextRole = apiRoles.find((role) => role.id === nextRoleId);
                      setNewRoleId(nextRoleId);
                      setNewUnitId(unitIdForRole(nextRole?.code, newUnitId));
                    }}
                    required
                  >
                    {apiRoles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {roleLabel(role.code)} ({role.code})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="modal-field">
                  <span>Unit kerja</span>
                  <select
                    value={createNeedsUnit ? newUnitId : ""}
                    onChange={(e) => setNewUnitId(e.target.value)}
                    required={createNeedsUnit}
                    disabled={!createNeedsUnit}
                  >
                    <option value="">
                      {createNeedsUnit ? "— pilih unit —" : "Lintas unit"}
                    </option>
                    {units.map((unit) => (
                      <option key={unit.id} value={unit.id}>
                        {unitLabel(unit)}
                      </option>
                    ))}
                  </select>
                  <small className="users-unit-hint">
                    {createNeedsUnit
                      ? "Unit ini tampil di profil staf saat login pertama."
                      : "Peran ini tidak terikat unit. Pilih DBG, Asmen, atau PIC untuk menetapkan CAG atau CRG."}
                  </small>
                </label>
                <label className="modal-field">
                  <span>Kata sandi awal</span>
                  <div className="users-password-row">
                    <input
                      type="text"
                      value={newPassword}
                      readOnly
                      aria-label="Kata sandi awal"
                    />
                    <button
                      type="button"
                      className="modal-btn-secondary"
                      onClick={() => refreshPassword()}
                    >
                      Acak ulang
                    </button>
                  </div>
                </label>
                <label className="modal-field">
                  <span>Status Kehadiran</span>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Cuti">Cuti</option>
                  </select>
                </label>
                <div className="modal-actions">
                  <button
                    type="button"
                    className="modal-btn-secondary"
                    onClick={() => setAddModalOpen(false)}
                  >
                    Batal
                  </button>
                  <button type="submit" className="modal-btn-primary">
                    Simpan Akun Baru
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}

      {editingUser ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-usr-title"
        >
          <div className="modal-card">
            <div className="modal-head">
              <h2 id="edit-usr-title">{editingUser.name}</h2>
              <button
                type="button"
                className="popover-close"
                onClick={() => setEditingUser(null)}
                aria-label="Tutup"
              >
                <X size={16}  strokeWidth={1.5}/>
              </button>
            </div>
            <p className="modal-desc">
              {editingUser.email} • {editingUser.role} • {editingUser.unitLabel}
            </p>
            <div className="modal-form-grid">
              <label className="modal-field">
                <span>Peran</span>
                <select
                  value={editRoleId}
                  onChange={(e) => {
                    const nextRoleId = e.target.value;
                    const nextRole = apiRoles.find((role) => role.id === nextRoleId);
                    setEditRoleId(nextRoleId);
                    setEditUnitId(unitIdForRole(nextRole?.code, editUnitId));
                  }}
                >
                  {apiRoles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {roleLabel(role.code)} ({role.code})
                    </option>
                  ))}
                </select>
              </label>
              <label className="modal-field">
                <span>Unit kerja</span>
                <select
                  value={editNeedsUnit ? editUnitId : ""}
                  onChange={(e) => setEditUnitId(e.target.value)}
                  disabled={!editNeedsUnit}
                >
                  <option value="">
                    {editNeedsUnit ? "— pilih unit —" : "Lintas unit"}
                  </option>
                  {units.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unitLabel(unit)}
                    </option>
                  ))}
                </select>
                <small className="users-unit-hint">
                  {editNeedsUnit
                    ? "Unit ini dipakai staf saat login dan saat melihat berkas unit."
                    : "Peran ini tidak terikat unit."}
                </small>
              </label>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={() => setEditingUser(null)}
              >
                Tutup
              </button>
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={() => handleToggleUserStatus(editingUser)}
              >
                {editingUser.tone === "leave"
                  ? "Aktifkan Kembali Akun"
                  : "Tandai Cuti & Alihkan Tugas"}
              </button>
              <button
                type="button"
                className="modal-btn-primary"
                onClick={handleSaveAssignment}
              >
                Simpan Peran &amp; Unit
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {toastMsg ? (
        <div className="dash-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </main>
  );
}
