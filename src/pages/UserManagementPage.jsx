import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Plus, Search, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useHcd } from "../context/HcdContext";
import { adminApi, getAccessToken } from "../services/api";
import "../styles/users.css";

const INITIAL_USERS = [
  {
    id: "usr-1",
    name: "Amil Erawan",
    shortName: "Amil Erawan",
    initials: "AE",
    email: "amil.erawan@bsimaslahat.or.id",
    role: "Asmen HCD",
    status: "Aktif",
    statusNote: "Disposisi, Review, & RBAC",
    tabletLabel: "Amil Erawan (Asmen HCD) - amil.erawan@bsimaslahat.or.id",
    tabletBadge: "Aktif",
    tone: "normal",
  },
  {
    id: "usr-2",
    name: "Amil Citra Sari",
    shortName: "Amil Citra",
    initials: "AC",
    email: "citra.sari@bsimaslahat.or.id",
    role: "Admin HCD",
    status: "Aktif",
    statusNote: "Catat Surat Masuk & Arsip",
    tabletLabel: "Amil Citra Sari (Admin HCD) - citra.sari@bsimaslahat.or.id",
    tabletBadge: "Aktif",
    tone: "normal",
    desktopOnly: true,
  },
  {
    id: "usr-3",
    name: "Amil Budi Pratama",
    shortName: "Amil Budi",
    initials: "AB",
    email: "budi.pic@bsimaslahat.or.id",
    role: "PIC Asesmen (5/6 berkas)",
    status: "Beban 5/6",
    statusNote: "Beban 5/6 Berkas (Hampir Penuh)",
    tabletLabel: "Amil Budi Pratama (PIC Asesmen) - Beban 5/6 Berkas",
    tabletBadge: "Hampir Penuh",
    tone: "warning",
  },
  {
    id: "usr-4",
    name: "Amil Fatma Dewi",
    shortName: "Amil Fatma",
    initials: "AF",
    email: "fatma.pic@bsimaslahat.or.id",
    role: "Dialihkan ke Amil Junaedi",
    status: "Cuti s.d. 22 Nov",
    statusNote: "Cuti s.d. 22 Nov (Alih ke Amil Junaedi)",
    tabletLabel:
      "Amil Fatma Dewi (PIC Asesmen) - Tugas dialihkan ke Amil Junaedi",
    tabletBadge: "Cuti 22 Nov",
    tone: "leave",
  },
  {
    id: "usr-5",
    name: "Pak Hendra Wijaya",
    shortName: "Pak Hendra",
    initials: "HW",
    email: "hendra.dbg@bsimaslahat.or.id",
    role: "Tim DBG (Akses Rekening T10)",
    status: "Aktif",
    statusNote: "Akses Rekening Tahap 10 & Export FSG",
    tabletLabel: "Pak Hendra Wijaya (Tim DBG) - Akses Rekening Tahap 10",
    tabletBadge: "Aktif",
    tone: "dbg",
  },
];

const INITIAL_MATRIX = [
  {
    id: "m1",
    module: "Input Surat Masuk Baru (Tahap 1)",
    admin: "Ya",
    dbg: "-",
    asmen: "-",
    pic: "-",
    manager: "-",
  },
  {
    id: "m2",
    module: "Disposisi DBG (T2), Terima Unit & Tunjuk PIC (T3 s.d. T4)",
    admin: "-",
    dbg: "Ya",
    asmen: "Ya",
    pic: "Lihat",
    manager: "Terinfo",
  },
  {
    id: "m3",
    module: "Asesmen PIC (T5), Review Asmen (T6) & Review Risiko DBG (T7)",
    admin: "-",
    dbg: "Ya (T7)",
    asmen: "Ya",
    pic: "Ya",
    manager: "Terinfo",
  },
  {
    id: "m4",
    module: "Lihat Nomor Rekening Penuh (Tanpa Disamarkan)",
    admin: "****",
    dbg: "Penuh (T10)",
    asmen: "****",
    pic: "****",
    manager: "****",
    highlighted: true,
  },
  {
    id: "m5",
    module: "Update Direksi (T8), Berkas (T9), Review T10 & Status Cair FSG",
    admin: "-",
    dbg: "Ya (T10 & FSG)",
    asmen: "Ya (T8-9)",
    pic: "-",
    manager: "Pantau",
  },
  {
    id: "m6",
    module: "Setup SLA Awal (T1-T10), Laporan & Audit Log",
    admin: "-",
    dbg: "Ya (T7/T10)",
    asmen: "Ya",
    pic: "-",
    manager: "Laporan",
  },
];

export default function UserManagementPage() {
  const { user: activeUser } = useAuth();
  const {
    units,
    settings,
    appendAudit,
    slaConfigs,
    holidays,
    saveSlaConfigs,
    addHoliday,
    deleteHoliday,
    updateAppSettings,
  } = useHcd();
  const [users, setUsers] = useState(INITIAL_USERS);
  const [apiRoles, setApiRoles] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [rolePerms, setRolePerms] = useState([]);
  const [totalExtraBase] = useState(3);
  const [userSearch, setUserSearch] = useState("");
  const [matrix] = useState(INITIAL_MATRIX);
  const [localSla, setLocalSla] = useState(slaConfigs);

  useEffect(() => {
    setLocalSla(slaConfigs);
  }, [slaConfigs]);

  useEffect(() => {
    if (!getAccessToken()) return;
    let active = true;
    Promise.all([
      adminApi.listUsers().catch(() => null),
      adminApi.listRoles().catch(() => null),
    ]).then(([uList, rList]) => {
      if (!active) return;
      if (Array.isArray(rList) && rList.length) {
        setApiRoles(rList);
        setSelectedRoleId(rList[0].id);
        adminApi
          .getRolePermissions(rList[0].id)
          .then((perms) => {
            if (Array.isArray(perms)) setRolePerms(perms);
          })
          .catch(() => {});
      }
      if (Array.isArray(uList) && uList.length) {
        setUsers(
          uList.map((u) => {
            const parts = (u.fullName || "Staf BSIM").split(/\s+/);
            const initials = parts
              .slice(0, 2)
              .map((p) => p[0]?.toUpperCase() || "")
              .join("");
            const primaryRole = (u.roleCodes || [])[0] || "STAFF";
            const isLeave = u.availabilityStatus === "ON_LEAVE";
            return {
              id: u.id,
              name: u.fullName,
              shortName: parts.slice(0, 2).join(" "),
              initials: initials || "BS",
              email: u.email,
              role: primaryRole,
              roleCodes: u.roleCodes || [],
              unitId: u.unitId,
              status: isLeave ? "Cuti" : u.isActive ? "Aktif" : "Nonaktif",
              statusNote: isLeave
                ? `Cuti s.d. ${u.leaveUntil || "-"}`
                : `${primaryRole} • Aktif`,
              tabletLabel: `${u.fullName} (${primaryRole}) - ${u.email}`,
              tabletBadge: isLeave ? "Cuti" : "Aktif",
              tone: isLeave
                ? "leave"
                : primaryRole.includes("DBG")
                  ? "dbg"
                  : "normal",
            };
          }),
        );
      }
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

  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState("PIC Asesmen");
  const [newStatus, setNewStatus] = useState("Aktif");

  const [toastMsg, setToastMsg] = useState(null);

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  const totalAccounts = users.length + totalExtraBase;
  const leaveCount = users.filter((u) => u.tone === "leave").length;
  const activeCount = totalAccounts - leaveCount;

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      `${u.name} ${u.email} ${u.role} ${u.status}`.toLowerCase().includes(q),
    );
  }, [users, userSearch]);

  async function handleAddUser(e) {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim()) return;

    const cleanName = newName.trim();
    const parts = cleanName.split(/\s+/);
    const initials = parts
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join("");
    const isLeave = newStatus === "Cuti";

    const roleCodeGuess = /dbg/i.test(newRole)
      ? "DBG_OFFICER"
      : /asmen/i.test(newRole)
        ? "ASMEN"
        : /pic/i.test(newRole)
          ? "PIC_ASESMEN"
          : /direksi/i.test(newRole)
            ? "DIREKSI"
            : /fsg/i.test(newRole)
              ? "FSG_OFFICER"
              : /super/i.test(newRole)
                ? "SUPER_ADMIN"
                : "ADMIN_BSIM";

    const needsHomeUnit = ["DBG_OFFICER", "ASMEN", "PIC_ASESMEN"].includes(
      roleCodeGuess,
    );
    const matchedRole =
      apiRoles.find((r) => r.code === roleCodeGuess) || apiRoles[0];
    let createdId = `usr-${Date.now()}`;

    if (getAccessToken() && matchedRole?.id) {
      try {
        const body = {
          fullName: cleanName,
          email: newEmail.trim().toLowerCase(),
          identityProvider: "LOCAL",
          password: "bsim-staff-2026",
          roleIds: [matchedRole.id],
        };
        if (needsHomeUnit && units[0]?.id) {
          body.unitId = units[0].id;
        }
        const res = await adminApi.createUser(body);
        if (res?.id) createdId = res.id;
      } catch (err) {
        showToast(
          err?.message ||
            "Gagal menambah akun (hanya SUPER_ADMIN yang diizinkan).",
        );
        return;
      }
    }

    const created = {
      id: createdId,
      name: cleanName,
      shortName: parts.slice(0, 2).join(" "),
      initials: initials || "BS",
      email: newEmail.trim().toLowerCase(),
      role: newRole,
      status: isLeave ? "Cuti" : "Aktif",
      statusNote: isLeave
        ? "Cuti (Tugas dialihkan otomatis)"
        : `${newRole} • Template RBAC Default`,
      tabletLabel: `${cleanName} (${newRole}) - ${newEmail.trim().toLowerCase()}`,
      tabletBadge: isLeave ? "Cuti" : "Aktif",
      tone: isLeave ? "leave" : newRole.includes("DBG") ? "dbg" : "normal",
    };

    setUsers((prev) => [created, ...prev]);
    appendAudit({
      actor: activeUser.name,
      module: "User & RBAC",
      category: "STAGE",
      detail: `Menambahkan akun ${cleanName} (${newRole}) dengan template RBAC default.`,
      result: "Sukses",
      tone: "blue",
    });
    setAddModalOpen(false);
    setNewName("");
    setNewEmail("");
    showToast(
      `Akun ${cleanName} (${newRole}) ditambahkan dengan RBAC default.`,
    );
  }

  async function handleToggleUserStatus(target) {
    const goingLeave = target.tone !== "leave";
    if (
      getAccessToken() &&
      target.id &&
      !String(target.id).startsWith("usr-")
    ) {
      try {
        await adminApi.updateUserLeave(target.id, {
          availabilityStatus: goingLeave ? "ON_LEAVE" : "ACTIVE",
          leaveUntil: goingLeave ? "2026-12-31" : null,
          delegateUserId: null,
        });
      } catch (err) {
        showToast(err?.message || "Gagal memperbarui status cuti di server.");
        return;
      }
    }

    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== target.id) return u;
        return {
          ...u,
          status: goingLeave ? "Cuti" : "Aktif",
          tabletBadge: goingLeave ? "Cuti" : "Aktif",
          statusNote: goingLeave
            ? "Cuti (Dialihkan ke PIC cadangan)"
            : `${u.role} • Aktif`,
          tone: goingLeave
            ? "leave"
            : u.role.includes("DBG")
              ? "dbg"
              : "normal",
        };
      }),
    );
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
      if (Array.isArray(perms)) setRolePerms(perms);
    } catch {
      // ignore offline
    }
  }

  async function handleSaveRbac() {
    localStorage.setItem("bsim_rbac_saved", new Date().toISOString());
    try {
      if (getAccessToken() && selectedRoleId && rolePerms.length > 0) {
        await adminApi.updateRolePermissions(selectedRoleId, rolePerms);
      }
      await updateAppSettings(
        {
          picMaxActiveAssignments: settings?.picMaxActiveAssignments || 6,
          picWarningThreshold: settings?.picWarningThreshold || 5,
        },
        activeUser.name,
      );
      showToast(
        "Pengaturan Matriks RBAC & Batas PIC (Maks. 6 berkas) disimpan.",
      );
    } catch (err) {
      showToast(
        err?.message ||
          "Hanya SUPER_ADMIN yang dapat mengubah pengaturan RBAC.",
      );
    }
  }

  return (
    <main className="users-page">
      {/* Desktop & Tablet Back Pill + Header */}
      <div className="users-top-back only-tablet-desktop-block">
        <Link to="/dashboard" className="users-back-pill">
          <ArrowLeft size={14} />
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
            Atur daftar akun staf BSI Maslahat, Template Matriks RBAC Default
            peran baru (dapat disesuaikan), masking rekening, &amp; batas PIC.
          </p>
        </div>

        <button
          type="button"
          className="users-add-btn only-tablet-desktop-inline-flex"
          onClick={() => setAddModalOpen(true)}
        >
          <Plus size={15} />
          <span className="only-desktop-inline">Tambah User Baru</span>
          <span className="only-tablet-inline">Tambah User</span>
        </button>
      </header>

      {/* Mobile Intro Card */}
      <section className="users-mob-intro only-mobile-block">
        <div className="users-mob-intro-title">
          {totalAccounts} Akun ({activeCount} Aktif / {leaveCount} Cuti)
          &nbsp;|&nbsp; RBAC Default Peran
        </div>
        <p className="users-mob-intro-desc">
          Pengguna baru otomatis memakai template akses default per peran. Nomor
          rekening penuh khusus Tim DBG (T10).
        </p>
      </section>

      {/* Desktop 4 KPI Cards */}
      <section
        className="users-kpi-desktop only-desktop-grid"
        aria-label="Ringkasan Akun & Batas PIC"
      >
        <article className="users-kpi-card">
          <div className="users-kpi-label">AKUN TERDAFTAR</div>
          <div className="users-kpi-val">{totalAccounts} Akun Staff</div>
          <div className="users-kpi-foot">
            5 operasional inti, 2 pimpinan, 1 viewer
          </div>
        </article>
        <article className="users-kpi-card">
          <div className="users-kpi-label">STATUS KEHADIRAN</div>
          <div className="users-kpi-val is-amber">
            {activeCount} Aktif / {leaveCount} Cuti
          </div>
          <div className="users-kpi-foot">
            Amil Fatma cuti s.d. 22 Nov (tugas dialihkan)
          </div>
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

      {/* Tablet 2 KPI Cards */}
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

      {/* Main Content Grid */}
      <div className="users-main-grid">
        {/* Staff List Card (Desktop & Tablet) / Stacked Cards (Mobile) */}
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
            <Search size={15} className="users-search-icon" />
            <input
              type="search"
              className="users-search-input"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Cari nama staf, email @bsimaslahat.or.id, atau peran..."
              aria-label="Cari akun pengguna"
            />
          </div>

          <div className="users-cards-stack">
            {filteredUsers.map((u) => (
              <button
                key={u.id}
                type="button"
                className={`user-row-card is-${u.tone} ${
                  u.desktopOnly ? "only-desktop-row" : ""
                }`}
                onClick={() => setEditingUser(u)}
              >
                <div className="user-row-left">
                  <span className="user-row-avatar" aria-hidden="true">
                    {u.initials}
                  </span>

                  {/* Desktop Text */}
                  <div className="user-row-info only-desktop-block">
                    <div className="user-row-name">{u.name}</div>
                    <div className="user-row-meta">
                      {u.email} &nbsp;|&nbsp; {u.role}
                    </div>
                  </div>

                  {/* Tablet Single-Line Text */}
                  <div className="user-row-tablet-text only-tablet-inline">
                    {u.tabletLabel}
                  </div>

                  {/* Mobile Stacked Text */}
                  <div className="user-row-info only-mobile-block">
                    <div className="user-row-name">
                      {u.shortName} ({u.role.split(" (")[0]})
                    </div>
                    <div className={`user-row-mob-sub is-${u.tone}`}>
                      {u.status === "Aktif" && u.tone === "normal"
                        ? `Aktif | ${u.statusNote}`
                        : u.statusNote}
                    </div>
                  </div>
                </div>

                <span
                  className={`user-status-pill is-${u.tone} only-tablet-desktop-inline`}
                >
                  <span className="only-desktop-inline">{u.status}</span>
                  <span className="only-tablet-inline">{u.tabletBadge}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Desktop RBAC Matrix Card */}
        <section
          className="users-rbac-card only-desktop-flex"
          aria-label="Matriks Hak Akses Role"
        >
          <div className="users-rbac-head">
            <h2 className="users-card-title">Matriks Hak Akses Role (RBAC)</h2>
            <span className="users-audit-pill">
              Perubahan tercatat di Log Aktivitas
            </span>
          </div>

          <div className="users-table-scroll">
            <table className="users-rbac-table">
              <thead>
                <tr>
                  <th>Aksi / Modul Portal HCD</th>
                  <th>Admin</th>
                  <th>DBG</th>
                  <th>Asmen</th>
                  <th>PIC</th>
                  <th>Manager</th>
                </tr>
              </thead>
              <tbody>
                {matrix.map((row) => (
                  <tr
                    key={row.id}
                    className={row.highlighted ? "is-highlighted" : ""}
                  >
                    <td className="rbac-module-cell">{row.module}</td>
                    <td
                      className={
                        row.admin !== "-" && row.admin !== "****"
                          ? "is-yes"
                          : "is-muted"
                      }
                    >
                      {row.admin}
                    </td>
                    <td className={row.dbg !== "-" ? "is-yes" : "is-muted"}>
                      {row.dbg}
                    </td>
                    <td
                      className={
                        row.asmen !== "-" && row.asmen !== "****"
                          ? "is-yes"
                          : "is-muted"
                      }
                    >
                      {row.asmen}
                    </td>
                    <td
                      className={
                        row.pic !== "-" && row.pic !== "****"
                          ? "is-yes"
                          : "is-muted"
                      }
                    >
                      {row.pic}
                    </td>
                    <td
                      className={
                        row.manager !== "-" && row.manager !== "****"
                          ? "is-yes"
                          : "is-muted"
                      }
                    >
                      {row.manager}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {apiRoles.length > 0 && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
                padding: "8px 10px",
                borderRadius: 8,
                backgroundColor: "#f8fafc",
                border: "1px solid #e2e8f0",
                fontSize: 12,
              }}
            >
              <strong>Izin Peran API (/roles/:id/permissions):</strong>
              <select
                value={selectedRoleId}
                onChange={(e) => handleRoleSwitch(e.target.value)}
                style={{
                  height: 30,
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  padding: "0 8px",
                }}
              >
                {apiRoles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} — {r.name}
                  </option>
                ))}
              </select>
              <span>({rolePerms.length} resource termuat)</span>
            </div>
          )}

          <div className="users-rbac-footer">
            <div>
              <div className="users-rbac-foot-title">
                Konfigurasi SLA Per Tahap &amp; Batas PIC
              </div>
              <p className="users-rbac-foot-desc">
                Per tahap (T1-T10) diset di konfigurasi SLA (default awal 1 hari
                kerja, rentang 1-365 lewat PUT /api/v1/sla-configs; melewati
                Sabtu, Minggu &amp; holiday_calendars). Batas beban: 6
                berkas/PIC.
              </p>
            </div>
            <button
              type="button"
              className="users-save-btn"
              onClick={handleSaveRbac}
            >
              Simpan RBAC &amp; SLA Awal
            </button>
          </div>
        </section>
      </div>

      {/* Desktop & Tablet Bottom Setup SLA 10 Tahap & Kalender Libur */}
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
                      fontWeight: 700,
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
                <X size={18} />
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

      {/* Tablet RBAC Template Summary Card */}
      <section className="users-tablet-rbac only-tablet-flex">
        <h2 className="users-card-title">
          Template Matriks RBAC Default &amp; Batas Beban PIC
        </h2>

        <div className="tablet-rbac-row">
          <span>
            Disposisi, Asesmen, Risiko DBG &amp; Direksi (Tahap 1 s.d. 8)
          </span>
          <span className="is-teal">Admin / DBG / Asmen / PIC / Direksi</span>
        </div>

        <div className="tablet-rbac-row is-highlighted">
          <span>Lihat Nomor Rekening Penuh (Unmasked)</span>
          <span className="is-teal">Hanya Tim DBG Tahap 10 (Lainnya ****)</span>
        </div>

        <div className="tablet-rbac-row">
          <span>
            Review Berkas (T10), Export FSG &amp; Template Default Pengguna Baru
          </span>
          <span className="is-teal">Tim DBG (T10/FSG) / Asmen / Direksi</span>
        </div>

        <button
          type="button"
          className="users-save-btn users-btn-full"
          onClick={handleSaveRbac}
        >
          Simpan Pengaturan RBAC &amp; Batas PIC (Maks. 6)
        </button>
      </section>

      {/* Mobile Add User CTA */}
      <button
        type="button"
        className="users-add-btn users-btn-full only-mobile-inline-flex"
        onClick={() => setAddModalOpen(true)}
      >
        <Plus size={16} />
        <span>Tambah User &amp; Atur Role (RBAC)</span>
      </button>

      {/* Desktop Footer */}
      <footer className="dash-footer only-desktop-flex">
        <div>
          Portal Penyaluran Data HCD &nbsp;|&nbsp; BSI Maslahat &nbsp;|&nbsp;
          Contoh data tampilan
        </div>
        <Link to="/portal-publik" className="dash-footer-link">
          Buka Lacak Status Pemohon (Publik)
        </Link>
      </footer>

      {/* Add User Modal */}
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
                <X size={18} />
              </button>
            </div>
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
                <span>Email Kantor (@bsimaslahat.or.id)</span>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="junaedi@bsimaslahat.or.id"
                  required
                />
              </label>
              <label className="modal-field">
                <span>Peran (Template RBAC Default)</span>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                >
                  <option value="Admin HCD">Admin HCD (Tahap 1)</option>
                  <option value="Tim DBG">
                    Tim DBG (Risiko &amp; Rekening T10)
                  </option>
                  <option value="Asmen HCD">
                    Asmen HCD (Disposisi &amp; Review)
                  </option>
                  <option value="PIC Asesmen">
                    PIC Asesmen (Maks 6 Berkas)
                  </option>
                  <option value="Direksi">Direksi (Persetujuan T8)</option>
                </select>
              </label>
              <label className="modal-field">
                <span>Status Kehadiran</span>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Cuti">Cuti (Alihkan tugas otomatis)</option>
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
          </div>
        </div>
      ) : null}

      {/* Edit User Status Modal */}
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
                <X size={18} />
              </button>
            </div>
            <p className="modal-desc">
              {editingUser.email} • {editingUser.role}
            </p>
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
                className="modal-btn-primary"
                onClick={() => handleToggleUserStatus(editingUser)}
              >
                {editingUser.tone === "leave"
                  ? "Aktifkan Kembali Akun"
                  : "Tandai Cuti & Alihkan Tugas"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Toast */}
      {toastMsg ? (
        <div className="dash-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </main>
  );
}
