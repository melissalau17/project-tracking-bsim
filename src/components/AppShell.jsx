import React, { useEffect, useState } from "react";
import {
  Link,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  ArrowLeft,
  Search,
  Bell,
  Plus,
  Menu,
  ChevronDown,
  Clock,
  LogOut,
  X,
  User,
} from "lucide-react";
import Sidebar from "./Sidebar";
import MobileBottomNav from "./MobileBottomNav";
import BrandLogo from "./BrandLogo";
import ConfirmDialog from "./ConfirmDialog";
import { useAuth } from "../context/AuthContext";
import { useAccess } from "../context/AccessContext";
import { useHcd } from "../context/HcdContext";
import { fromSubmissionSlug, toSubmissionSlug } from "../lib/hcd";
import { staffUnitLabel } from "../lib/staffAccount";
import "../styles/dashboard.css";

function staffError(err, fallback) {
  const message = String(err?.message || err || "").trim();
  if (!message || /\/api\/|https?:\/\//i.test(message)) return fallback;
  return message;
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const { ready, canOpen } = useAccess();
  const { notifications, markNotificationRead, markAllNotificationsRead } = useHcd();
  const navigate = useNavigate();
  const location = useLocation();

  const unreadCount = notifications.filter((n) => n.unread).length;

  const isDashboardRoute = location.pathname.startsWith("/dashboard");
  const isDetailRoute = location.pathname.startsWith("/pengajuan");
  const isCatatRoute = location.pathname.startsWith("/catat-surat");
  const isFsgRoute = location.pathname.startsWith("/review-fsg");
  const isUsersRoute = location.pathname.startsWith("/users");
  const isAuditRoute = location.pathname.startsWith("/audit-log");
  const isNotifRoute = location.pathname.startsWith("/notifikasi");
  const isLaporanRoute = location.pathname.startsWith("/laporan");
  const isDisposisiRoute = location.pathname.startsWith("/disposisi-dbg");
  const isUnitRoute = location.pathname.startsWith("/unit-cag-crg");
  const isAsesmenRoute = location.pathname.startsWith("/asesmen");
  const isRisikoRoute = location.pathname.startsWith("/review-risiko");
  const isDireksiRoute = location.pathname.startsWith("/direksi-berkas");
  const isProfilRoute = location.pathname.startsWith("/profil");
  const isErrorRoute =
    location.pathname.startsWith("/error-pages") ||
    location.pathname === "/403" ||
    location.pathname === "/404" ||
    location.pathname === "/session-timeout";

  const hasMobileBackHeader =
    isDetailRoute ||
    isCatatRoute ||
    isFsgRoute ||
    isUsersRoute ||
    isAuditRoute ||
    isNotifRoute ||
    isLaporanRoute ||
    isUnitRoute ||
    isAsesmenRoute ||
    isRisikoRoute ||
    isDireksiRoute ||
    isProfilRoute ||
    isErrorRoute;

  const detailSlug = isDetailRoute
    ? location.pathname.replace(/^\/pengajuan\/?/, "")
    : "";
  const mobileBackTitle = isDetailRoute
    ? detailSlug
      ? fromSubmissionSlug(detailSlug)
      : "Detail Pengajuan"
    : isFsgRoute
      ? "Review Berkas (T10)"
      : isUsersRoute
        ? "Pengguna & RBAC"
        : isAuditRoute
          ? "Log Aktivitas"
          : isNotifRoute
            ? "Pusat Notifikasi"
            : isLaporanRoute
              ? "Laporan Pimpinan"
              : isDisposisiRoute
                ? "Disposisi DBG"
                : isUnitRoute
                  ? "Unit CAG / CRG"
                  : isAsesmenRoute
                    ? "Asesmen (T5-T6)"
                    : isRisikoRoute
                      ? "Review Risiko DBG (T7)"
                      : isDireksiRoute
                        ? "Direksi & Berkas (T8-9)"
                        : isProfilRoute
                          ? "Profil & Cuti"
                          : isErrorRoute
                            ? "Halaman Sistem"
                            : "Input Surat Masuk";

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifBusyId, setNotifBusyId] = useState(null);
  const [notifMarkAllBusy, setNotifMarkAllBusy] = useState(false);
  const [notifError, setNotifError] = useState(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmTimeout, setConfirmTimeout] = useState(false);
  const [sessionBusy, setSessionBusy] = useState(false);

  useEffect(() => {
    if (!isDashboardRoute) {
      setGlobalSearch("");
      setMobileSearchOpen(false);
    }
  }, [isDashboardRoute]);

  useEffect(() => {
    if (!notifOpen && !drawerOpen) return undefined;
    function handleKeyDown(event) {
      if (event.key !== "Escape") return;
      if (notifOpen) {
        event.preventDefault();
        setNotifOpen(false);
        return;
      }
      if (drawerOpen) {
        event.preventDefault();
        setDrawerOpen(false);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [notifOpen, drawerOpen]);

  function requestSimulateTimeout() {
    setUserMenuOpen(false);
    setConfirmTimeout(true);
  }

  function requestLogout() {
    setUserMenuOpen(false);
    setDrawerOpen(false);
    setConfirmLogout(true);
  }

  async function handleSimulateTimeout() {
    if (sessionBusy) return;
    setSessionBusy(true);
    try {
      await logout("timeout");
      // The reset-password page carries the "session ended" card; its primary
      // button sends the user back to the login / signed-out screen.
      navigate("/reset-password");
    } finally {
      setSessionBusy(false);
      setConfirmTimeout(false);
    }
  }

  async function handleLogout() {
    if (sessionBusy) return;
    setSessionBusy(true);
    try {
      // Auth enabled: session cleared, ProtectedShell redirects to /login.
      // Auth disabled: provider shows the signed-out screen in place.
      await logout();
    } finally {
      setSessionBusy(false);
      setConfirmLogout(false);
    }
  }

  return (
    <div className="app-shell">
      <Sidebar
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onLogout={requestLogout}
      />

      <div className="shell-main-wrapper">
        {/* Responsive Top Header */}
        <header
          className={`shell-topbar ${hasMobileBackHeader ? "is-mobile-detail-header" : ""}`}
        >
          {hasMobileBackHeader ? (
            <div className="mobile-detail-topbar-left">
              <Link to="/dashboard" className="mobile-detail-back">
                <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>Kembali</span>
              </Link>
              <span className="mobile-detail-id">{mobileBackTitle}</span>
            </div>
          ) : null}

          {/* Mobile & Tablet Left Brand */}
          <div className="topbar-left-mobile-tablet">
            <BrandLogo variant="compact" />
            <span className="topbar-divider-pipe" aria-hidden="true">
              |
            </span>
            <span className="topbar-portal-label">Portal HCD</span>
          </div>

          {isDashboardRoute ? (
          <div className="topbar-search-desktop">
            <Search
              size={16}
              strokeWidth={1.5}
              className="topbar-search-icon"
              aria-hidden="true"
            />
            <input
              type="search"
              className="topbar-search-input"
              placeholder="Cari nomor surat, pemohon, atau PIC..."
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              aria-label="Cari nomor surat, pemohon, atau PIC"
            />
          </div>
          ) : (
            <div className="topbar-search-desktop is-placeholder" aria-hidden="true" />
          )}

          {/* Right Controls */}
          <div className="topbar-actions">
            {isDashboardRoute ? (
            <button
              type="button"
              className="icon-square-btn only-mobile-tablet-btn"
              aria-label="Cari pengajuan"
              onClick={() => setMobileSearchOpen((prev) => !prev)}
            >
              <Search size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>
            ) : null}

            {canOpen("/catat-surat") ? (
              <button
                type="button"
                className="topbar-cta-btn"
                onClick={() => navigate("/catat-surat")}
              >
                <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                <span className="cta-label-desktop">Input Surat</span>
                <span className="cta-label-tablet">Catat</span>
              </button>
            ) : null}

            {/* Notifications */}
            <div className="popover-anchor">
              <button
                type="button"
                className="icon-square-btn"
                aria-label={`Notifikasi staf (${unreadCount} belum dibaca)`}
                aria-expanded={notifOpen}
                aria-haspopup="dialog"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setUserMenuOpen(false);
                  setNotifError(null);
                }}
              >
                <Bell size={16} strokeWidth={1.5} aria-hidden="true" />
                {unreadCount > 0 ? (
                  <span className="notif-badge">{unreadCount}</span>
                ) : null}
              </button>

              {notifOpen ? (
                <div
                  className="topbar-popover notif-popover"
                  role="dialog"
                  aria-label="Notifikasi"
                >
                  <div className="popover-header">
                    <span>Notifikasi ({unreadCount})</span>
                    <button
                      type="button"
                      className="popover-close"
                      onClick={() => setNotifOpen(false)}
                      aria-label="Tutup notifikasi"
                    >
                      <X size={16} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </div>
                  {unreadCount > 0 ? (
                    <button
                      type="button"
                      className="popover-menu-btn notif-mark-all"
                      disabled={notifMarkAllBusy}
                      onClick={async () => {
                        if (notifMarkAllBusy) return;
                        setNotifMarkAllBusy(true);
                        setNotifError(null);
                        try {
                          await markAllNotificationsRead();
                        } catch (err) {
                          setNotifError(
                            `${staffError(err, "Gagal menandai semua dibaca.")} Daftar notifikasi tidak berubah. Coba lagi.`,
                          );
                        } finally {
                          setNotifMarkAllBusy(false);
                        }
                      }}
                    >
                      {notifMarkAllBusy ? "Menandai…" : "Tandai semua dibaca"}
                    </button>
                  ) : null}
                  {notifError ? (
                    <p className="notif-error" role="alert">
                      {notifError}
                    </p>
                  ) : null}
                  {notifications.length === 0 ? (
                    <div className="notif-empty" role="status">
                      <p>Belum ada notifikasi.</p>
                      <p>Pemberitahuan tahap, SLA, dan disposisi akan muncul di sini.</p>
                    </div>
                  ) : (
                    <ul className="notif-list">
                      {notifications.slice(0, 8).map((item) => (
                        <li
                          key={item.id}
                          className={`notif-item ${item.unread ? "is-unread" : "is-read"}`}
                        >
                          <span className={`notif-dot is-${item.tone}`} aria-hidden="true" />
                          <button
                            type="button"
                            className="notif-item-main"
                            onClick={() => {
                              setNotifOpen(false);
                              if (item.unread) {
                                markNotificationRead(item.id).catch((err) => {
                                  setNotifError(
                                    `${staffError(err, "Gagal menandai dibaca.")} Status notifikasi tidak berubah. Coba lagi.`,
                                  );
                                });
                              }
                              navigate(
                                item.submissionId
                                  ? `/pengajuan/${toSubmissionSlug(item.submissionId)}`
                                  : "/notifikasi",
                              );
                            }}
                          >
                            <div className="notif-title">{item.title}</div>
                            <div className="notif-meta">{item.detail}</div>
                            <div className="notif-meta">
                              {item.unread ? "Belum dibaca" : "Sudah dibaca"} · {item.time}
                            </div>
                          </button>
                          {item.unread ? (
                            <button
                              type="button"
                              className="notif-read-btn"
                              disabled={notifBusyId === item.id}
                              onClick={async (event) => {
                                event.stopPropagation();
                                setNotifBusyId(item.id);
                                setNotifError(null);
                                try {
                                  await markNotificationRead(item.id);
                                } catch (err) {
                                  setNotifError(
                                    `${staffError(err, "Gagal menandai dibaca.")} Status notifikasi tidak berubah. Coba lagi.`,
                                  );
                                } finally {
                                  setNotifBusyId(null);
                                }
                              }}
                            >
                              {notifBusyId === item.id ? "…" : "Tandai dibaca"}
                            </button>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                  <button
                    type="button"
                    className="popover-menu-btn is-accent"
                    onClick={() => {
                      setNotifOpen(false);
                      navigate("/notifikasi");
                    }}
                  >
                    Buka Pusat Notifikasi
                  </button>
                </div>
              ) : null}
            </div>

            {/* User Profile Pill */}
            <div
              className="popover-anchor"
              onKeyDown={(event) => {
                if (event.key === "Escape" && userMenuOpen) {
                  event.preventDefault();
                  event.stopPropagation();

                  setUserMenuOpen(false);

                  event.currentTarget.querySelector(".user-pill-btn")?.focus();
                }
              }}
            >
              <button
                type="button"
                className="user-pill-btn"
                onClick={() => {
                  setUserMenuOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
              >
                <span className="user-avatar-circle">
                  {user?.initials || "SH"}
                </span>

                <span className="user-pill-name">
                  {user?.shortName || "Staf HCD"}
                </span>

                <ChevronDown
                  size={16}
                  strokeWidth={1.5}
                  className="user-pill-chevron"
                  aria-hidden="true"
                />

                <span className="sr-only">Menu akun pengguna</span>
              </button>
              {userMenuOpen ? (
                <div className="topbar-popover user-popover" role="menu">
                  <div className="user-popover-head">
                    <div className="user-popover-name">
                      {user?.name || "Staf HCD"}
                    </div>
                    <div className="user-popover-email">
                      {user?.email || "—"}
                    </div>
                    <div className="user-popover-unit">
                      {staffUnitLabel(user?.unit, user?.roleCodes)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="popover-menu-btn"
                    onClick={() => {
                      setUserMenuOpen(false);
                      navigate("/profil");
                    }}
                  >
                    <User size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>Profil Staff &amp; Alih Tugas</span>
                  </button>
                  <button
                    type="button"
                    className="popover-menu-btn"
                    onClick={() => {
                      setUserMenuOpen(false);
                      navigate("/notifikasi");
                    }}
                  >
                    <Bell size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>Pusat Notifikasi ({unreadCount})</span>
                  </button>
                  <button
                    type="button"
                    className="popover-menu-btn"
                    onClick={requestSimulateTimeout}
                  >
                    <Clock size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>Simulasi Session Timeout / Reset</span>
                  </button>
                  <button
                    type="button"
                    className="popover-menu-btn is-danger"
                    onClick={requestLogout}
                  >
                    <LogOut size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>Logout</span>
                  </button>
                </div>
              ) : null}
            </div>

            {/* Hamburger / Tutup toggle */}
            <button
              type="button"
              className={`only-mobile-tablet-btn ${
                drawerOpen ? "topbar-tutup-btn" : "icon-square-btn"
              }`}
              aria-label={
                drawerOpen ? "Tutup menu navigasi" : "Buka menu navigasi"
              }
              onClick={() => setDrawerOpen((prev) => !prev)}
            >
              {drawerOpen ? (
                <span className="topbar-tutup-text">Tutup</span>
              ) : (
                <Menu size={16} strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        {/* Expandable Mobile/Tablet Search Bar */}
        {isDashboardRoute && mobileSearchOpen ? (
          <div className="mobile-search-bar">
            <Search size={16} strokeWidth={1.5} className="topbar-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="mobile-search-input"
              placeholder="Cari nomor surat, pemohon, atau PIC..."
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              autoFocus
            />
            {globalSearch ? (
              <button
                type="button"
                className="mobile-search-clear"
                onClick={() => setGlobalSearch("")}
              >
                Hapus
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="shell-content">
          {!ready ? (
            <div className="app-boot-screen" role="status" aria-live="polite">
              <div className="app-boot-spinner" aria-hidden="true" />
              <p>Memuat izin peran</p>
            </div>
          ) : !canOpen(location.pathname) ? (
            <Navigate to="/403" replace />
          ) : (
            <Outlet context={{ globalSearch, setGlobalSearch }} />
          )}
        </div>
        <footer className="shell-footer">
          Portal Penyaluran HCD | BSI Maslahat
        </footer>
      </div>

      <MobileBottomNav onOpenDrawer={() => setDrawerOpen(true)} />

      <ConfirmDialog
        open={confirmLogout}
        title="Keluar dari portal?"
        impact={`Sesi ${user?.name || "staf"} akan diakhiri. Anda perlu masuk ulang untuk membuka portal.`}
        confirmLabel="Logout"
        tone="destructive"
        busy={sessionBusy}
        onCancel={() => {
          if (!sessionBusy) setConfirmLogout(false);
        }}
        onConfirm={handleLogout}
      />

      <ConfirmDialog
        open={confirmTimeout}
        title="Akhiri sesi sekarang?"
        impact="Sesi kerja akan diakhiri karena simulasi timeout. Anda perlu masuk ulang untuk membuka portal."
        confirmLabel="Akhiri sesi"
        tone="destructive"
        busy={sessionBusy}
        onCancel={() => {
          if (!sessionBusy) setConfirmTimeout(false);
        }}
        onConfirm={handleSimulateTimeout}
      />
    </div>
  );
}
