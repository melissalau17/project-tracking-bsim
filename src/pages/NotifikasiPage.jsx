import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bell, CheckCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { isSuperAdmin } from '../lib/hcd';
import { toSubmissionSlug } from '../lib/hcd';
import { EmptyStateCard } from '../components/UiStateCards';
import '../styles/ops-pages.css';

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
          <ArrowLeft size={16}  strokeWidth={1.5}/> Kembali ke Dashboard
        </button>
        <button
          type="button"
          className="ops-btn-outline"
          onClick={handleMarkAll}
          disabled={counts.unread === 0}
        >
          <CheckCheck size={16}  strokeWidth={1.5}/> Tandai Semua Dibaca ({counts.unread})
        </button>
      </div>

      <div className="ops-title-block">
        <h1 className="ops-title">Pusat Notifikasi</h1>
        <p className="ops-subtitle">
          Notifikasi dibuat oleh server setiap kali ada perpindahan tahap, disposisi, perubahan
          status FSG, atau peringatan SLA untuk peran Anda.
        </p>
      </div>

      {markError ? (
        <div className="ui-state-card is-error" role="alert">
          <div className="ui-state-title is-red">Gagal memperbarui status baca</div>
          <p className="ui-state-desc">{markError}</p>
        </div>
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
          Belum Dibaca ({counts.unread})
        </button>
        <button
          type="button"
          className={`ops-chip ${filter === 'overdue' ? 'is-active' : ''}`}
          onClick={() => setFilter('overdue')}
        >
          SLA Overdue ({counts.overdue})
        </button>
        <button
          type="button"
          className={`ops-chip ${filter === 'disposisi' ? 'is-active' : ''}`}
          onClick={() => setFilter('disposisi')}
        >
          Disposisi &amp; FSG ({counts.disposisi})
        </button>
      </div>

      <div className="notif-grid">
        <div className="notif-list">
          {loading ? (
            <div className="ui-state-card is-loading">
              <div className="ui-state-title">Memuat notifikasi…</div>
              <p className="ui-state-desc">Mengambil kotak masuk dari server HCD.</p>
            </div>
          ) : error ? (
            <div className="ui-state-card is-error">
              <div className="ui-state-title is-red">Gagal memuat notifikasi</div>
              <p className="ui-state-desc">{error}</p>
              <button type="button" className="ui-state-btn is-teal" onClick={() => refresh()}>
                Coba lagi
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <EmptyStateCard
              title="Tidak ada notifikasi di kategori ini"
              description="Semua notifikasi telah ditinjau atau tidak ada item yang cocok dengan filter."
              actionLabel="Tampilkan Semua Notifikasi"
              onReset={() => setFilter('all')}
            />
          ) : (
            filtered.map((item) => {
              const isDanger = item.tone === 'red' || item.tone === 'danger';
              return (
                <article
                  key={item.id}
                  className={`notif-card ${!item.unread ? 'is-read' : ''}`}
                  style={{ cursor: item.submissionId ? 'pointer' : 'default' }}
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
                        {!item.unread ? 'Sudah Dibaca' : item.category}
                      </span>
                      <span className="notif-time">{item.time}</span>
                    </div>
                    <h2 className="notif-title" style={{ marginTop: 8 }}>
                      {item.title}
                    </h2>
                    <p className="notif-desc">{item.detail}</p>
                    {item.submissionId ? (
                      <p className="notif-desc">
                        Surat: <strong>{item.submissionId}</strong>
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
                        Buka Detail
                      </button>
                    ) : null}
                    {item.unread ? (
                      <button
                        type="button"
                        className="ops-btn-outline"
                        disabled={busyId === item.id}
                        onClick={(event) => handleMarkRead(event, item)}
                      >
                        {busyId === item.id ? 'Menyimpan…' : 'Tandai Dibaca'}
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })
          )}
        </div>

        <aside className="rep-panel">
          <h2 className="rep-panel-title">Ringkasan &amp; Kanal Notifikasi</h2>

          <div className="notif-pref-row">
            <span>Total notifikasi</span>
            <strong>{counts.all}</strong>
          </div>
          <div className="notif-pref-row">
            <span>Belum dibaca</span>
            <strong>{counts.unread}</strong>
          </div>
          <div className="notif-pref-row">
            <span>Peringatan SLA</span>
            <strong>{counts.overdue}</strong>
          </div>
          <div className="notif-pref-row">
            <span>Disposisi &amp; FSG</span>
            <strong>{counts.disposisi}</strong>
          </div>

          <p className="notif-desc" style={{ marginTop: 12 }}>
            Kanal pengiriman email dan isi template diatur pada halaman SLA &amp; Template Email.
            Sesi staf otomatis berakhir setelah {settings.staffSessionHours || 8} jam.
          </p>

          <Link to="/sla-email" className="ops-btn-outline notif-sla-link" style={{ marginTop: 10 }}>
            <Bell size={16}  strokeWidth={1.5}/> Atur SLA &amp; Template Email
          </Link>
          {isSuperAdmin(user) ? (
            <Link
              to="/pengiriman-notifikasi"
              className="ops-btn-outline notif-sla-link"
              style={{ marginTop: 10 }}
            >
              Log Pengiriman
            </Link>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
