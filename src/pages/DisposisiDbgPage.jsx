import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { toSubmissionSlug } from '../data/mockHcdData';
import { EditDbgSuratModal, EmptyStateCard } from '../components/UiStateCards';
import '../styles/ops-pages.css';

function formatCurrency(val) {
  return `Rp ${Number(val || 0).toLocaleString('id-ID')}`;
}

const DEFAULT_DBG_ROWS = [
  {
    id: '024/SK-YYS/XI/26',
    linkId: 'HCD/2026/0418',
    applicant: 'Yayasan Pemohon A',
    dateText: 'Input Admin: 10 Nov WIB',
    amount: 45000000,
    unitLabel: 'Pilih Unit (CAG / CRG)',
    unitSub: 'Notif CC Manager otomatis saat disimpan',
    unitTone: 'is-amber',
    slaLabel: 'ON_TRACK (11 Nov WIB)',
    slaSub: 'Target T2 via sla_configs',
    slaTone: '',
    statusKey: 'pending',
    needsEdit: false,
    overdue: false,
  },
  {
    id: '019/YYS-BSM/XI/26',
    linkId: 'HCD/2026/0411',
    applicant: 'Paguyuban Tani Sejahtera',
    dateText: 'Input Admin: 10 Nov WIB',
    amount: 30000000,
    unitLabel: 'Unit CRG (Kandidat)',
    unitSub: 'Perlu koreksi data surat Admin',
    unitTone: 'is-teal',
    slaLabel: 'WARNING (11 Nov WIB)',
    slaSub: 'Mendekati jatuh tempo T2',
    slaTone: 'is-warn',
    statusKey: 'edit',
    needsEdit: true,
    overdue: false,
  },
  {
    id: '017/KOP-M/XI/26',
    linkId: 'HCD/2026/0416',
    applicant: 'Koperasi Syariah Mandiri',
    dateText: 'Disposisi: 08 Nov WIB',
    amount: 25000000,
    unitLabel: 'Sudah Didisposisi (Unit CAG)',
    unitSub: 'Manager & Asmen CAG terinfo',
    unitTone: 'is-teal',
    slaLabel: 'Selesai T2 (Lanjut T3)',
    slaSub: 'Jam T3 mulai dihitung',
    slaTone: 'is-teal',
    statusKey: 'done',
    needsEdit: false,
    overdue: false,
  },
  {
    id: '014/LMB-X/XI/26',
    linkId: 'HCD/2026/0381',
    applicant: 'Yayasan Arsip Contoh',
    dateText: 'Arsip: 05 Nov WIB',
    amount: 18000000,
    unitLabel: 'Ditolak Tim DBG',
    unitSub: 'Berkas non-syarat · alasan tercatat',
    unitTone: 'is-danger',
    slaLabel: 'SLA Berhenti (REJECTED)',
    slaSub: 'Aman dari penandaan overdue',
    slaTone: 'is-danger',
    statusKey: 'rejected',
    needsEdit: false,
    overdue: false,
  },
];

export default function DisposisiDbgPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { submissions, editSubmissionByDbg, dispatchUnit } = useHcd();

  const [rows, setRows] = useState(DEFAULT_DBG_ROWS);
  const [search, setSearch] = useState('');
  const [chipFilter, setChipFilter] = useState('all');
  const [editingRow, setEditingRow] = useState(null);
  const [dispatchRow, setDispatchRow] = useState(null);
  const [dispatchUnitChoice, setDispatchUnitChoice] = useState('CAG');
  const [toastMsg, setToastMsg] = useState('');

  // Merge any newly submitted T1/T2 items from HcdContext
  const mergedRows = useMemo(() => {
    const existingIds = new Set(rows.map((r) => r.id));
    const extras = submissions
      .filter((s) => s.stage <= 2 && !existingIds.has(s.originLetterNo || s.id))
      .map((s) => ({
        id: s.originLetterNo || s.id,
        linkId: s.id,
        applicant: s.applicant,
        dateText: `Input Admin: ${s.entryDate}`,
        amount: s.amount,
        unitLabel: s.unit ? `Sudah Didisposisi (Unit ${s.unit})` : 'Pilih Unit (CAG / CRG)',
        unitSub: 'Notif CC Manager otomatis saat disimpan',
        unitTone: s.unit ? 'is-teal' : 'is-amber',
        slaLabel: s.slaTone === 'danger' ? 'SLA OVERDUE' : 'ON_TRACK',
        slaSub: 'Target T2 via sla_configs',
        slaTone: s.slaTone === 'danger' ? 'is-danger' : '',
        statusKey: s.stage === 2 && s.unit ? 'done' : 'pending',
        needsEdit: false,
        overdue: s.slaTone === 'danger',
      }));
    return [...extras, ...rows];
  }, [rows, submissions]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mergedRows.filter((row) => {
      if (chipFilter === 'pending' && row.statusKey !== 'pending') return false;
      if (chipFilter === 'edit' && !row.needsEdit) return false;
      if (chipFilter === 'overdue' && !row.overdue) return false;
      if (q) {
        return `${row.id} ${row.applicant} ${row.unitLabel}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [mergedRows, chipFilter, search]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2800);
  };

  const handleSaveEdit = ({ applicant, amount, reason }) => {
    if (!editingRow) return;
    setRows((prev) =>
      prev.map((r) =>
        r.id === editingRow.id
          ? {
              ...r,
              applicant,
              amount,
              unitSub: `Koreksi DBG: ${reason}`,
              needsEdit: false,
            }
          : r
      )
    );
    editSubmissionByDbg(
      editingRow.linkId || editingRow.id,
      { applicant, amount, reason },
      user?.name || 'Tim DBG'
    );
    showToast(`Data surat ${editingRow.id} diperbarui & dicatat ke Audit Log.`);
    setEditingRow(null);
  };

  const handleConfirmDispatch = () => {
    if (!dispatchRow) return;
    setRows((prev) =>
      prev.map((r) =>
        r.id === dispatchRow.id
          ? {
              ...r,
              unitLabel: `Sudah Didisposisi (Unit ${dispatchUnitChoice})`,
              unitSub: `Manager & Asmen ${dispatchUnitChoice} terinfo`,
              unitTone: 'is-teal',
              slaLabel: 'Selesai T2 (Lanjut T3)',
              slaSub: 'Jam T3 mulai dihitung',
              slaTone: 'is-teal',
              statusKey: 'done',
            }
          : r
      )
    );
    dispatchUnit(dispatchRow.linkId || dispatchRow.id, dispatchUnitChoice, user?.name || 'Tim DBG');
    showToast(`Surat ${dispatchRow.id} didisposisikan ke Unit ${dispatchUnitChoice} (CC Manager terkirim).`);
    setDispatchRow(null);
  };

  return (
    <div className="ops-page">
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

      <div className="ops-header-row">
        <div>
          <h1 className="ops-title">Disposisi &amp; Edit Surat Masuk (Tim DBG)</h1>
        </div>
        <span className="ops-access-pill">Akses: Tim DBG (Tahap 2)</span>
      </div>

      <div className="ops-filter-bar">
        <div className="ops-search-box">
          <Search size={15} className="ops-search-icon" />
          <input
            type="text"
            className="ops-search-input"
            placeholder="Cari nomor surat, pemohon, atau unit disposisi..."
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
            Semua ({mergedRows.length})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === 'pending' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('pending')}
          >
            Menunggu Disposisi
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === 'edit' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('edit')}
          >
            Perlu Edit Data
          </button>
          <button
            type="button"
            className={`ops-chip is-danger ${chipFilter === 'overdue' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('overdue')}
          >
            SLA Overdue
          </button>
        </div>
      </div>

      {filteredRows.length === 0 ? (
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
                  <th>NO. SURAT &amp; PEMOHON</th>
                  <th>TGL MASUK &amp; NOMINAL</th>
                  <th>UNIT TUJUAN &amp; CC MANAGER</th>
                  <th>SLA TAHAP 2 (WIB)</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="ops-code is-teal">{row.id}</div>
                      <div className="ops-strong">{row.applicant}</div>
                    </td>
                    <td>
                      <div className="ops-subline" style={{ marginTop: 0 }}>
                        {row.dateText}
                      </div>
                      <div className="ops-strong">{formatCurrency(row.amount)}</div>
                    </td>
                    <td>
                      <span className={`ops-pill ${row.unitTone}`}>{row.unitLabel}</span>
                      <div className="ops-subline">{row.unitSub}</div>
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
                              ? '#0d9488'
                              : '#0f172a',
                        }}
                      >
                        {row.slaLabel}
                      </div>
                      <div className="ops-subline">{row.slaSub}</div>
                    </td>
                    <td>
                      <div className="ops-actions-cell">
                        {row.statusKey === 'done' ? (
                          <button
                            type="button"
                            className="ops-btn-outline"
                            onClick={() => navigate(`/pengajuan/${toSubmissionSlug(row.linkId)}`)}
                          >
                            Detail
                          </button>
                        ) : row.statusKey === 'rejected' ? (
                          <button
                            type="button"
                            className="ops-btn-outline"
                            onClick={() => navigate(`/pengajuan/${toSubmissionSlug(row.linkId)}`)}
                          >
                            Riwayat
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="ops-btn-outline"
                              onClick={() => setEditingRow(row)}
                            >
                              Edit Data
                            </button>
                            <button
                              type="button"
                              className="ops-btn-primary"
                              onClick={() => {
                                setDispatchUnitChoice(
                                  row.unitLabel.includes('CRG') ? 'CRG' : 'CAG'
                                );
                                setDispatchRow(row);
                              }}
                            >
                              Disposisi Unit
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="ops-mobile-cards">
            {filteredRows.map((row) => (
              <div
                key={row.id}
                className={`ops-mobile-card ${
                  row.statusKey === 'done'
                    ? 'is-done-bg'
                    : row.statusKey === 'pending'
                    ? 'is-amber'
                    : ''
                }`}
              >
                <div className="ops-mobile-top">
                  <div>
                    <div className="ops-code is-teal">
                      {row.id} &nbsp;|&nbsp; {row.dateText}
                    </div>
                    <div className="ops-strong" style={{ marginTop: 4 }}>
                      {row.applicant} &nbsp;|&nbsp; {formatCurrency(row.amount)}
                    </div>
                  </div>
                  <span
                    className={`ops-pill ${
                      row.slaTone === 'is-warn'
                        ? 'is-amber'
                        : row.slaTone === 'is-teal'
                        ? 'is-teal'
                        : row.slaTone === 'is-danger'
                        ? 'is-danger'
                        : 'is-slate'
                    }`}
                  >
                    {row.slaLabel}
                  </span>
                </div>
                <div className="ops-mobile-meta">
                  <span>
                    {row.unitLabel} · {row.unitSub} · {row.slaSub}
                  </span>
                </div>
                {row.statusKey !== 'done' && (
                  <div className="ops-mobile-actions">
                    {row.statusKey !== 'rejected' && (
                      <button
                        type="button"
                        className="ops-btn-primary"
                        style={{
                          flex: 1,
                          backgroundColor: row.slaTone === 'is-warn' ? '#d97706' : undefined,
                        }}
                        onClick={() => {
                          setDispatchUnitChoice(row.unitLabel.includes('CRG') ? 'CRG' : 'CAG');
                          setDispatchRow(row);
                        }}
                      >
                        {row.unitLabel.includes('CRG')
                          ? 'Teruskan ke Unit CRG'
                          : 'Disposisi Unit (CAG / CRG)'}
                      </button>
                    )}
                    {row.statusKey !== 'rejected' && (
                      <button
                        type="button"
                        className="ops-btn-outline"
                        onClick={() => setEditingRow(row)}
                      >
                        Edit Data
                      </button>
                    )}
                    <button
                      type="button"
                      className="ops-btn-outline"
                      onClick={() => navigate(`/pengajuan/${toSubmissionSlug(row.linkId)}`)}
                    >
                      Detail
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {editingRow && (
        <EditDbgSuratModal
          letterId={editingRow.id}
          initialApplicant={editingRow.applicant}
          initialAmount={editingRow.amount}
          onClose={() => setEditingRow(null)}
          onSave={handleSaveEdit}
        />
      )}

      {dispatchRow && (
        <div className="modal-backdrop" onClick={() => setDispatchRow(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title" style={{ margin: '0 0 8px' }}>
              Disposisi Unit Pelaksana ({dispatchRow.id})
            </h3>
            <p className="modal-subtitle" style={{ margin: '0 0 14px', fontSize: 13 }}>
              Pilih unit tujuan untuk <strong>{dispatchRow.applicant}</strong>. Manager &amp; Asmen unit terkait akan menerima notifikasi CC otomatis.
            </p>
            <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
              {['CAG', 'CRG'].map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setDispatchUnitChoice(u)}
                  className={dispatchUnitChoice === u ? 'ops-btn-primary' : 'ops-btn-outline'}
                  style={{ flex: 1, height: 40 }}
                >
                  Unit {u} ({u === 'CAG' ? 'Charity Group' : 'Care & Rescue'})
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="ops-btn-outline"
                onClick={() => setDispatchRow(null)}
              >
                Batal
              </button>
              <button type="button" className="ops-btn-primary" onClick={handleConfirmDispatch}>
                Konfirmasi Disposisi → T3
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
