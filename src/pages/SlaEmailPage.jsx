import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { toSubmissionSlug } from '../data/mockHcdData';
import '../styles/sla-email.css';

const INITIAL_RULES = [
  {
    id: 'rule-1',
    stage: 'Tahap 1 s.d. 4: Input Admin BSIM hingga Disposisi PIC Asesmen',
    sla: '1 hari kerja',
    recipients: 'Admin BSIM, Tim DBG, Asmen CAG/CRG',
    status: 'Aktif'
  },
  {
    id: 'rule-2',
    stage: 'Tahap 5 s.d. 6: Hasil Asesmen PIC & Review Asmen Unit',
    sla: '5 hari kerja',
    recipients: 'PIC Asesmen & Asmen CAG/CRG',
    status: 'Aktif'
  },
  {
    id: 'rule-3',
    stage: 'Tahap 7 s.d. 8: Review Risiko DBG & Persetujuan Direksi',
    sla: '2 + 3 hari kerja',
    recipients: 'Tim DBG, Direksi, & Asmen Unit',
    status: 'Aktif'
  },
  {
    id: 'rule-4',
    stage: 'Tahap 9 s.d. 10: Kelengkapan Berkas Pemohon & Review Berkas DBG (Handoff FSG)',
    sla: '5 hari kerja',
    recipients: 'Tim DBG, Pemohon (Email + Direct Link)',
    status: 'Email & Dashboard (Terkirim)'
  }
];

const DEFAULT_APPLICANT_TEMPLATE =
  "Assalamu'alaikum Bapak/Ibu Lembaga Pemohon C, pengajuan HCD/2026/0397 telah lolos pemeriksaan akhir berkas dan diteruskan ke bagian pencairan FSG. Cek status: bsim.id/lacak/0397";

export default function SlaEmailPage() {
  const navigate = useNavigate();

  const [rules, setRules] = useState(INITIAL_RULES);
  const [bouncedResolved, setBouncedResolved] = useState(false);
  const [bounceModalOpen, setBounceModalOpen] = useState(false);
  const [bounceEmail, setBounceEmail] = useState('humas@komunitasd.org');

  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [applicantTemplate, setApplicantTemplate] = useState(DEFAULT_APPLICANT_TEMPLATE);
  const [toastMsg, setToastMsg] = useState(null);

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  function toggleRuleStatus(id) {
    setRules((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const isOff = r.status === 'Nonaktif';
        return { ...r, status: isOff ? 'Aktif' : 'Nonaktif' };
      })
    );
  }

  function handleSaveRules() {
    localStorage.setItem('bsim_sla_rules', JSON.stringify(rules));
    showToast('Perubahan aturan SLA & notifikasi email resmi berhasil disimpan.');
  }

  function handleResendBounce(e) {
    e.preventDefault();
    if (!bounceEmail.trim() || !bounceEmail.includes('@')) return;
    setBouncedResolved(true);
    setBounceModalOpen(false);
    showToast(`Email verifikasi berhasil dikirim ulang ke ${bounceEmail.trim()}.`);
  }

  function handleSaveTemplate(e) {
    e.preventDefault();
    setTemplateModalOpen(false);
    showToast('Template email resmi pemohon berhasil diperbarui.');
  }

  return (
    <main className="sla-page">
      {/* Desktop & Tablet Header */}
      <header className="sla-header only-tablet-desktop-flex">
        <div>
          <h1 className="sla-title">
            <span className="only-desktop-inline">
              Pengaturan SLA (Tahap 1-10) &amp; Notifikasi Email Resmi
            </span>
            <span className="only-tablet-inline">
              Pengaturan SLA (1-10) &amp; Notifikasi Email Resmi
            </span>
          </h1>
          <p className="sla-subtitle only-desktop-block">
            Atur batas SLA tiap tahap serta pengingat Email Resmi &amp; Notifikasi In-App Dashboard
            agar proses berjalan tepat waktu.
          </p>
        </div>

        <button
          type="button"
          className="sla-save-btn only-desktop-inline-flex"
          onClick={handleSaveRules}
        >
          Simpan Perubahan Aturan
        </button>
      </header>

      {/* Mobile Subtitle */}
      <p className="sla-mobile-subtitle only-mobile-block">
        Atur batas SLA Tahap 1-10 agar berkas tidak tertahan &amp; pemohon menerima kabar lewat
        Email Resmi serta Direct Link.
      </p>

      {/* Desktop Top Comparison Pills */}
      <div className="sla-desktop-pills only-desktop-grid">
        <div className="sla-pill-banner is-teal">
          Tahap 1 s.d. 4 (Input, Disposisi DBG, Unit, PIC) = Maks 1 Hari Kerja
        </div>
        <div className="sla-pill-banner is-amber">
          Tahap 5 s.d. 10 (Asesmen, Risiko DBG, Direksi, Berkas s.d. FSG) = Maks 5 Hari Kerja
        </div>
      </div>

      {/* Tablet Top 2 Summary Cards */}
      <div className="sla-tablet-cards only-tablet-grid">
        <article className="sla-summary-card">
          <div className="sla-card-eyebrow is-teal">Tahap 1 s.d. 4 (Disposisi ke PIC)</div>
          <div className="sla-card-big">Maks 1 hari kerja (Email &amp; In-App ke DBG &amp; Asmen)</div>
        </article>
        <article className="sla-summary-card">
          <div className="sla-card-eyebrow is-amber">
            Tahap 5 s.d. 10 (Asesmen, Risiko DBG, Direksi, Berkas)
          </div>
          <div className="sla-card-big">Maks 5 hari kerja / tahap (Email pengingat otomatis)</div>
        </article>
      </div>

      {/* Tablet & Mobile SLA Comparison Ratio Bar */}
      <section className="sla-compare-card only-mobile-tablet-block" aria-label="Perbandingan Batas SLA">
        <div className="sla-compare-eyebrow">
          <span className="only-tablet-inline">
            PERBANDINGAN BATAS SLA (1 HARI DISPOSISI VS 2-5 HARI ASESMEN &amp; REVIEW DBG)
          </span>
          <span className="only-mobile-inline">PERBANDINGAN BATAS SLA (HARI KERJA)</span>
        </div>
        <div className="sla-compare-bars">
          <span className="sla-bar-teal">
            <span className="only-tablet-inline">Tahap 1-4: 1 Hari</span>
            <span className="only-mobile-inline">T1-4: 1 Hari</span>
          </span>
          <span className="sla-bar-amber">
            <span className="only-tablet-inline">Tahap 5 s.d. 10: Maks 5 Hari Kerja per Tahap</span>
            <span className="only-mobile-inline">T5-10: Maks 5 Hari Kerja</span>
          </span>
        </div>
      </section>

      {/* Mobile 2 Stacked Stage Rule Cards */}
      <section className="sla-mobile-rules only-mobile-flex" aria-label="Aturan SLA Tahap 1-10">
        <article className="sla-mob-rule-card">
          <div className="sla-mob-rule-top">
            <span className="sla-mob-rule-title">TAHAP 1 s.d. 4 (DISPOSISI AWAL)</span>
            <span className="sla-mob-badge is-teal">Maks 1 Hari Kerja</span>
          </div>
          <p className="sla-mob-rule-desc">
            Resepsionis, DBG, Admin HCD, dan Asmen ke PIC wajib meneruskan surat dalam 1 hari kerja.
          </p>
        </article>

        <article className="sla-mob-rule-card">
          <div className="sla-mob-rule-top">
            <span className="sla-mob-rule-title">TAHAP 5-10 (ASESMEN &amp; DBG)</span>
            <span className="sla-mob-badge is-amber">Maks 5 Hari Kerja</span>
          </div>
          <p className="sla-mob-rule-desc">
            Pengingat Email otomatis dikirim ke PIC, DBG &amp; Direksi jika asesmen atau review
            berkas lewat batas SLA.
          </p>
        </article>
      </section>

      {/* Desktop SLA Rules Table */}
      <section className="sla-table-card only-desktop-block" aria-label="Tabel Aturan SLA">
        <table className="sla-table">
          <thead>
            <tr>
              <th>TAHAP PROSES PENYALURAN</th>
              <th>BATAS SLA</th>
              <th>PENERIMA NOTIFIKASI EMAIL &amp; IN-APP</th>
              <th>STATUS OTOMATIS</th>
            </tr>
          </thead>
          <tbody>
            {rules.map((rule) => (
              <tr key={rule.id}>
                <td className="sla-td-bold">{rule.stage}</td>
                <td className="sla-td-bold">{rule.sla}</td>
                <td className="sla-td-muted">{rule.recipients}</td>
                <td>
                  <button
                    type="button"
                    className={`sla-status-btn ${rule.status === 'Nonaktif' ? 'is-off' : ''}`}
                    onClick={() => toggleRuleStatus(rule.id)}
                  >
                    {rule.status}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Desktop Bottom 2-Col Section / Tablet Email Card / Mobile Template & Bounce Cards */}
      <div className="sla-bottom-grid">
        {/* Email Template Preview Card */}
        <section
          className={`sla-card sla-template-card`}
          aria-label="Contoh Email Notifikasi Resmi"
        >
          <h2 className="sla-card-title">
            <span className="only-desktop-inline">
              Contoh Email Notifikasi Resmi &amp; Direct Link Status
            </span>
            <span className="only-tablet-inline">Contoh Email Notifikasi Resmi &amp; Status Kirim</span>
            <span className="only-mobile-inline">Contoh Email Resmi ke Pemohon</span>
          </h2>

          <p className="sla-mob-sub only-mobile-block">
            Ditulis dengan bahasa sederhana untuk masyarakat umum.
          </p>

          <div className="sla-smtp-badge only-mobile-tablet-inline-flex">
            <span className="only-tablet-inline">
              BSI Maslahat Official &nbsp;|&nbsp; Email SMTP Resmi (noreply-hcd)
            </span>
            <span className="only-mobile-inline">BSI Maslahat Official (Email Resmi)</span>
          </div>

          {/* Internal PIC Disposition Sample (Desktop & Tablet) */}
          <div className="sla-sample-box is-teal only-tablet-desktop-block">
            <div className="sla-sample-title is-teal only-desktop-block">
              Saat Disposisi ke PIC Asesmen (Tahap 4) - Email Resmi &amp; In-App
            </div>
            <p className="sla-sample-text">
              [Portal HCD] Halo Amil B, ada disposisi baru{' '}
              <button
                type="button"
                className="sla-inline-link"
                onClick={() => navigate(`/pengajuan/${toSubmissionSlug('HCD/2026/0420')}`)}
              >
                HCD/2026/0420
              </button>{' '}
              (Pondok Pesantren Contoh H) untuk asesmen. Batas SLA: 16 Nov 2026.{' '}
              <span className="only-desktop-inline">Buka tugas di Dashboard Internal.</span>
              <span className="only-tablet-inline">Cek Dashboard Internal.</span>
            </p>
          </div>

          {/* Applicant Handoff Sample (Desktop & Mobile) */}
          <div className="sla-sample-box is-amber-desktop-teal-mobile only-desktop-mobile-block">
            <div className="sla-sample-title is-amber only-desktop-block">
              Saat Berkas Lolos Review DBG &amp; Diserahkan ke FSG (Tahap 10) - Email Pemohon
            </div>
            <p className="sla-sample-text">{applicantTemplate}</p>
          </div>

          {/* Mobile Edit Template Button */}
          <button
            type="button"
            className="sla-outline-btn only-mobile-inline-flex"
            onClick={() => setTemplateModalOpen(true)}
          >
            Ubah Template Email Resmi
          </button>

          {/* Tablet Bounced Alert Row inside same card */}
          <div
            className={`sla-bounce-row only-tablet-flex ${
              bouncedResolved ? 'is-resolved' : ''
            }`}
          >
            <span className="sla-bounce-text">
              {bouncedResolved
                ? `Email status HCD/2026/0390 berhasil dikirim ulang ke ${bounceEmail}.`
                : 'Email status HCD/2026/0390 ke pemohon memantul (alamat email perlu diperbarui)'}
            </span>
            <button
              type="button"
              className="sla-bounce-btn"
              onClick={() => setBounceModalOpen(true)}
            >
              {bouncedResolved ? 'Terkirim Ulang' : 'Kirim Ulang Email'}
            </button>
          </div>
        </section>

        {/* Desktop Delivery History Card */}
        <section className="sla-card only-desktop-block" aria-label="Riwayat Pengiriman Email">
          <h2 className="sla-card-title">Riwayat Pengiriman Email &amp; Notifikasi In-App Terbaru</h2>

          <div className="sla-history-list">
            <div className="sla-history-row">
              <span className="sla-history-text">
                03 Nov 2026, 09.05 WIB &nbsp;|&nbsp; Pengingat Email SLA Overdue{' '}
                <button
                  type="button"
                  className="sla-inline-link"
                  onClick={() => navigate(`/pengajuan/${toSubmissionSlug('HCD/2026/0397')}`)}
                >
                  HCD/2026/0397
                </button>{' '}
                ke Tim DBG
              </span>
              <span className="sla-sent-pill">Terkirim</span>
            </div>

            <div className="sla-history-row">
              <span className="sla-history-text">
                02 Nov 2026, 14.12 WIB &nbsp;|&nbsp; Tugas asesmen baru{' '}
                <button
                  type="button"
                  className="sla-inline-link"
                  onClick={() => navigate(`/pengajuan/${toSubmissionSlug('HCD/2026/0420')}`)}
                >
                  HCD/2026/0420
                </button>{' '}
                ke Amil F
              </span>
              <span className="sla-sent-pill">Terkirim</span>
            </div>

            <div className={`sla-bounce-row ${bouncedResolved ? 'is-resolved' : ''}`}>
              <span className="sla-bounce-text">
                {bouncedResolved
                  ? `Baru saja | Email verifikasi berkas HCD/2026/0390 dikirim ulang ke ${bounceEmail}`
                  : '02 Nov 2026, 10.30 WIB | Email verifikasi berkas HCD/2026/0390 ke Pemohon memantul (bounced)'}
              </span>
              <button
                type="button"
                className="sla-bounce-btn"
                onClick={() => setBounceModalOpen(true)}
              >
                {bouncedResolved ? 'Terkirim Ulang' : 'Kirim Ulang Email'}
              </button>
            </div>
          </div>
        </section>

        {/* Mobile Bounced Card */}
        <section
          className={`sla-mob-bounce-card only-mobile-flex ${
            bouncedResolved ? 'is-resolved' : ''
          }`}
          aria-label="Email Terpental"
        >
          <div className="sla-mob-bounce-top">
            <button
              type="button"
              className="sla-mob-bounce-id"
              onClick={() => navigate(`/pengajuan/${toSubmissionSlug('HCD/2026/0411')}`)}
            >
              HCD/2026/0411
            </button>
            <span className="sla-mob-bounce-badge">
              {bouncedResolved ? 'Terkirim Ulang' : 'Email Terpental (1)'}
            </span>
          </div>

          <p className="sla-mob-bounce-desc">
            {bouncedResolved
              ? `Email berhasil dikirim ulang ke ${bounceEmail} untuk kabar kelengkapan berkas Tahap 9.`
              : 'Email humas@contoh.or.id memantul (bounced) saat mengirim kabar kelengkapan berkas Tahap 9.'}
          </p>

          <button
            type="button"
            className="sla-bounce-btn sla-btn-full"
            onClick={() => setBounceModalOpen(true)}
          >
            {bouncedResolved ? 'Kirim Ulang Lagi' : 'Perbaiki Email & Kirim Ulang'}
          </button>
        </section>
      </div>

      {/* Desktop Footer */}
      <footer className="dash-footer only-desktop-flex">
        <div>
          Portal Penyaluran Data HCD &nbsp;|&nbsp; BSI Maslahat &nbsp;|&nbsp; Contoh data tampilan
        </div>
        <Link to="/portal-publik" className="dash-footer-link">
          Buka Lacak Status Pemohon (Publik)
        </Link>
      </footer>

      {/* Fix Bounced Email Modal */}
      {bounceModalOpen ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="bounce-title">
          <div className="modal-card">
            <div className="modal-head">
              <h2 id="bounce-title">Perbaiki Email &amp; Kirim Ulang</h2>
              <button
                type="button"
                className="popover-close"
                onClick={() => setBounceModalOpen(false)}
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>
            <p className="modal-desc">
              Perbarui alamat email pemohon yang memantul lalu kirim ulang notifikasi resmi Portal
              HCD.
            </p>
            <form onSubmit={handleResendBounce} className="modal-form-grid">
              <label className="modal-field">
                <span>Alamat Email Pemohon</span>
                <input
                  type="email"
                  value={bounceEmail}
                  onChange={(e) => setBounceEmail(e.target.value)}
                  required
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="modal-btn-secondary"
                  onClick={() => setBounceModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="modal-btn-primary">
                  Kirim Ulang Sekarang
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Edit Template Modal */}
      {templateModalOpen ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="tpl-title">
          <div className="modal-card">
            <div className="modal-head">
              <h2 id="tpl-title">Ubah Template Email Resmi</h2>
              <button
                type="button"
                className="popover-close"
                onClick={() => setTemplateModalOpen(false)}
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveTemplate} className="modal-form-grid">
              <label className="modal-field">
                <span>Isi Email ke Pemohon (Tahap 10 ke FSG)</span>
                <textarea
                  rows={4}
                  value={applicantTemplate}
                  onChange={(e) => setApplicantTemplate(e.target.value)}
                  required
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="modal-btn-secondary"
                  onClick={() => setTemplateModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="modal-btn-primary">
                  Simpan Template
                </button>
              </div>
            </form>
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
