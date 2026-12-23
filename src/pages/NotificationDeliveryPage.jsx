import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import { EmptyStateCard, ErrorStateCard, LoadingStateCard } from '../components/UiStateCards';
import { notificationsApi } from '../services/api';
import { formatDateTime, isSuperAdmin } from '../lib/hcd';
import { eventLabel, MAX_DELIVERY_ATTEMPTS, nextRetryAt } from '../lib/notificationTemplate';
import '../styles/ops-pages.css';

function statusLabel(status) {
  if (status === 'SENT') return 'Terkirim';
  if (status === 'FAILED') return 'Gagal';
  if (status === 'PENDING') return 'Menunggu';
  return status || '—';
}

function statusClass(status) {
  if (status === 'SENT') return 'is-teal';
  if (status === 'FAILED') return 'is-danger';
  return 'is-slate';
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
          <ArrowLeft size={16}  strokeWidth={1.5}/> Kembali ke Template
        </button>
        <button type="button" className="ops-btn-outline" onClick={load} disabled={loading}>
          <RefreshCw size={16}  strokeWidth={1.5}/> Muat ulang
        </button>
      </div>

      <div className="ops-title-block">
        <h1 className="ops-title">Log Pengiriman Notifikasi</h1>
        <p className="ops-subtitle">
          Riwayat kanal Email dan Microsoft Teams. Setiap baris gagal dapat diulang hingga{' '}
          {MAX_DELIVERY_ATTEMPTS} percobaan otomatis, lalu Super Admin dapat mencoba lagi.
        </p>
      </div>

      {toast ? (
        <div className={`ops-toast ${toast.tone === 'error' ? 'is-error' : ''}`} role="status">
          {toast.tone === 'error' ? <AlertTriangle size={16}  strokeWidth={1.5}/> : <CheckCircle2 size={16}  strokeWidth={1.5}/>}
          <span>{toast.message}</span>
        </div>
      ) : null}

      <div className="ops-chip-row">
        {[
          ['all', 'Semua'],
          ['failed', 'Gagal'],
          ['pending', 'Menunggu'],
          ['sent', 'Terkirim'],
          ['email', 'Email'],
          ['teams', 'Teams']
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={`ops-chip ${filter === value ? 'is-active' : ''}`}
            onClick={() => setFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingStateCard
          title="Memuat log pengiriman…"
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
          title="Belum ada pengiriman"
          description="Tidak ada baris Email atau Microsoft Teams yang cocok dengan filter ini."
          actionLabel="Tampilkan semua"
          onReset={() => setFilter('all')}
        />
      ) : (
        <div className="ops-table-card">
          <div className="ops-table-wrap">
            <table className="ops-table">
              <thead>
                <tr>
                  <th>WAKTU</th>
                  <th>KANAL</th>
                  <th>EVENT</th>
                  <th>PENERIMA</th>
                  <th>STATUS</th>
                  <th>PERCOBAAN</th>
                  <th>DETAIL</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const retryAt = nextRetryAt(row);
                  return (
                    <tr key={row.id} className={row.status === 'FAILED' ? 'is-failed-row' : ''}>
                      <td>
                        <div className="ops-strong">{formatDateTime(row.createdAt)}</div>
                        {row.registrationNo ? (
                          <div className="ops-subline">{row.registrationNo}</div>
                        ) : null}
                      </td>
                      <td>{row.channel === 'TEAMS' ? 'Microsoft Teams' : 'Email'}</td>
                      <td>
                        <div className="ops-strong">{eventLabel(row.eventType)}</div>
                        <div className="ops-subline">{row.eventType}</div>
                      </td>
                      <td>
                        <div>{row.recipientEmail || row.recipientRole || '—'}</div>
                        {row.recipientEmail && row.recipientRole ? (
                          <div className="ops-subline">{row.recipientRole}</div>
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
                          <div className="ops-subline">Ulang berikutnya {formatDateTime(retryAt)}</div>
                        ) : null}
                      </td>
                      <td>
                        {row.lastError ? (
                          <div className="ops-subline is-danger">{row.lastError}</div>
                        ) : row.sentAt ? (
                          <div className="ops-subline">Terkirim {formatDateTime(row.sentAt)}</div>
                        ) : (
                          '—'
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
                            {retryingId === row.id ? 'Mengulang…' : 'Coba lagi'}
                          </button>
                        ) : (
                          '—'
                        )}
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
                <div className="ops-strong">
                  {row.channel === 'TEAMS' ? 'Microsoft Teams' : 'Email'} · {statusLabel(row.status)}
                </div>
                <p className="ops-subline">
                  {eventLabel(row.eventType)} · {row.retryCount}/{MAX_DELIVERY_ATTEMPTS} percobaan
                </p>
                {row.lastError ? <p className="ops-subline is-danger">{row.lastError}</p> : null}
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
        <Link to="/sla-email" className="sla-inline-link">
          SLA &amp; Template Email
        </Link>
        .
      </p>

      {retryTarget ? (
        <Modal
          title="Ulangi pengiriman?"
          subtitle={`${retryTarget.channel === 'TEAMS' ? 'Microsoft Teams' : 'Email'} untuk ${eventLabel(retryTarget.eventType)} akan dikirim ulang sekarang.`}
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
              {retryingId ? 'Mengulang…' : 'Ya, coba lagi'}
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
