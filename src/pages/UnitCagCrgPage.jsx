import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { EmptyStateCard, ErrorStateCard, LoadingStateCard } from '../components/UiStateCards';
import Modal from '../components/Modal';
import { formatDate, formatRupiah, hasAnyRole } from '../lib/hcd';
import '../styles/ops-pages.css';

export default function UnitCagCrgPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    submissions,
    picCandidates,
    assignPic,
    loading,
    error,
    refresh,
    settings
  } = useHcd();

  const [search, setSearch] = useState('');
  const [chipFilter, setChipFilter] = useState('all');
  const [assignTarget, setAssignTarget] = useState(null);
  const [selectedPicId, setSelectedPicId] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const canAssign = hasAnyRole(user, ['ASMEN', 'ADMIN_BSIM']);

  const unitRows = useMemo(() => {
    return submissions
      .filter((s) => s.recordStatus === 'ACTIVE')
      .filter((s) => s.unitCode === 'CAG' || s.unitCode === 'CRG' || !s.unitCode)
      .filter((s) => s.stage === 3 || s.stage === 4)
      .filter((s) => !s.isCompleted);
  }, [submissions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unitRows.filter((row) => {
      if (chipFilter === 'T3' && row.stage !== 3) return false;
      if (chipFilter === 'T4' && row.stage !== 4) return false;
      if (chipFilter === 'overdue' && row.slaStatus !== 'overdue') return false;
      if (!q) return true;
      const hay = `${row.displayNo} ${row.applicantName} ${row.unitCode || ''} ${row.picName || ''}`;
      return hay.toLowerCase().includes(q);
    });
  }, [unitRows, search, chipFilter]);

  const waitingCount = unitRows.filter((r) => r.stage === 3).length;

  function showToast(message, tone = 'success') {
    setToast({ message, tone });
    window.setTimeout(() => setToast(null), 3600);
  }

  function openAssignModal(row) {
    const unitId = row.unitId;
    const preferred = picCandidates.find((p) => p.unitId === unitId && p.available);
    const fallback = picCandidates.find((p) => p.available);
    setAssignTarget(row);
    setSelectedPicId(preferred?.id || fallback?.id || '');
  }

  function closeAssignModal() {
    if (saving) return;
    setAssignTarget(null);
    setSelectedPicId('');
  }

  async function handleConfirmAssign() {
    if (!assignTarget || !selectedPicId) return;
    setSaving(true);
    try {
      await assignPic(assignTarget.id, selectedPicId);
      const pic = picCandidates.find((p) => p.id === selectedPicId);
      showToast(
        `PIC ${pic?.name || 'terpilih'} ditugaskan ke ${assignTarget.displayNo} (Tahap 4). Notifikasi terkirim.`
      );
      setAssignTarget(null);
      setSelectedPicId('');
    } catch (err) {
      showToast(err?.message || 'Gagal menugaskan PIC.', 'error');
    } finally {
      setSaving(false);
    }
  }

  const candidatesForTarget = useMemo(() => {
    if (!assignTarget) return picCandidates;
    const sameUnit = picCandidates.filter((p) => p.unitId === assignTarget.unitId);
    return sameUnit.length ? sameUnit : picCandidates;
  }, [assignTarget, picCandidates]);

  return (
    <div className="ops-page">

      <div className="ops-back-row">
        <button type="button" className="ops-back-pill" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Kembali ke dashboard
        </button>
        <span className="ops-access-pill">Asmen unit, tahap 3–4</span>
      </div>

      <div className="ops-header-row">
        <div className="ops-title-block">
          <h1 className="ops-title">Antrean unit CAG / CRG</h1>
          <p className="ops-subtitle">
            Terima disposisi, lalu tunjuk PIC asesmen untuk setiap berkas.
          </p>
          <p className="ops-access-pill ops-only-mobile">Asmen unit, tahap 3–4</p>
        </div>
        <div className="ops-header-actions">
          <button
            type="button"
            className="ops-btn-primary"
            disabled={!canAssign || waitingCount === 0 || loading}
            onClick={() => {
              const first = unitRows.find((r) => r.stage === 3);
              if (first) openAssignModal(first);
            }}
            title={waitingCount === 0 ? 'Tidak ada surat yang menunggu penunjukan PIC' : undefined}
          >
            {waitingCount > 0 ? `Tunjuk PIC (${waitingCount} menunggu)` : 'Tunjuk PIC'}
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


      <div className="ops-filter-bar">
        <div className="ops-search-box">
          <Search size={16} className="ops-search-icon" strokeWidth={1.5} aria-hidden="true" />
          <input
            type="text"
            className="ops-search-input"
            placeholder="Cari nomor surat, pemohon, unit, atau PIC"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="ops-chip-row">
          <button
            type="button"
            className={`ops-chip ${chipFilter === 'all' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('all')}
          >
            Semua ({unitRows.length})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === 'T3' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('T3')}
          >
            Terima unit ({unitRows.filter((r) => r.stage === 3).length})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === 'T4' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('T4')}
          >
            PIC ditunjuk ({unitRows.filter((r) => r.stage === 4).length})
          </button>
          <button
            type="button"
            className={`ops-chip is-danger ${chipFilter === 'overdue' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('overdue')}
          >
            SLA overdue ({unitRows.filter((r) => r.slaStatus === 'overdue').length})
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingStateCard
          title="Memuat antrean unit CAG / CRG…"
          description="Mengambil surat pada tahap 3-4 dari server HCD."
          progress={45}
        />
      ) : error ? (
        <ErrorStateCard
          title="Antrean unit gagal dimuat"
          description={error}
          actionLabel="Coba lagi"
          onRetry={refresh}
        />
      ) : filtered.length === 0 ? (
        <EmptyStateCard
          title={unitRows.length === 0 ? 'Belum ada surat di unit CAG / CRG' : 'Tidak ada surat yang cocok'}
          description={
            unitRows.length === 0
              ? 'Surat akan muncul di sini setelah Tim DBG mendisposisikannya ke unit CAG atau CRG (Tahap 3).'
              : 'Filter yang dipilih belum menemukan berkas. Reset filter untuk melihat semua surat unit.'
          }
          actionLabel="Reset filter"
          onReset={() => {
            setSearch('');
            setChipFilter('all');
          }}
        />
      ) : (
        <>
          <div className="ops-table-card ops-table-wrap">
            <table className="ops-table">
              <thead>
                <tr>
                  <th>Surat dan pemohon</th>
                  <th>Unit dan nominal</th>
                  <th>Asmen dan manager</th>
                  <th>Status tahap</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="ops-code">{row.displayNo}</div>
                      <div className="ops-strong">{row.applicantName}</div>
                      <div className="ops-subline">
                        Surat asal {row.applicantLetterNo || '—'} · masuk {formatDate(row.receivedDate)}
                      </div>
                    </td>
                    <td>
                      <div className="ops-strong">
                        {row.unitCode || '—'} · {formatRupiah(row.requestedAmount)}
                      </div>
                      <div className="ops-subline">{row.subject}</div>
                    </td>
                    <td>
                      <div className="ops-subline">
                        {row.stage === 3
                          ? `Manager dan asmen ${row.unitCode || 'unit'} terinfo`
                          : row.picName
                          ? `PIC ${row.picName} · manager ${row.unitCode} terinfo`
                          : 'PIC belum tercatat'}
                      </div>
                    </td>
                    <td>
                      <span className={`ops-pill ${row.stage === 4 ? 'is-teal' : 'is-amber'}`}>
                        {row.stage === 3
                          ? `Terima unit · ${formatDate(row.stageEnteredAt)}`
                          : `PIC ditunjuk · ${formatDate(row.stageEnteredAt)}`}
                      </span>
                      <div className="ops-subline">{row.slaDetail}</div>
                    </td>
                    <td>
                      <div className="ops-actions-cell">
                        {row.stage === 3 ? (
                          <button
                            type="button"
                            className="ops-btn-primary"
                            disabled={!canAssign}
                            onClick={() => openAssignModal(row)}
                          >
                            Tunjuk PIC
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="ops-btn-primary"
                            onClick={() => navigate('/asesmen')}
                          >
                            Buka asesmen
                          </button>
                        )}
                        <button
                          type="button"
                          className="ops-btn-outline"
                          onClick={() => navigate(`/pengajuan/${row.slug}`)}
                        >
                          Detail
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="ops-mobile-cards">
            {filtered.map((row) => (
              <div
                key={row.id}
                className="ops-mobile-card"
              >
                <div className="ops-mobile-top">
                  <div>
                    <div className="ops-code">
                      {row.displayNo} · {row.unitCode || '—'} · {formatRupiah(row.requestedAmount)}
                    </div>
                    <div className="ops-strong">{row.applicantName}</div>
                  </div>
                  <span className={`ops-pill ${row.stage === 4 ? 'is-teal' : 'is-amber'}`}>
                    {row.stage === 3 ? 'Terima unit' : 'PIC ditunjuk'}
                  </span>
                </div>
                <div className="ops-mobile-meta">
                  <span>
                    {row.stage === 3
                      ? `Manager dan asmen ${row.unitCode || 'unit'} terinfo`
                      : `PIC ${row.picName || '—'}`}
                  </span>
                  <span>{row.slaDetail}</span>
                </div>
                <div className="ops-mobile-actions">
                  {row.stage === 3 ? (
                    <button
                      type="button"
                      className="ops-btn-primary"
                      disabled={!canAssign}
                      onClick={() => openAssignModal(row)}
                    >
                      Tunjuk PIC
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ops-btn-primary"
                      onClick={() => navigate('/asesmen')}
                    >
                      Buka asesmen
                    </button>
                  )}
                  <button
                    type="button"
                    className="ops-btn-outline"
                    onClick={() => navigate(`/pengajuan/${row.slug}`)}
                  >
                    Detail
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="ops-info-strip">
        <strong>Beban PIC asesmen aktif:</strong>{' '}
        {picCandidates.length === 0
          ? 'Belum ada pengguna dengan peran PIC asesmen pada direktori.'
          : picCandidates
              .slice(0, 4)
              .map(
                (p) =>
                  `${p.name} (${p.activeAssignments}/${p.capacity}${
                    p.availabilityStatus === 'ON_LEAVE' ? ' · cuti' : ''
                  })`
              )
              .join(' · ')}
        {' · '}
        Batas aktif {settings.picMaxActiveAssignments} berkas per PIC, peringatan pada{' '}
        {settings.picWarningThreshold} berkas.
      </div>

      {assignTarget ? (
        <Modal
          title="Penunjukan PIC asesmen"
          eyebrow="Tahap 4, tunjuk PIC"
          subtitle={
            <>
              Pilih PIC untuk <strong>{assignTarget.applicantName}</strong> (
              {assignTarget.displayNo}). Hanya PIC unit {assignTarget.unitCode || 'terkait'} yang
              tersedia yang dapat ditugaskan.
            </>
          }
          onClose={closeAssignModal}
          footer={
            <>
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={closeAssignModal}
                disabled={saving}
              >
                Batal
              </button>
              <button
                type="button"
                className="modal-btn-primary"
                onClick={handleConfirmAssign}
                disabled={!selectedPicId || saving}
              >
                {saving ? 'Menyimpan…' : 'Simpan dan tugaskan PIC'}
              </button>
            </>
          }
        >
          <div className="modal-summary">
            <div className="modal-summary-item">
              <dt>Surat asal</dt>
              <dd>{assignTarget.applicantLetterNo || '—'}</dd>
            </div>
            <div className="modal-summary-item">
              <dt>Unit tujuan</dt>
              <dd>
                {assignTarget.unitCode || '—'} · {assignTarget.unitName || '—'}
              </dd>
            </div>
            <div className="modal-summary-item">
              <dt>Nominal usulan</dt>
              <dd>{formatRupiah(assignTarget.requestedAmount)}</dd>
            </div>
            <div className="modal-summary-item">
              <dt>SLA tahap 3</dt>
              <dd>{assignTarget.slaDetail}</dd>
            </div>
          </div>

          {candidatesForTarget.length === 0 ? (
            <div className="modal-alert is-warning">
              <AlertTriangle size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>
                Belum ada pengguna berperan PIC asesmen. Tambahkan PIC melalui menu Manajemen user
                sebelum menunjuk PIC.
              </span>
            </div>
          ) : (
            <div className="modal-choice-list">
              {candidatesForTarget.map((pic) => {
                const disabled = !pic.available;
                return (
                  <button
                    key={pic.id}
                    type="button"
                    className={`modal-choice ${selectedPicId === pic.id ? 'is-selected' : ''}`}
                    onClick={() => setSelectedPicId(pic.id)}
                    disabled={disabled}
                  >
                    <span className="modal-choice-name">
                      <strong>{pic.name}</strong>
                      <span>{pic.email}</span>
                    </span>
                    <span className="modal-choice-meta">
                      {pic.availabilityStatus === 'ON_LEAVE'
                        ? 'Cuti'
                        : `${pic.activeAssignments}/${pic.capacity} berkas`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="modal-alert is-info">
            <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>
              Penugasan mengirim aksi penunjukan PIC dan memindahkan surat ke Tahap 4.
              Manager unit menerima notifikasi otomatis.
            </span>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
