import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { isSuperAdmin, toSubmissionSlug } from '../lib/hcd';
import Button from '../components/Button';
import ConfirmDialog from '../components/ConfirmDialog';
import InlineAlert from '../components/InlineAlert';
import PageHeader from '../components/PageHeader';
import FilterBarCard from '../components/FilterBarCard';
import StatusPill from '../components/StatusPill';
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingStateCard,
} from '../components/UiStateCards';
import '../styles/notifikasi.css';

const CATEGORY_LABEL = {
  'Perubahan Tahap': 'Perubahan Tahap',
  'Disposisi Unit': 'Disposisi Unit',
  'Update FSG': 'Update FSG',
  'SLA Overdue': 'SLA Overdue',
  Penolakan: 'Penolakan',
};

const FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'unread', label: 'Belum Dibaca' },
  { id: 'overdue', label: 'SLA Overdue', tone: 'overdue' },
  { id: 'disposisi', label: 'Disposisi & Review' },
];

function categoryLabel(category) {
  return CATEGORY_LABEL[category] || category || 'Notifikasi';
}

function staffError(err, fallback) {
  const message = String(err?.message || err || '').trim();
  if (!message || /\/api\/|https?:\/\//i.test(message)) return fallback;
  return message;
}

function statusTone(item) {
  if (item.category === 'SLA Overdue' || item.category === 'Penolakan') return 'red';
  if (item.category === 'Update FSG') return 'teal';
  if (item.category === 'Disposisi Unit') return 'mint';
  return item.unread ? 'amber' : 'neutral';
}

function dotTone(item) {
  if (item.category === 'SLA Overdue' || item.category === 'Penolakan') return 'is-danger';
  return 'is-teal';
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
  const [markingAll, setMarkingAll] = useState(false);
  const [markError, setMarkError] = useState(null);
  const [confirmItem, setConfirmItem] = useState(null);
  const [confirmOpenItem, setConfirmOpenItem] = useState(null);
  const [confirmAll, setConfirmAll] = useState(false);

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

  function requestOpen(item) {
    if (item.unread) {
      setConfirmOpenItem(item);
      return;
    }
    if (item.submissionId) {
      navigate(`/pengajuan/${toSubmissionSlug(item.submissionId)}`);
    }
  }

  async function confirmOpen() {
    const item = confirmOpenItem;
    if (!item) return;
    setBusyId(item.id);
    setMarkError(null);
    try {
      await markNotificationRead(item.id);
      setConfirmOpenItem(null);
      if (item.submissionId) {
        navigate(`/pengajuan/${toSubmissionSlug(item.submissionId)}`);
      }
    } catch (err) {
      setConfirmOpenItem(null);
      setMarkError(staffError(err, 'Gagal menandai notifikasi dibaca.'));
    } finally {
      setBusyId(null);
    }
  }

  async function confirmMarkRead() {
    const item = confirmItem;
    if (!item) return;
    setBusyId(item.id);
    setMarkError(null);
    try {
      await markNotificationRead(item.id);
      setConfirmItem(null);
    } catch (err) {
      setConfirmItem(null);
      setMarkError(staffError(err, 'Gagal menandai notifikasi dibaca.'));
    } finally {
      setBusyId(null);
    }
  }

  async function confirmMarkAll() {
    setMarkingAll(true);
    setMarkError(null);
    try {
      await markAllNotificationsRead();
      setConfirmAll(false);
    } catch (err) {
      setConfirmAll(false);
      setMarkError(staffError(err, 'Gagal menandai semua notifikasi dibaca.'));
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <main className="notif-page">
      <PageHeader
        backTo="/dashboard"
        title="Pusat Notifikasi"
        subtitle="Notifikasi dibuat oleh server setiap kali ada perpindahan tahap, disposisi, perubahan status FSG, atau peringatan SLA untuk peran Anda."
        accessLabel="Kotak masuk staf"
        actions={
          <Button
            variant="secondary"
            onClick={() => setConfirmAll(true)}
            disabled={counts.unread === 0 || markingAll}
            loading={markingAll}
            pendingLabel="Menandai…"
          >
            <CheckCheck size={16} strokeWidth={1.5} aria-hidden="true" />
            Tandai Semua Dibaca ({counts.unread})
          </Button>
        }
      />
      <p className="notif-live-count" role="status" aria-atomic="true">
        {counts.unread} notifikasi belum dibaca dari {counts.all} notifikasi.
      </p>

      {markError ? (
        <InlineAlert
          tone="error"
          title="Status baca gagal diperbarui"
          recovery="Notifikasi tetap seperti semula. Coba tandai lagi."
          actionLabel="Tutup pesan"
          onAction={() => setMarkError(null)}
        >
          {markError}
        </InlineAlert>
      ) : null}

      <FilterBarCard
        tabs={FILTERS.map((item) => ({
          id: item.id,
          label: `${item.label} (${counts[item.id]})`,
          tone: item.tone,
        }))}
        activeTab={filter}
        onTabChange={setFilter}
      />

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
              description={staffError(error, 'Kotak masuk belum dapat diambil dari server.')}
              recovery="Periksa koneksi, lalu muat ulang kotak masuk."
              actionLabel="Coba lagi"
              onRetry={() => refresh()}
            />
          ) : filtered.length === 0 ? (
            filter === 'all' ? (
              <EmptyStateCard
                title="Belum ada notifikasi"
                description="Kotak masuk akan terisi saat server mencatat perpindahan tahap, disposisi, atau peringatan SLA."
                recovery="Buka dashboard untuk melihat antrean tahap yang sedang berjalan."
                actionLabel="Ke dashboard"
                onReset={() => navigate('/dashboard')}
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
            filtered.map((item) => (
              <article
                key={item.id}
                className={`notif-card ${!item.unread ? 'is-read' : ''}`}
              >
                <div className="notif-card-body">
                  <div className="notif-top">
                    {item.unread ? (
                      <span className={`notif-dot ${dotTone(item)}`} aria-hidden="true" />
                    ) : (
                      <StatusPill tone="neutral">Sudah Dibaca</StatusPill>
                    )}
                    <StatusPill tone={statusTone(item)}>
                      {categoryLabel(item.category)}
                    </StatusPill>
                    <span className="notif-time">{item.time}</span>
                  </div>
                  <h2 className="notif-title" title={item.title}>
                    {item.title}
                  </h2>
                  <p className="notif-desc">{item.detail}</p>
                  {item.submissionId ? (
                    <p className="notif-desc ui-tabular" title={item.submissionId}>
                      Surat: {item.submissionId}
                    </p>
                  ) : null}
                </div>

                <div className="notif-actions">
                  {item.submissionId ? (
                    <Button
                      variant="secondary"
                      onClick={() => requestOpen(item)}
                    >
                      Buka Detail
                    </Button>
                  ) : null}
                  {item.unread ? (
                    <Button
                      variant="secondary"
                      loading={busyId === item.id}
                      pendingLabel="Menyimpan…"
                      onClick={() => setConfirmItem(item)}
                    >
                      Tandai dibaca
                    </Button>
                  ) : null}
                </div>
              </article>
            ))
          )}
        </div>

        <aside className="notif-pref-panel">
          <h2 className="notif-pref-title">Preferensi Notifikasi Internal</h2>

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

          <Link to="/sla-email" className="notif-sla-link">
            <Bell size={16} strokeWidth={1.5} aria-hidden="true" /> Atur SLA dan template email
          </Link>
          {isSuperAdmin(user) ? (
            <Link
              to="/pengiriman-notifikasi"
              className="notif-sla-link"
            >
              Log pengiriman
            </Link>
          ) : null}
        </aside>
      </div>

      <ConfirmDialog
        open={Boolean(confirmItem)}
        title="Tandai notifikasi dibaca?"
        impact={
          confirmItem
            ? `Notifikasi “${confirmItem.title}” akan ditandai sudah dibaca. Status ini tidak dapat dikembalikan dari halaman ini.`
            : 'Notifikasi akan ditandai sudah dibaca.'
        }
        confirmLabel="Tandai dibaca"
        tone="primary"
        busy={Boolean(busyId)}
        onConfirm={confirmMarkRead}
        onCancel={() => {
          if (!busyId) setConfirmItem(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmOpenItem)}
        title="Tandai dibaca dan buka detail?"
        impact={
          confirmOpenItem
            ? `Notifikasi “${confirmOpenItem.title}” masih belum dibaca. Membuka detail akan menandai notifikasi ini sudah dibaca${
                confirmOpenItem.submissionId ? ` dan membuka surat ${confirmOpenItem.submissionId}` : ''
              }.`
            : 'Membuka detail akan menandai notifikasi sudah dibaca.'
        }
        confirmLabel="Tandai dan buka"
        tone="primary"
        busy={Boolean(busyId)}
        onConfirm={confirmOpen}
        onCancel={() => {
          if (!busyId) setConfirmOpenItem(null);
        }}
      />

      <ConfirmDialog
        open={confirmAll}
        title="Tandai semua notifikasi dibaca?"
        impact={`${counts.unread} notifikasi belum dibaca akan ditandai sudah dibaca. Status ini tidak dapat dikembalikan dari halaman ini.`}
        confirmLabel="Tandai semua dibaca"
        tone="primary"
        busy={markingAll}
        onConfirm={confirmMarkAll}
        onCancel={() => {
          if (!markingAll) setConfirmAll(false);
        }}
      />
    </main>
  );
}
