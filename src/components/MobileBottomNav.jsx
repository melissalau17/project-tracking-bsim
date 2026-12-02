import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Home, ListChecks, Plus, Menu } from 'lucide-react';
import { useHcd } from '../context/HcdContext';

export default function MobileBottomNav({ onOpenDrawer }) {
  const location = useLocation();
  const { submissions } = useHcd();
  const isDetailRoute = location.pathname.startsWith('/pengajuan');
  const isPrimaryTab =
    location.pathname.startsWith('/dashboard') ||
    isDetailRoute ||
    location.pathname.startsWith('/tugas') ||
    location.pathname.startsWith('/catat-surat');
  const activeTaskCount = submissions.filter(
    (s) => !s.rejected && !s.completed && !s.excludeFromTaskQueue
  ).length;

  return (
    <nav className="mobile-bottom-nav" aria-label="Navigasi bawah mobile">
      <NavLink
        to="/dashboard"
        className={({ isActive }) =>
          `mobile-nav-item ${isActive || isDetailRoute ? 'is-active' : ''}`
        }
      >
        <Home size={18} />
        <span>Beranda</span>
      </NavLink>

      <NavLink
        to="/tugas"
        className={({ isActive }) =>
          `mobile-nav-item ${isActive ? 'is-active' : ''}`
        }
      >
        <ListChecks size={18} />
        <span>Tugas ({activeTaskCount})</span>
      </NavLink>

      <NavLink
        to="/catat-surat"
        className={({ isActive }) =>
          `mobile-nav-item ${isActive ? 'is-active' : ''}`
        }
      >
        <Plus size={18} />
        <span>Catat</span>
      </NavLink>

      <button
        type="button"
        className={`mobile-nav-item ${!isPrimaryTab ? 'is-active' : ''}`}
        onClick={onOpenDrawer}
      >
        <Menu size={18} />
        <span>Lainnya</span>
      </button>
    </nav>
  );
}
