import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { EmptyStateCard, ErrorStateCard, LoadingStateCard } from '../components/UiStateCards';
import Modal from '../components/Modal';
import { formatDate, formatRupiah, hasAnyRole } from '../lib/hcd';
import '../styles/ops-pages.css';

const BOARD_REASONS = [
  { value: 'TIDAK_SESUAI_KEBIJAKAN', label: 'Tidak sesuai kebijakan penyaluran' },
  { value: 'ANGGARAN_TIDAK_TERSEDIA', label: 'Anggaran tidak tersedia' },
  { value: 'DOKUMEN_TIDAK_LENGKAP', label: 'Dokumen pendukung tidak lengkap' }
];

export default function DireksiBerkasPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { submissions, boardDecide, uploadDocs, addNote, loading, error, refresh } = useHcd();

  const [search, setSearch] = useState('');
  const [chipFilter, setChipFilter] = useState('all');
  const [boardRow, setBoardRow] = useState(null);
  const [decision, setDecision] = useState('APPROVED');
  const [approvedAmount, setApprovedAmount] = useState('');
  const [reasonCode, setReasonCode] = useState('TIDAK_SESUAI_KEBIJAKAN');
  const [note, setNote] = useState('');
  const [validation, setValidation] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const canDecide = hasAnyRole(user, ['DIREKSI']);
  const canUploadDocs = hasAnyRole(user, ['PIC_ASESMEN']);

  const rows = useMemo(
    () =>
      submissions.filter(
        (s) =>
          (s.recordStatus === 'ACTIVE' && (s.stage === 8 || s.stage === 9)) ||
          s.recordStatus === 'REJECTED'
      ),
    [submissions]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (chipFilter === 'T8' && row.stage !== 8) return false;
      if (chipFilter === 'T9' && row.stage !== 9) return false;
      if (chipFilter === 'rejected' && row.recordStatus !== 'REJECTED') return false;
      if (!q) return true;
      const hay = `${row.displayNo} ${row.applicantName} ${row.disbursementNo || ''}`;
      return hay.toLowerCase().includes(q);
    });
  }, [rows, search, chipFilter]);

  function showToast(message, tone = 'success') {
    setToast({ message, tone });
    window.setTimeout(() => setToast(null), 3600);
  }

  function openBoard(row) {
    setBoardRow(row);
    setDecision('APPROVED');
    setApprovedAmount(String(row.requestedAmount || ''));
    setReasonCode('TIDAK_SESUAI_KEBIJAKAN');
    setNote('');
    setValidation(null);
  }

  function closeBoard() {
    if (saving) return;
    setBoardRow(null);
    setValidation(null);
  }

  async function handleBoardDecision() {
    if (!boardRow) return;
    setValidation(null);
    setSaving(true);
    try {
      if (decision === 'APPROVED') {
        const amount = Number(String(approvedAmount).replace(/[^0-9]/g, ''));
        if (!amount) {
          setValidation('Nominal disetujui wajib lebih besar dari 0.');
          setSaving(false);
          return;
        }
        await boardDecide(boardRow.id, 'APPROVED', { approvedAmount: amount });
        if (note.trim()) await addNote(boardRow.id, `Catatan direksi: ${note.trim()}`);
        showToast(
          `${boardRow.displayNo} disetujui direksi, ${formatRupiah(amount)}, dan lanjut ke berkas pencairan tahap 9.`
        );
      } else if (decision === 'DEFERRED') {
        await boardDecide(boardRow.id, 'DEFERRED');
        if (note.trim()) await addNote(boardRow.id, `Ditunda direksi: ${note.trim()}`);
        showToast(`${boardRow.displayNo} ditunda direksi. Surat tetap di tahap 8.`);
      } else if (decision === 'RETURNED') {
        await boardDecide(boardRow.id, 'RETURNED');
        if (note.trim()) await addNote(boardRow.id, `Dikembalikan direksi: ${note.trim()}`);
        showToast(`${boardRow.displayNo} dikembalikan ke review risiko DBG, tahap 7.`);
      } else {
        if (!note.trim()) {
          setValidation('Catatan penolakan wajib diisi.');
          setSaving(false);
          return;
        }
        await boardDecide(boardRow.id, 'REJECTED', {
          rejectionReasonCode: reasonCode,
          rejectionNotes: note.trim()
        });
        showToast(`${boardRow.displayNo} ditolak direksi dan diarsipkan.`);
      }
      setBoardRow(null);
    } catch (err) {
      showToast(err?.message || 'Gagal menyimpan keputusan direksi.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleUploadDocs(row) {
    setSaving(true);
    try {
      await uploadDocs(row.id);
      showToast(`${row.displayNo} dikirim ke review berkas pencairan, tahap 10.`);
    } catch (err) {
      showToast(err?.message || 'Gagal mengirim berkas ke tahap 10.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="ops-page">
      <div className="ops-back-row">
        <button type="button" className="ops-back-pill" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Kembali ke dashboard
        </button>
        <span className="ops-access-pill">Direksi dan PIC asesmen, tahap 8–9</span>
      </div>

      <div className="ops-title-block">
        <h1 className="ops-title">Antrean direksi dan berkas</h1>
        <p className="ops-subtitle">
          Direksi memutuskan di tahap 8. PIC mengirim berkas pencairan ke review berkas tahap 10.
        </p>
        <p className="ops-access-pill ops-only-mobile">Direksi dan PIC asesmen, tahap 8–9</p>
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
            placeholder="Cari nomor penyaluran, nomor surat, atau pemohon"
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
            Semua ({rows.length})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === 'T8' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('T8')}
          >
            Keputusan direksi ({rows.filter((r) => r.stage === 8 && r.recordStatus === 'ACTIVE').length})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === 'T9' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('T9')}
          >
            Berkas pencairan ({rows.filter((r) => r.stage === 9 && r.recordStatus === 'ACTIVE').length})
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingStateCard
          title="Memuat berkas direksi dan pencairan…"
          description="Mengambil surat tahap 8 sampai 9 dari server HCD."
          progress={40}
        />
      ) : error ? (
        <ErrorStateCard
          title="Data direksi dan berkas gagal dimuat"
          description={error}
          actionLabel="Coba lagi"
          onRetry={refresh}
        />
      ) : filtered.length === 0 ? (
        <EmptyStateCard
          title={rows.length === 0 ? 'Belum ada surat di tahap 8 sampai 9' : 'Tidak ada surat yang cocok'}
          description={
            rows.length === 0
              ? 'Surat masuk ke tahap ini setelah asmen unit meneruskan hasil review risiko ke direksi.'
              : 'Filter yang dipilih belum menemukan berkas. Reset filter untuk melihat semua surat.'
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
                  <th>Nomor penyaluran dan pemohon</th>
                  <th>Unit dan plafon</th>
                  <th>Tahap saat ini</th>
                  <th>Nomor penyaluran dan SLA</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const isRejected = row.recordStatus === 'REJECTED';
                  return (
                    <tr key={row.id}>
                      <td>
                        <div className="ops-code">{row.displayNo}</div>
                        <div className="ops-strong">{row.applicantName}</div>
                      </td>
                      <td>
                        <div className="ops-subline">
                          Unit {row.unitCode || '—'} · {row.picName || 'PIC belum tercatat'}
                        </div>
                        <div className="ops-strong">{formatRupiah(row.requestedAmount)}</div>
                      </td>
                      <td>
                        <span
                          className={`ops-pill ${
                            isRejected ? 'is-danger' : row.stage === 8 ? 'is-amber' : 'is-teal'
                          }`}
                        >
                          {isRejected ? 'Ditolak' : `Tahap ${row.stage}, ${row.stageMeta.name}`}
                        </span>
                        <div className="ops-subline">
                          {row.stage === 8
                            ? 'Menunggu keputusan direksi'
                            : isRejected
                            ? 'Diarsipkan'
                            : 'Berkas pencairan'}
                        </div>
                      </td>
                      <td>
                        <div className="ops-strong">{row.disbursementNo || 'Belum diisi'}</div>
                        <div
                          className={`ops-sla${
                            row.slaStatus === 'overdue'
                              ? ' is-overdue'
                              : row.slaStatus === 'warning'
                                ? ' is-warning'
                                : row.slaStatus === 'done'
                                  ? ' is-done'
                                  : ''
                          }`}
                        >
                          {row.slaBadge}
                        </div>
                        <div className="ops-subline">{row.slaDetail}</div>
                      </td>
                      <td>
                        <div className="ops-actions-cell">
                          {row.stage === 8 && !isRejected ? (
                            <button
                              type="button"
                              className="ops-btn-primary"
                              disabled={!canDecide}
                              onClick={() => openBoard(row)}
                            >
                              Putuskan
                            </button>
                          ) : null}
                          {row.stage === 9 && !isRejected ? (
                            <button
                              type="button"
                              className="ops-btn-primary"
                              disabled={!canUploadDocs || saving}
                              onClick={() => handleUploadDocs(row)}
                            >
                              Kirim ke tahap 10
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="ops-btn-outline"
                            onClick={() => navigate(`/pengajuan/${row.slug}`)}
                          >
                            {isRejected ? 'Riwayat' : 'Detail'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="ops-mobile-cards">
            {filtered.map((row) => {
              const isRejected = row.recordStatus === 'REJECTED';
              return (
                <div key={row.id} className="ops-mobile-card">
                  <div className="ops-mobile-top">
                    <div>
                      <div className="ops-code">{row.displayNo}</div>
                      <div className="ops-strong">{row.applicantName}</div>
                    </div>
                    <span className={`ops-pill ${isRejected ? 'is-danger' : 'is-slate'}`}>
                      {isRejected ? 'Ditolak' : `Tahap ${row.stage}`}
                    </span>
                  </div>
                  <div className="ops-mobile-meta">
                    <span>
                      Unit {row.unitCode || '—'} · {formatRupiah(row.requestedAmount)}
                    </span>
                    <span
                      className={`ops-sla${
                        row.slaStatus === 'overdue'
                          ? ' is-overdue'
                          : row.slaStatus === 'warning'
                            ? ' is-warning'
                            : row.slaStatus === 'done'
                              ? ' is-done'
                              : ''
                      }`}
                    >
                      {row.slaBadge || row.slaDetail}
                    </span>
                  </div>
                  <div className="ops-mobile-actions">
                    {row.stage === 8 && !isRejected ? (
                      <button
                        type="button"
                        className="ops-btn-primary"
                        disabled={!canDecide}
                        onClick={() => openBoard(row)}
                      >
                        Putuskan
                      </button>
                    ) : null}
                    {row.stage === 9 && !isRejected ? (
                      <button
                        type="button"
                        className="ops-btn-primary"
                        disabled={!canUploadDocs || saving}
                        onClick={() => handleUploadDocs(row)}
                      >
                        Kirim ke tahap 10
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="ops-btn-outline"
                      onClick={() => navigate(`/pengajuan/${row.slug}`)}
                    >
                      Detail
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {boardRow ? (
        <Modal
          title={`Keputusan direksi ${boardRow.displayNo}`}
          eyebrow="Tahap 8, direksi"
          subtitle={
            <>
              {boardRow.applicantName} · Unit {boardRow.unitCode || '—'} · usulan{' '}
              {formatRupiah(boardRow.requestedAmount)}
            </>
          }
          onClose={closeBoard}
          footer={
            <>
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={closeBoard}
                disabled={saving}
              >
                Batal
              </button>
              <button
                type="button"
                className="modal-btn-primary"
                onClick={handleBoardDecision}
                disabled={saving || !canDecide}
              >
                {saving ? 'Menyimpan…' : 'Simpan keputusan'}
              </button>
            </>
          }
        >
          <label className="modal-field">
            <span>Keputusan direksi</span>
            <select value={decision} onChange={(e) => setDecision(e.target.value)}>
              <option value="APPROVED">Setujui, lanjut berkas pencairan tahap 9</option>
              <option value="DEFERRED">Tunda, tetap di tahap 8</option>
              <option value="RETURNED">Kembalikan ke review risiko tahap 7</option>
              <option value="REJECTED">Tolak pengajuan</option>
            </select>
          </label>

          {decision === 'APPROVED' ? (
            <label className="modal-field">
              <span>Nominal disetujui (Rp)</span>
              <input
                type="number"
                min="1"
                step="1"
                value={approvedAmount}
                onChange={(e) => setApprovedAmount(e.target.value)}
                required
              />
              <span className="modal-field-hint">{formatRupiah(approvedAmount)}</span>
            </label>
          ) : null}

          {decision === 'REJECTED' ? (
            <label className="modal-field">
              <span>Kode alasan penolakan</span>
              <select value={reasonCode} onChange={(e) => setReasonCode(e.target.value)}>
                {BOARD_REASONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className="modal-field">
            <span>
              Catatan direksi {decision === 'REJECTED' ? '(wajib)' : '(opsional)'}
            </span>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: disetujui sesuai rekomendasi tim DBG."
            />
          </label>

          <div className="modal-summary">
            <div className="modal-summary-item">
              <dt>Nomor penyaluran</dt>
              <dd>{boardRow.disbursementNo || 'Belum diisi'}</dd>
            </div>
            <div className="modal-summary-item">
              <dt>Jatuh tempo tahap 8</dt>
              <dd>{boardRow.stageDueDate ? formatDate(boardRow.stageDueDate) : '—'}</dd>
            </div>
          </div>

          {validation ? (
            <div className="modal-alert is-danger">
              <AlertTriangle size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>{validation}</span>
            </div>
          ) : null}

          {!canDecide ? (
            <div className="modal-alert is-warning">
              <AlertTriangle size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>Hanya direksi yang dapat memutuskan pengajuan ini.</span>
            </div>
          ) : null}
        </Modal>
      ) : null}
    </div>
  );
}
