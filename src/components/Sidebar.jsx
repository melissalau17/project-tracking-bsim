import React from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  Home,
  Plus,
  Edit3,
  Building2,
  ListChecks,
  ShieldCheck,
  FileText,
  Send,
  BarChart3,
  Users,
  Clock,
  Bell,
  Mail,
  LogOut,
  X,
} from "lucide-react";
import BrandLogo from "./BrandLogo";
import { useAuth } from "../context/AuthContext";
import { useAccess } from "../context/AccessContext";
import { useHcd } from "../context/HcdContext";
import { roleLabelOf } from "../lib/hcd";

const DESKTOP_SECTIONS = [
  {
    heading: "OPERASIONAL",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: Home },
      { to: "/catat-surat", label: "Input Surat Masuk", icon: Plus },
      { to: "/disposisi-dbg", label: "Disposisi DBG", icon: Edit3 },
      { to: "/unit-cag-crg", label: "Unit CAG / CRG", icon: Building2 },
      { to: "/asesmen", label: "Asesmen & Review", icon: ListChecks },
      { to: "/review-risiko", label: "Review Risiko DBG", icon: ShieldCheck },
      { to: "/direksi-berkas", label: "Direksi & Berkas", icon: FileText },
      { to: "/review-fsg", label: "Review Berkas (T10)", icon: Send },
    ],
  },
  {
    heading: "LAPORAN & ADMIN",
    items: [
      { to: "/laporan", label: "Laporan", icon: BarChart3 },
      { to: "/users", label: "Manajemen User", icon: Users },
      { to: "/audit-log", label: "Audit Log", icon: Clock },
      { to: "/sla-email", label: "SLA & Template Email", icon: Clock },
      { to: "/pengiriman-notifikasi", label: "Log Pengiriman", icon: Mail },
    ],
  },
];

export default function Sidebar({ isOpen, onClose }) {
  const { user, logout } = useAuth();
  const { ready, canOpen } = useAccess();
  const { notifications } = useHcd();
  const location = useLocation();
  const isDetailRoute = location.pathname.startsWith("/pengajuan");
  const unreadNotifCount = notifications.filter((n) => n.unread).length;
  const visibleSections = DESKTOP_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => ready && canOpen(item.to)),
  })).filter((section) => section.items.length > 0);

  function handleLogout() {
    onClose?.();
    // When auth is enabled `logout()` clears the session and ProtectedShell
    // redirects to /login. When auth is disabled the provider flips into its
    // signed-out state, so we stay on /dashboard and render the signed-out screen.
    logout();
  }

  return (
    <>
      <div
        className={`sidebar-backdrop ${isOpen ? "is-visible" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={`app-sidebar ${isOpen ? "is-open" : ""}`}
        aria-label="Navigasi Portal Penyaluran HCD"
      >
        {/* ======================== DESKTOP SIDEBAR ======================== */}
        <div className="sidebar-desktop-shell">
          <div className="sidebar-header">
            <NavLink
              to="/dashboard"
              className="sidebar-brand-link"
              onClick={onClose}
            >
              <BrandLogo variant="sidebar" sublabel="PORTAL PENYALURAN HCD" />
            </NavLink>
          </div>

          <nav className="sidebar-nav">
            {visibleSections.map((section) => (
              <div key={section.heading} className="sidebar-section">
                <div className="sidebar-section-title">{section.heading}</div>
                <ul className="sidebar-menu">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.to}>
                        <NavLink
                          to={item.to}
                          onClick={onClose}
                          className={({ isActive }) =>
                            `sidebar-link ${
                              isActive ||
                              (item.to === "/dashboard" && isDetailRoute)
                                ? "is-active"
                                : ""
                            }`
                          }
                        >
                          <Icon size={16} className="sidebar-link-icon" />
                          <span className="sidebar-link-text">
                            {item.label}
                          </span>
                        </NavLink>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>

          <div className="sidebar-footer">
            <NavLink
              to="/profil"
              onClick={onClose}
              className="sidebar-user-card"
              style={{ textDecoration: "none", color: "inherit" }}
            >
              <div className="sidebar-user-avatar" aria-hidden="true">
                {user?.initials || "SH"}
              </div>
              <div className="sidebar-user-info">
                <div className="sidebar-user-name">
                  {user?.name || "Staf HCD"}
                </div>
                <div className="sidebar-user-role">
                  {user?.role || roleLabelOf(user)}
                </div>
              </div>
            </NavLink>

            <button
              type="button"
              className="sidebar-logout-btn"
              onClick={handleLogout}
            >
              <LogOut size={15} />
              <span>Logout</span>
            </button>
          </div>
        </div>

        {/* =================== TABLET & MOBILE DRAWER ==================== */}
        <div className="drawer-mobile-shell">
          <div className="drawer-card-frame">
            <div className="drawer-top-row">
              <span className="drawer-title">Menu Portal HCD</span>
              <button
                type="button"
                className="drawer-close-pill"
                onClick={onClose}
                aria-label="Tutup menu navigasi"
              >
                <span>Tutup</span>
                <X size={14} />
              </button>
            </div>

            <NavLink
              to="/profil"
              onClick={onClose}
              className="drawer-profile-card"
              style={{ textDecoration: "none", color: "inherit" }}
            >
              <div className="sidebar-user-avatar" aria-hidden="true">
                {user?.initials || "SH"}
              </div>
              <div className="drawer-profile-text">
                {user?.name || "Staf HCD"} (Profil &amp; Cuti)
              </div>
            </NavLink>

            {visibleSections.map((section) => (
              <React.Fragment key={section.heading}>
                <div className="drawer-section-label">{section.heading}</div>
                <div className="drawer-links-list">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={onClose}
                        className={({ isActive }) =>
                          `drawer-item-btn ${
                            isActive ||
                            (item.to === "/dashboard" && isDetailRoute)
                              ? "is-active"
                              : ""
                          }`
                        }
                      >
                        <Icon size={15} />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </React.Fragment>
            ))}

            <div className="drawer-links-list" style={{ marginTop: "4px" }}>
              <NavLink
                to="/notifikasi"
                onClick={onClose}
                className={({ isActive }) =>
                  `drawer-item-btn ${isActive ? "is-active" : ""}`
                }
              >
                <Bell size={15} />
                <span>Pusat Notifikasi ({unreadNotifCount})</span>
              </NavLink>

              {canOpen("/sla-email") ? (
                <NavLink
                  to="/sla-email"
                  onClick={onClose}
                  className={({ isActive }) =>
                    `drawer-item-btn ${isActive ? "is-active" : ""}`
                  }
                >
                  <Clock size={15} />
                  <span>SLA &amp; Template Email</span>
                </NavLink>
              ) : null}

              {canOpen("/pengiriman-notifikasi") ? (
                <NavLink
                  to="/pengiriman-notifikasi"
                  onClick={onClose}
                  className={({ isActive }) =>
                    `drawer-item-btn ${isActive ? "is-active" : ""}`
                  }
                >
                  <Mail size={15} />
                  <span>Log Pengiriman</span>
                </NavLink>
              ) : null}

              <button
                type="button"
                className="drawer-logout-card"
                onClick={handleLogout}
              >
                <LogOut size={15} />
                <span>Logout (Halaman Login)</span>
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
