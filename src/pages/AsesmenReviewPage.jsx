import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { toSubmissionSlug } from '../data/mockHcdData';
import { EmptyStateCard } from '../components/UiStateCards';
import '../styles/ops-pages.css';

const DEFAULT_ASESMEN_ROWS = [
  {
    id: 'HCD/2026/0398',
    displayNo: 'HCD/2026/0398 (Manual)',
    subNo: 'Asal: 018/SK-MD/XI/26 · Dipilih',
    linkId: 'HCD/2026/0411',
    applicant: 'Madrasah Diniyah Nurul Iman',
    unit: 'CRG',
    amountText: 'Usulan Rp 38.000.000',
    stageTag: 'T6',
    stageLabel: 'T6: Review Asmen Unit',
    picLabel: 'PIC: Amil Budi (4/6 berkas)',
    resultLabel: 'Layak Lanjut (Siap T7)',
    resultTone: 'is-teal',
    slaSub: 'Jatuh tempo 12 Nov WIB',
    noteDefault: 'Survei lapangan selesai & RAB sesuai, siap ditinjau Tim DBG.',
    actionType: 'detail',
    overdue: false,
  },
  {
    id: '021/SK-BSM/XI/26',
    displayNo: '021/SK-BSM/XI/26',
    subNo: 'Belum ada No. Penyaluran',
    linkId: 'HCD/2026/0418',
    applicant: 'Yayasan Pemohon A',
    unit: 'CAG',
    amountText: 'Usulan Rp 45.000.000',
    stageTag: 'T5',
    stageLabel: 'T5: Asesmen PIC',
    picLabel: 'PIC: Amil Fatma (3/6 berkas)',
    resultLabel: 'Menunggu Hasil Asesmen',
    resultTone: 'is-amber',
    slaSub: 'Jatuh tempo 13 Nov WIB',
    noteDefault: 'Melengkapi berita acara survei lapangan PIC.',
    actionType: 'input',
    overdue: false,
  },
  {
    id: 'HCD/2026/0409',
    displayNo: 'HCD/2026/0409',
    subNo: 'Dari Review Risiko T7',
    linkId: 'HCD/2026/0409',
    applicant: 'Klinik Pratama Umat',
    unit: 'CRG',
    amountText: 'Usulan Rp 55.000.000',
    stageTag: 'T6',
    stageLabel: 'T6: Pasca Risiko DBG',
    picLabel: 'Asmen CRG · SLA T6 Reset',
    resultLabel: 'Lolos Risiko DBG',
    resultTone: 'is-teal',
    slaSub: 'Jatuh tempo T6 dihitung ulang',
    noteDefault: 'Catatan mitigasi risiko telah dipenuhi; siap lanjut ke T8-9.',
    actionType: 'next_t8',
    overdue: false,
  },
  {
    id: 'HCD/2026/0381',
    displayNo: 'HCD/2026/0381',
    subNo: 'Arsip Ditolak · Bisa Reopen T4',
    linkId: 'HCD/2026/0381',
    applicant: 'Komunitas Tani Mandiri',
    unit: 'CAG',
    amountText: 'Usulan Rp 20.000.000',
    stageTag: 'REJECTED',
    stageLabel: 'Ditolak (Arsip)',
    picLabel: 'Alasan wajib tercatat',
    resultLabel: 'Ditolak · SLA Berhenti',
    resultTone: 'is-danger',
    slaSub: 'Jam tahap dihentikan (REJECTED)',
    noteDefault: 'Proposal belum memenuhi persyaratan legalitas lembaga.',
    actionType: 'reopen',
    overdue: false,
  },
];

export default function AsesmenReviewPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { rejectSubmission, requestPicRevision, updateSubmissionStage, reopenSubmission } =
    useHcd();

  const [rows, setRows] = useState(DEFAULT_ASESMEN_ROWS);
  const [selectedId, setSelectedId] = useState('HCD/2026/0398');
  const [search, setSearch] = useState('');
  const [chipFilter, setChipFilter] = useState('all');

  const selectedRow = useMemo(
    () => rows.find((r) => r.id === selectedId) || rows[0],
    [rows, selectedId]
  );

  const [manualNo, setManualNo] = useState(selectedRow?.id || '');
  const [hasilSelect, setHasilSelect] = useState('Layak Lanjut (Siap Risiko DBG)');
  const [noteInput, setNoteInput] = useState(selectedRow?.noteDefault || '');
  const [toastMsg, setToastMsg] = useState('');

  const selectRow = (row) => {
    setSelectedId(row.id);
    setManualNo(row.id.startsWith('HCD/') ? row.id : '');
    setNoteInput(row.noteDefault || '');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (chipFilter === 'T5' && r.stageTag !== 'T5') return false;
      if (chipFilter === 'T6' && r.stageTag !== 'T6') return false;
      if (chipFilter === 'overdue' && !r.overdue) return false;
      if (q) {
        return `${r.displayNo} ${r.applicant} ${r.picLabel}`.toLowerCase().includes(q);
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
              stageTag: 'REJECTED',
              stageLabel: 'Ditolak (Arsip)',
              resultLabel: 'Ditolak · SLA Berhenti',
              resultTone: 'is-danger',
              slaSub: 'Jam tahap dihentikan (REJECTED)',
              actionType: 'reopen',
            }
          : r
      )
    );
    rejectSubmission(
      selectedRow.linkId || selectedRow.id,
      user?.name || 'Asmen Unit',
      noteInput || 'Ditolak pada fase Asesmen / Review Asmen'
    );
    showToast(`Pengajuan ${selectedRow.applicant} ditolak & jam SLA dihentikan (REJECTED).`);
  };

  const handleRevision = () => {
    if (!selectedRow) return;
    setRows((prev) =>
      prev.map((r) =>
        r.id === selectedRow.id
          ? {
              ...r,
              stageTag: 'T5',
              stageLabel: 'T5: Revisi Asesmen PIC',
              resultLabel: 'Dikembalikan ke PIC',
              resultTone: 'is-amber',
              actionType: 'input',
            }
          : r
      )
    );
    requestPicRevision(
      selectedRow.linkId || selectedRow.id,
      user?.name || 'Asmen Unit',
      noteInput || 'Lengkapi berkas asesmen lapangan'
    );
    showToast(`Berkas ${selectedRow.applicant} dikembalikan ke PIC (Tahap 5).`);
  };

  const handleSubmitT7 = async () => {
    if (!selectedRow) return;
    const finalNo = manualNo.trim() || selectedRow.id;
    try {
      await updateSubmissionStage(
        selectedRow.linkId || selectedRow.id,
        7,
        user?.name || 'Asmen Unit',
        `Diajukan ke Review Risiko DBG (T7) — No. Penyaluran ${finalNo}`,
        { disbursementNo: finalNo }
      );
    } catch (err) {
      showToast(err?.message || 'Gagal mengajukan ke Review Risiko DBG.');
      return;
    }
    setRows((prev) =>
      prev.map((r) =>
        r.id === selectedRow.id
          ? {
              ...r,
              displayNo: finalNo,
              stageTag: 'T7',
              stageLabel: 'T7: Review Risiko DBG',
              resultLabel: 'Diajukan ke Review Risiko (T7)',
              resultTone: 'is-teal',
              slaSub: 'Menunggu verifikasi risiko Tim DBG',
              actionType: 'detail',
            }
          : r
      )
    );
    showToast(`${finalNo} (${selectedRow.applicant}) berhasil diajukan ke Review Risiko DBG (T7).`);
  };

  const handleReopen = async (row) => {
    try {
      // HCD-API-Flow rule: POST /applications/:id/reopen ALWAYS returns to Tahap 5
      await reopenSubmission(
        row.linkId || row.id,
        user?.name || 'Asmen Unit',
        noteInput || 'Dokumen dilengkapi.'
      );
    } catch (err) {
      showToast(err?.message || 'Gagal membuka kembali berkas.');
      return;
    }
    setRows((prev) =>
      prev.map((r) =>
        r.id === row.id
          ? {
              ...r,
              stageTag: 'T5',
              stageLabel: 'T5: Asesmen PIC (Reopen)',
              resultLabel: 'Dibuka Ulang (Tahap 5)',
              resultTone: 'is-teal',
              slaSub: 'SLA aktif kembali di T5',
              actionType: 'input',
            }
          : r
      )
    );
    showToast(`Pengajuan ${row.applicant} dibuka kembali ke Tahap 5 (POST /reopen).`);
  };

  return (
    <div className="ops-page">
      <div className="ops-back-row">
        <button type="button" className="ops-back-pill" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={14} /> Kembali ke Dashboard Penyaluran
        </button>
        <span className="ops-access-pill">Akses: PIC (T5) &amp; Asmen Unit (T6)</span>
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
        <h1 className="ops-title">Asesmen PIC (Tahap 5) &amp; Review Asmen (Tahap 6)</h1>
        <p className="ops-subtitle">
          Antrean asesmen PIC (input manual No. Penyaluran pasca survei) dan review Asmen Unit.
        </p>
      </div>

      <div className="ops-filter-bar">
        <div className="ops-search-box">
          <Search size={15} className="ops-search-icon" />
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
            className={`ops-chip ${chipFilter === 'T5' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('T5')}
          >
            T5: Asesmen PIC
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === 'T6' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('T6')}
          >
            T6: Review Asmen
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
                  <th>NO. SURAT / PENYALURAN</th>
                  <th>PEMOHON &amp; UNIT</th>
                  <th>TAHAP &amp; PIC</th>
                  <th>HASIL &amp; SLA (WIB)</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr
                    key={row.id}
                    className={`is-selectable ${selectedRow?.id === row.id ? 'is-selected' : ''}`}
                    onClick={() => selectRow(row)}
                  >
                    <td>
                      <div className={`ops-code ${row.id.startsWith('HCD/') ? 'is-teal' : ''}`}>
                        {row.displayNo}
                      </div>
                      <div
                        className={`ops-subline ${
                          row.subNo.includes('Belum') ? 'is-warn' : ''
                        }`}
                      >
                        {row.subNo}
                      </div>
                    </td>
                    <td>
                      <div className="ops-strong">{row.applicant}</div>
                      <div className="ops-subline">
                        Unit {row.unit} · {row.amountText}
                      </div>
                    </td>
                    <td>
                      <div
                        className="ops-strong"
                        style={{
                          color: row.stageTag === 'REJECTED' ? '#dc2626' : '#0f172a',
                        }}
                      >
                        {row.stageLabel}
                      </div>
                      <div className="ops-subline">{row.picLabel}</div>
                    </td>
                    <td>
                      <span className={`ops-pill ${row.resultTone}`}>{row.resultLabel}</span>
                      <div className="ops-subline">{row.slaSub}</div>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      {row.actionType === 'input' ? (
                        <button
                          type="button"
                          className="ops-btn-primary"
                          onClick={() => selectRow(row)}
                        >
                          Input Hasil
                        </button>
                      ) : row.actionType === 'next_t8' ? (
                        <button
                          type="button"
                          className="ops-btn-teal-outline"
                          onClick={() => navigate('/direksi-berkas')}
                        >
                          Lanjut T8-9
                        </button>
                      ) : row.actionType === 'reopen' ? (
                        <button
                          type="button"
                          className="ops-btn-outline"
                          onClick={() => handleReopen(row)}
                        >
                          Reopen T4
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="ops-btn-outline"
                          onClick={() => navigate(`/pengajuan/${toSubmissionSlug(row.linkId)}`)}
                        >
                          Detail
                        </button>
                      )}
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
                className={`ops-mobile-card ${selectedRow?.id === row.id ? 'is-selected' : ''}`}
                onClick={() => selectRow(row)}
              >
                <div className="ops-mobile-top">
                  <div>
                    <div className={`ops-code ${row.id.startsWith('HCD/') ? 'is-teal' : ''}`}>
                      {row.displayNo}
                    </div>
                    <div className="ops-strong">{row.applicant}</div>
                  </div>
                  <span className={`ops-pill ${row.resultTone}`}>{row.resultLabel}</span>
                </div>
                <div className="ops-mobile-meta">
                  <span>
                    {row.stageLabel} · {row.picLabel}
                  </span>
                  <span>
                    Unit {row.unit} · {row.amountText}
                  </span>
                </div>
                <div className="ops-mobile-actions" onClick={(e) => e.stopPropagation()}>
                  {row.actionType === 'next_t8' ? (
                    <button
                      type="button"
                      className="ops-btn-teal-outline"
                      onClick={() => navigate('/direksi-berkas')}
                    >
                      Lanjut T8-9
                    </button>
                  ) : row.actionType === 'reopen' ? (
                    <button
                      type="button"
                      className="ops-btn-outline"
                      onClick={() => handleReopen(row)}
                    >
                      Reopen T4
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ops-btn-outline"
                      onClick={() => navigate(`/pengajuan/${toSubmissionSlug(row.linkId)}`)}
                    >
                      Detail
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {selectedRow && (
        <section className="ops-editor-card">
          <h2 className="ops-editor-title">
            Update Cepat Baris Terpilih: {selectedRow.id} ({selectedRow.applicant})
          </h2>

          <div className="ops-editor-grid">
            <div className="ops-field">
              <label className="ops-field-label">No. Penyaluran (Input Manual PIC)</label>
              <input
                type="text"
                className="ops-field-input"
                value={manualNo}
                placeholder="Contoh: HCD/2026/0420"
                onChange={(e) => setManualNo(e.target.value)}
              />
            </div>

            <div className="ops-field">
              <label className="ops-field-label">Hasil Asesmen / Review Asmen</label>
              <select
                className="ops-field-select"
                value={hasilSelect}
                onChange={(e) => setHasilSelect(e.target.value)}
              >
                <option value="Layak Lanjut (Siap Risiko DBG)">
                  Layak Lanjut (Siap Risiko DBG)
                </option>
                <option value="Perlu Lengkapi Dokumen Lapangan">
                  Perlu Lengkapi Dokumen Lapangan
                </option>
                <option value="Direkomendasikan Ditolak">Direkomendasikan Ditolak</option>
              </select>
            </div>

            <div className="ops-field">
              <label className="ops-field-label">Catatan Ringkas (Tanpa Form Skor/Checklist)</label>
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
              Lampiran Berita Acara tersedia di tab Detail Pengajuan. Penolakan menghentikan jam SLA
              (REJECTED).
            </span>
            <div className="ops-editor-buttons">
              <button
                type="button"
                className="ops-btn-danger-outline"
                onClick={handleReject}
              >
                Tolak Pengajuan
              </button>
              <button type="button" className="ops-btn-outline" onClick={handleRevision}>
                Kembalikan Revisi
              </button>
              <button type="button" className="ops-btn-primary" onClick={handleSubmitT7}>
                Ajukan ke Review Risiko (T7)
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
