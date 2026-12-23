import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { EmptyStateCard, ErrorStateCard, LoadingStateCard } from '../components/UiStateCards';
import Modal from '../components/Modal';
import { formatDate, formatRupiah, hasAnyRole } from '../lib/hcd';
import '../styles/ops-pages.css';

const DECISION_COPY = {
  PASSED: {
    label: 'Lolos Risiko (Kembalikan ke Asmen)',
    badge: 'Lolos · Kembali ke Asmen (T6)',
    tone: 'is-teal',
    hint: 'Surat kembali ke Tahap 6 dengan riskReviewStatus PASSED. Asmen dapat meneruskan ke Direksi (FORWARD_TO_BOARD).'
  },
  RETURNED: {
    label: 'Minta Revisi ke Unit (RETURNED)',
    badge: 'Revisi ke Unit (RETURNED)',
    tone: 'is-amber',
    hint: 'Surat kembali ke Tahap 6 dengan riskReviewStatus RETURNED dan menahan langkah FORWARD_TO_BOARD.'
  }
};

function riskStateOf(row) {
  if (row.stage === 7) {
    return {
      key: 'pending',
      label: 'Menunggu keputusan DBG',
      sub: 'Asesmen PIC & Asmen sudah disetujui',
      tone: 'is-amber'
    };
  }
  if (row.riskReviewStatus === 'PASSED') {
    return {
      key: 'passed',
      label: 'Lolos · Kembali ke Asmen (T6)',
      sub: 'Siap diajukan ke Direksi (T8)',
      tone: 'is-teal'
    };
  }
  if (row.riskReviewStatus === 'RETURNED') {
    return {
      key: 'returned',
      label: 'Revisi ke Unit (RETURNED)',
      sub: 'Menahan pengajuan ke Direksi',
      tone: 'is-amber'
    };
  }
  return {
    key: 'other',
    label: `Tahap ${row.stage}: ${row.stageMeta.name}`,
    sub: 'Belum masuk review risiko',
    tone: 'is-slate'
  };
}

export default function ReviewRisikoPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { submissions, reviewRisk, addNote, loading, error, refresh } = useHcd();

  const [search, setSearch] = useState('');
  const [chipFilter, setChipFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [decision, setDecision] = useState('PASSED');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const canReview = hasAnyRole(user, ['DBG_OFFICER']);

  const rows = useMemo(
    () =>
      submissions.filter(
        (s) =>
          s.recordStatus === 'ACTIVE' &&
          (s.stage === 7 || (s.stage === 6 && Boolean(s.riskReviewStatus)))
      ),
    [submissions]
  );

  const selectedRow = useMemo(
    () => rows.find((r) => r.id === selectedId) || rows.find((r) => r.stage === 7) || rows[0] || null,
    [rows, selectedId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      const state = riskStateOf(row);
      if (chipFilter === 'pending' && state.key !== 'pending') return false;
      if (chipFilter === 'passed' && state.key !== 'passed') return false;
      if (chipFilter === 'returned' && state.key !== 'returned') return false;
      if (!q) return true;
      const hay = `${row.displayNo} ${row.applicantName} ${row.unitCode || ''} ${row.picName || ''}`;
      return hay.toLowerCase().includes(q);
    });
  }, [rows, search, chipFilter]);

  function showToast(message, tone = 'success') {
    setToast({ message, tone });
    window.setTimeout(() => setToast(null), 3600);
  }

  function openReview(row) {
    setSelectedId(row.id);
    setReviewTarget(row);
    setDecision('PASSED');
    setNote('');
  }

  function closeReview() {
    if (saving) return;
    setReviewTarget(null);
    setNote('');
    setDecision('PASSED');
  }

  async function submitDecision(targetRow, nextDecision, noteText) {
    if (!targetRow) return;
    setSaving(true);
    try {
      await reviewRisk(targetRow.id, nextDecision);
      if (noteText && noteText.trim()) {
        await addNote(
          targetRow.id,
          `Catatan review risiko DBG (${nextDecision}): ${noteText.trim()}`
        );
      }
      showToast(
        `${targetRow.displayNo} disimpan sebagai ${nextDecision} dan dikembalikan ke Asmen Unit (Tahap 6).`
      );
      setReviewTarget(null);
      setNote('');
      setDecision('PASSED');
    } catch (err) {
      showToast(err?.message || 'Gagal menyimpan keputusan review risiko.', 'error');
    } finally {
      setSaving(false);
    }
  }

  const pendingCount = rows.filter((r) => r.stage === 7).length;

  return (
    <div className="ops-page">
      <div className="ops-back-row">
        <button type="button" className="ops-back-pill" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={16}  strokeWidth={1.5}/> Kembali ke Dashboard Penyaluran
        </button>
        <span className="ops-access-pill">Akses: Tim DBG (Tahap 7)</span>
      </div>

      <div className="ops-title-block">
        <h1 className="ops-title">Review Risiko Tim DBG (Tahap 7)</h1>
        <p className="ops-subtitle">
          Kajian risiko pengajuan oleh Tim DBG. Hasil <strong>PASSED</strong> mengembalikan surat ke
          Asmen Unit (Tahap 6) dengan jam SLA T6 dihitung ulang.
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
            placeholder="Cari No. Penyaluran, lembaga pemohon, atau unit..."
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
            className={`ops-chip ${chipFilter === 'pending' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('pending')}
          >
            Menunggu Review DBG ({pendingCount})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === 'passed' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('passed')}
          >
            Lolos ({rows.filter((r) => r.riskReviewStatus === 'PASSED').length})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === 'returned' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('returned')}
          >
            Dikembalikan ({rows.filter((r) => r.riskReviewStatus === 'RETURNED').length})
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingStateCard
          title="Memuat antrean review risiko…"
          description="Mengambil surat tahap 7 dan riwayat hasil risiko dari server HCD."
          progress={42}
        />
      ) : error ? (
        <ErrorStateCard
          title="Antrean review risiko gagal dimuat"
          description={error}
          actionLabel="Coba Lagi"
          onRetry={refresh}
        />
      ) : filtered.length === 0 ? (
        <EmptyStateCard
          title={rows.length === 0 ? 'Belum ada surat pada review risiko' : 'Tidak ada surat yang cocok'}
          description={
            rows.length === 0
              ? 'Surat masuk ke tahap ini setelah Asmen Unit menyetujui asesmen setelah disetujui Asmen Unit pada Tahap 6.'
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
                  <th>NO. PENYALURAN &amp; PEMOHON</th>
                  <th>UNIT &amp; NOMINAL</th>
                  <th>HASIL REVIEW DBG (T7)</th>
                  <th>SLA TAHAP 7 (WIB)</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const state = riskStateOf(row);
                  const isSel = selectedRow?.id === row.id;
                  return (
                    <tr
                      key={row.id}
                      className={`is-selectable ${isSel ? 'is-selected' : ''}`}
                      onClick={() => setSelectedId(row.id)}
                    >
                      <td>
                        <div className="ops-code is-teal">
                          {row.displayNo} {isSel ? '· Terpilih' : ''}
                        </div>
                        <div className="ops-strong">{row.applicantName}</div>
                      </td>
                      <td>
                        <div className="ops-subline" style={{ marginTop: 0 }}>
                          Unit {row.unitCode || '—'} · {row.picName || 'PIC belum tercatat'}
                        </div>
                        <div className="ops-strong">{formatRupiah(row.requestedAmount)}</div>
                      </td>
                      <td>
                        <span className={`ops-pill ${state.tone}`}>{state.label}</span>
                        <div className="ops-subline">{state.sub}</div>
                      </td>
                      <td>
                        <div
                          className="ops-strong"
                          style={{
                            color:
                              row.slaStatus === 'overdue'
                                ? '#dc2626'
                                : row.slaStatus === 'warning'
                                ? '#d97706'
                                : row.slaStatus === 'done'
                                ? '#0f766e'
                                : '#0f172a'
                          }}
                        >
                          {row.slaBadge}
                        </div>
                        <div className="ops-subline">{row.slaDetail}</div>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="ops-actions-cell">
                          {state.key === 'pending' ? (
                            <button
                              type="button"
                              className="ops-btn-primary"
                              disabled={!canReview}
                              title={
                                canReview
                                  ? 'Buka form keputusan review risiko'
                                  : 'Hanya Tim DBG yang dapat meninjau risiko'
                              }
                              onClick={() => openReview(row)}
                            >
                              Tinjau
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="ops-btn-outline"
                              onClick={() => openReview(row)}
                            >
                              Lihat Hasil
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
              const state = riskStateOf(row);
              return (
                <div
                  key={row.id}
                  className={`ops-mobile-card ${selectedRow?.id === row.id ? 'is-selected' : ''}`}
                  onClick={() => setSelectedId(row.id)}
                >
                  <div className="ops-mobile-top">
                    <div>
                      <div className="ops-code is-teal">{row.displayNo}</div>
                      <div className="ops-strong">{row.applicantName}</div>
                    </div>
                    <span className={`ops-pill ${state.tone}`}>{state.label}</span>
                  </div>
                  <div className="ops-mobile-meta">
                    <span>
                      Unit {row.unitCode || '—'} • <strong>{formatRupiah(row.requestedAmount)}</strong>
                    </span>
                    <span>
                      {row.slaBadge} ({row.slaDetail})
                    </span>
                  </div>
                  <div className="ops-mobile-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className={state.key === 'pending' ? 'ops-btn-primary' : 'ops-btn-outline'}
                      disabled={state.key === 'pending' && !canReview}
                      onClick={() => openReview(row)}
                    >
                      {state.key === 'pending' ? 'Tinjau' : 'Lihat Hasil'}
                    </button>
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

      {selectedRow ? (
        <section className="ops-editor-card">
          <h2 className="ops-editor-title">
            Keputusan Review Risiko DBG: {selectedRow.displayNo} ({selectedRow.applicantName})
          </h2>

          <div className="ops-editor-grid is-two-col">
            <div className="ops-field">
              <label className="ops-field-label">Keputusan Review Risiko (Tahap 7)</label>
              <select
                className="ops-field-select"
                value={decision}
                onChange={(e) => setDecision(e.target.value)}
                disabled={selectedRow.stage !== 7 || !canReview}
              >
                <option value="PASSED">Lolos Risiko (Kembalikan ke Asmen)</option>
                <option value="RETURNED">Minta Revisi ke Unit CAG/CRG</option>
              </select>
            </div>

            <div className="ops-field">
              <label className="ops-field-label">Catatan Kajian Tim DBG</label>
              <input
                type="text"
                className="ops-field-input"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: Layak dilanjutkan ke persetujuan Direksi."
                disabled={selectedRow.stage !== 7 || !canReview}
              />
            </div>
          </div>

          <div className="ops-editor-footer">
            <span className="ops-editor-note">
              {selectedRow.stage === 7
                ? DECISION_COPY[decision]?.hint
                : `Surat saat ini berada di Tahap ${selectedRow.stage}${
                    selectedRow.riskReviewStatus ? ` · risiko ${selectedRow.riskReviewStatus}` : ''
                  }. Hanya surat Tahap 7 yang dapat diputuskan di layar ini.`}
            </span>
            <div className="ops-editor-buttons">
              <button
                type="button"
                className="ops-btn-outline"
                onClick={() => openReview(selectedRow)}
                disabled={selectedRow.stage !== 7 || !canReview}
              >
                Buka Form Tinjau
              </button>
              <button
                type="button"
                className="ops-btn-primary"
                onClick={() => submitDecision(selectedRow, decision, note)}
                disabled={selectedRow.stage !== 7 || !canReview || saving}
              >
                {saving ? 'Menyimpan…' : 'Simpan & Kembalikan ke Asmen (T6)'}
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {reviewTarget ? (
        <Modal
          title={`Review Risiko ${reviewTarget.displayNo}`}
          eyebrow="Tahap 7 · Tim DBG"
          subtitle={
            <>
              {reviewTarget.applicantName} · Unit {reviewTarget.unitCode || '—'}
            </>
          }
          onClose={closeReview}
          footer={
            <>
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={closeReview}
                disabled={saving}
              >
                Batal
              </button>
              <button
                type="button"
                className="modal-btn-primary"
                onClick={() => submitDecision(reviewTarget, decision, note)}
                disabled={saving || !canReview || reviewTarget.stage !== 7}
              >
                {saving ? 'Menyimpan…' : 'Simpan Keputusan'}
              </button>
            </>
          }
        >
          <div className="modal-summary">
            <div className="modal-summary-item">
              <dt>Nominal usulan</dt>
              <dd>{formatRupiah(reviewTarget.requestedAmount)}</dd>
            </div>
            <div className="modal-summary-item">
              <dt>No. penyaluran</dt>
              <dd>{reviewTarget.disbursementNo || 'Belum diisi'}</dd>
            </div>
            <div className="modal-summary-item">
              <dt>PIC asesmen</dt>
              <dd>{reviewTarget.picName || '—'}</dd>
            </div>
            <div className="modal-summary-item">
              <dt>Jatuh tempo T7</dt>
              <dd>{reviewTarget.stageDueDate ? formatDate(reviewTarget.stageDueDate) : '—'}</dd>
            </div>
          </div>

          <label className="modal-field">
            <span>Keputusan review risiko</span>
            <select
              value={decision}
              onChange={(e) => setDecision(e.target.value)}
              disabled={!canReview || reviewTarget.stage !== 7}
            >
              <option value="PASSED">PASSED — Lolos, kembalikan ke Asmen (T6)</option>
              <option value="RETURNED">RETURNED — Minta revisi unit CAG/CRG</option>
            </select>
          </label>

          <label className="modal-field">
            <span>Catatan kajian (opsional, tersimpan sebagai catatan surat)</span>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={!canReview || reviewTarget.stage !== 7}
              placeholder="Contoh: Legalitas dan RAB sudah sesuai, layak dilanjutkan ke Direksi."
            />
          </label>

          <div className="modal-alert is-info">
            <CheckCircle2 size={16}  strokeWidth={1.5}/>
            <span>{DECISION_COPY[decision]?.hint}</span>
          </div>

          {!canReview ? (
            <div className="modal-alert is-warning">
              <AlertTriangle size={16}  strokeWidth={1.5}/>
              <span>
                Peran Anda tidak memiliki aksi <code>REVIEW_RISK</code>. Masuk sebagai Tim DBG untuk
                memutuskan review risiko.
              </span>
            </div>
          ) : null}

          {reviewTarget.stage !== 7 ? (
            <div className="modal-alert is-warning">
              <AlertTriangle size={16}  strokeWidth={1.5}/>
              <span>
                Surat ini sudah berada di Tahap {reviewTarget.stage}
                {reviewTarget.riskReviewStatus ? ` dengan hasil ${reviewTarget.riskReviewStatus}` : ''}.
                Keputusan hanya dapat diubah dari Tahap 7.
              </span>
            </div>
          ) : null}
        </Modal>
      ) : null}
    </div>
  );
}
