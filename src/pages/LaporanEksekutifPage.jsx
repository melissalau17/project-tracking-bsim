import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Download, ChevronDown } from 'lucide-react';
import '../styles/laporan.css';

const UNIT_ROWS = [
  {
    unit: 'CAG',
    program: 'Pemberdayaan Ekonomi, Modal UMKM & Beasiswa Pendidikan',
    berkas: 32,
    sla: '94% Sesuai SLA',
    average: '6,5 Hari',
    handoff: 'Export FSG Lengkap'
  },
  {
    unit: 'CRG',
    program: 'Bantuan Kesehatan, Medis & Sanitasi Air Bersih',
    berkas: 18,
    sla: '91% Sesuai SLA',
    average: '7,4 Hari',
    handoff: 'Export FSG Lengkap'
  },
  {
    unit: 'CRG',
    program: 'Tanggap Bencana, Paket Pangan & Bantuan Darurat',
    berkas: 8,
    sla: '90% Sesuai SLA',
    average: '6,4 Hari',
    handoff: 'Export FSG Lengkap',
    isParent: true
  }
];

export default function LaporanEksekutifPage() {
  const [period, setPeriod] = useState('Okt - Des 2026');

  function exportCsv() {
    const headers = ['Unit', 'Program Penyaluran HCD', 'Berkas ke FSG', 'Kepatuhan SLA HCD', 'Rata-rata hari', 'Handoff FSG'];
    const rows = UNIT_ROWS.map((row) => [
      row.unit,
      row.program,
      `${row.berkas} berkas`,
      row.sla,
      row.average,
      row.handoff
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `laporan-eksekutif-hcd-${period.replace(/\s+/g, '-').toLowerCase()}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function exportPdf() {
    window.print();
  }

  return (
    <main className="laporan-page">
      <div className="laporan-back-row">
        <Link to="/dashboard" className="laporan-back-link">
          <ArrowLeft size={15} />
          <span>Kembali ke Dashboard</span>
        </Link>

        <div className="laporan-export-actions laporan-export-desktop">
          <label className="laporan-period">
            <span>Periode:</span>
            <select value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Periode laporan">
              <option>Okt - Des 2026</option>
              <option>Jul - Sep 2026</option>
              <option>Apr - Jun 2026</option>
            </select>
            <ChevronDown size={14} />
          </label>
          <button type="button" className="laporan-btn laporan-btn-outline" onClick={exportPdf}>
            <Download size={15} /> Export PDF Resmi
          </button>
          <button type="button" className="laporan-btn laporan-btn-primary" onClick={exportCsv}>
            <Download size={15} /> Export Excel (.xlsx)
          </button>
        </div>
      </div>

      <div className="laporan-title-row">
        <h1>Laporan Penyaluran Pimpinan &amp; Export</h1>
        <p>
          Rekapitulasi kinerja selesai Review Tahap 10 menuju FSG per unit penyaluran (CAG &amp; CRG),
          kepatuhan SLA Tim DBG, &amp; export PDF/Excel resmi.
        </p>
      </div>

      <div className="laporan-mobile-title">
        <h1>Laporan Penyaluran Pimpinan</h1>
      </div>

      <section className="laporan-kpi-grid">
        <article className="laporan-kpi-card">
          <span>Selesai Review &amp; Diserahkan ke FSG</span>
          <strong>58 Berkas</strong>
          <small>Lolos Tahap 10 (diterahkan ke sistem FSG)</small>
        </article>
        <article className="laporan-kpi-card">
          <span>Rata-rata Durasi HCD (T1-T10)</span>
          <strong>7,4 Hari Kerja</strong>
          <small>Lebih cepat dari standar batas 12 hari kerja</small>
        </article>
        <article className="laporan-kpi-card laporan-kpi-desktop">
          <span>Tingkat Kelulusan Pengajuan</span>
          <strong>87,9% Lolos</strong>
          <small>58 ke FSG, 8 ditolak siap terperinci</small>
        </article>
        <article className="laporan-kpi-card laporan-kpi-desktop">
          <span>Unit dengan Berkas Terbanyak</span>
          <strong>CAG (32 Berkas)</strong>
          <small>55% dari total berkas ke FSG</small>
        </article>
      </section>

      <section className="laporan-kpi-grid laporan-kpi-grid-mobile">
        <article className="laporan-kpi-card laporan-kpi-mobile-primary">
          <span>BERKAS DISERAHKAN KE FSG (OKT - DES 2026)</span>
          <strong>58 Berkas Lolos Tahap 10</strong>
          <small>Rata-rata 7,4 hari kerja | 87,9% Lolos | Siap Handoff FSG</small>
        </article>
      </section>

      <section className="laporan-panel laporan-distribution">
        <h2>Sebaran Unit Penyaluran (CAG &amp; CRG) serta Kepatuhan DBG</h2>
        <div className="laporan-unit-row">
          <div className="laporan-unit-head">
            <strong>Unit CAG (Usaha &amp; Didik)</strong>
            <span>32 berkas (55%)</span>
          </div>
          <div className="laporan-progress"><i style={{ width: '55%' }} /></div>
        </div>
        <div className="laporan-unit-row">
          <div className="laporan-unit-head">
            <strong>Unit CRG (Sehat &amp; Bencana)</strong>
            <span>26 berkas (45%)</span>
          </div>
          <div className="laporan-progress"><i className="is-crg" style={{ width: '45%' }} /></div>
        </div>
        <div className="laporan-unit-row">
          <div className="laporan-unit-head is-alert">
            <strong>Kontrol Batas Unit Tim DBG (Tahap 2, 7, 10)</strong>
            <span>93% Sesuai SLA</span>
          </div>
          <div className="laporan-progress is-alert"><i style={{ width: '93%' }} /></div>
        </div>
      </section>

      <section className="laporan-panel laporan-speed-panel">
        <h2>Titik Antrian &amp; Kecepatan Tahap HCD (1 s.d. 10 ke FSG)</h2>
        <p>
          Tahap 1-4 (Disposisi): 0,9 hr <b>|</b> Tahap 7-8 (Risiko/Direksi): 1,8 hr
          <b>|</b> Tahap 9-10 (Berkas DBG): 1,6 hr
        </p>
        <div className="laporan-alert-line">
          <span>Tahap 5 s.d. 6 (Asesmen Lapangan &amp; Review Asmen)</span>
          <strong>Titik Terlama</strong>
        </div>
      </section>

      <section className="laporan-mobile-queue">
        <h2>Antrean Terlama: Tahap 5-6 (3,1 Hari Kerja)</h2>
        <p>Tahap asesmen lapangan &amp; review Asmen menjadi titik antrean utama periode ini.</p>
      </section>

      <div className="laporan-mobile-export-actions">
        <button type="button" className="laporan-btn laporan-btn-outline" onClick={exportPdf}>
          <Download size={16} /> Export PDF
        </button>
        <button type="button" className="laporan-btn laporan-btn-primary" onClick={exportCsv}>
          <Download size={16} /> Export Excel
        </button>
      </div>

      <section className="laporan-table-wrap">
        <table className="laporan-table">
          <thead>
            <tr>
              <th>Unit</th>
              <th>Program Penyaluran HCD</th>
              <th>Berkas ke FSG</th>
              <th>Kepatuhan SLA HCD</th>
              <th>Rata-rata hari</th>
              <th>Handoff FSG</th>
            </tr>
          </thead>
          <tbody>
            {UNIT_ROWS.map((row) => (
              <tr key={`${row.unit}-${row.program}`}>
                <td className={row.isParent ? 'is-parent' : ''}>{row.unit}{row.isParent ? <small>(Induk)</small> : null}</td>
                <td>{row.program}</td>
                <td>{row.berkas} berkas</td>
                <td>{row.sla}</td>
                <td>{row.average}</td>
                <td>{row.handoff}</td>
              </tr>
            ))}
            <tr className="laporan-total-row">
              <td>Total</td>
              <td>Total Akumulasi Berkas HCD Selesai Tahap 10 (Triwulan IV 2026) - Handoff ke FSG</td>
              <td>58 berkas</td>
              <td>91,4% Sesuai SLA</td>
              <td>7,4 Hari</td>
              <td>Siap Export Resmi</td>
            </tr>
          </tbody>
        </table>
      </section>

      <footer className="laporan-footer">
        <div>Portal Penyaluran Dana HCD &nbsp; | &nbsp; BSI Maslahat &nbsp; | &nbsp; Contoh data tampilan</div>
        <strong>Buka Lacak Status Pemohon (Publik)</strong>
      </footer>
    </main>
  );
}
