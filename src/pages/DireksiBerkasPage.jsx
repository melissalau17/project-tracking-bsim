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

const DEFAULT_DIREKSI_ROWS = [
  {
    id: 'HCD/2026/0411',
    applicant: 'Masjid Pemohon B',
    unitAsmen: 'Unit CRG · Asmen Budi',
    amount: 60000000,
    decision: 'APPROVED',
    decisionBadge: 'Disetujui (DIR/HCD/XI/08)',
    decisionSub: 'Pasca Review Risiko DBG',
    decisionTone: 'is-teal',
    berkasBadge: 'Berkas T9: Lengkap (Rek. **** 7742)',
    berkasTone: 'is-teal',
    slaSub: 'Jatuh tempo 12 Nov WIB',
    memoDefault: 'DIR/HCD/XI/08 · Rp 60.000.000',
    berkasTextDefault: 'Berkas Lengkap · Rek. BSI **** 7742 siap dikirim ke Review DBG (T10)',
    filterKey: 'ready_t9',
    actionType: 'send_t10',
  },
  {
    id: 'HCD/2026/0416',
    applicant: 'Pesantren Darussalam',
    unitAsmen: 'Unit CAG · Asmen Raka',
    amount: 75000000,
    decision: 'DEFERRED',
    decisionBadge: 'Ditunda Direksi (DEFERRED)',
    decisionSub: 'Menunggu rapat pleno berikutnya',
    decisionTone: 'is-amber',
    berkasBadge: 'SLA Dijeda (DEFERRED)',
    berkasTone: 'is-amber',
    slaSub: 'Dikecualikan dari flag overdue',
    memoDefault: 'Pleno Direksi · Rp 75.000.000',
    berkasTextDefault: 'Menunggu keputusan rapat pleno Direksi (SLA Dijeda)',
    filterKey: 'deferred',
    actionType: 'update',
  },
  {
    id: 'HCD/2026/0409',
    applicant: 'Klinik Pratama Umat',
    unitAsmen: 'Unit CRG · Asmen Budi',
    amount: 55000000,
    decision: 'APPROVED',
    decisionBadge: 'Disetujui (DIR/HCD/XI/09)',
    decisionSub: 'Sedang melengkapi dokumen T9',
    decisionTone: 'is-teal',
    berkasBadge: 'Berkas T9: Belum Lengkap',
    berkasTone: 'is-amber',
    slaSub: 'ON_TRACK (13 Nov WIB)',
    memoDefault: 'DIR/HCD/XI/09 · Rp 55.000.000',
    berkasTextDefault: 'Menunggu kelengkapan NPWP & buku rekening lembaga',
    filterKey: 'completing',
    actionType: 'detail',
  },
  {
    id: 'HCD/2026/0388',
    applicant: 'Lembaga Ekonomi Mikro',
    unitAsmen: 'Unit CAG · Asmen Raka',
    amount: 40000000,
    decision: 'REJECTED',
    decisionBadge: 'Ditolak Direksi',
    decisionSub: 'Diarsipkan · alasan tercatat',
    decisionTone: 'is-danger',
    berkasBadge: 'SLA Berhenti (REJECTED)',
    berkasTone: 'is-danger',
    slaSub: 'Jam tahap tidak berjalan',
    memoDefault: 'Memo Direksi #388',
    berkasTextDefault: 'Pengajuan dihentikan sesuai hasil rapat Direksi',
    filterKey: 'rejected',
    actionType: 'history',
  },
];

export default function DireksiBerkasPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { updateDireksiAndBerkas, updateSubmissionStage } = useHcd();

  const [rows, setRows] = useState(DEFAULT_DIREKSI_ROWS);
  const [selectedId, setSelectedId] = useState('HCD/2026/0411');
  const [search, setSearch] = useState('');
  const [chipFilter, setChipFilter] = useState('all');

  const selectedRow = useMemo(
    () => rows.find((r) => r.id === selectedId) || rows[0],
    [rows, selectedId]
  );

  const [decisionInput, setDecisionInput] = useState(selectedRow?.decision || 'APPROVED');
  const [memoInput, setMemoInput] = useState(selectedRow?.memoDefault || '');
  const [berkasInput, setBerkasInput] = useState(selectedRow?.berkasTextDefault || '');
  const [toastMsg, setToastMsg] = useState('');

  const selectRow = (row) => {
    setSelectedId(row.id);
    setDecisionInput(row.decision);
    setMemoInput(row.memoDefault);
    setBerkasInput(row.berkasTextDefault);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (chipFilter === 'waiting' && r.decision !== 'WAITING') return false;
      if (chipFilter === 'deferred' && r.decision !== 'DEFERRED') return false;
      if (chipFilter === 't9' && r.filterKey !== 'completing' && r.filterKey !== 'ready_t9')
        return false;
      if (q) {
        return `${r.id} ${r.applicant} ${r.decisionBadge} ${r.memoDefault}`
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

  const handleSaveStatus = (moveToT10) => {
    if (!selectedRow) return;
    const isDeferred = decisionInput === 'DEFERRED';
    const isRejected = decisionInput === 'REJECTED';

    setRows((prev) =>
      prev.map((r) =>
        r.id === selectedRow.id
          ? {
              ...r,
              decision: decisionInput,
              decisionBadge: isDeferred
                ? 'Ditunda Direksi (DEFERRED)'
                : isRejected
                ? 'Ditolak Direksi'
                : `Disetujui (${memoInput.split('·')[0].trim() || 'MEMO'})`,
              decisionTone: isDeferred ? 'is-amber' : isRejected ? 'is-danger' : 'is-teal',
              berkasBadge: moveToT10
                ? 'Dikirim ke Review Berkas (T10)'
                : isDeferred
                ? 'SLA Dijeda (DEFERRED)'
                : isRejected
                ? 'SLA Berhenti (REJECTED)'
                : berkasInput.slice(0, 38),
              berkasTone: isDeferred ? 'is-amber' : isRejected ? 'is-danger' : 'is-teal',
            }
          : r
      )
    );

    updateDireksiAndBerkas(
      selectedRow.id,
      {
        decision: decisionInput,
        memoNo: memoInput,
        statusText: berkasInput,
        moveToT10,
      },
      user?.name || 'Asmen Unit'
    );

    if (moveToT10) {
      updateSubmissionStage(
        selectedRow.id,
        10,
        user?.name || 'Asmen Unit',
        `Berkas T9 lengkap (${memoInput}), dikirim ke Review Berkas T10`
      );
      showToast(`${selectedRow.id} dikirim ke Review Berkas Pencairan (Tahap 10).`);
    } else if (isDeferred) {
      showToast(`${selectedRow.id} berstatus DEFERRED (SLA Dijeda & dikecualikan dari overdue).`);
    } else {
      showToast(`Pembaruan Direksi (T8) & Berkas (T9) untuk ${selectedRow.id} tersimpan.`);
    }
  };

  return (
    <div className="ops-page">
      <div className="ops-back-row">
        <button type="button" className="ops-back-pill" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={14} /> Kembali ke Dashboard
        </button>
        <span className="ops-access-pill">Akses: Asmen Unit CAG/CRG (T8-9)</span>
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
        <h1 className="ops-title">Direksi &amp; Berkas Pencairan (Tahap 8-9)</h1>
        <p className="ops-subtitle">
          Pembaruan keputusan Direksi (T8) dan status berkas pencairan (T9) oleh Asmen Unit.
          Keputusan Ditunda menjeda SLA.
        </p>
      </div>

      <div className="ops-filter-bar">
        <div className="ops-search-box">
          <Search size={15} className="ops-search-icon" />
          <input
            type="text"
            className="ops-search-input"
            placeholder="Cari No. Penyaluran, memo Direksi, atau pemohon..."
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
            className={`ops-chip ${chipFilter === 'waiting' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('waiting')}
          >
            Menunggu Direksi
          </button>
          <button
            type="button"
            className={`ops-chip is-warning ${chipFilter === 'deferred' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('deferred')}
          >
            Ditunda (SLA Jeda)
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === 't9' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('t9')}
          >
            Melengkapi Berkas T9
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
                  <th>UNIT &amp; PLAFON</th>
                  <th>KEPUTUSAN DIREKSI (T8)</th>
                  <th>BERKAS (T9) &amp; SLA (WIB)</th>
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
                          {row.unitAsmen}
                        </div>
                        <div className="ops-strong">{formatCurrency(row.amount)}</div>
                      </td>
                      <td>
                        <span className={`ops-pill ${row.decisionTone}`}>{row.decisionBadge}</span>
                        <div className="ops-subline">{row.decisionSub}</div>
                      </td>
                      <td>
                        <div
                          className="ops-strong"
                          style={{
                            color:
                              row.berkasTone === 'is-danger'
                                ? '#dc2626'
                                : row.berkasTone === 'is-amber'
                                ? '#d97706'
                                : '#15803d',
                          }}
                        >
                          {row.berkasBadge}
                        </div>
                        <div className="ops-subline">{row.slaSub}</div>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="ops-actions-cell">
                          {row.actionType === 'send_t10' && (
                            <>
                              <button
                                type="button"
                                className="ops-btn-primary"
                                onClick={() => handleSaveStatus(true)}
                              >
                                Kirim ke T10
                              </button>
                              <button
                                type="button"
                                className="ops-btn-outline"
                                onClick={() => navigate(`/pengajuan/${toSubmissionSlug(row.id)}`)}
                              >
                                Detail
                              </button>
                            </>
                          )}
                          {row.actionType === 'update' && (
                            <button
                              type="button"
                              className="ops-btn-outline"
                              onClick={() => selectRow(row)}
                            >
                              Update
                            </button>
                          )}
                          {row.actionType === 'detail' && (
                            <button
                              type="button"
                              className="ops-btn-outline"
                              onClick={() => navigate(`/pengajuan/${toSubmissionSlug(row.id)}`)}
                            >
                              Detail
                            </button>
                          )}
                          {row.actionType === 'history' && (
                            <button
                              type="button"
                              className="ops-btn-outline"
                              onClick={() => navigate(`/pengajuan/${toSubmissionSlug(row.id)}`)}
                            >
                              Riwayat
                            </button>
                          )}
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
                  <span className={`ops-pill ${row.decisionTone}`}>{row.decisionBadge}</span>
                </div>
                <div className="ops-mobile-meta">
                  <span>
                    {row.unitAsmen} • <strong>{formatCurrency(row.amount)}</strong>
                  </span>
                  <span>
                    {row.berkasBadge} ({row.slaSub})
                  </span>
                </div>
                <div className="ops-mobile-actions" onClick={(e) => e.stopPropagation()}>
                  {row.actionType === 'send_t10' && (
                    <button
                      type="button"
                      className="ops-btn-primary"
                      onClick={() => handleSaveStatus(true)}
                    >
                      Kirim ke T10
                    </button>
                  )}
                  <button
                    type="button"
                    className="ops-btn-outline"
                    onClick={() => navigate(`/pengajuan/${toSubmissionSlug(row.id)}`)}
                  >
                    Detail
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
            Update Direksi (T8) &amp; Status Berkas (T9): {selectedRow.id} ({selectedRow.applicant}
            )
          </h2>

          <div className="ops-editor-grid">
            <div className="ops-field">
              <label className="ops-field-label">Keputusan Direksi (Tahap 8)</label>
              <select
                className="ops-field-select"
                value={decisionInput}
                onChange={(e) => setDecisionInput(e.target.value)}
              >
                <option value="APPROVED">Disetujui / Ditunda (SLA Jeda) / Ditolak — Disetujui</option>
                <option value="DEFERRED">Ditunda Direksi (DEFERRED · SLA Jeda)</option>
                <option value="REJECTED">Ditolak Direksi (REJECTED)</option>
              </select>
            </div>

            <div className="ops-field">
              <label className="ops-field-label">No. Memo Direksi &amp; Plafon Disetujui</label>
              <input
                type="text"
                className="ops-field-input"
                value={memoInput}
                onChange={(e) => setMemoInput(e.target.value)}
              />
            </div>

            <div className="ops-field">
              <label className="ops-field-label">
                Status Berkas &amp; Rekening (T9, Tanpa Checklist Rinci)
              </label>
              <input
                type="text"
                className="ops-field-input"
                value={berkasInput}
                onChange={(e) => setBerkasInput(e.target.value)}
              />
            </div>
          </div>

          <div className="ops-editor-footer">
            <span className="ops-editor-note">
              Status Ditunda (DEFERRED) tidak menghitung ulang jam tahap dan tidak ditandai overdue
              oleh Cron Job.
            </span>
            <div className="ops-editor-buttons">
              <button
                type="button"
                className="ops-btn-outline"
                onClick={() => handleSaveStatus(false)}
              >
                Simpan Status T8-9
              </button>
              <button
                type="button"
                className="ops-btn-primary"
                onClick={() => handleSaveStatus(true)}
              >
                Kirim ke Review Berkas (T10)
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
