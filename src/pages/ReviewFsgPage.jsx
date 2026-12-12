import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { ChevronDown, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { toSubmissionSlug } from '../data/mockHcdData';
import { financeApi, getAccessToken } from '../services/api';
import { EmptyStateCard } from '../components/UiStateCards';
import '../styles/review-fsg.css';

const FILTER_PILLS = [
  { key: 'ALL', label: 'Semua (5)' },
  { key: 'WAIT', label: 'Menunggu Review' },
  { key: 'PASSED', label: 'Lolos Review DBG' },
  { key: 'REVISION', label: 'Revisi ke Asmen' },
  { key: 'HANDED_OFF', label: 'Diajukan ke FSG' },
  { key: 'PROCESSING', label: 'Proses Pencairan' },
  { key: 'PAID', label: 'Sudah Cair (PAID)' }
];

export default function ReviewFsgPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { submissions, updateFsgStatus } = useHcd();
  const outletCtx = useOutletContext() || {};
  const globalSearch = (outletCtx.globalSearch || '').trim().toLowerCase();

  const [query, setQuery] = useState('');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [slaFilter, setSlaFilter] = useState('ALL');
  const [statusTab, setStatusTab] = useState('ALL');
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importPreview, setImportPreview] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);

  async function handlePreviewBaiqcore() {
    const sampleRows = [
      {
        'Nomor Surat': 'HCD/2026/0397',
        Status: 'Cair',
        Nominal: '85000000',
        Tanggal: '2026-12-08',
        Referensi: 'REF-0397'
      }
    ];
    try {
      if (getAccessToken()) {
        const res = await financeApi.previewImport('baiqcore.csv', sampleRows);
        setImportPreview(res);
        showToast('Pratinjau import Baiqcore berhasil dibuat.');
        return;
      }
    } catch (err) {
      showToast(err?.message || 'Gagal mempratinjau file Baiqcore.');
      return;
    }
    setImportPreview({
      id: 'preview-local',
      status: 'PREVIEW',
      totalRows: 1,
      matchedRows: 1,
      updatedRows: 1
    });
  }

  async function handleCommitBaiqcore() {
    if (!importPreview) return;
    try {
      if (getAccessToken() && importPreview.id !== 'preview-local') {
        const res = await financeApi.commitImport(importPreview.id);
        showToast(`Commit Baiqcore selesai (${res?.updatedRows ?? 0} baris PAID).`);
      } else {
        await updateFsgStatus('HCD/2026/0397', 'PAID', user.name);
        showToast('Commit Baiqcore (demo): status diperbarui ke Sudah Cair (PAID).');
      }
      setImportModalOpen(false);
      setImportPreview(null);
    } catch (err) {
      showToast(err?.message || 'Gagal commit import Baiqcore (409).');
    }
  }

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  const rows = useMemo(() => {
    const targetIds = ['HCD/2026/0397', 'HCD/2026/0485', 'HCD/2026/0372', 'HCD/2026/0419', 'HCD/2026/0358'];
    const base = submissions.filter(
      (item) => targetIds.includes(item.id) || (item.stage >= 9 && !item.rejected)
    );
    const ordered = [...base].sort((a, b) => {
      const ia = targetIds.indexOf(a.id);
      const ib = targetIds.indexOf(b.id);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

    const q = (query || globalSearch).trim().toLowerCase();
    return ordered.filter((item) => {
      if (unitFilter !== 'ALL' && item.unitCode !== unitFilter) return false;
      if (slaFilter === 'OVERDUE' && item.slaStatus !== 'overdue') return false;
      if (slaFilter === 'STOPPED' && !item.completed) return false;

      const fsg = item.fsgStatus || 'NONE';
      if (statusTab === 'WAIT' && item.stage !== 9) return false;
      if (statusTab === 'PASSED' && fsg !== 'NONE') return false;
      if (statusTab === 'REVISION' && item.id !== 'HCD/2026/0419') return false;
      if (statusTab === 'HANDED_OFF' && fsg !== 'HANDED_OFF') return false;
      if (statusTab === 'PROCESSING' && fsg !== 'PROCESSING') return false;
      if (statusTab === 'PAID' && fsg !== 'PAID') return false;

      if (q) {
        const hay = `${item.id} ${item.applicant} ${item.unitCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [submissions, query, globalSearch, unitFilter, slaFilter, statusTab]);

  function openDetail(item) {
    navigate(`/pengajuan/${toSubmissionSlug(item.id)}`);
  }

  function resetFilters() {
    setQuery('');
    setUnitFilter('ALL');
    setSlaFilter('ALL');
    setStatusTab('ALL');
  }

  function renderFsgBadge(item) {
    const fsg = item.fsgStatus || 'NONE';
    if (fsg === 'PAID') {
      return {
        pill: 'Sudah Cair (PAID)',
        pillClass: 'is-green',
        sub: 'MARK_DISBURSED • SLA Berhenti',
        subClass: 'is-green-text'
      };
    }
    if (fsg === 'PROCESSING') {
      return {
        pill: 'Proses Pencairan (PROCESSING)',
        pillClass: 'is-amber',
        sub: 'Status keuangan (Non-SLA)',
        subClass: ''
      };
    }
    if (fsg === 'HANDED_OFF') {
      return {
        pill: 'Diajukan ke FSG (HANDED_OFF)',
        pillClass: 'is-sky',
        sub: 'SLA berhenti (HAND_OFF_FSG)',
        subClass: ''
      };
    }
    return {
      pill: 'Belum Diajukan (NONE)',
      pillClass: 'is-gray',
      sub: item.slaStatus === 'overdue' ? 'SLA T10 Overdue (29 Okt WIB)' : 'Jatuh tempo 13 Nov WIB',
      subClass: item.slaStatus === 'overdue' ? 'is-red-text' : ''
    };
  }

  return (
    <main className="fsg-page">
      <header className="fsg-header-row">
        <h1 className="fsg-title">Review Berkas (Tahap 10) &amp; Pencairan FSG</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="fsg-btn-teal-outline-sm"
            onClick={() => {
              setImportPreview(null);
              setImportModalOpen(true);
            }}
          >
            Import Keuangan Baiqcore
          </button>
          <span className="access-pill only-tablet-desktop-inline-flex">
            Akses: Tim DBG (Tahap 10 &amp; FSG)
          </span>
        </div>
      </header>

      {/* Search & Filter Card (Desktop) */}
      <section className="fsg-filter-card" aria-label="Filter Review Berkas Tahap 10">
        <div className="fsg-search-row fsg-only-desktop-flex">
          <div className="fsg-search-wrap">
            <Search size={15} className="fsg-search-icon" />
            <input
              type="search"
              className="fsg-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari No. Penyaluran, lembaga pemohon, atau unit..."
              aria-label="Cari pengajuan FSG"
            />
          </div>

          <div className="fsg-select-wrap">
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              aria-label="Filter unit"
            >
              <option value="ALL">Unit: Semua</option>
              <option value="CAG">Unit: CAG</option>
              <option value="CRG">Unit: CRG</option>
            </select>
            <ChevronDown size={14} className="fsg-sel-chevron" />
          </div>

          <div className="fsg-select-wrap">
            <select
              value={slaFilter}
              onChange={(e) => setSlaFilter(e.target.value)}
              aria-label="Filter SLA"
            >
              <option value="ALL">SLA (slaStatus): Semua</option>
              <option value="OVERDUE">SLA Overdue</option>
              <option value="STOPPED">SLA Berhenti (FSG)</option>
            </select>
            <ChevronDown size={14} className="fsg-sel-chevron" />
          </div>
        </div>

        <div className="fsg-pills-row">
          <span className="fsg-pills-label fsg-only-desktop-inline">HASIL REVIEW &amp; FSG:</span>
          {FILTER_PILLS.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`fsg-filter-pill ${statusTab === p.key ? 'is-active' : ''}`}
              onClick={() => setStatusTab(p.key)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </section>

      {/* Desktop Table */}
      <section className="fsg-table-card fsg-only-desktop-block" aria-label="Tabel Review Berkas Tahap 10">
        {rows.length === 0 ? (
          <div style={{ padding: '16px' }}>
            <EmptyStateCard onReset={resetFilters} />
          </div>
        ) : (
          <div className="fsg-table-scroll">
            <table className="fsg-table">
              <thead>
                <tr>
                  <th>NO. PENYALURAN &amp; PEMOHON</th>
                  <th>UNIT &amp; NOMINAL</th>
                  <th>HASIL REVIEW DBG (T10)</th>
                  <th>STATUS PENCAIRAN FSG</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => {
                  const isRevision = item.id === 'HCD/2026/0419';
                  const fsg = item.fsgStatus || 'NONE';
                  const badge = renderFsgBadge(item);

                  return (
                    <tr key={item.id}>
                      <td>
                        <button
                          type="button"
                          className="fsg-id-link"
                          onClick={() => openDetail(item)}
                        >
                          {item.id}
                        </button>
                        <div className="fsg-applicant-name">{item.applicant}</div>
                      </td>
                      <td>
                        <div className="fsg-unit-sub">
                          Unit {item.unitCode} • {item.entryDate} WIB
                        </div>
                        <div className="fsg-amount">{item.amount}</div>
                      </td>
                      <td>
                        <span
                          className={`fsg-status-pill ${isRevision ? 'is-amber' : 'is-green'}`}
                        >
                          {isRevision ? 'Revisi ke Asmen (T9)' : 'Lolos Review DBG'}
                        </span>
                        <div className="fsg-sub-note">
                          {isRevision
                            ? 'Perlu pembaruan dokumen Asmen'
                            : item.documents?.[4]?.meta
                            ? `Rekening ${item.documents[4].meta} terverifikasi`
                            : 'Terverifikasi DBG (Tahap 10)'}
                        </div>
                      </td>
                      <td>
                        <span className={`fsg-status-pill ${badge.pillClass}`}>{badge.pill}</span>
                        <div className={`fsg-sub-note ${badge.subClass}`}>{badge.sub}</div>
                      </td>
                      <td>
                        <div className="fsg-action-group">
                          {isRevision ? (
                            <button
                              type="button"
                              className="fsg-btn-outline-sm"
                              onClick={() => openDetail(item)}
                            >
                              Buka Detail
                            </button>
                          ) : fsg === 'NONE' ? (
                            <>
                              <button
                                type="button"
                                className="fsg-btn-primary-sm"
                                onClick={() => {
                                  updateFsgStatus(item.id, 'HANDED_OFF', user.name);
                                  showToast(`${item.id} diajukan ke FSG (HANDED_OFF).`);
                                }}
                              >
                                Ajukan ke FSG
                              </button>
                              <button
                                type="button"
                                className="fsg-btn-outline-sm"
                                onClick={() => openDetail(item)}
                              >
                                Detail
                              </button>
                            </>
                          ) : fsg === 'HANDED_OFF' ? (
                            <>
                              <button
                                type="button"
                                className="fsg-btn-teal-outline-sm"
                                onClick={() => {
                                  updateFsgStatus(item.id, 'PROCESSING', user.name);
                                  showToast(`${item.id} diperbarui ke Proses Pencairan (PROCESSING).`);
                                }}
                              >
                                Proses Cair
                              </button>
                              <button
                                type="button"
                                className="fsg-btn-outline-sm"
                                onClick={() => openDetail(item)}
                              >
                                Detail
                              </button>
                            </>
                          ) : fsg === 'PROCESSING' ? (
                            <button
                              type="button"
                              className="fsg-btn-primary-sm"
                              onClick={() => {
                                updateFsgStatus(item.id, 'PAID', user.name);
                                showToast(`${item.id} ditandai Sudah Cair (PAID).`);
                              }}
                            >
                              Tandai Sudah Cair
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="fsg-btn-outline-sm"
                              onClick={() => openDetail(item)}
                            >
                              Lihat Riwayat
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
        )}

        <div className="fsg-table-footer">
          <p className="fsg-footer-note">
            Pembaruan status Ajukan ke FSG (HAND_OFF_FSG), Proses Pencairan (PROCESSING), dan Sudah
            Cair (MARK_DISBURSED) dilakukan manual di portal. Status keuangan tidak memiliki target
            SLA.
          </p>
          <Link to="/dashboard" className="fsg-btn-primary">
            Kembali ke Dashboard
          </Link>
        </div>
      </section>

      {/* Mobile & Tablet Card Stack */}
      <section className="fsg-cards-responsive fsg-only-mobile-tablet" aria-label="Daftar Kartu FSG">
        {rows.length === 0 ? (
          <EmptyStateCard onReset={resetFilters} />
        ) : (
          rows.map((item) => {
            const isRevision = item.id === 'HCD/2026/0419';
            const fsg = item.fsgStatus || 'NONE';
            const badge = renderFsgBadge(item);
            return (
              <article key={item.id} className="fsg-mobile-card">
                <div className="fsg-mc-top">
                  <div className="fsg-mc-id">
                    <span>{item.id}</span>
                    <span className="fsg-mc-sep">|</span>
                    <span className="fsg-mc-meta">
                      {item.unitCode} · {item.amount}
                    </span>
                  </div>
                  <span className={`fsg-status-pill ${badge.pillClass}`}>
                    {isRevision
                      ? 'Revisi ke Asmen (T9)'
                      : fsg === 'NONE'
                      ? 'Lolos Review DBG · Siap ke FSG'
                      : badge.pill}
                  </span>
                </div>

                <h3 className="fsg-mc-title">{item.applicant}</h3>
                <p className="fsg-mc-sub">
                  {fsg === 'PAID'
                    ? 'Update manual MARK_DISBURSED selesai · SLA berhenti · Riwayat permanen di Audit Log'
                    : fsg === 'PROCESSING'
                    ? 'Lolos Review DBG · Sedang diproses pencairan FSG (Non-SLA) · Siap ditandai Sudah Cair'
                    : fsg === 'HANDED_OFF'
                    ? `Lolos Review DBG · Rekening ${item.documents?.[4]?.meta || 'BSI **** 4410'} terverifikasi · SLA berhenti (HAND_OFF_FSG)`
                    : `Status FSG: Belum Diajukan (NONE) · Rekening ${item.documents?.[4]?.meta || 'BSI **** 8821'} terverifikasi · ${badge.sub}`}
                </p>

                {fsg !== 'PAID' && (
                  <div className="fsg-mc-actions">
                    {fsg === 'NONE' ? (
                      <button
                        type="button"
                        className="fsg-btn-primary-sm"
                        onClick={() => {
                          updateFsgStatus(item.id, 'HANDED_OFF', user.name);
                          showToast(`${item.id} diajukan ke FSG (HANDED_OFF).`);
                        }}
                      >
                        Ajukan ke FSG
                      </button>
                    ) : fsg === 'HANDED_OFF' ? (
                      <button
                        type="button"
                        className="fsg-btn-teal-outline-sm"
                        onClick={() => {
                          updateFsgStatus(item.id, 'PROCESSING', user.name);
                          showToast(`${item.id} diperbarui ke Proses Pencairan (PROCESSING).`);
                        }}
                      >
                        Proses Cair (PROCESSING)
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="fsg-btn-primary-sm"
                        onClick={() => {
                          updateFsgStatus(item.id, 'PAID', user.name);
                          showToast(`${item.id} ditandai Sudah Cair (PAID).`);
                        }}
                      >
                        Tandai Sudah Cair (PAID)
                      </button>
                    )}

                    <button
                      type="button"
                      className="fsg-btn-outline-sm"
                      onClick={() => openDetail(item)}
                    >
                      {fsg === 'NONE' ? 'Buka Detail' : 'Detail'}
                    </button>
                  </div>
                )}
              </article>
            );
          })
        )}

        <Link to="/dashboard" className="fsg-mc-back-btn">
          Kembali ke Dashboard
        </Link>
      </section>

      <footer className="dash-footer only-desktop-flex">
        <div>Portal Penyaluran HCD &nbsp;|&nbsp; BSI Maslahat</div>
      </footer>

      {importModalOpen ? (
        <div className="modal-backdrop" onClick={() => setImportModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Import Keuangan Baiqcore (/finance/imports)</h2>
              <button
                type="button"
                className="popover-close"
                onClick={() => setImportModalOpen(false)}
              >
                ×
              </button>
            </div>
            <p className="modal-desc">
              Pratinjau baris pencairan CSV Baiqcore sebelum diterapkan secara permanen ke surat HCD.
            </p>
            {importPreview ? (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  fontSize: 12.5
                }}
              >
                <div>
                  Status: <strong>{importPreview.status}</strong>
                </div>
                <div>
                  Total: {importPreview.totalRows} · Cocok: {importPreview.matchedRows} · Terbarui:{' '}
                  {importPreview.updatedRows}
                </div>
              </div>
            ) : null}
            <div className="modal-actions">
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={handlePreviewBaiqcore}
              >
                Pratinjau File Contoh
              </button>
              <button
                type="button"
                className="modal-btn-primary"
                disabled={!importPreview}
                onClick={handleCommitBaiqcore}
              >
                Commit Import FSG
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {toastMsg ? (
        <div className="dash-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </main>
  );
}
