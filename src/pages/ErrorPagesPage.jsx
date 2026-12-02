import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Search } from 'lucide-react';
import '../styles/error-pages.css';

export default function ErrorPagesPage() {
  const navigate = useNavigate();

  return (
    <main className="error-pages-page">
      <div className="error-pages-back-row">
        <Link to="/dashboard" className="error-pages-back-link">
          <ArrowLeft size={15} />
          <span>Kembali ke Dashboard</span>
        </Link>
      </div>

      <div className="error-pages-title">
        <h1>Error Pages (403, 404) &amp; Session Timeout (401)</h1>
        <p>Panduan saat staff membuka menu di luar hak akses RBAC, link surat tidak valid, atau session timeout 30 menit.</p>
      </div>

      <div className="error-pages-grid">
        <article className="error-card is-403">
          <span className="error-code">KODE 403 <i>|</i> AKSES TERBATAS PERAN</span>
          <h2>Anda Belum Memiliki Izin Membuka Halaman Ini</h2>
          <p>
            Menu Pengaturan RBAC atau Data Rekening Penuh hanya tersedia untuk Admin BSIM, Tim DBG (T10),
            Asmen, atau Direksi.
          </p>
          <button type="button" className="error-action is-primary" onClick={() => navigate('/dashboard')}>
            Kembali ke Dashboard Portal
          </button>
        </article>

        <article className="error-card is-404">
          <span className="error-code">KODE 404 <i>|</i> DATA / LINK TIDAK DITEMUKAN</span>
          <h2>Nomor Surat atau Halaman Tidak Ditemukan</h2>
          <p>
            Link yang Anda mungkin salah ketik, berkas telah dipindahkan ke Arsip Ditolak, atau nomor
            surat belum terdaftar di Portal HCD.
          </p>
          <button type="button" className="error-action is-outline" onClick={() => navigate('/dashboard')}>
            <Search size={15} />
            Cari Nomor Surat di Pencarian Cepat
          </button>
        </article>

        <article className="error-card is-401">
          <span className="error-code">KODE 401 <i>|</i> SESI KERJA HABIS BERAKHIR</span>
          <h2>Silakan Masuk Ulang untuk Melanjutkan Kerja</h2>
          <p>
            Demi menjaga keamanan data rekening pemohon, portal logout otomatis setelah 30 menit idle.
            Draft terakhir aman tersimpan di browser.
          </p>
          <button type="button" className="error-action is-warning" onClick={() => navigate('/reset-password')}>
            Masuk Ulang ke Portal HCD
          </button>
        </article>
      </div>

      <footer className="error-pages-footer">
        <span>Portal Penyaluran Dana HCD <i>|</i> BSI Maslahat <i>|</i> Contoh data tampilan</span>
        <strong>Buka Lacak Status Pemohon (Publik)</strong>
      </footer>
    </main>
  );
}
