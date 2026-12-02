import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, User, LogOut, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import '../styles/ui-states.css';

const NOTIFICATIONS = [
  {
    id: 1,
    tone: 'red',
    eyebrow: 'SLA OVERDUE | 5 MENIT LALU',
    text: 'HCD/2026/0394 melewati SLA 5 hari kerja di Tahap 5 (PIC: Amil Budi).'
  },
  {
    id: 2,
    tone: 'teal',
    eyebrow: 'TUGAS REVIEW BARU | 24 MENIT LALU',
    text: 'Amil Budi menyelesaikan survei lapangan HCD/2026/0398 (Skor 86/100). Menunggu persetujuan Asmen di Tahap 6.'
  },
  {
    id: 3,
    tone: 'sky',
    eyebrow: 'EXPORT HANDOFF FSG | 2 JAM LALU',
    text: '12 berkas lolos Tahap 10 Review Berkas DBG dan paket handoff FSG siap diproses.'
  },
  {
    id: 4,
    tone: 'neutral',
    eyebrow: 'SUDAH DIBACA | Kemarin 18:05 WIB',
    text: 'Amil Fatma mengajukan status Cuti s.d. 22 Nov 2026. 2 berkas aktif otomatis dialihkan ke Amil Junaedi.'
  }
];

export default function UiStatesPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [query, setQuery] = useState('');
  const [unread, setUnread] = useState(new Set([1, 2, 3]));
  const [onLeave, setOnLeave] = useState(false);

  const searchValue = query.replace(/^HCD\W*/i, '').trim();

  function markAllRead() {
    setUnread(new Set());
  }

  function handleLogout() {
    logout();
    navigate('/login');
  }

  function openResult() {
    navigate('/pengajuan/HCD-2026-0397');
  }

  return (
    <main className="notification-page">
      <div className="notification-back-row">
        <Link to="/dashboard" className="notification-back-link">
          <ArrowLeft size={15} />
          <span>Kembali ke Dashboard</span>
        </Link>
        <button type="button" className="notification-mark-read" onClick={markAllRead}>
          Tandai Semua Dibaca ({unread.size})
        </button>
      </div>

      <div className="notification-title-row">
        <h1>Pusat Notifikasi, Pencarian Cepat Header &amp; Profil Saya</h1>
        <p>
          Tampilan terpusat staff klik ikon lonceng, mencari dokumen via Global Search di navbar,
          atau membuka Profil Akun.
        </p>
      </div>

      <div className="notification-mobile-title">
        <h1>Notif &amp; Profil</h1>
      </div>

      <div className="notification-layout">
        <section className="notification-card notification-list-card">
          <div className="notification-card-head">
            <h2>Notifikasi Masuk ({unread.size > 0 ? `${unread.size} Belum Dibaca` : 'Semua Dibaca'})</h2>
            <button type="button" className="notification-mobile-read" onClick={markAllRead}>
              {unread.size > 0 ? 'Baca semua' : 'Sudah dibaca'}
            </button>
          </div>

          <div className="notification-list">
            {NOTIFICATIONS.map((item) => (
              <button
                type="button"
                key={item.id}
                className={`notification-item is-${item.tone} ${unread.has(item.id) ? 'is-unread' : ''}`}
                onClick={() => setUnread((prev) => {
                  const next = new Set(prev);
                  next.delete(item.id);
                  return next;
                })}
              >
                <strong>{item.eyebrow}</strong>
                <span>{item.text}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="notification-card search-card">
          <h2>Hasil Pencarian Cepat Header</h2>
          <label className="notification-search">
            <Search size={16} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="0397"
              aria-label="Cari nomor surat, pemohon, atau PIC"
            />
          </label>

          <span className="notification-search-label">Surat Pengajuan Cocok (2 Hasil)</span>
          <button type="button" className="notification-search-result" onClick={openResult}>
            <strong>HCD/2026/0397 <i>|</i> Tahap 10 (Review Berkas DBG)</strong>
            <span>Panti Asuhan Nurul Huda (Unit CAG) - Usulan Rp 25 Jt</span>
          </button>

          <div className="notification-audit">
            <strong>Audit Log: Cek Rekening Tahap 10 (0397)</strong>
            <span>10 Nov 09:15 WIB oleh Pak Hendra (Tim DBG) - Terverifikasi</span>
          </div>

          <div className="notification-portal-link">
            <span>Pintas Cepat Portal</span>
            <button type="button" onClick={openResult}>Buka Halaman Detail HCD/2026/0397</button>
          </div>
        </section>

        <aside className="notification-card profile-card">
          <div className="profile-head">
            <span className="profile-avatar">{user.initials}</span>
            <div>
              <h2>{user.name}</h2>
              <p>{onLeave ? 'Asisten Manager | Sedang Cuti' : 'Asisten Manager | Aktif'}</p>
              <span>{user.email}</span>
            </div>
          </div>

          <button type="button" className="profile-photo-btn">
            Ganti Foto Profil (PNG / JPG; Max 2MB)
          </button>

          <div className="leave-status">
            <h3>{onLeave ? 'Status Cuti Aktif' : 'Status Keberadaan'}</h3>
            <strong>{onLeave ? 'Status Cuti Aktif: Amil Citra' : 'Aktif Bekerja'}</strong>
            <p>
              {onLeave
                ? 'Delegasikan tugas ke: Amil Citra (Admin HCD).'
                : 'Aktif dari jabatan Asisten Manager. Tidak ada disposisi cuti aktif.'}
            </p>
            <div className="leave-checks">
              <span><CheckCircle2 size={14} /> Terima pengingat Email Resmi jika berkas SLA overdue</span>
              <span><CheckCircle2 size={14} /> Tampilkan badge notifikasi untuk disposisi &amp; review baru</span>
            </div>
          </div>

          <div className="profile-actions">
            <button type="button" className="profile-save" onClick={() => setOnLeave((value) => !value)}>
              {onLeave ? 'Batalkan Status Cuti' : 'Simpan Profil & Cuti'}
            </button>
            <button type="button" className="profile-logout" onClick={handleLogout}>
              <LogOut size={15} /> Logout
            </button>
          </div>
        </aside>
      </div>

      <button type="button" className="notification-mobile-leave" onClick={() => setOnLeave(true)}>
        <User size={15} /> Atur Profil / Cuti atau Logout
      </button>

      <footer className="notification-footer">
        <span>Portal Penyaluran Dana HCD | BSI Maslahat | Contoh data tampilan</span>
        <strong>Buka Lacak Status Pemohon (Publik)</strong>
      </footer>
    </main>
  );
}
