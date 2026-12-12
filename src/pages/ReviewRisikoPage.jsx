import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { toSubmissionSlug } from '../data/mockHcdData';
import { EmptyStateCard } from '../components/UiStateCards';
import '../styles/ops-pages.css';

function formatCurrency(val) {
  return `Rp ${Number(val || 0).toLocaleString('id-ID')}`;
}

const DEFAULT_RISK_ROWS = [
  {
    id: 'HCD/2026/0411',
    applicant: 'Masjid Pemohon B',
    unitReviewer: 'Unit CRG · Reviewer: Amil G',
    amount: 60000000,
    statusBadge: 'Menunggu Keputusan DBG',
    statusSub: 'Asesmen PIC & Asmen OK',
    statusTone: 'is-amber',
    slaLabel: 'WARNING (12 Nov WIB)',
    slaSub: 'Target T7 via sla_configs',
    slaTone: 'is-warn',
    filterKey: 'pending',
    decisionDefault: 'LOLOS',
    noteDefault: 'Layak dilanjutkan Asmen Unit CRG untuk pengajuan persetujuan Direksi (Tahap 8).',
    actionType: 'review',
  },
  {
    id: 'HCD/2026/0409',
    applicant: 'Klinik Pratama Umat',
    unitReviewer: 'Unit CRG · Reviewer: Amil G',
    amount: 55000000,
    statusBadge: 'Lolos - Kembali ke Asmen (T6)',
    statusSub: 'Lanjut pengajuan Direksi (T8)',
    statusTone: 'is-teal',
    slaLabel: 'SLA T6 dihitung ulang',
    slaSub: 'stage_due_date baru saat T6',
    slaTone: 'is-teal',
    filterKey: 'passed',
    decisionDefault: 'LOLOS',
    noteDefault: 'Sudah lolos review risiko; dikembalikan ke Asmen CRG untuk proses Direksi T8.',
    actionType: 'detail',
  },
  {
    id: 'HCD/2026/0415',
    applicant: 'Koperasi Berkah Jaya',
    unitReviewer: 'Unit CAG · Reviewer: Amil H',
    amount: 35000000,
    statusBadge: 'Revisi ke Unit CAG',
    statusSub: 'Klarifikasi RAB & legalitas',
    statusTone: 'is-amber',
    slaLabel: 'ON_TRACK (13 Nov WIB)',
    slaSub: 'Pantauan Cron Job WIB',
    slaTone: '',
    filterKey: 'rev_reject',
    decisionDefault: 'REVISI',
    noteDefault: 'Perlu lampiran akta legalitas & revisi rincian RAB.',
    actionType: 'detail',
  },
  {
    id: 'HCD/2026/0392',
    applicant: 'Lembaga Sosial Mandiri',
    unitReviewer: 'Unit CAG · Reviewer: Amil H',
    amount: 50000000,
    statusBadge: 'Ditolak DBG',
    statusSub: 'Tidak memenuhi syarat risiko',
    statusTone: 'is-danger',
    slaLabel: 'SLA Berhenti (REJECTED)',
    slaSub: 'Dikecualikan dari flag overdue',
    slaTone: 'is-danger',
    filterKey: 'rev_reject',
    decisionDefault: 'REJECTED',
    noteDefault: 'Tidak memenuhi syarat kepatuhan & mitigasi risiko.',
    actionType: 'history',
  },
];

export default function ReviewRisikoPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { returnRiskToAsmenT6, rejectSubmission, requestPicRevision } = useHcd();

  const [rows, setRows] = useState(DEFAULT_RISK_ROWS);
  const [selectedId, setSelectedId] = useState('HCD/2026/0411');
  const [search, setSearch] = useState('');
  const [chipFilter, setChipFilter] = useState('all');

  const selectedRow = useMemo(
    () => rows.find((r) => r.id === selectedId) || rows[0],
    [rows, selectedId]
  );

  const [decisionInput, setDecisionInput] = useState(selectedRow?.decisionDefault || 'LOLOS');
  const [noteInput, setNoteInput] = useState(selectedRow?.noteDefault || '');
  const [toastMsg, setToastMsg] = useState('');

  const selectRow = (row) => {
    setSelectedId(row.id);
    setDecisionInput(row.decisionDefault || 'LOLOS');
    setNoteInput(row.noteDefault || '');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (chipFilter === 'pending' && r.filterKey !== 'pending') return false;
      if (chipFilter === 'passed' && r.filterKey !== 'passed') return false;
      if (chipFilter === 'rev_reject' && r.filterKey !== 'rev_reject') return false;
      if (q) {
        return `${r.id} ${r.applicant} ${r.unitReviewer} ${r.statusBadge}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [rows, search, chipFilter]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2800);
  };

  const handleReject = () => {
    if (!selectedRow) return;
    setRows((prev) =>
      prev.map((r) =>
        r.id === selectedRow.id
          ? {
              ...r,
              statusBadge: 'Ditolak DBG',
              statusSub: noteInput || 'Tidak memenuhi syarat risiko',
              statusTone: 'is-danger',
              slaLabel: 'SLA Berhenti (REJECTED)',
              slaSub: 'Dikecualikan dari flag overdue',
              slaTone: 'is-danger',
              filterKey: 'rev_reject',
              actionType: 'history',
            }
          : r
      )
    );
    rejectSubmission(
      selectedRow.id,
      user?.name || 'Tim DBG (Tahap 7)',
      noteInput || 'Tidak lolos kajian risiko DBG.'
    );
    showToast(`${selectedRow.id} ditolak Tim DBG (SLA dihentikan).`);
  };

  const handleRevision = async () => {
    if (!selectedRow) return;
    try {
      // HCD-API-Flow rule: Tahap 7 REVIEW_RISK returns PASSED or RETURNED (never APPROVED)
      await returnRiskToAsmenT6(
        selectedRow.id,
        user?.name || 'Tim DBG (Tahap 7)',
        noteInput || 'Risiko RETURNED — butuh kelengkapan dokumen & mitigasi unit.',
        'RETURNED'
      );
      setRows((prev) =>
        prev.map((r) =>
          r.id === selectedRow.id
            ? {
                ...r,
                statusBadge: 'Revisi ke Unit (RETURNED)',
                statusSub: noteInput || 'Klarifikasi RAB & legalitas',
                statusTone: 'is-amber',
                slaLabel: 'ON_TRACK',
                slaSub: 'Dikembalikan untuk revisi (menahan T8)',
                slaTone: '',
                filterKey: 'rev_reject',
                actionType: 'detail',
              }
            : r
        )
      );
      showToast(`${selectedRow.id} dikembalikan ke Asmen Unit (riskReviewStatus: RETURNED).`);
    } catch (err) {
      showToast(err?.message || 'Gagal mengembalikan kajian risiko.');
    }
  };

  const handleSaveAndReturnT6 = async () => {
    if (!selectedRow) return;
    if (decisionInput === 'REJECTED') {
      handleReject();
      return;
    }
    if (decisionInput === 'REVISI') {
      handleRevision();
      return;
    }

    try {
      await returnRiskToAsmenT6(
        selectedRow.id,
        user?.name || 'Tim DBG (Tahap 7)',
        noteInput || 'Lolos kajian risiko DBG; dikembalikan ke Asmen Unit (jam SLA T6 dihitung ulang).',
        'PASSED'
      );
      setRows((prev) =>
        prev.map((r) =>
          r.id === selectedRow.id
            ? {
                ...r,
                statusBadge: 'Lolos - Kembali ke Asmen (T6)',
                statusSub: 'Lanjut pengajuan Direksi (T8)',
                statusTone: 'is-teal',
                slaLabel: 'SLA T6 dihitung ulang',
                slaSub: 'stage_due_date baru saat T6',
                slaTone: 'is-teal',
                filterKey: 'passed',
                actionType: 'detail',
              }
            : r
        )
      );
      showToast(
        `${selectedRow.id} disimpan PASSED & dikembalikan ke Asmen Unit (SLA T6 reset).`
      );
    } catch (err) {
      showToast(err?.message || 'Gagal menyimpan keputusan Review Risiko.');
    }
  };

  return (
    <div className="ops-page">
      <div className="ops-back-row">
        <button type="button" className="ops-back-pill" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={14} /> Kembali ke Dashboard Penyaluran
        </button>
        <span className="ops-access-pill">Akses: Tim DBG (Tahap 7)</span>
      </div>

      {toastMsg && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '9px',
            backgroundColor: '#ecfdf5',
            border: '1px solid #a7f3d0',
            color: '#0f766e',
            fontSize: '12.5px',
            fontWeight: 600,
          }}
        >
          {toastMsg}
        </div>
      )}

      <div>
        <h1 className="ops-title">Review Risiko Tim DBG (Tahap 7)</h1>
        <p className="ops-subtitle">
          Kajian risiko pengajuan oleh Tim DBG. Hasil lulus dikembalikan ke Asmen Unit (jam SLA T6
          dihitung ulang).
        </p>
      </div>

      <div className="ops-filter-bar">
        <div className="ops-search-box">
          <Search size={15} className="ops-search-icon" />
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
            Menunggu Review DBG
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === 'passed' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('passed')}
          >
            Lolos (Kembali Asmen)
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === 'rev_reject' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('rev_reject')}
          >
            Revisi / Ditolak
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyStateCard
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
                  const isSel = selectedRow?.id === row.id;
                  return (
                    <tr
                      key={row.id}
                      className={`is-selectable ${isSel ? 'is-selected' : ''}`}
                      onClick={() => selectRow(row)}
                    >
                      <td>
                        <div className="ops-code is-teal">
                          {row.id} {isSel ? '· Terpilih' : ''}
                        </div>
                        <div className="ops-strong">{row.applicant}</div>
                      </td>
                      <td>
                        <div className="ops-subline" style={{ marginTop: 0 }}>
                          {row.unitReviewer}
                        </div>
                        <div className="ops-strong">{formatCurrency(row.amount)}</div>
                      </td>
                      <td>
                        <span className={`ops-pill ${row.statusTone}`}>{row.statusBadge}</span>
                        <div className="ops-subline">{row.statusSub}</div>
                      </td>
                      <td>
                        <div
                          className="ops-strong"
                          style={{
                            color:
                              row.slaTone === 'is-danger'
                                ? '#dc2626'
                                : row.slaTone === 'is-warn'
                                ? '#d97706'
                                : row.slaTone === 'is-teal'
                                ? '#15803d'
                                : '#0f172a',
                          }}
                        >
                          {row.slaLabel}
                        </div>
                        <div className="ops-subline">{row.slaSub}</div>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="ops-actions-cell">
                          {row.actionType === 'review' && (
                            <button
                              type="button"
                              className="ops-btn-primary"
                              onClick={() => selectRow(row)}
                            >
                              Tinjau
                            </button>
                          )}
                          <button
                            type="button"
                            className="ops-btn-outline"
                            onClick={() => navigate(`/pengajuan/${toSubmissionSlug(row.id)}`)}
                          >
                            {row.actionType === 'history' ? 'Riwayat' : 'Detail'}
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
            {filtered.map((row) => (
              <div
                key={row.id}
                className={`ops-mobile-card ${selectedRow?.id === row.id ? 'is-selected' : ''}`}
                onClick={() => selectRow(row)}
              >
                <div className="ops-mobile-top">
                  <div>
                    <div className="ops-code is-teal">{row.id}</div>
                    <div className="ops-strong">{row.applicant}</div>
                  </div>
                  <span className={`ops-pill ${row.statusTone}`}>{row.statusBadge}</span>
                </div>
                <div className="ops-mobile-meta">
                  <span>
                    {row.unitReviewer} • <strong>{formatCurrency(row.amount)}</strong>
                  </span>
                  <span>
                    {row.slaLabel} ({row.slaSub})
                  </span>
                </div>
                <div className="ops-mobile-actions" onClick={(e) => e.stopPropagation()}>
                  {row.actionType === 'review' && (
                    <button
                      type="button"
                      className="ops-btn-primary"
                      onClick={() => selectRow(row)}
                    >
                      Tinjau
                    </button>
                  )}
                  <button
                    type="button"
                    className="ops-btn-outline"
                    onClick={() => navigate(`/pengajuan/${toSubmissionSlug(row.id)}`)}
                  >
                    {row.actionType === 'history' ? 'Riwayat' : 'Detail'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {selectedRow && (
        <section className="ops-editor-card">
          <h2 className="ops-editor-title">
            Keputusan Review Risiko DBG: {selectedRow.id} ({selectedRow.applicant})
          </h2>

          <div className="ops-editor-grid is-two-col">
            <div className="ops-field">
              <label className="ops-field-label">Keputusan Review Risiko (Tahap 7)</label>
              <select
                className="ops-field-select"
                value={decisionInput}
                onChange={(e) => setDecisionInput(e.target.value)}
              >
                <option value="LOLOS">Lolos Risiko (Kembalikan ke Asmen)</option>
                <option value="REVISI">Minta Revisi ke Unit CAG/CRG</option>
                <option value="REJECTED">Tolak Pengajuan (Hentikan SLA)</option>
              </select>
            </div>

            <div className="ops-field">
              <label className="ops-field-label">
                Catatan Kajian Tim DBG (Tanpa Form Profil Risiko/Checklist)
              </label>
              <input
                type="text"
                className="ops-field-input"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
              />
            </div>
          </div>

          <div className="ops-editor-footer">
            <span className="ops-editor-note">
              Catatan BE: Review risiko yang lolos mengembalikan surat ke Review Asmen (T6) dengan
              jam SLA T6 dihitung ulang.
            </span>
            <div className="ops-editor-buttons">
              <button type="button" className="ops-btn-danger-outline" onClick={handleReject}>
                Tolak Pengajuan
              </button>
              <button type="button" className="ops-btn-outline" onClick={handleRevision}>
                Minta Revisi
              </button>
              <button
                type="button"
                className="ops-btn-primary"
                onClick={handleSaveAndReturnT6}
              >
                Simpan &amp; Kembalikan ke Asmen (T6)
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
