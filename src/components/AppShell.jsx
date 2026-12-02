import React, { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, Bell, Plus, Menu, ChevronDown, Clock, LogOut, X } from 'lucide-react';
import Sidebar from './Sidebar';
import MobileBottomNav from './MobileBottomNav';
import BrandLogo from './BrandLogo';
import { useAuth } from '../context/AuthContext';
import { fromSubmissionSlug } from '../data/mockHcdData';
import '../styles/dashboard.css';

const NOTIFICATIONS = [
  {
    id: 1,
    title: 'HCD/2026/0397 melewati batas SLA',
    meta: 'Tahap 10 (Tim DBG) • Hari ke-6',
    tone: 'red'
  },
  {
    id: 2,
    title: 'HCD/2026/0402 mendekati batas akhir FSG',
    meta: 'Tahap 10 (Tim DBG) • Hari ke-7',
    tone: 'red'
  },
  {
    id: 3,
    title: 'HCD/2026/0411 menunggu Review Risiko',
    meta: 'Tahap 7 (Amil G) • Hari ke-2',
    tone: 'amber'
  }
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const isDetailRoute = location.pathname.startsWith('/pengajuan');
  const isCatatRoute = location.pathname.startsWith('/catat-surat');
  const isFsgRoute = location.pathname.startsWith('/review-fsg');
  const isSlaRoute = location.pathname.startsWith('/sla-email');
  const isUiStatesRoute = location.pathname.startsWith('/ui-states');
  const isUsersRoute = location.pathname.startsWith('/users');
  const isAuditRoute = location.pathname.startsWith('/audit-log');
  const isAsesmenRoute = location.pathname.startsWith('/asesmen');
  const isLaporanRoute = location.pathname.startsWith('/laporan');
  const isWbsRoute = location.pathname.startsWith('/wbs-template');
  const isRisikoRoute = location.pathname.startsWith('/risiko-direksi');
  const isErrorRoute =
    location.pathname.startsWith('/error-pages') ||
    location.pathname.startsWith('/403') ||
    location.pathname.startsWith('/404') ||
    location.pathname.startsWith('/session-timeout');
  const hasMobileBackHeader =
    isDetailRoute ||
    isCatatRoute ||
    isFsgRoute ||
    isSlaRoute ||
    isUiStatesRoute ||
    isUsersRoute ||
    isAuditRoute ||
    isAsesmenRoute ||
    isLaporanRoute ||
    isWbsRoute ||
    isErrorRoute ||
    isRisikoRoute;
  const detailSlug = isDetailRoute ? location.pathname.replace(/^\/pengajuan\/?/, '') : '';
  const mobileBackTitle = isDetailRoute
    ? detailSlug
      ? fromSubmissionSlug(detailSlug)
      : 'HCD/2026/0397'
    : isFsgRoute
    ? 'Review & Export FSG'
    : isSlaRoute
    ? 'SLA & Email Resmi'
    : isUiStatesRoute
    ? 'Notif & Profil'
    : isUsersRoute
    ? 'Pengguna & RBAC'
    : isAuditRoute
    ? 'Log Aktivitas'
    : isAsesmenRoute
    ? 'Asesmen & Review Unit'
    : isLaporanRoute
    ? 'Laporan Pimpinan'
    : isWbsRoute
    ? 'WBS & Template'
    : isRisikoRoute
    ? 'Risiko & Direksi (T7-8)'
    : isErrorRoute
    ? 'Halaman Sistem'
    : 'Catat Surat Masuk';

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  function handleSimulateTimeout() {
    setUserMenuOpen(false);
    navigate('/session-timeout');
  }

  function handleLogout() {
    setUserMenuOpen(false);
    logout();
    navigate('/login');
  }

  return (
    <div className="app-shell">
      <Sidebar isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <div className="shell-main-wrapper">
        {/* Responsive Top Header */}
        <header className={`shell-topbar ${hasMobileBackHeader ? 'is-mobile-detail-header' : ''}`}>
          {/* Mobile Subpage Header (<768px) */}
          {hasMobileBackHeader ? (
            <div className="mobile-detail-topbar-left">
              <Link to="/dashboard" className="mobile-detail-back">
                <ArrowLeft size={15} />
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

          {/* Desktop Search Bar */}
          <div className="topbar-search-desktop">
            <Search size={16} className="topbar-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="topbar-search-input"
              placeholder="Cari nomor surat, pemohon, atau PIC..."
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              aria-label="Cari nomor surat, pemohon, atau PIC"
            />
          </div>

          {/* Right Controls */}
          <div className="topbar-actions">
            {/* Mobile / Tablet Search Button */}
            <button
              type="button"
              className="icon-square-btn only-mobile-tablet-btn"
              aria-label="Cari pengajuan"
              onClick={() => setMobileSearchOpen((prev) => !prev)}
            >
              <Search size={17} />
            </button>

            {/* Notifications */}
            <div className="popover-anchor">
              <button
                type="button"
                className="icon-square-btn"
                aria-label="Notifikasi SLA (3 baru)"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setUserMenuOpen(false);
                  navigate('/ui-states');
                }}
              >
                <Bell size={17} />
                <span className="notif-badge">3</span>
              </button>

              {notifOpen ? (
                <div className="topbar-popover notif-popover" role="dialog" aria-label="Notifikasi">
                  <div className="popover-header">
                    <span>Notifikasi SLA</span>
                    <button
                      type="button"
                      className="popover-close"
                      onClick={() => setNotifOpen(false)}
                      aria-label="Tutup notifikasi"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <ul className="notif-list">
                    {NOTIFICATIONS.map((item) => (
                      <li key={item.id} className="notif-item">
                        <span className={`notif-dot is-${item.tone}`} />
                        <div>
                          <div className="notif-title">{item.title}</div>
                          <div className="notif-meta">{item.meta}</div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            {/* Primary CTA: Catat Surat Masuk */}
            <button
              type="button"
              className="topbar-cta-btn"
              onClick={() => navigate('/catat-surat')}
            >
              <Plus size={16} />
              <span className="cta-label-desktop">Catat Surat Masuk</span>
              <span className="cta-label-tablet">Catat</span>
            </button>

            {/* User Profile Pill / Avatar */}
            <div className="popover-anchor">
              <button
                type="button"
                className="user-pill-btn"
                onClick={() => {
                  setNotifOpen(false);
                  setUserMenuOpen(false);
                  navigate('/ui-states');
                }}
                aria-label="Menu akun pengguna"
              >
                <span className="user-avatar-circle">{user.initials}</span>
                <span className="user-pill-name">{user.shortName}</span>
                <ChevronDown size={14} className="user-pill-chevron" />
              </button>

              {userMenuOpen ? (
                <div className="topbar-popover user-popover" role="menu">
                  <div className="user-popover-head">
                    <div className="user-popover-name">{user.name}</div>
                    <div className="user-popover-email">{user.email}</div>
                  </div>
                  <button
                    type="button"
                    className="popover-menu-btn"
                    onClick={handleSimulateTimeout}
                  >
                    <Clock size={14} />
                    <span>Simulasi Session Timeout / Reset</span>
                  </button>
                  <button
                    type="button"
                    className="popover-menu-btn is-danger"
                    onClick={handleLogout}
                  >
                    <LogOut size={14} />
                    <span>Logout</span>
                  </button>
                </div>
              ) : null}
            </div>

            {/* Hamburger / Tutup toggle for Tablet & Mobile Sidebar Drawer */}
            <button
              type="button"
              className={`only-mobile-tablet-btn ${
                drawerOpen ? 'topbar-tutup-btn' : 'icon-square-btn'
              }`}
              aria-label={drawerOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              onClick={() => setDrawerOpen((prev) => !prev)}
            >
              {drawerOpen ? <span className="topbar-tutup-text">Tutup</span> : <Menu size={18} />}
            </button>
          </div>
        </header>

        {/* Expandable Mobile/Tablet Search Bar */}
        {mobileSearchOpen ? (
          <div className="mobile-search-bar">
            <Search size={15} className="topbar-search-icon" />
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
                onClick={() => setGlobalSearch('')}
              >
                Hapus
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Active Page Content */}
        <div className="shell-content">
          <Outlet context={{ globalSearch, setGlobalSearch }} />
        </div>
      </div>

      {/* Sticky Mobile Bottom Navbar */}
      <MobileBottomNav onOpenDrawer={() => setDrawerOpen(true)} />
    </div>
  );
}
