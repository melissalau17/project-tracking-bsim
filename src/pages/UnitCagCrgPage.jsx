import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { toSubmissionSlug } from '../data/mockHcdData';
import { EmptyStateCard } from '../components/UiStateCards';
import '../styles/ops-pages.css';

const DEFAULT_UNIT_ITEMS = [
  {
    id: '024/SK-YYS/XI/2026',
    linkId: 'HCD/2026/0418',
    applicant: 'Yayasan Pemohon A',
    unit: 'CAG',
    amountLabel: 'Rp 45 jt',
    infoText: 'Manager & Asmen CAG terinfo',
    stageTag: 'T3',
    statusLabel: 'T3 Diterima • 11 Nov WIB',
    pic: '',
    overdue: false,
  },
  {
    id: '022/SK-PP/XI/26',
    linkId: 'HCD/2026/0416',
    applicant: 'Pondok Pesantren Contoh H',
    unit: 'CAG',
    amountLabel: 'Rp 35 jt',
    infoText: 'PIC: Amil F (2/6) · No. Penyaluran di T5',
    stageTag: 'T4',
    statusLabel: 'T4 PIC Ditunjuk • 12 Nov WIB',
    pic: 'Amil F',
    overdue: false,
  },
  {
    id: '020/SK-KM/XI/26',
    linkId: 'HCD/2026/0411',
    applicant: 'Klinik Pratama Umat',
    unit: 'CRG',
    amountLabel: 'Rp 55 jt',
    infoText: 'PIC: Amil B (3/6) · Manager CRG terinfo',
    stageTag: 'T4',
    statusLabel: 'T4 PIC Ditunjuk • 12 Nov WIB',
    pic: 'Amil B',
    overdue: false,
  },
  {
    id: '019/SK-MD/XI/2026',
    linkId: 'HCD/2026/0389',
    applicant: 'Klinik Dhuafa Mandiri',
    unit: 'CRG',
    amountLabel: 'Rp 50 jt',
    infoText: 'Manager & Asmen CRG terinfo',
    stageTag: 'T3',
    statusLabel: 'T3 Diterima • 12 Nov WIB',
    pic: '',
    overdue: false,
  },
];

const PIC_POOL = [
  { name: 'Amil Budi', load: '3/6 berkas' },
  { name: 'Amil Fatma', load: '4/6 berkas' },
  { name: 'Amil Raka', load: '2/6 berkas' },
  { name: 'Amil F', load: '2/6 berkas' },
  { name: 'Amil B', load: '3/6 berkas' },
];

export default function UnitCagCrgPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { assignPic, updateSubmissionStage } = useHcd();

  const [items, setItems] = useState(DEFAULT_UNIT_ITEMS);
  const [search, setSearch] = useState('');
  const [chipFilter, setChipFilter] = useState('all');
  const [assignTarget, setAssignTarget] = useState(null);
  const [selectedPic, setSelectedPic] = useState('Amil Budi');
  const [toastMsg, setToastMsg] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (chipFilter === 'T3' && item.stageTag !== 'T3') return false;
      if (chipFilter === 'T4' && item.stageTag !== 'T4') return false;
      if (chipFilter === 'overdue' && !item.overdue) return false;
      if (q) {
        return `${item.id} ${item.applicant} ${item.unit} ${item.infoText}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [items, search, chipFilter]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2800);
  };

  const handleConfirmAssign = () => {
    if (!assignTarget) return;
    setItems((prev) =>
      prev.map((it) =>
        it.id === assignTarget.id
          ? {
              ...it,
              stageTag: 'T4',
              pic: selectedPic,
              infoText: `PIC: ${selectedPic} · Manager ${it.unit} terinfo`,
              statusLabel: 'T4 PIC Ditunjuk • 12 Nov WIB',
            }
          : it
      )
    );
    assignPic(assignTarget.linkId || assignTarget.id, selectedPic, user?.name || 'Asmen Unit');
    showToast(`PIC ${selectedPic} ditugaskan ke ${assignTarget.applicant} (CC Manager Unit).`);
    setAssignTarget(null);
  };

  const handleMoveToT5 = (item) => {
    updateSubmissionStage(
      item.linkId || item.id,
      5,
      user?.name || 'Asmen Unit',
      `Diteruskan ke Asesmen PIC (Tahap 5) — ${item.pic || 'PIC Unit'}`
    );
    showToast(`${item.applicant} diteruskan ke Asesmen PIC (Tahap 5).`);
    navigate('/asesmen');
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
          <h1 className="ops-title">Unit CAG / CRG: Terima Surat &amp; Disposisi PIC</h1>
          <div style={{ marginTop: 8 }}>
            <span className="ops-access-pill">
              Akses: Asmen &amp; Manager Unit CAG/CRG (Tahap 3-4)
            </span>
          </div>
        </div>
        <button
          type="button"
          className="ops-btn-primary"
          style={{ height: 40, padding: '0 18px' }}
          onClick={() => {
            const firstT3 = items.find((i) => i.stageTag === 'T3') || items[0];
            if (firstT3) {
              setSelectedPic('Amil Budi');
              setAssignTarget(firstT3);
            }
          }}
        >
          Simpan &amp; Tugaskan PIC
        </button>
      </div>

      <div className="ops-filter-bar">
        <div className="ops-search-box">
          <Search size={15} className="ops-search-icon" />
          <input
            type="text"
            className="ops-search-input"
            placeholder="Cari nomor surat, pemohon, unit CAG/CRG, atau nama PIC..."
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
            Semua ({items.length})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === 'T3' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('T3')}
          >
            T3: Terima Unit
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === 'T4' ? 'is-active' : ''}`}
            onClick={() => setChipFilter('T4')}
          >
            T4: Tunjuk PIC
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
                  <th>SURAT &amp; PEMOHON</th>
                  <th>UNIT &amp; NOMINAL</th>
                  <th>ASMEN &amp; MANAGER TERINFO</th>
                  <th>STATUS TAHAP</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="ops-strong">
                        <span className="ops-code">{item.id}</span> &nbsp;|&nbsp; {item.applicant}
                      </div>
                    </td>
                    <td>
                      <div className="ops-strong">
                        {item.unit} ({item.amountLabel})
                      </div>
                    </td>
                    <td>
                      <div className="ops-subline" style={{ marginTop: 0, fontSize: 12.5 }}>
                        {item.infoText}
                      </div>
                    </td>
                    <td>
                      <span
                        className="ops-strong"
                        style={{ color: '#15803d', fontSize: 12.5 }}
                      >
                        {item.statusLabel}
                      </span>
                    </td>
                    <td>
                      <div className="ops-actions-cell">
                        {item.stageTag === 'T3' ? (
                          <button
                            type="button"
                            className="ops-btn-primary"
                            onClick={() => {
                              setSelectedPic('Amil Budi');
                              setAssignTarget(item);
                            }}
                          >
                            Tunjuk PIC
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="ops-btn-primary"
                            onClick={() => handleMoveToT5(item)}
                          >
                            Lanjut T5
                          </button>
                        )}
                        <button
                          type="button"
                          className="ops-btn-outline"
                          onClick={() => navigate(`/pengajuan/${toSubmissionSlug(item.linkId)}`)}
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
            {filtered.map((item) => (
              <div
                key={item.id}
                className={`ops-mobile-card ${item.stageTag === 'T4' ? 'is-teal-border' : ''}`}
              >
                <div className="ops-mobile-top">
                  <div>
                    <div className="ops-code is-teal">
                      {item.id} &nbsp;|&nbsp; {item.unit} · {item.amountLabel}
                    </div>
                    <div className="ops-strong" style={{ marginTop: 4 }}>
                      {item.applicant} · {item.infoText}
                    </div>
                  </div>
                  <span
                    className={`ops-pill ${item.stageTag === 'T4' ? 'is-teal' : 'is-amber'}`}
                  >
                    {item.statusLabel}
                  </span>
                </div>
                <div className="ops-mobile-actions">
                  {item.stageTag === 'T3' ? (
                    <button
                      type="button"
                      className="ops-btn-primary"
                      style={{ flex: 1 }}
                      onClick={() => {
                        setSelectedPic('Amil Budi');
                        setAssignTarget(item);
                      }}
                    >
                      Tunjuk PIC Asesmen (T4)
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ops-btn-primary"
                      style={{ flex: 1 }}
                      onClick={() => handleMoveToT5(item)}
                    >
                      Simpan Disposisi &amp; Lanjut Asesmen (T5)
                    </button>
                  )}
                  <button
                    type="button"
                    className="ops-btn-outline"
                    onClick={() => navigate(`/pengajuan/${toSubmissionSlug(item.linkId)}`)}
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
        <strong>Beban PIC Asesmen Aktif:</strong> Amil Budi (3/6 berkas) · Amil Fatma (4/6 berkas) ·
        Amil Raka (2/6 berkas) &nbsp;|&nbsp;{' '}
        <strong>Manager Unit menerima CC otomatis setiap disposisi &amp; perubahan PIC.</strong>
      </div>

      {assignTarget && (
        <div className="modal-backdrop" onClick={() => setAssignTarget(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title" style={{ margin: '0 0 8px' }}>
              Penunjukan PIC Asesmen (Tahap 4)
            </h3>
            <p className="modal-subtitle" style={{ margin: '0 0 14px', fontSize: 13 }}>
              Pilih PIC Asesmen untuk <strong>{assignTarget.applicant}</strong> ({assignTarget.id}).
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
              {PIC_POOL.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => setSelectedPic(p.name)}
                  className={selectedPic === p.name ? 'ops-btn-primary' : 'ops-btn-outline'}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    height: 38,
                    padding: '0 14px',
                  }}
                >
                  <span>{p.name}</span>
                  <span style={{ fontSize: 11.5, opacity: 0.85 }}>{p.load}</span>
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="ops-btn-outline"
                onClick={() => setAssignTarget(null)}
              >
                Batal
              </button>
              <button type="button" className="ops-btn-primary" onClick={handleConfirmAssign}>
                Simpan &amp; Tugaskan PIC
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
