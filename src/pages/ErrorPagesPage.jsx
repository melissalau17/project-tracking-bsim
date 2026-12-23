import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useHcd } from "../context/HcdContext";
import "../styles/error-pages.css";

export default function ErrorPagesPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { settings } = useHcd();
  const sessionHours = Number(settings?.staffSessionHours) || 8;

  function handleRelogin() {
    logout("timeout");
    navigate("/login");
  }

  return (
    <main className="error-pages-page">
      <div className="error-pages-back-row">
        <Link to="/dashboard" className="error-pages-back-link">
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>Kembali ke dashboard</span>
        </Link>
      </div>

      <div className="error-pages-title">
        <h1>Halaman 403, 404, dan sesi berakhir</h1>
      </div>

      <div className="error-pages-grid">
        <article className="error-card is-403">
          <p className="error-code-pill is-403">Kode 403, akses terbatas peran</p>
          <h2>Anda belum memiliki izin membuka halaman ini</h2>
          <p>
            Halaman ini mengikuti izin peran dari server. Laporan, audit log,
            dan manajemen user hanya terbuka jika peran Anda punya izin yang
            sesuai. Hubungi Super Admin jika peran Anda perlu diperbarui.
          </p>
          <button
            type="button"
            className="error-action is-primary"
            onClick={() => navigate("/dashboard")}
          >
            Kembali ke dashboard
          </button>
        </article>

        <article className="error-card is-404">
          <p className="error-code-pill is-404">Kode 404, data atau tautan tidak ditemukan</p>
          <h2>Nomor surat atau halaman tidak ditemukan</h2>
          <p>
            Tautan yang Anda buka mungkin salah ketik, berkas telah dipindahkan
            ke arsip ditolak, atau nomor surat belum terdaftar di portal HCD.
          </p>
          <button
            type="button"
            className="error-action is-outline"
            onClick={() => navigate("/dashboard")}
          >
            Cari nomor surat di dashboard
          </button>
        </article>

        <article className="error-card is-401">
          <p className="error-code-pill is-401">Kode 401, sesi kerja berakhir otomatis</p>
          <h2>Masuk ulang untuk melanjutkan kerja</h2>
          <p>
            Portal keluar otomatis setelah {sessionHours} jam tanpa aktivitas.
            Masuk ulang untuk membuka berkas HCD lagi.
          </p>
          <button
            type="button"
            className="error-action is-outline"
            onClick={handleRelogin}
          >
            Masuk ulang
          </button>
        </article>
      </div>
    </main>
  );
}
