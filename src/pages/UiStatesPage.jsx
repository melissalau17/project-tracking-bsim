import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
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
  LogOut,
  X
} from 'lucide-react';
import {
  EditDbgSuratModal,
  EmptyStateCard,
  ErrorStateCard,
  LoadingStateCard
} from '../components/UiStateCards';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import '../styles/ops-pages.css';

const DRAWER_PREVIEW_SECTIONS = [
  {
    heading: 'OPERASIONAL',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: Home },
      { to: '/catat-surat', label: 'Input Surat Masuk', icon: Plus },
      { to: '/disposisi-dbg', label: 'Disposisi DBG', icon: Edit3 },
      { to: '/unit-cag-crg', label: 'Unit CAG / CRG', icon: Building2 },
      { to: '/asesmen', label: 'Asesmen & Review', icon: ListChecks },
      { to: '/review-risiko', label: 'Review Risiko DBG', icon: ShieldCheck },
      { to: '/direksi-berkas', label: 'Direksi & Berkas', icon: FileText },
      { to: '/review-fsg', label: 'Review Berkas (T10)', icon: Send }
    ]
  },
  {
    heading: 'LAPORAN & ADMIN',
    items: [
      { to: '/laporan', label: 'Laporan', icon: BarChart3 },
      { to: '/users', label: 'Manajemen User', icon: Users },
      { to: '/audit-log', label: 'Audit Log', icon: Clock },
      { to: '/notifikasi', label: 'Pusat Notifikasi', icon: Bell }
    ]
  }
];

export default function UiStatesPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { editSubmissionByDbg } = useHcd();
  const [toastMsg, setToastMsg] = useState(null);

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3000);
  }

  return (
    <main className="ui-showcase-page">
      <header>
        <h1 className="ui-showcase-title">
          <span className="ui-showcase-desktop-only">UI States &amp; Modal Aksi</span>
          <span className="ui-showcase-tablet-only">Menu Navigasi &amp; UI States</span>
        </h1>
      </header>

      {/* Desktop 2x2 Grid */}
      <div className="ui-showcase-grid ui-showcase-desktop-only">
        <EmptyStateCard
          onReset={() => {
            showToast('Filter direset. Mengarahkan ke Dashboard...');
            setTimeout(() => navigate('/dashboard'), 500);
          }}
        />

        <LoadingStateCard progress={34} />

        <ErrorStateCard
          onRetry={() => showToast('Silakan pilih berkas PDF atau JPG maksimal 15 MB.')}
        />

        <EditDbgSuratModal
          inline
          onClose={() => navigate('/dashboard')}
          onSave={(updates) => {
            editSubmissionByDbg('HCD/2026/0418', updates, user.name);
            showToast('Koreksi surat 024/SK-YYS/XI/26 disimpan & dicatat di Audit Log.');
          }}
        />
      </div>

      {/* Tablet & Mobile Embedded Drawer + UI States Showcase */}
      <div className="ui-showcase-tablet-only ui-showcase-tablet-stack">
        <div className="ui-showcase-tablet-layout">
          <div className="drawer-card-frame" style={{ backgroundColor: '#ffffff' }}>
            <div className="drawer-top-row">
              <span className="drawer-title">Menu Portal HCD</span>
              <button
                type="button"
                className="drawer-close-pill"
                onClick={() => navigate('/dashboard')}
              >
                <span>Tutup</span>
                <X size={14} />
              </button>
            </div>

            <NavLink
              to="/profil"
              className="drawer-profile-card"
              style={{ textDecoration: 'none', color: 'inherit' }}
            >
              <div className="sidebar-user-avatar" aria-hidden="true">
                {user.initials}
              </div>
              <div className="drawer-profile-text">{user.name} (Asmen HCD)</div>
            </NavLink>

            {DRAWER_PREVIEW_SECTIONS.map((sec) => (
              <React.Fragment key={sec.heading}>
                <div className="drawer-section-label">{sec.heading}</div>
                <div className="drawer-links-list">
                  {sec.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        className={({ isActive }) => `drawer-item-btn ${isActive ? 'is-active' : ''}`}
                      >
                        <Icon size={15} />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </React.Fragment>
            ))}

            <button
              type="button"
              className="drawer-logout-card"
              onClick={() => {
                logout();
                navigate('/login');
              }}
            >
              <LogOut size={15} />
              <span>Logout</span>
            </button>
          </div>

          <div className="ui-showcase-right-col">
            <EmptyStateCard
              onReset={() => {
                showToast('Filter direset. Mengarahkan ke Dashboard...');
                setTimeout(() => navigate('/dashboard'), 500);
              }}
            />

            <EditDbgSuratModal
              inline
              onClose={() => navigate('/dashboard')}
              onSave={(updates) => {
                editSubmissionByDbg('HCD/2026/0418', updates, user.name);
                showToast('Koreksi surat 024/SK-YYS/XI/26 disimpan & dicatat di Audit Log.');
              }}
            />
          </div>
        </div>

        <div className="ui-showcase-bottom-pair">
          <LoadingStateCard progress={34} />
          <ErrorStateCard
            onRetry={() => showToast('Silakan pilih berkas PDF atau JPG maksimal 15 MB.')}
          />
        </div>
      </div>

      {toastMsg ? (
        <div className="dash-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </main>
  );
}
