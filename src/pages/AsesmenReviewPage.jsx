import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { EmptyStateCard, ErrorStateCard, LoadingStateCard } from '../components/UiStateCards';
import Modal from '../components/Modal';
import { formatDate, formatRupiah, hasAnyRole } from '../lib/hcd';
import '../styles/ops-pages.css';

const REJECTION_REASONS = [
  { value: 'SYARAT_TIDAK_TERPENUHI', label: 'Persyaratan administrasi tidak terpenuhi' },
  { value: 'DOKUMEN_TIDAK_VALID', label: 'Dokumen pendukung tidak valid' },
  { value: 'PROPOSAL_GANDA', label: 'Proposal ganda pada tahun berjalan' },
  { value: 'TIDAK_SESUAI_PROGRAM', label: 'Tidak sesuai kriteria program' }
];

export default function AsesmenReviewPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    submissions,
    submitAssessment,
    reviewAssessment,
    forwardToBoard,
    reopenApplication,
    addNote,
    loading,
    error,
    refresh
  } = useHcd();

  const [search, setSearch] = useState('');
  const [chipFilter, setChipFilter] = useState('all');
  const [actionRow, setActionRow] = useState(null);
  const [score, setScore] = useState('80');
  const [categoryId, setCategoryId] = useState('');
  const [decision, setDecision] = useState('APPROVED');
  const [disbursementNo, setDisbursementNo] = useState('');
  const [reasonCode, setReasonCode] = useState('SYARAT_TIDAK_TERPENUHI');
  const [note, setNote] = useState('');
  const [validation, setValidation] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const canAssess = hasAnyRole(user, ['PIC_ASESMEN']);
  const canReview = hasAnyRole(user, ['ASMEN']);
  const canReopen = hasAnyRole(user, ['ASMEN', 'ADMIN_BSIM']);

  // Tahap 4 = PIC menerima penugasan (tanpa skor), Tahap 5 = skor asesmen,
  // Tahap 6 = review Asmen. Ketiganya ditangani di layar ini.
  const rows = useMemo(
    () =>
      submissions.filter(
        (s) =>
          (s.recordStatus === 'ACTIVE' && [4, 5, 6].includes(s.stage)) ||
          s.recordStatus === 'REJECTED'
      ),
    [submissions]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (chipFilter === 'T4' && row.stage !== 4) return false;
      if (chipFilter === 'T5' && row.stage !== 5) return false;
      if (chipFilter === 'T6' && row.stage !== 6) return false;
      if (chipFilter === 'rejected' && row.recordStatus !== 'REJECTED') return false;
      if (chipFilter === 'overdue' && row.slaStatus !== 'overdue') return false;
      if (!q) return true;
      const hay = `${row.displayNo} ${row.applicantName} ${row.picName || ''} ${row.subject}`;
      return hay.toLowerCase().includes(q);
    });
  }, [rows, search, chipFilter]);

  function showToast(message, tone = 'success') {
    setToast({ message, tone });
    window.setTimeout(() => setToast(null), 3600);
  }

  function openAction(row) {
    setActionRow(row);
    setValidation(null);
    setNote('');
    setScore('80');
    setCategoryId(row.programCategoryId || '');
    setDecision('APPROVED');
    setDisbursementNo(row.disbursementNo || '');
    setReasonCode('SYARAT_TIDAK_TERPENUHI');
  }

  function closeAction() {
    if (saving) return;
    setActionRow(null);
    setValidation(null);
  }

  async function handleSubmitAction() {
    if (!actionRow) return;
    setSaving(true);
    setValidation(null);
    try {
      // Tahap 4: PIC menerima penugasan, tanpa skor.
      if (actionRow.stage === 4) {
        await submitAssessment(actionRow.id);
        if (note.trim()) {
          await addNote(actionRow.id, `PIC menerima penugasan: ${note.trim()}`);
        }
        showToast(`${actionRow.displayNo} diterima PIC. Surat masuk Tahap 5 (Asesmen) tanpa skor.`);
        setActionRow(null);
        return;
      }

      // Tahap 5: PIC mengirim skor asesmen.
      if (actionRow.stage === 5) {
        const numericScore = Number(score);
        if (score === '' || !Number.isFinite(numericScore) || numericScore < 0 || numericScore > 100) {
          setValidation('Skor asesmen wajib berupa angka 0 sampai 100.');
          setSaving(false);
          return;
        }
        await submitAssessment(actionRow.id, {
          score: numericScore,
          programCategoryId: categoryId.trim() || undefined
        });
        if (note.trim()) {
          await addNote(actionRow.id, `Hasil asesmen PIC: ${note.trim()}`);
        }
        showToast(`${actionRow.displayNo} dikirim ke Review Asmen (Tahap 6) dengan skor ${numericScore}.`);
        setActionRow(null);
        return;
      }

      // Tahap 6 dengan risiko PASSED: langkah berikutnya FORWARD_TO_BOARD.
      if (actionRow.riskReviewStatus === 'PASSED') {
        await forwardToBoard(actionRow.id);
        if (note.trim()) {
          await addNote(actionRow.id, `Diteruskan ke Direksi: ${note.trim()}`);
        }
        showToast(`${actionRow.displayNo} diteruskan ke Direksi (Tahap 8).`);
        setActionRow(null);
        return;
      }

      // Tahap 6: keputusan review asesmen.
      if (decision === 'APPROVED' && !disbursementNo.trim()) {
        setValidation('Nomor penyaluran wajib diisi untuk menyetujui hasil asesmen.');
        setSaving(false);
        return;
      }
      if (decision === 'REJECTED' && !note.trim()) {
        setValidation('Catatan penolakan wajib diisi.');
        setSaving(false);
        return;
      }
      const payload =
        decision === 'APPROVED'
          ? { disbursementNo: disbursementNo.trim() }
          : decision === 'REJECTED'
          ? {
              rejectionReasonCode: reasonCode,
              rejectionNotes: note.trim()
            }
          : {};
      await reviewAssessment(actionRow.id, decision, payload);
      if (note.trim() && decision !== 'REJECTED') {
        await addNote(actionRow.id, `Catatan review asesmen (${decision}): ${note.trim()}`);
      }
      showToast(
        decision === 'APPROVED'
          ? `${actionRow.displayNo} disetujui dan diteruskan ke Review Risiko DBG (Tahap 7).`
          : decision === 'REVISION'
          ? `${actionRow.displayNo} dikembalikan ke PIC untuk revisi (Tahap 5).`
          : `${actionRow.displayNo} ditolak dan diarsipkan.`
      );
      setActionRow(null);
    } catch (err) {
      showToast(err?.message || 'Gagal menyimpan hasil asesmen.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleReopen(row) {
    setSaving(true);
    try {
      await reopenApplication(row.id, 'Dokumen dilengkapi oleh pemohon.');
      showToast(`${row.displayNo} dibuka kembali ke Tahap 5 (Asesmen PIC).`);
    } catch (err) {
      showToast(err?.message || 'Gagal membuka kembali berkas.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="ops-page">
      <div className="ops-back-row">
        <button type="button" className="ops-back-pill" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={16}  strokeWidth={1.5}/> Kembali ke Dashboard Penyaluran
        </button>
        <span className="ops-access-pill">Akses: PIC (T4–T5) &amp; Asmen Unit (T6)</span>
      </div>

      <div className="ops-title-block">
        <h1 className="ops-title">Asesmen PIC (Tahap 4–5) &amp; Review Asmen (Tahap 6)</h1>
        <p className="ops-subtitle">
          PIC menerima penugasan tanpa skor pada Tahap 4, mengirim skor asesmen pada Tahap 5, lalu
          Asmen Unit menyetujui (dengan nomor penyaluran) atau mengembalikan pada Tahap 6.
        </p>
      </div>

      {toast ? (
        <div
          className={`ops-toast ${toast.tone === 'error' ? 'is-error' : ''}`}
          role="status"
          aria-live="polite"
        >
          {toast.tone === 'error' ? <AlertTriangle size={16}  strokeWidth={1.5}/> : <CheckCircle2 size={16}  strokeWidth={1.5}/>}
          <span>{toast.message}</span>
        </div>
      ) : null}

      <div className="ops-filter-bar">
        <div className="ops-search-box">
          <Search size={16} className="ops-search-icon"  strokeWidth={1.5}/>
          <input
            type="text"
            className="ops-search-input"
            placeholder="Cari nomor surat, No. Penyaluran, atau pemohon..."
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
            className={`ops-chip ${chipFilter === 'T4' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('T4')}
          >
            T4: Terima Tugas ({rows.filter((r) => r.stage === 4 && r.recordStatus === 'ACTIVE').length})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === 'T5' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('T5')}
          >
            T5: Asesmen PIC ({rows.filter((r) => r.stage === 5 && r.recordStatus === 'ACTIVE').length})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === 'T6' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('T6')}
          >
            T6: Review Asmen ({rows.filter((r) => r.stage === 6 && r.recordStatus === 'ACTIVE').length})
          </button>
          <button
            type="button"
            className={`ops-chip is-danger ${chipFilter === 'overdue' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('overdue')}
          >
            SLA Overdue ({rows.filter((r) => r.slaStatus === 'overdue').length})
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingStateCard
          title="Memuat antrean asesmen…"
          description="Mengambil surat tahap 5-6 dari server HCD."
          progress={38}
        />
      ) : error ? (
        <ErrorStateCard
          title="Antrean asesmen gagal dimuat"
          description={error}
          actionLabel="Coba Lagi"
          onRetry={refresh}
        />
      ) : filtered.length === 0 ? (
        <EmptyStateCard
          title={rows.length === 0 ? 'Belum ada surat pada asesmen' : 'Tidak ada surat yang cocok'}
          description={
            rows.length === 0
              ? 'Surat masuk ke tahap ini setelah Asmen Unit menunjuk PIC (Tahap 4).'
              : 'Filter yang dipilih belum menemukan berkas. Reset filter untuk melihat semua surat.'
          }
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
                  <th>NO. SURAT / PENYALURAN</th>
                  <th>PEMOHON &amp; UNIT</th>
                  <th>TAHAP &amp; PIC</th>
                  <th>HASIL &amp; SLA (WIB)</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const isRejected = row.recordStatus === 'REJECTED';
                  return (
                    <tr key={row.id}>
                      <td>
                        <div className="ops-code is-teal">{row.displayNo}</div>
                        <div className="ops-subline">
                          Asal: {row.applicantLetterNo || '—'}
                        </div>
                      </td>
                      <td>
                        <div className="ops-strong">{row.applicantName}</div>
                        <div className="ops-subline">
                          Unit {row.unitCode || '—'} · {formatRupiah(row.requestedAmount)}
                        </div>
                      </td>
                      <td>
                        <div
                          className="ops-strong"
                          style={{ color: isRejected ? '#dc2626' : '#0f172a' }}
                        >
                          {isRejected
                            ? 'Ditolak (Arsip)'
                            : `T${row.stage}: ${row.stageMeta.name}`}
                        </div>
                        <div className="ops-subline">
                          {row.picName ? `PIC: ${row.picName}` : 'PIC belum tercatat'}
                        </div>
                      </td>
                      <td>
                        <span className={`ops-pill ${isRejected ? 'is-danger' : 'is-teal'}`}>
                          {isRejected ? 'Ditolak · SLA Berhenti' : row.slaBadge}
                        </span>
                        <div className="ops-subline">{row.slaDetail}</div>
                      </td>
                      <td>
                        <div className="ops-actions-cell">
                          {isRejected ? (
                            <button
                              type="button"
                              className="ops-btn-outline"
                              disabled={!canReopen || saving}
                              onClick={() => handleReopen(row)}
                            >
                              Buka Kembali (T5)
                            </button>
                          ) : row.stage === 4 ? (
                            <button
                              type="button"
                              className="ops-btn-primary"
                              disabled={!canAssess}
                              onClick={() => openAction(row)}
                            >
                              Terima Tugas
                            </button>
                          ) : row.stage === 5 ? (
                            <button
                              type="button"
                              className="ops-btn-primary"
                              disabled={!canAssess}
                              onClick={() => openAction(row)}
                            >
                              Input Hasil
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="ops-btn-primary"
                              disabled={!canReview}
                              onClick={() => openAction(row)}
                            >
                              {row.riskReviewStatus === 'PASSED'
                                ? 'Teruskan ke Direksi'
                                : 'Review Asesmen'}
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
                      <div className="ops-code is-teal">{row.displayNo}</div>
                      <div className="ops-strong">{row.applicantName}</div>
                    </div>
                    <span className={`ops-pill ${isRejected ? 'is-danger' : 'is-teal'}`}>
                      {isRejected ? 'Ditolak' : `T${row.stage}`}
                    </span>
                  </div>
                  <div className="ops-mobile-meta">
                    <span>
                      Unit {row.unitCode || '—'} · {formatRupiah(row.requestedAmount)}
                    </span>
                    <span>{row.slaDetail}</span>
                  </div>
                  <div className="ops-mobile-actions">
                    {isRejected ? (
                      <button
                        type="button"
                        className="ops-btn-outline"
                        disabled={!canReopen || saving}
                        onClick={() => handleReopen(row)}
                      >
                        Buka Kembali (T5)
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="ops-btn-primary"
                        disabled={row.stage === 4 || row.stage === 5 ? !canAssess : !canReview}
                        onClick={() => openAction(row)}
                      >
                        {row.stage === 4
                          ? 'Terima Tugas'
                          : row.stage === 5
                          ? 'Input Hasil'
                          : row.riskReviewStatus === 'PASSED'
                          ? 'Teruskan ke Direksi'
                          : 'Review Asesmen'}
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
              );
            })}
          </div>
        </>
      )}

      {actionRow ? (
        <Modal
          title={
            actionRow.stage === 4
              ? `Terima Penugasan ${actionRow.displayNo}`
              : actionRow.stage === 5
              ? `Input Hasil Asesmen ${actionRow.displayNo}`
              : actionRow.riskReviewStatus === 'PASSED'
              ? `Teruskan ke Direksi ${actionRow.displayNo}`
              : `Review Asesmen ${actionRow.displayNo}`
          }
          eyebrow={
            actionRow.stage === 4
              ? 'Tahap 4 · PIC Asesmen'
              : actionRow.stage === 5
              ? 'Tahap 5 · PIC Asesmen'
              : actionRow.riskReviewStatus === 'PASSED'
              ? 'Tahap 6 · Risiko sudah lolos'
              : 'Tahap 6 · Asmen Unit'
          }
          subtitle={
            <>
              {actionRow.applicantName} · Unit {actionRow.unitCode || '—'}
            </>
          }
          onClose={closeAction}
          footer={
            <>
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={closeAction}
                disabled={saving}
              >
                Batal
              </button>
              <button
                type="button"
                className="modal-btn-primary"
                onClick={handleSubmitAction}
                disabled={saving}
              >
                {saving
                  ? 'Menyimpan…'
                  : actionRow.stage === 4
                  ? 'Terima Tugas'
                  : 'Simpan & Kirim'}
              </button>
            </>
          }
        >
          <div className="modal-summary">
            <div className="modal-summary-item">
              <dt>Nominal usulan</dt>
              <dd>{formatRupiah(actionRow.requestedAmount)}</dd>
            </div>
            <div className="modal-summary-item">
              <dt>Jatuh tempo</dt>
              <dd>{actionRow.stageDueDate ? formatDate(actionRow.stageDueDate) : '—'}</dd>
            </div>
            <div className="modal-summary-item">
              <dt>PIC</dt>
              <dd>{actionRow.picName || '—'}</dd>
            </div>
            <div className="modal-summary-item">
              <dt>Nomor penyaluran</dt>
              <dd>{actionRow.disbursementNo || 'Belum diisi'}</dd>
            </div>
          </div>

          {actionRow.stage === 4 ? (
            <>
              <div className="modal-alert is-info">
                <CheckCircle2 size={16}  strokeWidth={1.5}/>
                <span>
                  Mengirim hasil asesmen <strong>tanpa skor</strong>. Ini adalah
                  konfirmasi PIC menerima penugasan; surat berpindah ke Tahap 5 (Asesmen) dan skor
                  baru diisi di sana.
                </span>
              </div>
              <label className="modal-field">
                <span>Catatan penerimaan tugas (opsional)</span>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: survei lapangan dijadwalkan pekan depan."
                />
              </label>
            </>
          ) : actionRow.stage === 5 ? (
            <>
              <div className="modal-grid-2">
                <label className="modal-field">
                  <span>Skor asesmen (0-100)</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                  />
                </label>
                <label className="modal-field">
                  <span>ID kategori program (opsional)</span>
                  <input
                    type="text"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    placeholder="UUID kategori program"
                  />
                  <span className="modal-field-hint">
                    Kosongkan bila kategori program belum ditetapkan.
                  </span>
                </label>
              </div>
              <label className="modal-field">
                <span>Catatan hasil asesmen (opsional)</span>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Survei lapangan selesai, RAB sesuai."
                />
              </label>
              <div className="modal-alert is-info">
                <CheckCircle2 size={16}  strokeWidth={1.5}/>
                <span>
                  Mengirim hasil asesmen dengan skor. Surat berpindah ke Tahap 6
                  (Review Asmen).
                </span>
              </div>
            </>
          ) : actionRow.riskReviewStatus === 'PASSED' ? (
            <>
              <div className="modal-alert is-info">
                <CheckCircle2 size={16}  strokeWidth={1.5}/>
                <span>
                  Review risiko sudah <strong>PASSED</strong> dan nomor penyaluran tersimpan.
                  Meneruskan ke Direksi membuka Tahap 8 (Keputusan Direksi).
                </span>
              </div>
              <label className="modal-field">
                <span>Catatan untuk Direksi (opsional)</span>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: risiko rendah, rekomendasi lanjut."
                />
              </label>
            </>
          ) : (
            <>
              <label className="modal-field">
                <span>Keputusan review asesmen</span>
                <select value={decision} onChange={(e) => setDecision(e.target.value)}>
                  <option value="APPROVED">APPROVED — Setujui &amp; lanjut Review Risiko (T7)</option>
                  <option value="REVISION">REVISION — Kembalikan ke PIC (T5)</option>
                  <option value="REJECTED">REJECTED — Tolak pengajuan</option>
                </select>
              </label>

              {decision === 'APPROVED' ? (
                <label className="modal-field">
                  <span>Nomor penyaluran (wajib)</span>
                  <input
                    type="text"
                    value={disbursementNo}
                    onChange={(e) => setDisbursementNo(e.target.value)}
                    placeholder="SALUR-0001"
                    required
                  />
                </label>
              ) : null}

              {decision === 'REJECTED' ? (
                <label className="modal-field">
                  <span>Kode alasan penolakan</span>
                  <select value={reasonCode} onChange={(e) => setReasonCode(e.target.value)}>
                    {REJECTION_REASONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              <label className="modal-field">
                <span>
                  Catatan review {decision === 'REJECTED' ? '(wajib untuk penolakan)' : '(opsional)'}
                </span>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Catatan untuk PIC / unit."
                />
              </label>

              <div className="modal-alert is-info">
                <CheckCircle2 size={16}  strokeWidth={1.5}/>
                <span>
                  {decision === 'APPROVED'
                    ? 'Menyetujui hasil asesmen beserta nomor penyaluran. Surat masuk Review Risiko DBG (T7).'
                    : decision === 'REVISION'
                    ? 'Mengembalikan hasil asesmen untuk revisi. Surat kembali ke Asesmen PIC (T5).'
                    : 'Menolak hasil asesmen. Surat diarsipkan dan SLA berhenti.'}
                </span>
              </div>
            </>
          )}

          {validation ? (
            <div className="modal-alert is-danger">
              <AlertTriangle size={16}  strokeWidth={1.5}/>
              <span>{validation}</span>
            </div>
          ) : null}

          {actionRow.stage === 4 && !canAssess ? (
            <div className="modal-alert is-warning">
              <AlertTriangle size={16}  strokeWidth={1.5}/>
              <span>Hanya PIC Asesmen yang ditugaskan dapat menerima penugasan ini.</span>
            </div>
          ) : null}
          {actionRow.stage === 5 && !canAssess ? (
            <div className="modal-alert is-warning">
              <AlertTriangle size={16}  strokeWidth={1.5}/>
              <span>Hanya PIC Asesmen yang ditugaskan dapat mengirim hasil asesmen.</span>
            </div>
          ) : null}
          {actionRow.stage === 6 && !canReview ? (
            <div className="modal-alert is-warning">
              <AlertTriangle size={16}  strokeWidth={1.5}/>
              <span>Hanya Asmen Unit yang dapat menyetujui hasil asesmen.</span>
            </div>
          ) : null}
        </Modal>
      ) : null}
    </div>
  );
}
