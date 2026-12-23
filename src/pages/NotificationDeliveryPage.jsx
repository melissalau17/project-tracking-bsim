import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import { EmptyStateCard, ErrorStateCard, LoadingStateCard } from '../components/UiStateCards';
import { notificationsApi } from '../services/api';
import { formatDateTime, isSuperAdmin, ROLE_LABELS } from '../lib/hcd';
import { eventLabel, MAX_DELIVERY_ATTEMPTS, nextRetryAt } from '../lib/notificationTemplate';
import '../styles/ops-pages.css';

const FILTERS = [
  ['all', 'Semua'],
  ['failed', 'Gagal'],
  ['pending', 'Menunggu'],
  ['sent', 'Terkirim'],
  ['email', 'Email'],
  ['teams', 'Teams']
];

function statusLabel(status) {
  if (status === 'SENT') return 'Terkirim';
  if (status === 'FAILED') return 'Gagal';
  if (status === 'PENDING') return 'Menunggu';
  return status || 'Tidak ada';
}

function statusClass(status) {
  if (status === 'SENT') return 'is-teal';
  if (status === 'FAILED') return 'is-danger';
  return 'is-slate';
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
  const [retryTarget, setRetryTarget] = useState(null);
  const [retryingId, setRetryingId] = useState(null);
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
      setError(err?.message || 'Gagal memuat riwayat pengiriman.');
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    load();
  }, [load]);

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
    return rows.filter((row) => {
      if (filter === 'failed') return row.status === 'FAILED';
      if (filter === 'pending') return row.status === 'PENDING';
      if (filter === 'sent') return row.status === 'SENT';
      if (filter === 'email') return row.channel === 'EMAIL';
      if (filter === 'teams') return row.channel === 'TEAMS';
      return true;
    });
  }, [rows, filter]);

  async function confirmRetry() {
    if (!retryTarget || retryingId) return;
    setRetryingId(retryTarget.id);
    try {
      await notificationsApi.retry(retryTarget.id);
      setRetryTarget(null);
      setToast({ tone: 'success', message: 'Pengiriman diulang.' });
      await load();
    } catch (err) {
      setToast({ tone: 'error', message: err?.message || 'Gagal mengulang pengiriman.' });
    } finally {
      setRetryingId(null);
    }
  }

  if (!canManage) {
    return (
      <div className="ops-page">
        <ErrorStateCard
          title="Akses ditolak"
          description="Hanya Super Admin yang dapat membuka log pengiriman notifikasi."
          actionLabel="Kembali"
          onRetry={() => navigate('/dashboard')}
        />
      </div>
    );
  }

  return (
    <div className="ops-page">
      <div className="ops-back-row">
        <button type="button" className="ops-back-pill" onClick={() => navigate('/sla-email')}>
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Kembali ke SLA dan template email
        </button>
        <span className="ops-access-pill">Super Admin</span>
      </div>

      <div className="ops-header-row">
        <div className="ops-title-block">
          <h1 className="ops-title">Log pengiriman notifikasi</h1>
          <p className="ops-subtitle">
            Riwayat kanal Email dan Microsoft Teams. Setiap baris gagal dapat diulang hingga{' '}
            {MAX_DELIVERY_ATTEMPTS} percobaan otomatis, lalu Super Admin dapat mencoba lagi.
          </p>
          <p className="ops-access-pill ops-only-mobile">Super Admin</p>
        </div>
        <div className="ops-header-actions">
          <button type="button" className="ops-btn-outline" onClick={load} disabled={loading}>
            <RefreshCw size={16} strokeWidth={1.5} aria-hidden="true" /> Muat ulang
          </button>
        </div>
      </div>

      {toast ? (
        <div
          className={`ops-toast ${toast.tone === 'error' ? 'is-error' : ''}`}
          role="status"
          aria-live="polite"
        >
          {toast.tone === 'error' ? (
            <AlertTriangle size={16} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />
          )}
          <span>{toast.message}</span>
        </div>
      ) : null}

      <div className="ops-chip-row">
        {FILTERS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={`ops-chip ${filter === value ? 'is-active' : ''}`}
            onClick={() => setFilter(value)}
          >
            {label} ({counts[value]})
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingStateCard
          title="Memuat log pengiriman"
          description="Mengambil riwayat Email dan Microsoft Teams dari server."
        />
      ) : error ? (
        <ErrorStateCard
          title="Gagal memuat log"
          description={error}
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
              ? 'Muat ulang jika pengiriman baru saja dikirim dari SLA dan template email.'
              : 'Pilih Semua untuk menampilkan seluruh log pengiriman.'
          }
          actionLabel={filter === 'all' ? undefined : 'Tampilkan semua'}
          onReset={filter === 'all' ? undefined : () => setFilter('all')}
        />
      ) : (
        <div className="ops-table-card">
          <div className="ops-table-wrap">
            <table className="ops-table">
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Kanal</th>
                  <th>Kejadian</th>
                  <th>Penerima</th>
                  <th>Status</th>
                  <th>Percobaan</th>
                  <th>Detail</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const retryAt = nextRetryAt(row);
                  return (
                    <tr key={row.id}>
                      <td>
                        <div className="ops-strong">{whenLabel(row.createdAt)}</div>
                        {row.registrationNo ? (
                          <div className="ops-subline">{row.registrationNo}</div>
                        ) : null}
                      </td>
                      <td>{channelLabel(row.channel)}</td>
                      <td>
                        <div className="ops-strong">{deliveryEventLabel(row.eventType)}</div>
                      </td>
                      <td>
                        <div>{recipientPrimary(row)}</div>
                        {row.recipientEmail && row.recipientRole ? (
                          <div className="ops-subline">{roleLabel(row.recipientRole)}</div>
                        ) : null}
                      </td>
                      <td>
                        <span className={`ops-pill ${statusClass(row.status)}`}>
                          {statusLabel(row.status)}
                        </span>
                      </td>
                      <td>
                        {row.retryCount}/{MAX_DELIVERY_ATTEMPTS}
                        {retryAt ? (
                          <div className="ops-subline">Ulang berikutnya {whenLabel(retryAt)}</div>
                        ) : null}
                      </td>
                      <td>
                        {row.lastError ? (
                          <div className="ops-subline is-danger">{row.lastError}</div>
                        ) : row.sentAt ? (
                          <div className="ops-subline">Terkirim {whenLabel(row.sentAt)}</div>
                        ) : (
                          <div className="ops-subline">Tidak ada</div>
                        )}
                      </td>
                      <td>
                        {row.status === 'FAILED' ? (
                          <button
                            type="button"
                            className="ops-btn-outline"
                            disabled={Boolean(retryingId)}
                            onClick={() => setRetryTarget(row)}
                          >
                            {retryingId === row.id ? 'Mengulang' : 'Coba lagi'}
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="ops-mobile-cards">
            {filtered.map((row) => (
              <article key={row.id} className="ops-mobile-card">
                <div className="ops-strong">{channelLabel(row.channel)}</div>
                <p className={`ops-pill ${statusClass(row.status)}`}>{statusLabel(row.status)}</p>
                <p className="ops-subline">{whenLabel(row.createdAt)}</p>
                {row.registrationNo ? <p className="ops-subline">{row.registrationNo}</p> : null}
                <p className="ops-subline">
                  {deliveryEventLabel(row.eventType)}, {row.retryCount}/{MAX_DELIVERY_ATTEMPTS} percobaan
                </p>
                <p className="ops-subline">{recipientPrimary(row)}</p>
                {row.recipientEmail && row.recipientRole ? (
                  <p className="ops-subline">{roleLabel(row.recipientRole)}</p>
                ) : null}
                {row.lastError ? <p className="ops-subline is-danger">{row.lastError}</p> : null}
                {row.sentAt && !row.lastError ? (
                  <p className="ops-subline">Terkirim {whenLabel(row.sentAt)}</p>
                ) : null}
                {row.status === 'FAILED' ? (
                  <button
                    type="button"
                    className="ops-btn-outline"
                    disabled={Boolean(retryingId)}
                    onClick={() => setRetryTarget(row)}
                  >
                    Coba lagi
                  </button>
                ) : null}
              </article>
            ))}
          </div>
        </div>
      )}

      <p className="ops-subtitle">
        Template diatur di{' '}
        <Link to="/sla-email" className="ops-inline-link">
          SLA dan template email
        </Link>.
      </p>

      {retryTarget ? (
        <Modal
          title="Ulangi pengiriman?"
          subtitle={`${channelLabel(retryTarget.channel)} untuk ${deliveryEventLabel(retryTarget.eventType)} akan dikirim ulang sekarang.`}
          eyebrow="Log pengiriman"
          size="narrow"
          onClose={() => (retryingId ? null : setRetryTarget(null))}
        >
          <div className="modal-actions">
            <button
              type="button"
              className="modal-btn-secondary"
              disabled={Boolean(retryingId)}
              onClick={() => setRetryTarget(null)}
            >
              Batal
            </button>
            <button
              type="button"
              className="modal-btn-primary"
              disabled={Boolean(retryingId)}
              onClick={confirmRetry}
            >
              {retryingId ? 'Mengulang' : 'Ulangi pengiriman'}
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
