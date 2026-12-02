import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Upload, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import '../styles/risiko-direksi.css';

export default function RisikoDireksiPage() {
  const { user } = useAuth();
  const { submissions, updateSubmissionStage } = useHcd();
  const [decision, setDecision] = useState('Setuju');
  const [saved, setSaved] = useState(false);

  const target =
    submissions.find((item) => item.id === 'HCD/2026/0411') ||
    submissions.find((item) => item.stage === 7) ||
    submissions[0];

  function advanceToStage9() {
    updateSubmissionStage(target.id, 9, user.name, `Direksi ${decision}. Pengajuan lanjut ke kelengkapan berkas Tahap 9.`);
  }

  function saveDraft() {
    setSaved(true);
  }

  return (
    <main className="risiko-page">
      <div className="risiko-back-row">
        <Link to="/tugas" className="risiko-back-link">
          <ArrowLeft size={15} />
          <span>Kembali ke Tugas &amp; Disposisi</span>
        </Link>
      </div>

      <div className="risiko-heading-row">
        <div>
          <h1>Review Risiko DBG (Tahap 7) &amp; Persetujuan Direksi (Tahap 8)</h1>
          <p>
            Kajian risiko oleh Tim DBG sebelum pengajuan diputuskan oleh Direksi BSI Maslahat menuju tahap kelengkapan berkas pemohon (Tahap 9).
          </p>
        </div>
        <div className="risiko-case-badge">
          <strong>HCD/2026/0411 <i>|</i> Unit: CRG</strong>
          <span>Masjid Pemohon B | Usulan Rp 60.000.000</span>
        </div>
      </div>

      <div className="risiko-layout">
        <div className="risiko-main-column">
          <section className="risiko-card">
            <div className="risiko-card-head">
              <h2><span>1.</span> Ringkasan Profil Risiko &amp; Kelayakan <em>(Tahap 7 DBG)</em></h2>
              <strong>Risiko Rendah (Layak)</strong>
            </div>

            <div className="risiko-metrics">
              <div><span>Survei PIC (T5)</span><strong>88/100</strong><small>point</small></div>
              <div><span>Review Asmen CRG (T6)</span><strong>Disetujui Unit</strong></div>
              <div><span>Profil Risiko T7</span><strong>Risiko Rendah</strong></div>
            </div>

            <div className="risiko-note">
              <p>
                Catatan Kajian Risiko DBG (Amil G - 24 Okt 2026): Legalitas takwim &amp; RAB Rp 60 Jt bebas duplikasi.
                Direkomendasikan disetujui Direksi (Tahap 8).
              </p>
            </div>

            <div className="risiko-files">
              <button type="button"><Upload size={14} /> Kajian_Risiko_DBG.pdf</button>
              <button type="button"><Upload size={14} /> Ringkasan_RAB_0411.pdf</button>
              <button type="button" className="risiko-upload"><span>+</span> Tambah Lampiran Risiko</button>
            </div>
          </section>

          <section className="risiko-card">
            <div className="risiko-card-head">
              <h2><span>2.</span> Checklist Verifikasi Risiko DBG Sebelum Direksi <em>(4/4 Terpenuhi)</em></h2>
              <strong className="risiko-mobile-score">4/4 Terpenuhi</strong>
            </div>

            <div className="risiko-checklist">
              <div><CheckCircle2 size={17} /><span>Legalitas, Bebas Duplikasi &amp; RAB &amp; Rekening Pemohon HCD Terverifikasi</span><small>Lengkap &amp; Valid</small></div>
              <div><CheckCircle2 size={17} /><span>Bebas Duplikasi Program &amp; Batas Plafon Anggaran (RAB)</span><small>Lengkap &amp; Valid</small></div>
              <div><CheckCircle2 size={17} /><span>Validasi Awal Rekening Tujuan (**** 7742 | Masking Rekening)</span><small>Terverifikasi</small></div>
              <div><CheckCircle2 size={17} /><span>Mitigasi Risiko Lapangan &amp; Memo Rekomendasi Direksi</span><small>Siap Diputuskan</small></div>
            </div>

            <div className="risiko-check-actions">
              <button type="button" className="risiko-primary" onClick={saveDraft}>
                <Save size={15} /> Simpan Kajian Risiko &amp; Ajukan ke Direksi (T8)
              </button>
              <button type="button" className="risiko-draft" onClick={() => setSaved(true)}>
                {saved ? 'Draft Tersimpan' : 'Simpan Draft'}
              </button>
            </div>
          </section>
        </div>

        <aside className="risiko-side-column">
          <section className="risiko-card risiko-decision-card">
            <h2>Keputusan Persetujuan Direksi BSI Maslahat <em>(Tahap 8)</em></h2>
            <div className="risiko-decision-tabs" role="radiogroup" aria-label="Keputusan Direksi">
              {['Setuju', 'Ubah Nominal', 'Tolak'].map((option) => (
                <button
                  type="button"
                  key={option}
                  className={decision === option ? 'is-selected' : ''}
                  onClick={() => setDecision(option)}
                >
                  {option === 'Setuju' ? 'Setujui Penuh (Rp 60 Jt)' : option === 'Ubah Nominal' ? 'Minta Perubahan Nilai' : 'Tolak Pengajuan'}
                </button>
              ))}
            </div>
            <textarea
              readOnly
              value="Catatan & Arahan Keputusan Direksi:
Menyetujui bantuan Rp 60 Jt untuk Masjid Pemohon B sesuai kajian risiko DBG. Lanjutkan ke Tahap 9 agar pemohon melengkapi berkas pencairan."
              aria-label="Catatan keputusan Direksi"
            />
            <div className="risiko-decision-actions">
              <button type="button" className="risiko-primary" onClick={advanceToStage9}>
                Setujui Pengajuan (Lanjut Tahap 9)
              </button>
              <button type="button" className="risiko-cancel">Tunda</button>
            </div>
          </section>

          <section className="risiko-card risiko-automation-card">
            <h2>Otomasi Email ke Pemohon <em>(Tahap 9)</em></h2>
            <p>
              Setelah Direksi menyetujui, Email Resmi &amp; Direct Link Status otomatis dikirim agar pemohon
              melengkapi berkas pencairan.
            </p>
            <div className="risiko-email-preview">
              Preview Email: Pengajuan HCD/2026/0411 Disetujui Direksi. Lanjutkan berkas upload.
            </div>
            <button type="button" className="risiko-primary" onClick={() => setSaved(true)}>
              Kembali ke Tugas &amp; Disposisi (HCD)
            </button>
          </section>
        </aside>
      </div>

      {saved ? <div className="risiko-toast" role="status">Perubahan kajian risiko berhasil disimpan</div> : null}
    </main>
  );
}
