import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AccessProvider } from "./context/AccessContext";
import { HcdProvider } from "./context/HcdContext";
import AppShell from "./components/AppShell";
import LoginPage from "./pages/LoginPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import DashboardPage from "./pages/DashboardPage";
import SubmissionDetailPage from "./pages/SubmissionDetailPage";
import TugasArsipPage from "./pages/TugasArsipPage";
import CatatSuratPage from "./pages/CatatSuratPage";
import ReviewFsgPage from "./pages/ReviewFsgPage";
import SlaEmailPage from "./pages/SlaEmailPage";
import NotificationDeliveryPage from "./pages/NotificationDeliveryPage";
import PortalPublikPage from "./pages/PortalPublikPage";
import UserManagementPage from "./pages/UserManagementPage";
import AuditLogPage from "./pages/AuditLogPage";
import DisposisiDbgPage from "./pages/DisposisiDbgPage";
import UnitCagCrgPage from "./pages/UnitCagCrgPage";
import AsesmenReviewPage from "./pages/AsesmenReviewPage";
import ReviewRisikoPage from "./pages/ReviewRisikoPage";
import DireksiBerkasPage from "./pages/DireksiBerkasPage";
import LaporanPage from "./pages/LaporanPage";
import NotifikasiPage from "./pages/NotifikasiPage";
import ProfilPage from "./pages/ProfilPage";
import ErrorPagesPage from "./pages/ErrorPagesPage";
import SignedOutPage from "./pages/SignedOutPage";

function ProtectedShell() {
  const { isAuthenticated, booting, authEnabled, signedOut } = useAuth();
  // Auth disabled: every route is reachable with no login wall. After an
  // explicit "Logout", show the signed-out screen until the user re-enters.
  if (!authEnabled) {
    if (signedOut) return <SignedOutPage />;
    return <AppShell />;
  }
  if (booting) {
    return (
      <div className="app-boot-screen" role="status" aria-live="polite">
        <div className="app-boot-spinner" aria-hidden="true" />
        <p>Memuat sesi Portal Penyaluran HCD…</p>
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <AppShell />;
}

function LoginRoute() {
  const { authEnabled } = useAuth();

  if (!authEnabled) {
    return <Navigate to="/dashboard" replace />;
  }

  return <LoginPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <AccessProvider>
        <HcdProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginRoute />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              <Route element={<ProtectedShell />}>
                <Route
                  path="/"
                  element={<Navigate to="/dashboard" replace />}
                />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/pengajuan" element={<SubmissionDetailPage />} />
                <Route
                  path="/pengajuan/:slug"
                  element={<SubmissionDetailPage />}
                />
                <Route path="/tugas" element={<TugasArsipPage />} />
                <Route path="/catat-surat" element={<CatatSuratPage />} />
                <Route path="/disposisi-dbg" element={<DisposisiDbgPage />} />
                <Route path="/unit-cag-crg" element={<UnitCagCrgPage />} />
                <Route path="/asesmen" element={<AsesmenReviewPage />} />
                <Route path="/review-risiko" element={<ReviewRisikoPage />} />
                <Route path="/direksi-berkas" element={<DireksiBerkasPage />} />
                <Route path="/risiko-direksi" element={<DireksiBerkasPage />} />
                <Route path="/review-fsg" element={<ReviewFsgPage />} />
                <Route path="/laporan" element={<LaporanPage />} />
                <Route path="/notifikasi" element={<NotifikasiPage />} />
                <Route path="/profil" element={<ProfilPage />} />
                <Route path="/users" element={<UserManagementPage />} />
                <Route path="/audit-log" element={<AuditLogPage />} />
                <Route path="/sla-email" element={<SlaEmailPage />} />
                <Route
                  path="/pengiriman-notifikasi"
                  element={<NotificationDeliveryPage />}
                />
                <Route path="/error-pages" element={<ErrorPagesPage />} />
                <Route path="/403" element={<ErrorPagesPage />} />
                <Route path="/404" element={<ErrorPagesPage />} />
                <Route path="/session-timeout" element={<ErrorPagesPage />} />
              </Route>

              <Route path="/portal-publik" element={<PortalPublikPage />} />

              <Route path="*" element={<Navigate to="/404" replace />} />
            </Routes>
          </BrowserRouter>
        </HcdProvider>
      </AccessProvider>
    </AuthProvider>
  );
}
