import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Button from '../components/Button';
import ConfirmDialog from '../components/ConfirmDialog';
import InlineAlert from '../components/InlineAlert';
import PageHeader from '../components/PageHeader';
import KpiCard from '../components/KpiCard';
import FilterBarCard from '../components/FilterBarCard';
import DenseDataTable, { TableCell } from '../components/DenseDataTable';
import StatusPill from '../components/StatusPill';
import { EmptyStateCard, ErrorStateCard, LoadingStateCard } from '../components/UiStateCards';
import { notificationsApi } from '../services/api';
import { formatDateTime, isSuperAdmin, ROLE_LABELS } from '../lib/hcd';
import { eventLabel, MAX_DELIVERY_ATTEMPTS, nextRetryAt } from '../lib/notificationTemplate';
import '../styles/ops-pages.css';
import '../styles/notification-delivery.css';

const FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'failed', label: 'Gagal' },
  { id: 'pending', label: 'Menunggu' },
  { id: 'sent', label: 'Terkirim' },
  { id: 'email', label: 'Email' },
  { id: 'teams', label: 'Teams' }
];

function staffError(err, fallback) {
  const message = String(err?.message || err || '').trim();
  if (!message || /\/api\/|https?:\/\//i.test(message)) return fallback;
  return message;
}

function statusLabel(status) {
  if (status === 'SENT') return 'Terkirim';
  if (status === 'FAILED') return 'Gagal';
  if (status === 'PENDING') return 'Menunggu';
  return status || 'Tidak ada';
}

function statusTone(status) {
  if (status === 'SENT') return 'done';
  if (status === 'FAILED') return 'overdue';
  if (status === 'PENDING') return 'warning';
  return 'neutral';
}

function channelLabel(channel) {
  return channel === 'TEAMS' ? 'Microsoft Teams' : 'Email';
}

function deliveryEventLabel(eventCode) {
  if (eventCode === 'PASSWORD_RESET') return 'Reset kata sandi';
  return eventLabel(eventCode);
}

function roleLabel(role) {
  if (!role) return '';
  return ROLE_LABELS[role] || role;
}

function recipientPrimary(row) {
  return row.recipientEmail || roleLabel(row.recipientRole) || 'Tidak ada';
}

function whenLabel(value) {
  if (!value) return 'Tidak ada';
  return formatDateTime(value);
}

export default function NotificationDeliveryPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManage = isSuperAdmin(user);

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [retryTarget, setRetryTarget] = useState(null);
  const [retryingId, setRetryingId] = useState(null);
  const [retryError, setRetryError] = useState(null);
  const [toast, setToast] = useState(null);

  const load = useCallback(async () => {
    if (!canManage) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const list = await notificationsApi.listDeliveries();
      setRows(Array.isArray(list) ? list : []);
    } catch (err) {
      setRows([]);
      setError(staffError(err, 'Riwayat pengiriman belum dapat diambil dari server.'));
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const counts = useMemo(() => {
    return {
      all: rows.length,
      failed: rows.filter((row) => row.status === 'FAILED').length,
      pending: rows.filter((row) => row.status === 'PENDING').length,
      sent: rows.filter((row) => row.status === 'SENT').length,
      email: rows.filter((row) => row.channel === 'EMAIL').length,
      teams: rows.filter((row) => row.channel === 'TEAMS').length
    };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === 'failed' && row.status !== 'FAILED') return false;
      if (filter === 'pending' && row.status !== 'PENDING') return false;
      if (filter === 'sent' && row.status !== 'SENT') return false;
      if (filter === 'email' && row.channel !== 'EMAIL') return false;
      if (filter === 'teams' && row.channel !== 'TEAMS') return false;
      if (!q) return true;
      const hay = `${row.registrationNo || ''} ${row.recipientEmail || ''} ${row.recipientRole || ''} ${row.eventType || ''} ${row.lastError || ''} ${channelLabel(row.channel)}`.toLowerCase();
      return hay.includes(q);
    });
  }, [rows, filter, search]);

  async function confirmRetry() {
    if (!retryTarget || retryingId) return;
    setRetryingId(retryTarget.id);
    setRetryError(null);
    try {
      await notificationsApi.retry(retryTarget.id);
      setRetryTarget(null);
      setToast('Pengiriman diulang.');
      await load();
    } catch (err) {
      setRetryTarget(null);
      setRetryError(staffError(err, 'Pengiriman belum dapat diulang.'));
    } finally {
      setRetryingId(null);
    }
  }

  function retryImpact(row) {
    const letter = row.registrationNo ? `, surat ${row.registrationNo}` : '';
    return `${channelLabel(row.channel)} untuk ${deliveryEventLabel(row.eventType)} kepada ${recipientPrimary(row)}${letter} akan dikirim ulang sekarang.`;
  }

  if (!canManage) {
    return (
      <main className="ops-page delivery-page">
        <ErrorStateCard
          title="Akses ditolak"
          description="Hanya Super Admin yang dapat membuka log pengiriman notifikasi."
          recovery="Kembali ke dashboard untuk melanjutkan pekerjaan staf."
          actionLabel="Kembali"
          onRetry={() => navigate('/dashboard')}
        />
      </main>
    );
  }

  return (
    <main className="ops-page delivery-page">
      <PageHeader
        backTo="/sla-email"
        backLabel="Kembali ke SLA dan Template Email"
        title="Log Pengiriman Notifikasi"
        subtitle={`Riwayat kanal Email dan Microsoft Teams. Setiap baris gagal dapat diulang hingga ${MAX_DELIVERY_ATTEMPTS} percobaan otomatis, lalu Super Admin dapat mencoba lagi.`}
        accessLabel="Super Admin"
        actions={
          <Button
            variant="secondary"
            onClick={load}
            disabled={loading}
            loading={loading}
            pendingLabel="Memuat ulang"
          >
            <RefreshCw size={16} strokeWidth={1.5} aria-hidden="true" /> Muat ulang
          </Button>
        }
      />
      <section className="delivery-kpi-grid" aria-label="Ringkasan log pengiriman">
        <KpiCard
          variant="highlight"
          eyebrow="Semua Pengiriman"
          value={`${counts.all} baris`}
          caption="Email dan Microsoft Teams"
        />
        <KpiCard
          eyebrow="Terkirim"
          value={`${counts.sent} baris`}
          caption="Kanal berhasil menerima pesan"
        />
        <KpiCard
          className={counts.pending > 0 ? 'delivery-kpi-pending' : ''}
          eyebrow="Menunggu"
          value={`${counts.pending} baris`}
          caption="Masih dalam antrean kirim"
        />
        <KpiCard
          className={counts.failed > 0 ? 'delivery-kpi-failed' : ''}
          eyebrow="Gagal"
          value={`${counts.failed} baris`}
          caption="Dapat diulang oleh Super Admin"
        />
      </section>
      <p className="delivery-live-count" role="status" aria-atomic="true">
        {filtered.length} pengiriman cocok dari {counts.all} baris log.
      </p>

      {retryError ? (
        <InlineAlert
          tone="error"
          title="Pengiriman belum diulang"
          recovery="Status baris tetap seperti semula. Coba lagi jika kanal sudah siap."
          actionLabel="Tutup pesan"
          onAction={() => setRetryError(null)}
        >
          {retryError}
        </InlineAlert>
      ) : null}

      <FilterBarCard
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari nomor surat, penerima, atau kejadian..."
        searchLabel="Cari log pengiriman"
        tabs={FILTERS.map((item) => ({
          id: item.id,
          label: `${item.label} (${counts[item.id]})`,
          tone: item.id === 'failed' ? 'overdue' : undefined,
        }))}
        activeTab={filter}
        onTabChange={setFilter}
      />

      {loading ? (
        <LoadingStateCard
          title="Memuat log pengiriman"
          description="Mengambil riwayat Email dan Microsoft Teams dari server."
          progress={44}
        />
      ) : error ? (
        <ErrorStateCard
          title="Gagal memuat log"
          description={error}
          recovery="Periksa koneksi, lalu muat ulang log pengiriman."
          actionLabel="Coba lagi"
          onRetry={load}
        />
      ) : filtered.length === 0 ? (
        <EmptyStateCard
          title={filter === 'all' ? 'Belum ada pengiriman' : 'Tidak ada pengiriman yang cocok'}
          description={
            filter === 'all'
              ? 'Belum ada baris Email atau Microsoft Teams di log ini.'
              : 'Filter yang dipilih belum menemukan baris pengiriman.'
          }
          recovery={
            filter === 'all'
              ? 'Buka SLA dan template email jika Anda perlu mengirim uji atau memeriksa template.'
              : 'Tampilkan semua baris untuk melihat log pengiriman lengkap.'
          }
          actionLabel={filter === 'all' ? 'Ke SLA dan template email' : 'Tampilkan semua'}
          onReset={filter === 'all' ? () => navigate('/sla-email') : () => setFilter('all')}
        />
      ) : (
        <>
          <div className="delivery-desktop-table">
            <DenseDataTable
              columns={[
                {
                  key: 'when',
                  header: 'Waktu',
                  render: (row) => (
                    <TableCell
                      primary={
                        <span className="ui-tabular">{whenLabel(row.createdAt)}</span>
                      }
                      caption={
                        row.registrationNo ? (
                          <StatusPill tone="mint" className="ui-tabular">
                            {row.registrationNo}
                          </StatusPill>
                        ) : null
                      }
                    />
                  ),
                },
                {
                  key: 'channel',
                  header: 'Kanal',
                  render: (row) => (
                    <StatusPill tone={row.channel === 'TEAMS' ? 'mint' : 'neutral'}>
                      {channelLabel(row.channel)}
                    </StatusPill>
                  ),
                },
                {
                  key: 'event',
                  header: 'Kejadian',
                  render: (row) => (
                    <TableCell
                      primary={deliveryEventLabel(row.eventType)}
                      caption={
                        row.eventType ? (
                          <span className="ui-tabular">{row.eventType}</span>
                        ) : null
                      }
                    />
                  ),
                },
                {
                  key: 'recipient',
                  header: 'Penerima',
                  render: (row) => (
                    <TableCell
                      primary={recipientPrimary(row)}
                      caption={
                        row.recipientEmail && row.recipientRole
                          ? roleLabel(row.recipientRole)
                          : null
                      }
                    />
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (row) => (
                    <StatusPill tone={statusTone(row.status)}>
                      {statusLabel(row.status)}
                    </StatusPill>
                  ),
                },
                {
                  key: 'retry',
                  header: 'Percobaan',
                  render: (row) => {
                    const retryAt = nextRetryAt(row);
                    return (
                      <TableCell
                        primary={
                          <span className="ui-tabular">
                            {row.retryCount}/{MAX_DELIVERY_ATTEMPTS}
                          </span>
                        }
                        caption={
                          retryAt ? (
                            <span className="ui-tabular">
                              Ulang berikutnya {whenLabel(retryAt)}
                            </span>
                          ) : null
                        }
                      />
                    );
                  },
                },
                {
                  key: 'detail',
                  header: 'Detail',
                  render: (row) =>
                    row.lastError ? (
                      row.lastError
                    ) : row.sentAt ? (
                      <span className="ui-tabular">
                        Terkirim {whenLabel(row.sentAt)}
                      </span>
                    ) : (
                      'Tidak ada'
                    ),
                },
                {
                  key: 'action',
                  header: 'Aksi',
                  render: (row) =>
                    row.status === 'FAILED' ? (
                      <div className="ui-table-actions">
                        <Button
                          variant="secondary"
                          disabled={retryingId === row.id}
                          loading={retryingId === row.id}
                          pendingLabel="Mengulang"
                          onClick={() => setRetryTarget(row)}
                        >
                          Coba lagi
                        </Button>
                      </div>
                    ) : null,
                },
              ]}
              rows={filtered}
              getRowId={(row) => row.id}
              getRowClassName={(row) =>
                row.status === 'FAILED' ? 'is-rejected' : ''
              }
              summary={`Menampilkan ${filtered.length} dari ${counts.all} pengiriman`}
            />
          </div>
          <div className="ops-mobile-cards delivery-mobile-cards">
            {filtered.map((row) => (
              <article key={row.id} className="ops-mobile-card">
                <div className="delivery-card-top">
                  <StatusPill tone={row.channel === 'TEAMS' ? 'mint' : 'neutral'}>
                    {channelLabel(row.channel)}
                  </StatusPill>
                  <StatusPill tone={statusTone(row.status)}>{statusLabel(row.status)}</StatusPill>
                </div>
                <p className="ops-subline ui-tabular">{whenLabel(row.createdAt)}</p>
                {row.registrationNo ? (
                  <StatusPill tone="mint" className="ui-tabular">
                    {row.registrationNo}
                  </StatusPill>
                ) : null}
                <p className="ops-subline">
                  {deliveryEventLabel(row.eventType)},{' '}
                  <span className="ui-tabular">
                    {row.retryCount}/{MAX_DELIVERY_ATTEMPTS}
                  </span>{' '}
                  percobaan
                </p>
                <p className="ops-subline">{recipientPrimary(row)}</p>
                {row.recipientEmail && row.recipientRole ? (
                  <p className="ops-subline">{roleLabel(row.recipientRole)}</p>
                ) : null}
                {row.lastError ? <p className="ops-subline is-danger">{row.lastError}</p> : null}
                {row.sentAt && !row.lastError ? (
                  <p className="ops-subline ui-tabular">Terkirim {whenLabel(row.sentAt)}</p>
                ) : null}
                {row.status === 'FAILED' ? (
                  <Button
                    variant="secondary"
                    disabled={retryingId === row.id}
                    loading={retryingId === row.id}
                    pendingLabel="Mengulang"
                    onClick={() => setRetryTarget(row)}
                  >
                    Coba lagi
                  </Button>
                ) : null}
              </article>
            ))}
          </div>
        </>
      )}

      <p className="ops-subtitle">
        Template diatur di{' '}
        <Link to="/sla-email" className="ops-inline-link">
          SLA dan template email
        </Link>.
      </p>

      <ConfirmDialog
        open={Boolean(retryTarget)}
        title="Ulangi pengiriman?"
        impact={retryTarget ? retryImpact(retryTarget) : ''}
        confirmLabel="Ulangi pengiriman"
        tone="primary"
        busy={Boolean(retryingId)}
        onCancel={() => {
          if (!retryingId) setRetryTarget(null);
        }}
        onConfirm={confirmRetry}
      />

      {toast ? (
        <div className="ui-toast" role="status">
          {toast}
        </div>
      ) : null}
    </main>
  );
}
