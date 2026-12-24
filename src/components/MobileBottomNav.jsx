import React from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Home, ListChecks, Plus, Menu } from "lucide-react";
import { useAccess } from "../context/AccessContext";

export default function MobileBottomNav({ onOpenDrawer }) {
  const location = useLocation();
  const { canOpen } = useAccess();
  const showDisposisi = canOpen("/disposisi-dbg");
  const showInput = canOpen("/catat-surat");
  const isDetailRoute = location.pathname.startsWith("/pengajuan");
  const isPrimaryTab =
    location.pathname.startsWith("/dashboard") ||
    isDetailRoute ||
    location.pathname.startsWith("/disposisi-dbg") ||
    location.pathname.startsWith("/catat-surat");

  return (
    <nav className="mobile-bottom-nav" aria-label="Navigasi bawah mobile">
      <NavLink
        to="/dashboard"
        className={({ isActive }) =>
          `mobile-nav-item ${isActive || isDetailRoute ? "is-active" : ""}`
        }
      >
        <Home size={16} strokeWidth={1.5} aria-hidden="true" />
        <span>Beranda</span>
      </NavLink>

      {showDisposisi ? (
        <NavLink
          to="/disposisi-dbg"
          className={({ isActive }) =>
            `mobile-nav-item ${isActive ? "is-active" : ""}`
          }
        >
          <ListChecks size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>Disposisi</span>
        </NavLink>
      ) : null}

      {showInput ? (
        <NavLink
          to="/catat-surat"
          className={({ isActive }) =>
            `mobile-nav-item ${isActive ? "is-active" : ""}`
          }
        >
          <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>Input</span>
        </NavLink>
      ) : null}

      <button
        type="button"
        className={`mobile-nav-item ${!isPrimaryTab ? "is-active" : ""}`}
        onClick={onOpenDrawer}
      >
        <Menu size={16} strokeWidth={1.5} aria-hidden="true" />
        <span>Menu</span>
      </button>
    </nav>
  );
}
