import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { ChevronDown, Upload, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { toSubmissionSlug } from '../data/mockHcdData';
import { LoadingStateCard } from '../components/UiStateCards';
import '../styles/review-fsg.css';

export default function ReviewFsgPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const outletCtx = useOutletContext() || {};
  const globalSearch = (outletCtx.globalSearch || '').trim().toLowerCase();

  const { submissions, handoffBatchToFsg } = useHcd();

  const [verifiedReadyIds, setVerifiedReadyIds] = useState(['HCD/2026/0397', 'HCD/2026/0402']);
  const [unitSelections, setUnitSelections] = useState({ 'HCD/2026/0419': 'CRG' });
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isExportingFsg, setIsExportingFsg] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState(null);

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  const fsgCandidates = useMemo(() => {
    const idsOrder = ['HCD/2026/0397', 'HCD/2026/0402', 'HCD/2026/0419', 'HCD/2026/0390'];
    const base = submissions.filter(
      (item) => idsOrder.includes(item.id) || (item.stage >= 9 && !item.rejected)
    );
    const ordered = [...base].sort((a, b) => {
      const ia = idsOrder.indexOf(a.id);
      const ib = idsOrder.indexOf(b.id);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

    if (!globalSearch) return ordered;
    return ordered.filter((item) =>
      `${item.id} ${item.applicant} ${item.program}`.toLowerCase().includes(globalSearch)
    );
  }, [submissions, globalSearch]);

  const readyItems = fsgCandidates.filter(
    (item) => verifiedReadyIds.includes(item.id) && !item.completed
  );
  const checkDbgCount = fsgCandidates.filter(
    (item) => item.id === 'HCD/2026/0390' && !verifiedReadyIds.includes(item.id)
  ).length;
  const revisionCount = fsgCandidates.filter((item) => item.id === 'HCD/2026/0419').length;

  const displayedRows = useMemo(() => {
    if (statusFilter === 'READY') {
      return fsgCandidates.filter((item) => verifiedReadyIds.includes(item.id));
    }
    if (statusFilter === 'CHECK') {
      return fsgCandidates.filter((item) => item.id === 'HCD/2026/0390');
    }
    if (statusFilter === 'REV') {
      return fsgCandidates.filter((item) => item.id === 'HCD/2026/0419');
    }
    return fsgCandidates;
  }, [fsgCandidates, statusFilter, verifiedReadyIds]);

  function openDetail(item) {
    navigate(`/pengajuan/${toSubmissionSlug(item.id)}`);
  }

  function downloadCsvExport(itemsToExport) {
    const headers = ['No Pengajuan', 'Pemohon', 'Unit', 'Nominal', 'Rekening', 'Status'];
    const rows = itemsToExport.map((item) => [
      item.id,
      `"${item.applicant}"`,
      item.unitCode,
      `"${item.amount}"`,
      `"${item.documents?.[4]?.meta || 'BSI **** 8821'}"`,
      item.completed ? 'Diserahkan ke FSG' : 'Siap Handoff FSG'
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'handoff-fsg-bsim-2026.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handleMarkAndExport() {
    const ids = readyItems.map((i) => i.id);
    setIsExportingFsg(true);
    setTimeout(() => {
      setIsExportingFsg(false);
      if (ids.length === 0) {
        downloadCsvExport(fsgCandidates.filter((i) => verifiedReadyIds.includes(i.id)));
        showToast('File handoff FSG (.csv/.xlsx) berhasil diunduh.');
        return;
      }
      handoffBatchToFsg(ids, user.name);
      downloadCsvExport(readyItems);
      showToast(`${ids.length} berkas ditandai Diserahkan ke FSG & file export diunduh.`);
    }, 900);
  }

  function handleVerifyChecklist() {
    if (!verifiedReadyIds.includes('HCD/2026/0397')) {
      setVerifiedReadyIds((prev) => [...prev, 'HCD/2026/0397']);
    }
    showToast('HCD/2026/0397 lolos review DBG dan siap diserahkan ke FSG.');
  }

  return (
    <main className="fsg-page">
      {/* Header */}
      <header className="fsg-header">
        <h1 className="fsg-title only-desktop-block">
          Review Berkas Pencairan (DBG Tahap 10) &amp; Export Handoff FSG
        </h1>
        <h1 className="fsg-title only-tablet-block">
          Review Berkas Pencairan (DBG) &amp; Export FSG
        </h1>
        <p className="fsg-subtitle only-desktop-block">
          Pemeriksaan akhir berkas pencairan oleh Tim DBG sebelum diserahkan satu arah ke sistem FSG
          / Baiqcore (proses pencairan dana berada di sistem berbeda).
        </p>
        <p className="fsg-subtitle only-mobile-block">
          Periksa daftar berkas pencairan Tahap 10 (Tim DBG) lalu export satu arah ke sistem FSG /
          Baiqcore tanpa lacak pencairan.
        </p>
      </header>

      {/* 3-Step Handoff Process Strip */}
      <section className="fsg-steps-bar" aria-label="Alur 3 Tahap Review dan Export FSG">
        <span className="fsg-upload-icon" aria-hidden="true">
          <Upload size={16} />
        </span>

        {/* Desktop Text Steps */}
        <div className="fsg-steps-desktop only-desktop-grid">
          <span className="fsg-step-text is-teal">
            1. Verifikasi Checklist Berkas (Tahap 10 DBG)
          </span>
          <span className="fsg-step-text">2. Tandai Lolos Review Akhir di Portal HCD</span>
          <span className="fsg-step-text is-teal">
            3. Export File Handoff (.xlsx/.csv) ke FSG / Baiqcore
          </span>
        </div>

        {/* Tablet Pill Steps */}
        <div className="fsg-steps-pills only-tablet-grid">
          <span className="fsg-step-pill">1. Checklist Berkas DBG (T10)</span>
          <span className="fsg-step-pill">2. Tandai Lolos Review</span>
          <span className="fsg-step-pill is-active">3. Export Handoff FSG / Baiqcore</span>
        </div>

        {/* Mobile Pill Steps */}
        <div className="fsg-steps-pills only-mobile-grid">
          <span className="fsg-step-pill">1. Cek T10</span>
          <span className="fsg-step-pill">2. Lolos DBG</span>
          <span className="fsg-step-pill is-active">3. Ke FSG</span>
        </div>
      </section>

      {/* Top Checklist & Summary Cards */}
      {isExportingFsg ? <LoadingStateCard progress={65} /> : null}
      <section className="fsg-top-grid">
        {/* Left Checklist Card */}
        <article className="fsg-checklist-card">
          <span className="fsg-mobile-badge only-mobile-inline-block">
            CHECKLIST BERKAS DBG (T10)
          </span>

          <h2 className="fsg-card-title only-desktop-block">
            1. Verifikasi Checklist Berkas Pencairan (Tim DBG - Tahap 10)
          </h2>

          <div className="fsg-check-status-box">
            <span className="fsg-check-main">
              <span className="only-desktop-inline">
                HCD/2026/0397: 5/5 Berkas &amp; Rek. BSI **** 8821
              </span>
              <span className="only-tablet-inline">
                HCD/2026/0397: 5/5 berkas (BSI **** 8821) valid
              </span>
              <span className="only-mobile-inline">
                HCD/2026/0397: 5/5 Berkas Valid &amp; Direksi OK
              </span>
            </span>
            <span className="fsg-check-pill only-desktop-inline">Checklist: 5/5 Valid</span>
          </div>

          <p className="fsg-mobile-check-sub only-mobile-block">
            Rekening BSI **** 8821 terverifikasi &nbsp;|&nbsp; Siap Handoff FSG
          </p>

          <div className="fsg-check-actions">
            <button
              type="button"
              className="fsg-btn-primary only-desktop-inline-flex"
              onClick={handleVerifyChecklist}
            >
              Tandai Lolos Review DBG (Siap ke FSG)
            </button>

            <button
              type="button"
              className="fsg-btn-outline only-desktop-inline-flex"
              onClick={() => {
                downloadCsvExport(readyItems.length ? readyItems : fsgCandidates.slice(0, 2));
                showToast('Export daftar siap FSG (.xlsx/.csv) diunduh.');
              }}
            >
              Export Daftar Siap FSG (.xlsx)
            </button>

            <button
              type="button"
              className="fsg-btn-outline fsg-btn-full only-tablet-inline-flex"
              onClick={() => {
                downloadCsvExport(readyItems.length ? readyItems : fsgCandidates.slice(0, 2));
                showToast('Template Baiqcore (.csv/.xlsx) berhasil diunduh.');
              }}
            >
              Download Template Baiqcore
            </button>

            <button
              type="button"
              className="fsg-btn-outline fsg-btn-full only-mobile-inline-flex"
              onClick={() => setPreviewOpen(true)}
            >
              Preview Daftar Handoff FSG (.xlsx)
            </button>
          </div>
        </article>

        {/* Right Summary Card (Desktop & Tablet) */}
        <article className="fsg-summary-card only-tablet-desktop-block">
          <h2 className="fsg-card-title">
            <span className="only-desktop-inline">
              2. Ringkasan Tahap 10 &amp; Export Handoff FSG
            </span>
            <span className="only-tablet-inline">2. Ringkasan Tahap 10 &amp; Handoff FSG</span>
          </h2>

          <div className="fsg-summary-boxes only-desktop-grid">
            <div className="fsg-stat-box is-green">
              <div className="fsg-stat-val">{readyItems.length || 2} berkas</div>
              <div className="fsg-stat-label">Lolos review (siap FSG)</div>
            </div>
            <div className="fsg-stat-box is-amber">
              <div className="fsg-stat-val">{checkDbgCount} berkas</div>
              <div className="fsg-stat-label">Cek ulang rekening DBG</div>
            </div>
            <div className="fsg-stat-box is-red">
              <div className="fsg-stat-val">{revisionCount} berkas</div>
              <div className="fsg-stat-label">Revisi pemohon (T9)</div>
            </div>
          </div>

          <p className="fsg-tablet-summary-line only-tablet-block">
            {readyItems.length || 2} lolos review (siap FSG) &nbsp;|&nbsp; {checkDbgCount} cek
            rekening &nbsp;|&nbsp; {revisionCount} revisi T9
          </p>
        </article>
      </section>

      {/* Mobile Summary Filter Pills */}
      <div className="fsg-mobile-pills only-mobile-flex">
        <button
          type="button"
          className={`fsg-mob-pill is-green ${statusFilter === 'READY' ? 'is-selected' : ''}`}
          onClick={() => setStatusFilter((f) => (f === 'READY' ? 'ALL' : 'READY'))}
        >
          {readyItems.length || 2} Siap FSG
        </button>
        <button
          type="button"
          className={`fsg-mob-pill is-amber ${statusFilter === 'CHECK' ? 'is-selected' : ''}`}
          onClick={() => setStatusFilter((f) => (f === 'CHECK' ? 'ALL' : 'CHECK'))}
        >
          {checkDbgCount} Cek DBG
        </button>
        <button
          type="button"
          className={`fsg-mob-pill is-gray ${statusFilter === 'REV' ? 'is-selected' : ''}`}
          onClick={() => setStatusFilter((f) => (f === 'REV' ? 'ALL' : 'REV'))}
        >
          {revisionCount} Revisi T9
        </button>
      </div>

      {/* Desktop Review Table */}
      <section className="fsg-table-card only-desktop-block" aria-label="Daftar Berkas Review FSG">
        <table className="fsg-table">
          <thead>
            <tr>
              <th>NO. PENGAJUAN HCD</th>
              <th>PEMOHON &amp; STATUS REVIEW BERKAS TAHAP 10</th>
              <th>HASIL REVIEW DBG &amp; HANDOFF FSG</th>
            </tr>
          </thead>
          <tbody>
            {displayedRows.map((item) => {
              const isReady = verifiedReadyIds.includes(item.id);
              const isRevision = item.id === 'HCD/2026/0419';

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
                  </td>
                  <td>
                    <span className="fsg-row-desc">
                      {item.applicant}:{' '}
                      {isReady
                        ? item.completed
                          ? 'Sudah diserahkan satu arah ke sistem FSG / Baiqcore.'
                          : '5/5 berkas pencairan valid & lengkap (Direksi OK). Siap diserahkan ke FSG via Baiqcore.'
                        : isRevision
                        ? 'Berkas Pakta Integritas bermeterai belum jelas terbaca saat review DBG.'
                        : 'Menunggu verifikasi akhir nomor rekening oleh Tim DBG (Tahap 10).'}
                    </span>
                  </td>
                  <td>
                    {item.completed ? (
                      <span className="fsg-status-pill is-green">Diserahkan ke FSG</span>
                    ) : isReady ? (
                      <span className="fsg-status-pill is-green">
                        Lolos Tahap 10, Siap Handoff FSG
                      </span>
                    ) : isRevision ? (
                      <button
                        type="button"
                        className="fsg-rev-action-btn"
                        onClick={() =>
                          showToast(`Email revisi Tahap 9 dikirim ke pemohon ${item.id}.`)
                        }
                      >
                        <span>Kirim Email Revisi Tahap 9</span>
                        <ChevronDown size={13} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="fsg-status-pill is-red is-clickable"
                        onClick={() => {
                          setVerifiedReadyIds((prev) => [...prev, item.id]);
                          showToast(`${item.id} lolos verifikasi rekening & siap ke FSG.`);
                        }}
                      >
                        Perlu Verifikasi Tim DBG
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="fsg-table-footer">
          <p className="fsg-footer-note">
            Catatan: Setelah diserahkan ke FSG, pelacakan di Portal HCD selesai. Proses pencairan
            dikelola langsung di sistem FSG.
          </p>
          <button type="button" className="fsg-btn-primary" onClick={handleMarkAndExport}>
            Tandai Diserahkan ke FSG &amp; Export Excel
          </button>
        </div>
      </section>

      {/* Tablet Compact Review List */}
      <section className="fsg-tablet-list only-tablet-block">
        <div className="fsg-tablet-row">
          <button
            type="button"
            className="fsg-tablet-row-text"
            onClick={() => openDetail(fsgCandidates[0])}
          >
            HCD/2026/0397 (Lembaga Pemohon C): 5/5 berkas lengkap &amp; Direksi OK, siap ke FSG
          </button>
          <span className="fsg-status-pill is-green">
            {fsgCandidates[0]?.completed ? 'Diserahkan ke FSG' : 'Siap Handoff FSG'}
          </span>
        </div>

        <div className="fsg-tablet-row is-amber">
          <button
            type="button"
            className="fsg-tablet-row-text"
            onClick={() => {
              const target = fsgCandidates.find((i) => i.id === 'HCD/2026/0419');
              if (target) openDetail(target);
            }}
          >
            HCD/2026/0419 (Masjid Al-Ikhlas): Kurang Pakta Integritas (Email revisi T9)
          </button>
          <div className="fsg-unit-select-wrap">
            <select
              value={unitSelections['HCD/2026/0419'] || 'CRG'}
              onChange={(e) =>
                setUnitSelections((prev) => ({ ...prev, 'HCD/2026/0419': e.target.value }))
              }
              aria-label="Pilih Unit HCD"
            >
              <option value="CRG">Pilih Unit: CRG</option>
              <option value="CAG">Pilih Unit: CAG</option>
            </select>
            <ChevronDown size={13} className="fsg-select-chevron" />
          </div>
        </div>

        <button
          type="button"
          className="fsg-btn-primary fsg-btn-full"
          onClick={handleMarkAndExport}
        >
          Tandai Diserahkan ke FSG &amp; Export Excel ({readyItems.length || 2} Berkas Siap)
        </button>
      </section>

      {/* Mobile Cards */}
      <section className="fsg-mobile-list only-mobile-flex">
        {displayedRows.slice(0, 2).map((item, idx) => {
          const isAlertCard = idx === 1 || !verifiedReadyIds.includes(item.id);
          return (
            <article
              key={item.id}
              className={`fsg-mob-card ${isAlertCard ? 'is-amber' : ''}`}
            >
              <div className="fsg-mob-card-top">
                <button
                  type="button"
                  className={`fsg-mob-id ${isAlertCard ? 'is-amber' : ''}`}
                  onClick={() => openDetail(item)}
                >
                  {item.id}
                </button>
                <span className={`fsg-status-pill ${isAlertCard ? 'is-amber' : 'is-green'}`}>
                  {isAlertCard
                    ? 'Pilih Unit HCD'
                    : item.completed
                    ? 'Diserahkan FSG'
                    : 'Siap FSG (T10)'}
                </span>
              </div>

              <h3 className="fsg-mob-title" onClick={() => openDetail(item)}>
                {item.applicant} |{' '}
                {isAlertCard ? `${item.unitCode} (Contoh)` : `${item.amount} [Contoh]`}
              </h3>

              {isAlertCard ? (
                <div className="fsg-mob-status-box">
                  Status: Cek Ulang Rekening oleh Tim DBG
                </div>
              ) : (
                <p className="fsg-mob-desc">
                  5/5 berkas pencairan lengkap &amp; Direksi OK. Siap diserahkan ke sistem FSG via
                  export Excel.
                </p>
              )}
            </article>
          );
        })}

        <button
          type="button"
          className="fsg-btn-primary fsg-btn-full"
          onClick={handleMarkAndExport}
        >
          Tandai Diserahkan ke FSG &amp; Export ({readyItems.length || 2} Berkas)
        </button>
      </section>

      {/* Desktop Footer */}
      <footer className="dash-footer only-desktop-flex">
        <div>
          Portal Penyaluran Data HCD &nbsp;|&nbsp; BSI Maslahat &nbsp;|&nbsp; Contoh data tampilan
        </div>
        <Link to="/portal-publik" className="dash-footer-link">
          Buka Lacak Status Pemohon (Publik)
        </Link>
      </footer>

      {/* Preview Modal */}
      {previewOpen ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="preview-fsg-title">
          <div className="modal-card">
            <div className="modal-head">
              <h2 id="preview-fsg-title">Preview Daftar Handoff FSG</h2>
              <button
                type="button"
                className="popover-close"
                onClick={() => setPreviewOpen(false)}
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>
            <p className="modal-desc">
              Daftar pengajuan Tahap 10 yang siap diserahkan satu arah ke sistem FSG / Baiqcore.
            </p>
            <div className="fsg-preview-list">
              {fsgCandidates
                .filter((i) => verifiedReadyIds.includes(i.id))
                .map((i) => (
                  <div key={i.id} className="fsg-preview-row">
                    <strong>{i.id}</strong>
                    <span>{i.applicant}</span>
                    <span>{i.amount}</span>
                  </div>
                ))}
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={() => setPreviewOpen(false)}
              >
                Tutup
              </button>
              <button
                type="button"
                className="modal-btn-primary"
                onClick={() => {
                  setPreviewOpen(false);
                  handleMarkAndExport();
                }}
              >
                Download CSV / Excel
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Toast */}
      {toastMsg ? (
        <div className="dash-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </main>
  );
}
