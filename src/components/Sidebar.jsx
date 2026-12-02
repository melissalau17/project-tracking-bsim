import React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  ListChecks,
  Plus,
  CheckCircle2,
  ShieldCheck,
  Upload,
  BarChart3,
  Users,
  Clock,
  AlertTriangle,
  ShieldAlert,
  ArrowRight,
  Bell,
  LogOut,
  X
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';

const DESKTOP_SECTIONS = [
  {
    heading: 'OPERASIONAL HCD',
    items: [
      { to: '/dashboard', label: 'Dashboard Tracking', icon: Home },
      { to: '/tugas', label: 'Tugas & Disposisi', icon: ListChecks },
      { to: '/catat-surat', label: 'Catat Surat Masuk', icon: Plus },
      { to: '/asesmen', label: 'Asesmen Unit (T5-6)', icon: CheckCircle2, accent: 'teal' },
      { to: '/risiko-direksi', label: 'Risiko & Direksi (T7-8)', icon: ShieldCheck, accent: 'teal' },
      { to: '/review-fsg', label: 'Review Berkas & FSG', icon: Upload }
    ]
  },
  {
    heading: 'LAPORAN & TATA KELOLA',
    items: [
      { to: '/laporan', label: 'Laporan Eksekutif', icon: BarChart3 },
      { to: '/users', label: 'User & RBAC', icon: Users },
      { to: '/audit-log', label: 'Audit Log', icon: Clock }
    ]
  },
  {
    heading: 'PENGATURAN & PUBLIK',
    items: [
      { to: '/sla-email', label: 'SLA & Email', icon: AlertTriangle, accent: 'amber' },
      { to: '/wbs-template', label: 'WBS & Template Email', icon: ShieldAlert, accent: 'red' }
    ]
  }
];

export default function Sidebar({ isOpen, onClose }) {
  const { user, logout } = useAuth();
  const { submissions } = useHcd();
  const navigate = useNavigate();
  const location = useLocation();
  const isDetailRoute = location.pathname.startsWith('/pengajuan');
  const activeTaskCount = submissions.filter(
    (s) => !s.rejected && !s.completed && !s.excludeFromTaskQueue
  ).length;

  function handleLogout() {
    logout();
    onClose?.();
    navigate('/login');
  }

  return (
    <>
      {/* Backdrop for Tablet & Mobile Drawer */}
      <div
        className={`sidebar-backdrop ${isOpen ? 'is-visible' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={`app-sidebar ${isOpen ? 'is-open' : ''}`}
        aria-label="Navigasi Portal Penyaluran HCD"
      >
        {/* ======================== DESKTOP SIDEBAR ======================== */}
        <div className="sidebar-desktop-shell">
          <div className="sidebar-header">
            <NavLink to="/dashboard" className="sidebar-brand-link" onClick={onClose}>
              <BrandLogo variant="sidebar" sublabel="PORTAL PENYALURAN HCD" />
            </NavLink>
          </div>

          <nav className="sidebar-nav">
            {DESKTOP_SECTIONS.map((section) => (
              <div key={section.heading} className="sidebar-section">
                <div className="sidebar-section-title">{section.heading}</div>
                <ul className="sidebar-menu">
                  {DESKTOP_SECTIONS &&
                    section.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <li key={item.to}>
                          <NavLink
                            to={item.to}
                            onClick={onClose}
                            className={({ isActive }) =>
                              `sidebar-link ${
                                isActive || (item.to === '/dashboard' && isDetailRoute)
                                  ? 'is-active'
                                  : ''
                              }`
                            }
                          >
                            <Icon
                              size={16}
                              className={`sidebar-link-icon ${
                                item.accent ? `is-${item.accent}` : ''
                              }`}
                            />
                            <span className="sidebar-link-text">{item.label}</span>
                            {item.to === '/tugas' ? (
                              <span className="sidebar-link-badge">{activeTaskCount}</span>
                            ) : null}
                          </NavLink>
                        </li>
                      );
                    })}
                </ul>
              </div>
            ))}

            <NavLink to="/portal-publik" onClick={onClose} className="sidebar-public-link">
              <span>Portal Publik (Pemohon)</span>
              <ArrowRight size={14} />
            </NavLink>
          </nav>

          <div className="sidebar-footer">
            <div className="sidebar-user-card">
              <div className="sidebar-user-avatar" aria-hidden="true">
                {user.initials}
              </div>
              <div className="sidebar-user-info">
                <div className="sidebar-user-name">{user.name}</div>
                <div className="sidebar-user-role">{user.role}</div>
              </div>
            </div>

            <button type="button" className="sidebar-logout-btn" onClick={handleLogout}>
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

            <div className="drawer-profile-card">
              <div className="sidebar-user-avatar" aria-hidden="true">
                {user.initials}
              </div>
              <div className="drawer-profile-text">
                {user.name} (Asmen HCD)
              </div>
            </div>

            <div className="drawer-section-label">OPERASIONAL HCD</div>
            <div className="drawer-links-list">
              <NavLink
                to="/dashboard"
                onClick={onClose}
                className={({ isActive }) =>
                  `drawer-item-btn ${isActive || isDetailRoute ? 'is-active' : ''}`
                }
              >
                <Home size={15} />
                <span>Dashboard &amp; Grafik Penyaluran</span>
              </NavLink>

              <NavLink
                to="/tugas"
                onClick={onClose}
                className={({ isActive }) => `drawer-item-btn ${isActive ? 'is-active' : ''}`}
              >
                <ListChecks size={15} />
                <span>Tugas, Disposisi &amp; Arsip Ditolak ({activeTaskCount})</span>
              </NavLink>

              <NavLink
                to="/catat-surat"
                onClick={onClose}
                className={({ isActive }) => `drawer-item-btn ${isActive ? 'is-active' : ''}`}
              >
                <Plus size={15} />
                <span>Catat Surat Masuk Baru</span>
              </NavLink>

              <NavLink
                to="/asesmen"
                onClick={onClose}
                className={({ isActive }) => `drawer-item-btn ${isActive ? 'is-active' : ''}`}
              >
                <CheckCircle2 size={15} className="is-teal" />
                <span>Form Asesmen &amp; Risiko (5-7)</span>
              </NavLink>

              <NavLink
                to="/risiko-direksi"
                onClick={onClose}
                className={({ isActive }) => `drawer-item-btn ${isActive ? 'is-active' : ''}`}
              >
                <ShieldCheck size={15} className="is-teal" />
                <span>Risiko &amp; Direksi (T7-8)</span>
              </NavLink>

              <NavLink
                to="/review-fsg"
                onClick={onClose}
                className={({ isActive }) => `drawer-item-btn ${isActive ? 'is-active' : ''}`}
              >
                <Upload size={15} />
                <span>Review Berkas &amp; Export FSG</span>
              </NavLink>

              <NavLink
                to="/sla-email"
                onClick={onClose}
                className={({ isActive }) => `drawer-item-btn ${isActive ? 'is-active' : ''}`}
              >
                <AlertTriangle size={15} className="is-amber" />
                <span>Pengaturan SLA &amp; Email</span>
              </NavLink>

              <NavLink
                to="/portal-publik"
                onClick={onClose}
                className="drawer-item-btn is-public-outline"
              >
                <ArrowRight size={15} className="is-teal" />
                <span>Halaman Cek Status (Untuk Pemohon)</span>
              </NavLink>
            </div>

            <div className="drawer-section-label">LAPORAN, TATA KELOLA &amp; PENGATURAN</div>
            <div className="drawer-links-list">
              <NavLink
                to="/laporan"
                onClick={onClose}
                className={({ isActive }) => `drawer-item-btn ${isActive ? 'is-active' : ''}`}
              >
                <BarChart3 size={15} />
                <span>Laporan Penyaluran Pimpinan</span>
              </NavLink>

              <NavLink
                to="/users"
                onClick={onClose}
                className={({ isActive }) => `drawer-item-btn ${isActive ? 'is-active' : ''}`}
              >
                <Users size={15} />
                <span>User Management &amp; RBAC</span>
              </NavLink>

              <NavLink
                to="/wbs-template"
                onClick={onClose}
                className={({ isActive }) => `drawer-item-btn ${isActive ? 'is-active' : ''}`}
              >
                <ShieldAlert size={15} className="is-red" />
                <span>Pengaduan WBS &amp; Template Email</span>
              </NavLink>

              <NavLink
                to="/audit-log"
                onClick={onClose}
                className={({ isActive }) => `drawer-item-btn ${isActive ? 'is-active' : ''}`}
              >
                <Clock size={15} />
                <span>Audit Log Aktivitas Sistem</span>
              </NavLink>

              <NavLink
                to="/ui-states"
                onClick={onClose}
                className={({ isActive }) => `drawer-item-btn ${isActive ? 'is-active' : ''}`}
              >
                <Bell size={15} />
                <span>Notifikasi (3), Profil &amp; UI States</span>
              </NavLink>

              <button type="button" className="drawer-logout-card" onClick={handleLogout}>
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
