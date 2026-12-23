import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bell, CheckCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { isSuperAdmin } from '../lib/hcd';
import { toSubmissionSlug } from '../lib/hcd';
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingStateCard,
} from '../components/UiStateCards';
import '../styles/ops-pages.css';

const CATEGORY_LABEL = {
  'Perubahan Tahap': 'Perubahan tahap',
  'Disposisi Unit': 'Disposisi unit',
  'Update FSG': 'Update FSG',
  'SLA Overdue': 'SLA overdue',
  Penolakan: 'Penolakan',
};

function categoryLabel(category) {
  return CATEGORY_LABEL[category] || category;
}

export default function NotifikasiPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    settings,
    loading,
    error,
    refresh
  } = useHcd();

  const [filter, setFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);
  const [markError, setMarkError] = useState(null);

  const counts = useMemo(() => {
    const unread = notifications.filter((n) => n.unread).length;
    const overdue = notifications.filter((n) => n.category === 'SLA Overdue').length;
    const disposisi = notifications.filter(
      (n) => n.category === 'Disposisi Unit' || n.category === 'Update FSG'
    ).length;
    const rejected = notifications.filter((n) => n.category === 'Penolakan').length;
    return { all: notifications.length, unread, overdue, disposisi, rejected };
  }, [notifications]);

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (filter === 'unread') return n.unread;
      if (filter === 'overdue') return n.category === 'SLA Overdue';
      if (filter === 'disposisi')
        return n.category === 'Disposisi Unit' || n.category === 'Update FSG';
      return true;
    });
  }, [notifications, filter]);

  async function openNotification(item) {
    if (item.unread) {
      setBusyId(item.id);
      setMarkError(null);
      try {
        await markNotificationRead(item.id);
      } catch (err) {
        setMarkError(err?.message || 'Gagal menandai notifikasi dibaca.');
      } finally {
        setBusyId(null);
      }
    }
    if (item.submissionId) {
      navigate(`/pengajuan/${toSubmissionSlug(item.submissionId)}`);
    }
  }

  async function handleMarkRead(event, item) {
    event.stopPropagation();
    setBusyId(item.id);
    setMarkError(null);
    try {
      await markNotificationRead(item.id);
    } catch (err) {
      setMarkError(err?.message || 'Gagal menandai notifikasi dibaca.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkAll() {
    setMarkError(null);
    try {
      await markAllNotificationsRead();
    } catch (err) {
      setMarkError(err?.message || 'Gagal menandai semua notifikasi dibaca.');
    }
  }

  return (
    <div className="ops-page">
      <div className="ops-back-row">
        <button type="button" className="ops-back-pill" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Kembali ke dashboard
        </button>
        <span className="ops-access-pill">Kotak masuk staf</span>
      </div>

      <div className="ops-header-row">
        <div className="ops-title-block">
          <h1 className="ops-title">Pusat notifikasi</h1>
          <p className="ops-subtitle">
            Notifikasi dibuat oleh server setiap kali ada perpindahan tahap, disposisi, perubahan
            status FSG, atau peringatan SLA untuk peran Anda.
          </p>
          <p className="ops-access-pill ops-only-mobile">Kotak masuk staf</p>
        </div>
        <div className="ops-header-actions">
          <button
            type="button"
            className="ops-btn-outline"
            onClick={handleMarkAll}
            disabled={counts.unread === 0}
          >
            <CheckCheck size={16} strokeWidth={1.5} aria-hidden="true" /> Tandai semua dibaca ({counts.unread})
          </button>
        </div>
      </div>

      {markError ? (
        <ErrorStateCard
          title="Status baca gagal diperbarui"
          description={markError}
          recovery="Notifikasi tetap seperti semula. Coba tandai lagi."
        />
      ) : null}

      <div className="ops-chip-row">
        <button
          type="button"
          className={`ops-chip ${filter === 'all' ? 'is-active' : ''}`}
          onClick={() => setFilter('all')}
        >
          Semua ({counts.all})
        </button>
        <button
          type="button"
          className={`ops-chip ${filter === 'unread' ? 'is-active' : ''}`}
          onClick={() => setFilter('unread')}
        >
          Belum dibaca ({counts.unread})
        </button>
        <button
          type="button"
          className={`ops-chip ${filter === 'overdue' ? 'is-active' : ''}`}
          onClick={() => setFilter('overdue')}
        >
          SLA overdue ({counts.overdue})
        </button>
        <button
          type="button"
          className={`ops-chip ${filter === 'disposisi' ? 'is-active' : ''}`}
          onClick={() => setFilter('disposisi')}
        >
          Disposisi dan FSG ({counts.disposisi})
        </button>
      </div>

      <div className="notif-grid">
        <div className="notif-list">
          {loading ? (
            <LoadingStateCard
              title="Memuat notifikasi"
              description="Mengambil kotak masuk dari server HCD."
              progress={44}
            />
          ) : error ? (
            <ErrorStateCard
              title="Notifikasi gagal dimuat"
              description={error}
              actionLabel="Coba lagi"
              onRetry={() => refresh()}
            />
          ) : filtered.length === 0 ? (
            filter === 'all' ? (
              <EmptyStateCard
                title="Belum ada notifikasi"
                description="Kotak masuk akan terisi saat server mencatat perpindahan tahap, disposisi, atau peringatan SLA."
                recovery="Buka dashboard untuk melihat antrean tahap yang sedang berjalan."
              />
            ) : (
              <EmptyStateCard
                title="Tidak ada notifikasi di kategori ini"
                description="Filter yang dipilih belum menemukan notifikasi."
                recovery="Tampilkan semua notifikasi untuk melihat kotak masuk lengkap."
                actionLabel="Tampilkan semua"
                onReset={() => setFilter('all')}
              />
            )
          ) : (
            filtered.map((item) => {
              const isDanger = item.tone === 'red' || item.tone === 'danger';
              return (
                <article
                  key={item.id}
                  className={`notif-card ${!item.unread ? 'is-read' : ''} ${item.submissionId ? 'is-linked' : ''}`}
                  onClick={() => openNotification(item)}
                >
                  <div>
                    <div className="notif-top">
                      {item.unread && (
                        <span className={`notif-dot ${isDanger ? 'is-danger' : 'is-teal'}`} />
                      )}
                      <span
                        className={`ops-pill ${
                          !item.unread ? 'is-slate' : isDanger ? 'is-danger' : 'is-teal'
                        }`}
                      >
                        {!item.unread ? 'Sudah dibaca' : categoryLabel(item.category)}
                      </span>
                      <span className="notif-time">{item.time}</span>
                    </div>
                    <h2 className="notif-title">
                      {item.title}
                    </h2>
                    <p className="notif-desc">{item.detail}</p>
                    {item.submissionId ? (
                      <p className="notif-desc">
                        Surat: {item.submissionId}
                      </p>
                    ) : null}
                  </div>

                  <div className="ops-actions-cell">
                    {item.submissionId ? (
                      <button
                        type="button"
                        className="ops-btn-outline"
                        onClick={(event) => {
                          event.stopPropagation();
                          openNotification(item);
                        }}
                      >
                        Buka detail
                      </button>
                    ) : null}
                    {item.unread ? (
                      <button
                        type="button"
                        className="ops-btn-outline"
                        disabled={busyId === item.id}
                        onClick={(event) => handleMarkRead(event, item)}
                      >
                        {busyId === item.id ? 'Menyimpan…' : 'Tandai dibaca'}
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })
          )}
        </div>

        <aside className="rep-panel">
          <h2 className="rep-panel-title">Ringkasan dan kanal notifikasi</h2>

          <div className="notif-pref-row">
            <span>Total notifikasi</span>
            <strong>{counts.all}</strong>
          </div>
          <div className="notif-pref-row">
            <span>Belum dibaca</span>
            <strong className={counts.unread > 0 ? 'is-teal' : undefined}>{counts.unread}</strong>
          </div>
          <div className="notif-pref-row">
            <span>Peringatan SLA</span>
            <strong>{counts.overdue}</strong>
          </div>
          <div className="notif-pref-row">
            <span>Disposisi dan FSG</span>
            <strong>{counts.disposisi}</strong>
          </div>

          <p className="notif-desc">
            Kanal pengiriman email dan isi template diatur pada halaman SLA dan template email.
            Sesi staf otomatis berakhir setelah {settings.staffSessionHours || 8} jam.
          </p>

          <Link to="/sla-email" className="ops-btn-outline notif-sla-link">
            <Bell size={16} strokeWidth={1.5} aria-hidden="true" /> Atur SLA dan template email
          </Link>
          {isSuperAdmin(user) ? (
            <Link
              to="/pengiriman-notifikasi"
              className="ops-btn-outline notif-sla-link"
            >
              Log pengiriman
            </Link>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
