import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useHcd } from '../context/HcdContext';
import { toSubmissionSlug } from '../data/mockHcdData';
import { EmptyStateCard } from '../components/UiStateCards';
import '../styles/ops-pages.css';

export default function NotifikasiPage() {
  const navigate = useNavigate();
  const { notifications, markAllNotificationsRead } = useHcd();

  const [filter, setFilter] = useState('all');
  const [prefs, setPrefs] = useState({
    inAppBadge: true,
    officeEmail: true,
    dailySlaReminder: true,
  });

  const counts = useMemo(() => {
    const unread = notifications.filter((n) => n.unread).length;
    const overdue = notifications.filter((n) => n.category === 'SLA Overdue').length;
    const disposisi = notifications.filter(
      (n) => n.category === 'Disposisi Unit' || n.category === 'Update FSG'
    ).length;
    return { all: notifications.length, unread, overdue, disposisi };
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

  return (
    <div className="ops-page">
      <div className="ops-back-row">
        <button type="button" className="ops-back-pill" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={14} /> Kembali ke Dashboard
        </button>
        <button
          type="button"
          className="ops-btn-outline"
          onClick={markAllNotificationsRead}
          disabled={counts.unread === 0}
        >
          Tandai Semua Dibaca ({counts.unread})
        </button>
      </div>

      <div>
        <h1 className="ops-title">Pusat Notifikasi</h1>
      </div>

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
          Disposisi &amp; Review ({counts.disposisi})
        </button>
      </div>

      <div className="notif-grid">
        <div className="notif-list">
          {filtered.length === 0 ? (
            <EmptyStateCard
              title="Tidak ada notifikasi di kategori ini"
              description="Semua notifikasi telah ditinjau atau tidak ada item yang cocok dengan filter."
              actionLabel="Tampilkan Semua Notifikasi"
              onReset={() => setFilter('all')}
            />
          ) : (
            filtered.map((item) => {
              const isDanger = item.tone === 'red' || item.tone === 'danger';
              const targetRoute = item.submissionId
                ? `/pengajuan/${toSubmissionSlug(item.submissionId)}`
                : '/dashboard';
              return (
                <article
                  key={item.id}
                  className={`notif-card ${!item.unread ? 'is-read' : ''}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => navigate(targetRoute)}
                >
                  <div>
                    <div className="notif-top">
                      {item.unread && (
                        <span
                          className={`notif-dot ${isDanger ? 'is-danger' : 'is-teal'}`}
                        />
                      )}
                      <span
                        className={`ops-pill ${
                          !item.unread
                            ? 'is-slate'
                            : isDanger
                            ? 'is-danger'
                            : 'is-teal'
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
                  </div>

                  {item.unread && (
                    <button
                      type="button"
                      className="ops-btn-outline ops-only-tablet-desktop"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(targetRoute);
                      }}
                    >
                      Buka Detail
                    </button>
                  )}
                </article>
              );
            })
          )}
        </div>

        <aside className="rep-panel">
          <h2 className="rep-panel-title">Preferensi Notifikasi Internal</h2>

          <div className="notif-pref-row">
            <span>Badge Lonceng In-App</span>
            <button
              type="button"
              className={`notif-pref-toggle ${prefs.inAppBadge ? 'is-on' : 'is-off'}`}
              onClick={() => setPrefs((p) => ({ ...p, inAppBadge: !p.inAppBadge }))}
            >
              {prefs.inAppBadge ? 'Aktif' : 'Nonaktif'}
            </button>
          </div>

          <div className="notif-pref-row">
            <span>Email Kantor (@bsimaslahat)</span>
            <button
              type="button"
              className={`notif-pref-toggle ${prefs.officeEmail ? 'is-on' : 'is-off'}`}
              onClick={() => setPrefs((p) => ({ ...p, officeEmail: !p.officeEmail }))}
            >
              {prefs.officeEmail ? 'Aktif' : 'Nonaktif'}
            </button>
          </div>

          <div className="notif-pref-row">
            <span>Pengingat Harian SLA Overdue</span>
            <button
              type="button"
              className={`notif-pref-toggle ${prefs.dailySlaReminder ? 'is-on' : 'is-off'}`}
              onClick={() =>
                setPrefs((p) => ({ ...p, dailySlaReminder: !p.dailySlaReminder }))
              }
            >
              {prefs.dailySlaReminder ? 'Aktif' : 'Nonaktif'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
