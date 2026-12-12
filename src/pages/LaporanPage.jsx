import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Download } from 'lucide-react';
import { useHcd } from '../context/HcdContext';
import { getAccessToken, reportsApi } from '../services/api';
import '../styles/ops-pages.css';

const PERIOD_DATA = {
  'Okt - Des 2026': {
    totalFsg: '58 Berkas',
    totalFsgSub: '42 Sudah Cair (PAID) · 16 Proses FSG',
    avgDays: '7,4 Hari Kerja',
    passRate: '87,9% Lolos',
    passRateSub: '58 ke FSG, 8 ditolak (syarat tidak terpenuhi)',
    topUnit: 'CAG (32 Berkas)',
    topUnitSub: '55% dari total berkas lolos ke FSG',
    bars: [
      {
        label: 'Unit CAG (Usaha & Didik) - Lolos Tahap 10',
        right: '32 berkas (55%)',
        pct: 68,
        color: '#0f766e',
        rightColor: '#0f766e',
      },
      {
        label: 'Unit CRG (Kesehatan & Bencana) - Lolos Tahap 10',
        right: '26 berkas (45%)',
        pct: 55,
        color: '#10b981',
        rightColor: '#10b981',
      },
      {
        label: 'Verifikasi Lintas Unit Tim DBG (T2, T7, T10)',
        right: '93% Sesuai SLA',
        pct: 72,
        color: '#d97706',
        rightColor: '#d97706',
      },
    ],
    stages: [
      {
        title: 'T1 s.d. T4 (Input, DBG, Unit & PIC)',
        stat: '0,9 Hari (Sesuai sla_configs)',
        tone: '#0f766e',
        highlight: false,
      },
      {
        title: 'T5 s.d. T6 (Asesmen & Review Asmen)',
        stat: '3,1 Hari (Antrean Terlama)',
        tone: '#0f766e',
        highlight: false,
      },
      {
        title: 'T7 s.d. T8 (Risiko DBG & Direksi)',
        stat: '1,8 Hari (Terkendali)',
        tone: '#d97706',
        highlight: true,
      },
      {
        title: 'T9 s.d. T10 (Berkas & Review DBG)',
        stat: '1,6 Hari (Terkendali)',
        tone: '#334155',
        highlight: false,
      },
    ],
    rows: [
      {
        unit: 'CAG',
        program: 'Pemberdayaan Ekonomi, Modal UMKM & Beasiswa Pendidikan',
        fsgCount: '32 berkas',
        slaCompliance: '94% Sesuai SLA',
        avgHari: '6,5 Hari',
        handoff: 'Terupdate di FSG',
      },
      {
        unit: 'CRG',
        program: 'Bantuan Kesehatan, Medis & Sanitasi Air Bersih',
        fsgCount: '18 berkas',
        slaCompliance: '91% Sesuai SLA',
        avgHari: '7,4 Hari',
        handoff: 'Terupdate di FSG',
      },
      {
        unit: 'CRG (Darurat)',
        program: 'Tanggap Bencana, Paket Pangan & Bantuan Darurat',
        fsgCount: '8 berkas',
        slaCompliance: '98% Sesuai SLA',
        avgHari: '6,4 Hari',
        handoff: 'Terupdate di FSG',
      },
    ],
    totalSummary: {
      label: 'Total Akumulasi Berkas HCD Selesai Tahap 10 (Triwulan IV 2026) - 42 Cair, 16 Proses',
      fsgCount: '58 berkas',
      slaCompliance: '91,4% Sesuai SLA',
      avgHari: '7,4 Hari',
      handoff: 'Siap Export Resmi',
    },
  },
  'Jul - Sep 2026': {
    totalFsg: '51 Berkas',
    totalFsgSub: '49 Sudah Cair (PAID) · 2 Proses FSG',
    avgDays: '7,8 Hari Kerja',
    passRate: '86,4% Lolos',
    passRateSub: '51 ke FSG, 8 ditolak (syarat tidak terpenuhi)',
    topUnit: 'CAG (29 Berkas)',
    topUnitSub: '57% dari total berkas lolos ke FSG',
    bars: [
      {
        label: 'Unit CAG (Usaha & Didik) - Lolos Tahap 10',
        right: '29 berkas (57%)',
        pct: 64,
        color: '#0f766e',
        rightColor: '#0f766e',
      },
      {
        label: 'Unit CRG (Kesehatan & Bencana) - Lolos Tahap 10',
        right: '22 berkas (43%)',
        pct: 48,
        color: '#10b981',
        rightColor: '#10b981',
      },
      {
        label: 'Verifikasi Lintas Unit Tim DBG (T2, T7, T10)',
        right: '91% Sesuai SLA',
        pct: 70,
        color: '#d97706',
        rightColor: '#d97706',
      },
    ],
    stages: [
      {
        title: 'T1 s.d. T4 (Input, DBG, Unit & PIC)',
        stat: '1,0 Hari (Sesuai sla_configs)',
        tone: '#0f766e',
        highlight: false,
      },
      {
        title: 'T5 s.d. T6 (Asesmen & Review Asmen)',
        stat: '3,3 Hari (Antrean Terlama)',
        tone: '#0f766e',
        highlight: false,
      },
      {
        title: 'T7 s.d. T8 (Risiko DBG & Direksi)',
        stat: '1,9 Hari (Terkendali)',
        tone: '#d97706',
        highlight: true,
      },
      {
        title: 'T9 s.d. T10 (Berkas & Review DBG)',
        stat: '1,6 Hari (Terkendali)',
        tone: '#334155',
        highlight: false,
      },
    ],
    rows: [
      {
        unit: 'CAG',
        program: 'Pemberdayaan Ekonomi, Modal UMKM & Beasiswa Pendidikan',
        fsgCount: '29 berkas',
        slaCompliance: '92% Sesuai SLA',
        avgHari: '6,8 Hari',
        handoff: 'Terupdate di FSG',
      },
      {
        unit: 'CRG',
        program: 'Bantuan Kesehatan, Medis & Sanitasi Air Bersih',
        fsgCount: '15 berkas',
        slaCompliance: '90% Sesuai SLA',
        avgHari: '7,6 Hari',
        handoff: 'Terupdate di FSG',
      },
      {
        unit: 'CRG (Darurat)',
        program: 'Tanggap Bencana, Paket Pangan & Bantuan Darurat',
        fsgCount: '7 berkas',
        slaCompliance: '96% Sesuai SLA',
        avgHari: '6,5 Hari',
        handoff: 'Terupdate di FSG',
      },
    ],
    totalSummary: {
      label: 'Total Akumulasi Berkas HCD Selesai Tahap 10 (Triwulan III 2026) - 49 Cair, 2 Proses',
      fsgCount: '51 berkas',
      slaCompliance: '91,0% Sesuai SLA',
      avgHari: '7,8 Hari',
      handoff: 'Siap Export Resmi',
    },
  },
};

export default function LaporanPage() {
  const navigate = useNavigate();
  const { units } = useHcd();
  const [period, setPeriod] = useState('Okt - Des 2026');
  const [toastMsg, setToastMsg] = useState('');

  const data = PERIOD_DATA[period] || PERIOD_DATA['Okt - Des 2026'];

  const triggerBlobDownload = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = async () => {
    if (getAccessToken() && units[0]?.id) {
      try {
        const { blob, filename } = await reportsApi.exportApplications({
          format: 'xls',
          unitId: units[0].id,
          stage: 'STAGE_10_DOC_REVIEW',
          slaStatus: 'ON_TRACK',
          from: period.includes('Jul') ? '2026-07-01' : '2026-10-01',
        });
        triggerBlobDownload(blob, filename);
        setToastMsg(`File ${filename} Periode ${period} berhasil diunduh dari server.`);
        setTimeout(() => setToastMsg(''), 2800);
        return;
      } catch {
        // Fallback to local CSV download
      }
    }
    const headers = [
      'Unit',
      'Program Penyaluran HCD',
      'Berkas ke FSG',
      'Kepatuhan SLA HCD',
      'Rata-rata Hari',
      'Handoff FSG',
    ];
    const csvRows = [
      headers.join(','),
      ...data.rows.map((r) =>
        [r.unit, r.program, r.fsgCount, r.slaCompliance, r.avgHari, r.handoff]
          .map((c) => `"${c}"`)
          .join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    triggerBlobDownload(blob, `laporan-penyaluran-hcd-${period.replace(/\s+/g, '-')}.csv`);
    setToastMsg(`File Excel/CSV Laporan Periode ${period} berhasil diunduh.`);
    setTimeout(() => setToastMsg(''), 2800);
  };

  const handleExportPdf = async () => {
    if (getAccessToken() && units[0]?.id) {
      try {
        const { blob, filename } = await reportsApi.exportApplications({
          format: 'pdf',
          unitId: units[0].id,
          stage: 'STAGE_10_DOC_REVIEW',
          slaStatus: 'ON_TRACK',
          from: period.includes('Jul') ? '2026-07-01' : '2026-10-01',
        });
        triggerBlobDownload(blob, filename);
        setToastMsg(`File ${filename} Periode ${period} berhasil diunduh.`);
        setTimeout(() => setToastMsg(''), 2800);
        return;
      } catch {
        // Fallback to browser print preview
      }
    }
    setToastMsg(`Membuka pratinjau Export PDF Resmi Laporan Penyaluran (${period})...`);
    setTimeout(() => setToastMsg(''), 2800);
    if (typeof window !== 'undefined' && window.print) {
      window.print();
    }
  };

  return (
    <div className="ops-page">
      <div className="ops-back-row">
        <button type="button" className="ops-back-pill" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={14} /> Kembali ke Dashboard
        </button>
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

      <div className="ops-header-row">
        <h1 className="ops-title">Laporan Penyaluran</h1>
        <div className="ops-header-actions">
          <select
            className="ops-field-select"
            style={{ width: 'auto', height: 36, fontWeight: 600 }}
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            aria-label="Pilih periode laporan"
          >
            <option value="Okt - Des 2026">Periode: Okt - Des 2026</option>
            <option value="Jul - Sep 2026">Periode: Jul - Sep 2026</option>
          </select>
          <button type="button" className="ops-btn-outline" onClick={handleExportPdf}>
            <Download size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Export PDF Resmi
          </button>
          <button type="button" className="ops-btn-primary" onClick={handleExportCsv}>
            <Download size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Export Excel (.xlsx)
          </button>
        </div>
      </div>

      <section className="rep-kpi-grid">
        <article className="rep-kpi-card">
          <div className="rep-kpi-label">SELESAI REVIEW &amp; PROSES PENCAIRAN FSG</div>
          <div className="rep-kpi-value is-teal">{data.totalFsg}</div>
          <div className="rep-kpi-sub">{data.totalFsgSub}</div>
        </article>
        <article className="rep-kpi-card">
          <div className="rep-kpi-label">RATA-RATA DURASI HCD (T1-T10)</div>
          <div className="rep-kpi-value is-teal">{data.avgDays}</div>
          <div className="rep-kpi-sub">Hari kerja WIB sesuai sla_configs</div>
        </article>
        <article className="rep-kpi-card">
          <div className="rep-kpi-label">TINGKAT KELULUSAN PENGAJUAN</div>
          <div className="rep-kpi-value">{data.passRate}</div>
          <div className="rep-kpi-sub">{data.passRateSub}</div>
        </article>
        <article className="rep-kpi-card">
          <div className="rep-kpi-label">UNIT DENGAN BERKAS TERBANYAK</div>
          <div className="rep-kpi-value is-amber">{data.topUnit}</div>
          <div className="rep-kpi-sub">{data.topUnitSub}</div>
        </article>
      </section>

      <section className="rep-charts-grid">
        <article className="rep-panel">
          <h2 className="rep-panel-title">
            Sebaran Unit Penyaluran (CAG &amp; CRG) serta Kepatuhan DBG
          </h2>
          {data.bars.map((b) => (
            <div key={b.label} className="rep-bar-row">
              <div className="rep-bar-head">
                <span>{b.label}</span>
                <span style={{ color: b.rightColor, fontWeight: 700 }}>{b.right}</span>
              </div>
              <div className="rep-bar-track">
                <div
                  className="rep-bar-fill"
                  style={{ width: `${b.pct}%`, backgroundColor: b.color }}
                />
              </div>
            </div>
          ))}
        </article>

        <article className="rep-panel">
          <h2 className="rep-panel-title">Rata-Rata Lama Proses &amp; Titik Antrean per Tahap</h2>
          {data.stages.map((st) => (
            <div
              key={st.title}
              className={`rep-stage-row ${st.highlight ? 'is-highlight' : ''}`}
            >
              <span>{st.title}</span>
              <span style={{ color: st.tone, fontWeight: 700 }}>{st.stat}</span>
            </div>
          ))}
        </article>
      </section>

      <div className="ops-table-card ops-table-wrap">
        <table className="ops-table">
          <thead>
            <tr>
              <th>UNIT</th>
              <th>PROGRAM PENYALURAN HCD</th>
              <th>BERKAS KE FSG</th>
              <th>KEPATUHAN SLA HCD</th>
              <th>RATA-RATA HARI</th>
              <th>HANDOFF FSG</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.unit}>
                <td>
                  <span className="ops-strong" style={{ color: '#0f766e' }}>
                    {r.unit}
                  </span>
                </td>
                <td>{r.program}</td>
                <td className="ops-strong">{r.fsgCount}</td>
                <td>{r.slaCompliance}</td>
                <td style={{ color: '#0f766e', fontWeight: 700 }}>{r.avgHari}</td>
                <td style={{ color: '#0f766e', fontWeight: 700 }}>{r.handoff}</td>
              </tr>
            ))}
            <tr className="rep-total-row">
              <td style={{ color: '#0f766e' }}>TOTAL</td>
              <td>{data.totalSummary.label}</td>
              <td>{data.totalSummary.fsgCount}</td>
              <td>{data.totalSummary.slaCompliance}</td>
              <td>{data.totalSummary.avgHari}</td>
              <td style={{ color: '#0f766e' }}>{data.totalSummary.handoff}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="ops-mobile-cards">
        {data.rows.map((r) => (
          <div key={r.unit} className="ops-mobile-card">
            <div className="ops-mobile-top">
              <span className="ops-strong" style={{ color: '#0f766e' }}>
                {r.unit}
              </span>
              <span className="ops-pill is-teal">{r.fsgCount}</span>
            </div>
            <div className="ops-mobile-meta">
              <span>{r.program}</span>
              <span>
                {r.slaCompliance} · Rata-rata {r.avgHari} ({r.handoff})
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
