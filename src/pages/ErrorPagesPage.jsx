import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import "../styles/error-pages.css";

export default function ErrorPagesPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  function handleRelogin() {
    logout("timeout");
    navigate("/login");
  }

  return (
    <main className="error-pages-page">
      <div className="error-pages-back-row">
        <Link to="/dashboard" className="error-pages-back-link">
          <ArrowLeft size={16}  strokeWidth={1.5}/>
          <span>Kembali ke Dashboard</span>
        </Link>
      </div>

      <div className="error-pages-title">
        <h1>Error Pages (403, 404 &amp; Sesi Berakhir)</h1>
      </div>

      <div className="error-pages-grid">
        <article className="error-card is-403">
          <span className="error-code-pill is-403">
            KODE 403 <i>|</i> AKSES TERBATAS PERAN
          </span>
          <h2>Anda Belum Memiliki Izin Membuka Halaman Ini</h2>
          <p>
            Halaman ini mengikuti izin peran dari server. Laporan, audit log,
            dan manajemen user hanya terbuka jika peran Anda punya grant yang
            sesuai. Hubungi Super Admin jika peran Anda perlu diperbarui.
          </p>
          <button
            type="button"
            className="error-action is-primary"
            onClick={() => navigate("/dashboard")}
          >
            Kembali ke Dashboard Portal
          </button>
        </article>

        <article className="error-card is-404">
          <span className="error-code-pill is-404">
            KODE 404 <i>|</i> DATA / LINK TIDAK DITEMUKAN
          </span>
          <h2>Nomor Surat atau Halaman Tidak Ditemukan</h2>
          <p>
            Link yang Anda buka mungkin salah ketik, berkas telah dipindahkan ke
            Arsip Ditolak, atau nomor surat belum terdaftar di Portal HCD.
          </p>
          <button
            type="button"
            className="error-action is-outline"
            onClick={() => navigate("/dashboard")}
          >
            Cari Nomor Surat di Dashboard
          </button>
        </article>

        <article className="error-card is-401">
          <span className="error-code-pill is-401">
            KODE 401 <i>|</i> SESI KERJA BERAKHIR OTOMATIS
          </span>
          <h2>Silakan Masuk Ulang untuk Melanjutkan Kerja</h2>
          <p>
            Demi menjaga keamanan data rekening pemohon, portal logout otomatis
            setelah 30 menit idle. Draft terakhir Anda masih tersimpan di
            browser.
          </p>
          <button
            type="button"
            className="error-action is-warning"
            onClick={handleRelogin}
          >
            Masuk Ulang ke HCD
          </button>
        </article>
      </div>
    </main>
  );
}
