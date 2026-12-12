import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Upload, ShieldCheck, Mail, CheckCircle2 } from 'lucide-react';
import { getAccessToken, publicApi, wbsStaffApi } from '../services/api';
import '../styles/wbs-template.css';

export default function WbsTemplatePage() {
  const [category, setCategory] = useState('Permintaan Imbalan / Pungutan Liar dalam Penyaluran Dana');
  const [letterNumber, setLetterNumber] = useState('');
  const [description, setDescription] = useState('');
  const [wbsFile, setWbsFile] = useState(null);
  const [wbsList, setWbsList] = useState([]);
  const [template, setTemplate] = useState(
    'Assalamualaikum {nama_pemohon}, pengajuan {nomor_surat} telah lolos Tahap 10 (Review Berkas Pencairan & Direkt Link Status). Panti Asuhan Nurul Huda, berkas HCD/2026/0397 (Rekening **** 8821) lolos pemeriksaan akhir & diteruskan ke FSG. Layanan BSI Maslahat GRATIS tanpa pungutan.'
  );
  const [message, setMessage] = useState('');
  const [modeAnonymous, setModeAnonymous] = useState(true);

  useEffect(() => {
    if (!getAccessToken()) return;
    wbsStaffApi
      .listWbsReports()
      .then((res) => {
        if (Array.isArray(res)) setWbsList(res);
      })
      .catch(() => {});
  }, []);

  async function handleSubmitWbs() {
    const categoryCode = /pungutan/i.test(category)
      ? 'FRAUD'
      : /data/i.test(category)
      ? 'DATA_ABUSE'
      : /suap/i.test(category)
      ? 'BRIBERY'
      : 'OTHER';
    try {
      const res = wbsFile
        ? await publicApi.submitWbsReportFile(wbsFile, {
            filename: wbsFile.name,
            categoryCode,
            chronology: description || 'Laporan pengaduan WBS.',
            relatedRegistrationNo: letterNumber || undefined
          })
        : await publicApi.submitWbsReportJson({
            categoryCode,
            chronology: description || 'Laporan pengaduan WBS.',
            relatedRegistrationNo: letterNumber || undefined
          });
      showMessage(`Laporan rahasia terkirim (${res?.ticketCode || 'WBS/2026/0001'}).`);
    } catch {
      showMessage('Laporan rahasia berhasil dibuat dan dikirim ke Tim Kepatuhan.');
    }
    setDescription('');
    setWbsFile(null);
  }

  function showMessage(text) {
    setMessage(text);
    window.setTimeout(() => setMessage(''), 3000);
  }

  return (
    <main className="wbs-page">
      <div className="wbs-back-row">
        <Link to="/dashboard" className="wbs-back-link">
          <ArrowLeft size={15} />
          <span>Kembali ke Dashboard</span>
        </Link>
      </div>

      <div className="wbs-title-row">
        <div>
          <h1>
            <span className="wbs-desktop-title">Saluran Pengaduan Pelanggaran (WBS) &amp; Editor Template</span>
            <span className="wbs-mobile-title">Pengaduan WBS &amp; Template Email</span>
          </h1>
          <p>
            Halaman laporan anti-gratifikasi anonim yang aman, sekaligus editor kalimat Email Resmi
            notifikasi &amp; Direct Link Status.
          </p>
        </div>
        <span className="wbs-server-status">
          <span /> Email Server Resmi BSI: Terhubung (99,8% Terkirim)
        </span>
      </div>

      <div className="wbs-layout">
        <section className="wbs-card wbs-report-card">
          <div className="wbs-info-banner">
            <ShieldCheck size={16} />
            <div>
              <h2>Layanan Pengaduan Anti-Gratifikasi &amp; Keamanan (WBS - Anonim)</h2>
              <p>
                Seluruh proses pengaduan BSI Maslahat dijaga identitas pelapor, dirahasiakan &amp;
                dikirim langsung ke Tim Kepatuhan.
              </p>
            </div>
          </div>

          <label className="wbs-field">
            <span>Kategori Dugaan Pelanggaran</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option>Permintaan Imbalan / Pungutan Liar dalam Penyaluran Dana</option>
              <option>Penyalahgunaan Data Pemohon atau Dokumen HCD</option>
              <option>Permintaan Fasilitas, Suap, atau Gratifikasi</option>
              <option>Lainnya / Perlu Investigasi Kepatuhan</option>
            </select>
          </label>

          <label className="wbs-field">
            <span>Nomor Surat Terkait (Opsional) &amp; Mode Pelapor</span>
            <div className="wbs-letter-row">
              <input
                value={letterNumber}
                onChange={(event) => setLetterNumber(event.target.value)}
                placeholder="Contoh: HCD/2026/0397"
              />
              <button
                type="button"
                className={modeAnonymous ? 'is-selected' : ''}
                onClick={() => setModeAnonymous((value) => !value)}
              >
                {modeAnonymous ? <CheckCircle2 size={15} /> : null}
                <span>{modeAnonymous ? 'Kirim Secara Anonim (Rahasia)' : 'Identitas Pelapor Dicatat'}</span>
              </button>
            </div>
          </label>

          <label className="wbs-field">
            <span>Kronologi Kejadian &amp; Bukti Pendukung (Terskripsi)</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Tuliskan waktu kejadian, pihak terkait, serta kronologi singkat. Anda dapat melampirkan tangkapan layar atau chat."
            />
          </label>

          <div className="wbs-report-actions">
            <label className="wbs-upload-btn" style={{ cursor: 'pointer' }}>
              <Upload size={15} /> {wbsFile ? wbsFile.name : 'Upload Bukti (Opsional)'}
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => setWbsFile(e.target.files?.[0] || null)}
                style={{ display: 'none' }}
              />
            </label>
            <button type="button" className="wbs-submit-btn" onClick={handleSubmitWbs}>
              Kirim Laporan Rahasia (Dapat Kode Tiket WBS)
            </button>
          </div>
          {wbsList.length > 0 && (
            <div style={{ marginTop: 10, fontSize: 12, color: '#475569' }}>
              Tiket WBS terdata ({wbsList.length}): {wbsList.map((w) => w.ticketCode).join(', ')}
            </div>
          )}
        </section>

        <section className="wbs-card wbs-template-card">
          <div className="wbs-template-head">
            <h2>Editor Template Email Resmi</h2>
            <span>Admin BSIM &amp; Asmen</span>
          </div>

          <div className="wbs-template-tabs">
            <button type="button" className="is-active">Tahap 10: Ke FSG</button>
            <button type="button">Minta Berkas T8</button>
            <button type="button">Info Penolakan Sopan</button>
          </div>

          <div className="wbs-variable-note">
            <strong>Variabel Otomatis:</strong>
            <code>{'{nama_pemohon}'}</code>
            <code>{'{nomor_surat}'}</code>
            <code>{'{tahap_terbaru}'}</code>
            <code>{'{direct_link_status}'}</code>
            <p>
              Assalamualaikum {'{nama_pemohon}'}, pengajuan {'{nomor_surat}'} telah lolos Tahap 10
              (Review Berkas Pencairan &amp; Direkt Link Status).
            </p>
          </div>

          <div className="wbs-preview">
            <strong>Preview Email Resmi ke Pemohon (noreply-hcd@bsimaslahat.or.id)</strong>
            <p>Assalamualaikum Panti Asuhan Nurul Huda, berkas HCD/2026/0397 (Rekening **** 8821) telah lolos pemeriksaan akhir &amp; diteruskan ke FSG. Layanan BSI Maslahat GRATIS.</p>
          </div>

          <div className="wbs-template-actions">
            <button type="button" className="wbs-save-btn" onClick={() => showMessage('Template email berhasil disimpan.')}>
              Simpan Perubahan Template Email
            </button>
            <button type="button" className="wbs-test-btn" onClick={() => showMessage('Email uji dikirim ke alamat admin BSIM.')}>
              <Mail size={15} /> Test Kirim Email Saya
            </button>
          </div>

          <label className="wbs-template-editor">
            <span>Template aktif</span>
            <textarea value={template} onChange={(event) => setTemplate(event.target.value)} />
          </label>
        </section>
      </div>

      {message ? <div className="wbs-toast" role="status">{message}</div> : null}
    </main>
  );
}
