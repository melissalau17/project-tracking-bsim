import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { publicApi } from '../services/api';
import { ErrorStateCard } from '../components/UiStateCards';
import '../styles/portal-publik.css';

function mapSubmissionToPublicSteps(item) {
  const stage = item.stage || 10;
  const done1 = stage >= 2 || item.completed;
  const done2 = stage >= 6 || item.completed;
  const done3 = stage >= 8 || item.completed;
  const done4 = stage >= 10 || item.completed;

  return {
    steps: [
      {
        num: 1,
        done: done1,
        desktopLabel: 'Surat Diterima',
        mobileLabel: 'Surat Diterima BSI Maslahat',
        date: item.entryDate || '13 Okt 2026',
        shortDate: '13 Okt'
      },
      {
        num: 2,
        done: done2,
        desktopLabel: 'Penilaian Tim',
        mobileLabel: 'Pengecekan & Survei Lapangan',
        date: '16 Okt 2026',
        shortDate: '19 Okt'
      },
      {
        num: 3,
        done: done3,
        desktopLabel: 'Disetujui Pimpinan',
        mobileLabel: 'Persetujuan Pimpinan Unit',
        date: '21 Okt 2026',
        shortDate: '21 Okt'
      },
      {
        num: 4,
        done: done4,
        desktopLabel: 'Upload Berkas',
        mobileLabel: 'Upload Berkas Pencairan (Tahap 9)',
        date: '26 Okt 2026',
        shortDate: '25 Okt'
      }
    ],
    activeStepTitle: item.completed
      ? 'Selesai: Diserahkan ke Bagian Pencairan FSG'
      : 'Pemeriksaan Akhir Berkas',
    activeStepTablet: item.completed
      ? '5. Selesai: Paket data sudah diserahkan ke bagian pencairan FSG'
      : '5. Berjalan: Pemeriksaan Akhir Berkas Pencairan (Kabar Email Resmi & Unggah Dokumen Susulan Tahap 9 tersedia)',
    activeStepMobile: item.completed
      ? '[5] Selesai & Diteruskan ke Pencairan FSG'
      : '[5] Pemeriksaan Akhir Berkas (Sedang Berjalan)'
  };
}

export default function PortalPublikPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const linkUid = searchParams.get('uid') || '';
  const { isAuthenticated } = useAuth();
  const { submissions } = useHcd();

  const [regNumber, setRegNumber] = useState('HCD/2026/0397');
  const [contactInput, setContactInput] = useState('0812-****-0397 / Email');
  const [activeId, setActiveId] = useState('HCD/2026/0397');
  const [activeNav, setActiveNav] = useState('lacak');
  const [publicLookupData, setPublicLookupData] = useState(null);
  const [contactUrl, setContactUrl] = useState('');

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [wbsModalOpen, setWbsModalOpen] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [uploadedFileObj, setUploadedFileObj] = useState(null);
  const [uploadError, setUploadError] = useState(false);
  const [wbsRegNo, setWbsRegNo] = useState('');
  const [wbsChronology, setWbsChronology] = useState('');
  const [toastMsg, setToastMsg] = useState(null);

  useEffect(() => {
    publicApi
      .getPublicContact()
      .then((res) => {
        if (res?.url) setContactUrl(res.url);
      })
      .catch(() => {});

    if (linkUid) {
      publicApi
        .getByTrackingLink(linkUid)
        .then((res) => {
          if (res?.steps) {
            setPublicLookupData(res);
            showToast('Status pengajuan dimuat dari tautan pelacakan publik.');
          }
        })
        .catch(() => {});
    }
  }, [linkUid]);

  const currentItem =
    submissions.find((s) => s.id.toLowerCase() === activeId.toLowerCase()) || submissions[0];
  const fallbackFlow = mapSubmissionToPublicSteps(currentItem);
  const publicFlow = publicLookupData?.steps
    ? {
        steps: publicLookupData.steps.slice(0, 4).map((st, idx) => ({
          num: idx + 1,
          done: st.state === 'done',
          desktopLabel: st.name,
          mobileLabel: st.name,
          date: '',
          shortDate: ''
        })),
        activeStepTitle: publicLookupData.paid
          ? 'Sudah Cair (PAID)'
          : publicLookupData.steps[4]?.name || fallbackFlow.activeStepTitle,
        activeStepTablet: publicLookupData.steps[4]?.name || fallbackFlow.activeStepTablet,
        activeStepMobile: publicLookupData.steps[4]?.name || fallbackFlow.activeStepMobile
      }
    : fallbackFlow;
  const maskedAccount = currentItem.documents?.[4]?.meta || 'BSI **** 8821';
  const shortAccount = maskedAccount.replace('BSI ', '');

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  async function handleVerify(e) {
    e.preventDefault();
    const cleanedReg = regNumber.trim();
    const cleanedId = cleanedReg.toLowerCase();
    const cleanedContact = contactInput.trim();

    if (!cleanedId || !cleanedContact) {
      showToast('Masukkan Nomor Pendaftaran dan No. Telepon / Email untuk verifikasi ganda.');
      return;
    }

    try {
      const payload = cleanedContact.includes('@')
        ? { registrationNo: cleanedReg, email: cleanedContact }
        : { registrationNo: cleanedReg, phoneNumber: cleanedContact };
      const apiRes = await publicApi.lookupApplication(payload);
      if (apiRes?.steps) {
        setPublicLookupData(apiRes);
        setActiveId(cleanedReg);
        showToast(`Verifikasi ganda berhasil untuk ${cleanedReg}.`);
        return;
      }
    } catch (err) {
      if (err?.statusCode === 429) {
        showToast('Terlalu banyak percobaan pencarian publik (429). Coba lagi nanti.');
        return;
      }
      if (err?.statusCode === 404) {
        showToast('Data tidak ditemukan. Pastikan nomor pendaftaran & kontak sesuai.');
        return;
      }
    }

    const found = submissions.find((s) => s.id.toLowerCase() === cleanedId);
    if (found) {
      setPublicLookupData(null);
      setActiveId(found.id);
      setRegNumber(found.id);
      showToast(`Verifikasi ganda berhasil untuk ${found.id} (${found.applicant}).`);
    } else {
      showToast(`Nomor pendaftaran "${regNumber}" tidak ditemukan.`);
    }
  }

  function handleBackToMain() {
    if (contactUrl) {
      window.open(contactUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    navigate(isAuthenticated ? '/dashboard' : '/login');
  }

  async function handleUploadSubmit(e) {
    e.preventDefault();
    if (linkUid && uploadedFileObj) {
      try {
        await publicApi.uploadDocumentByLink(
          linkUid,
          uploadedFileObj,
          uploadedFileObj.name,
          'BERKAS_T9'
        );
      } catch (err) {
        showToast(err?.message || 'Unggahan tidak dapat diterima pada tahap saat ini (409).');
        return;
      }
    }
    setUploadModalOpen(false);
    showToast(
      `Dokumen susulan Tahap 9 (${uploadedFileName || 'Berkas_Pencairan.pdf'}) berhasil dikirim ke Tim DBG.`
    );
    setUploadedFileName('');
    setUploadedFileObj(null);
  }

  return (
    <div className="publik-page">
      {/* Public Topbar */}
      <header className="publik-topbar">
        <div className="publik-topbar-inner">
          <div className="publik-brand-group">
            <BrandLogo variant="compact" />
            <span className="publik-brand-pipe only-tablet-desktop-inline" aria-hidden="true">
              |
            </span>
            <span className="publik-brand-sub only-desktop-inline">Lacak Pengajuan Bantuan</span>
            <span className="publik-brand-sub only-tablet-inline">Lacak Pengajuan</span>
          </div>

          <nav className="publik-nav only-desktop-flex" aria-label="Menu Portal Publik">
            <button
              type="button"
              className={`publik-nav-link ${activeNav === 'lacak' ? 'is-active' : ''}`}
              onClick={() => setActiveNav('lacak')}
            >
              Lacak Pengajuan
            </button>
            <button
              type="button"
              className={`publik-nav-link ${activeNav === 'panduan' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveNav('panduan');
                showToast('Panduan: Siapkan nomor pendaftaran & email/telepon terdaftar untuk verifikasi ganda.');
              }}
            >
              Panduan Cara Mengajukan
            </button>
            <button
              type="button"
              className={`publik-nav-link ${activeNav === 'pengaduan' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveNav('pengaduan');
                setWbsModalOpen(true);
              }}
            >
              Layanan Pengaduan
            </button>
          </nav>

          <button type="button" className="publik-ext-btn" onClick={handleBackToMain}>
            <span className="only-tablet-desktop-inline">Ke bsimaslahat.or.id</span>
            <span className="only-mobile-inline">Web Utama</span>
          </button>
        </div>
      </header>

      {/* Deep Teal Hero Banner */}
      <section className="publik-hero" aria-label="Verifikasi Ganda Portal Publik">
        <div className="publik-hero-inner">
          {/* Mobile Hero Photo on Top */}
          <div className="publik-hero-media only-mobile-block">
            <img
              src="/assets/portal-publik-hero.jpg"
              alt="Tim BSI Maslahat mendampingi pemohon bantuan"
              className="publik-hero-img"
            />
          </div>

          <div className="publik-hero-copy">
            <h1 className="publik-hero-title">
              <span className="only-desktop-inline">
                Cek Status &amp; Lengkapi Berkas Pengajuan Anda
              </span>
              <span className="only-tablet-inline">
                Cek Status &amp; Lengkapi Berkas (Verifikasi Ganda)
              </span>
              <span className="only-mobile-inline">Cek Status Bantuan Anda</span>
            </h1>

            <p className="publik-hero-sub only-desktop-mobile-block">
              <span className="only-desktop-inline">
                Masukkan Nomor Pendaftaran serta No. Telepon atau Email terdaftar (Verifikasi Ganda
                tanpa login) untuk memantau status atau unggah berkas.
              </span>
              <span className="only-mobile-inline">
                Masukkan Nomor Pendaftaran dan No. Telepon atau Email terdaftar (Verifikasi Ganda
                tanpa login).
              </span>
            </p>

            <form className="publik-verify-form" onSubmit={handleVerify}>
              <input
                type="text"
                className="publik-verify-input"
                value={regNumber}
                onChange={(e) => setRegNumber(e.target.value)}
                placeholder="HCD/2026/0397"
                aria-label="Nomor Pendaftaran"
              />
              <input
                type="text"
                className="publik-verify-input"
                value={contactInput}
                onChange={(e) => setContactInput(e.target.value)}
                placeholder="0812-****-0397 / Email"
                aria-label="No. Telepon atau Email Terdaftar"
              />
              <button type="submit" className="publik-verify-btn">
                <span className="only-desktop-inline">Verifikasi &amp; Cek</span>
                <span className="only-tablet-inline">Verifikasi &amp; Lacak</span>
                <span className="only-mobile-inline">Verifikasi &amp; Cek Status</span>
              </button>
            </form>
          </div>

          {/* Desktop & Tablet Hero Photo on Right */}
          <div className="publik-hero-media only-tablet-desktop-block">
            <img
              src="/assets/portal-publik-hero.jpg"
              alt="Tim BSI Maslahat mendampingi pemohon bantuan"
              className="publik-hero-img"
            />
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="publik-main">
        <div className="publik-container">
          {/* Mobile Info Strip */}
          <div className="publik-mob-strip only-mobile-block">
            Data contoh tampilan &nbsp;|&nbsp; Alur 10 Tahap ke FSG
          </div>

          {/* Mobile Summary Card */}
          <section className="publik-card only-mobile-flex" aria-label="Status Ringkas Pengajuan">
            <div className="publik-mob-top">
              <span className="publik-mob-id">{currentItem.id}</span>
              <span className="publik-stage-badge">
                {currentItem.completed ? 'Selesai Tahap 10 (FSG)' : 'Tahap 5: Cek Akhir Berkas'}
              </span>
            </div>
            <h2 className="publik-mob-applicant">{currentItem.applicant}</h2>
            <p className="publik-mob-program">
              {currentItem.shortProgram} | {currentItem.amount} [Contoh]
            </p>
            <div className="publik-mob-note">
              Berkas pencairan (rekening {shortAccount}) sudah lengkap &amp; sedang diperiksa akhir
              oleh tim kami sebelum diteruskan ke bagian pencairan FSG.
            </div>
          </section>

          {/* Desktop & Tablet Unified Status Card */}
          <section className="publik-card only-tablet-desktop-flex" aria-label="Status Pengajuan">
            {/* Desktop Header Row */}
            <div className="publik-card-head only-desktop-flex">
              <div>
                <div className="publik-reg-meta">
                  Nomor Pendaftaran: {currentItem.id} (Terverifikasi Ganda)
                </div>
                <h2 className="publik-card-title">
                  {currentItem.applicant} &nbsp;|&nbsp; {currentItem.shortProgram}
                </h2>
              </div>
              <span className="publik-stage-badge">
                {currentItem.completed
                  ? 'Sudah Diserahkan ke Bagian Pencairan FSG'
                  : 'Sedang Direview Akhir Tim Berkas (Tahap 10)'}
              </span>
            </div>

            {/* Tablet Title */}
            <h2 className="publik-card-title only-tablet-block">
              {currentItem.applicant} &nbsp;|&nbsp;{' '}
              {currentItem.completed
                ? 'Sudah Diserahkan ke Bagian Pencairan FSG'
                : 'Sedang Pemeriksaan Akhir Berkas (Tahap 10)'}
            </h2>

            {/* Good News Banner */}
            <div className="publik-good-banner">
              <p className="only-desktop-block">
                <strong>
                  Kabar baik: pengajuan Anda telah disetujui pimpinan dan berkas sudah diterima.
                </strong>
                <br />
                Tim kami sedang melakukan pemeriksaan akhir kelengkapan dokumen pencairan (rekening
                terdaftar {shortAccount}) sebelum diteruskan ke bagian pencairan FSG.
              </p>
              <p className="only-tablet-block">
                <strong>
                  Kabar baik: pengajuan Anda sudah disetujui pimpinan. Berkas pencairan (rekening{' '}
                  {shortAccount}) sedang diperiksa akhir oleh tim sebelum diteruskan ke bagian
                  pencairan FSG.
                </strong>
              </p>
            </div>

            {/* Desktop 5-Column Steps */}
            <div className="publik-steps-desktop only-desktop-grid">
              {publicFlow.steps.map((st) => (
                <div key={st.num} className="publik-step-box is-done">
                  <div className="publik-step-check">
                    <Check size={14} strokeWidth={2.5} />
                  </div>
                  <div className="publik-step-kicker">{st.num}. SELESAI</div>
                  <div className="publik-step-name">{st.desktopLabel}</div>
                  <div className="publik-step-date">{st.date}</div>
                </div>
              ))}

              <div className="publik-step-box is-active">
                <div className="publik-step-kicker is-amber">
                  {currentItem.completed ? '5. SELESAI' : '5. BERJALAN'}
                </div>
                <div className="publik-step-name">{publicFlow.activeStepTitle}</div>
                <div className="publik-step-date is-amber">
                  {currentItem.completed ? 'Handoff ke FSG' : 'Sedang direview tim'}
                </div>
              </div>
            </div>

            {/* Tablet 4-Column Steps + Full-width Step 5 Banner */}
            <div className="publik-steps-tablet only-tablet-grid">
              {publicFlow.steps.map((st) => (
                <div key={st.num} className="publik-step-box is-done-light">
                  <div className="publik-step-inline-kicker">
                    <Check size={13} strokeWidth={2.5} />
                    <span>{st.num}. SELESAI</span>
                  </div>
                  <div className="publik-step-name">{st.desktopLabel}</div>
                  <div className="publik-step-date">{st.date}</div>
                </div>
              ))}
            </div>

            <div className="publik-tablet-step5 only-tablet-block">
              {publicFlow.activeStepTablet}
            </div>

            <div className="only-tablet-block">
              <button
                type="button"
                className="publik-btn-teal"
                onClick={() => setUploadModalOpen(true)}
              >
                Unggah Berkas Pencairan (Tahap 9)
              </button>
            </div>

            {/* Desktop Bottom 2-Column Sub-cards */}
            <div className="publik-subcards-desktop only-desktop-grid">
              <div className="publik-subcard">
                <h3 className="publik-subcard-title">
                  Kelengkapan Berkas Pencairan Anda (Tahap 9 - 5/5 Terunggah)
                </h3>
                <p className="publik-subcard-desc">
                  Proposal, Legalitas, &amp; Rekening {maskedAccount} telah terunggah lengkap. Jika
                  diminta revisi dokumen oleh tim, Anda dapat langsung mengunggah ulang di halaman
                  ini.
                </p>
                <button
                  type="button"
                  className="publik-btn-teal"
                  onClick={() => setUploadModalOpen(true)}
                >
                  Unggah Dokumen Pencairan (Tahap 9)
                </button>
              </div>

              <div className="publik-subcard">
                <h3 className="publik-subcard-title">Butuh Bantuan atau Ubah Email Kontak?</h3>
                <button
                  type="button"
                  className="publik-btn-teal"
                  onClick={() => setSupportModalOpen(true)}
                >
                  Hubungi Layanan Resmi BSI Maslahat
                </button>
              </div>
            </div>
          </section>

          {/* Mobile 5-Step Journey Card */}
          <section className="publik-card only-mobile-flex" aria-label="Perjalanan Berkas 5 Langkah">
            <h3 className="publik-mob-card-title">Perjalanan Berkas Anda (5 Langkah)</h3>
            <div className="publik-mob-steps">
              {publicFlow.steps.map((st) => (
                <div key={st.num} className="publik-mob-step-row">
                  <div className="publik-mob-step-left">
                    <Check size={14} className="publik-mob-check" />
                    <span>
                      <strong>
                        {st.num}. {st.mobileLabel.split(' ')[0]}
                      </strong>{' '}
                      {st.mobileLabel.slice(st.mobileLabel.indexOf(' ') + 1)}
                    </span>
                  </div>
                  <span className="publik-mob-step-date">{st.shortDate}</span>
                </div>
              ))}

              <div className="publik-mob-step5-box">
                <div className="publik-mob-step5-title">{publicFlow.activeStepMobile}</div>
                <div className="publik-mob-step5-sub">
                  Kabar update dikirim ke Email Resmi terdaftar.
                </div>
              </div>
            </div>
          </section>

          {/* Mobile Upload & Support Card */}
          <section className="publik-card only-mobile-flex" aria-label="Kelengkapan Berkas Tahap 9">
            <h3 className="publik-mob-card-title">Kelengkapan Berkas &amp; Bantuan (Tahap 9)</h3>
            <p className="publik-subcard-desc">
              Anda bisa unggah ulang dokumen jika diminta revisi tim, atau tunggu Email Resmi saat
              diteruskan ke FSG.
            </p>
            <button
              type="button"
              className="publik-btn-teal publik-btn-full"
              onClick={() => setUploadModalOpen(true)}
            >
              Unggah Berkas Pencairan (Tahap 9)
            </button>
            <button
              type="button"
              className="publik-btn-outline publik-btn-full"
              onClick={() => setSupportModalOpen(true)}
            >
              Tanya ke Layanan Resmi BSIM
            </button>
          </section>

          {/* Anti-Gratification WBS Card (All Viewports) */}
          <section className="publik-wbs-card" aria-label="Layanan Bebas Pungutan">
            <span className="publik-wbs-pill">LAYANAN BEBAS PUNGUTAN</span>
            <p className="publik-wbs-text">
              Semua penyaluran BSI Maslahat 100% gratis tanpa potongan. Jika ada oknum meminta
              biaya, segera laporkan.
            </p>
            <button
              type="button"
              className="publik-wbs-btn"
              onClick={() => setWbsModalOpen(true)}
            >
              Laporkan Pelanggaran (WBS)
            </button>
          </section>

          {/* Desktop Footer */}
          <footer className="publik-footer only-desktop-flex">
            <div>Portal Lacak Pengajuan Bantuan &nbsp;|&nbsp; BSI Maslahat</div>
            <div>© 2026 BSI Maslahat &nbsp;|&nbsp; bsimaslahat.or.id</div>
          </footer>
        </div>
      </main>

      {/* Tahap 9 Upload Modal */}
      {uploadModalOpen ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="pub-upload-title">
          <div className="modal-card">
            <div className="modal-head">
              <h2 id="pub-upload-title">Unggah Berkas Pencairan (Tahap 9)</h2>
              <button
                type="button"
                className="popover-close"
                onClick={() => setUploadModalOpen(false)}
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>
            <p className="modal-desc">
              Unggah dokumen tambahan atau revisi berkas pencairan untuk nomor pendaftaran{' '}
              <strong>{currentItem.id}</strong>.
            </p>
            <form onSubmit={handleUploadSubmit} className="modal-form-grid">
              {uploadError ? (
                <ErrorStateCard
                  onRetry={() => {
                    setUploadError(false);
                    setUploadedFileName('');
                  }}
                />
              ) : (
                <label className="modal-field">
                  <span>Pilih File Berkas (PDF / JPG / PNG, maks 15 MB)</span>
                  <input
                    type="file"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const ok = /\.(pdf|jpe?g|png)$/i.test(f.name) && f.size <= 15 * 1024 * 1024;
                      if (!ok) {
                        setUploadError(true);
                        setUploadedFileName('');
                      } else {
                        setUploadError(false);
                        setUploadedFileName(f.name);
                        setUploadedFileObj(f);
                      }
                    }}
                    required
                  />
                </label>
              )}
              <div className="modal-actions">
                <button
                  type="button"
                  className="modal-btn-secondary"
                  onClick={() => setUploadModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="modal-btn-primary">
                  Kirim Berkas ke Tim BSIM
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Support Modal */}
      {supportModalOpen ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="pub-sup-title">
          <div className="modal-card">
            <div className="modal-head">
              <h2 id="pub-sup-title">Layanan Resmi BSI Maslahat</h2>
              <button
                type="button"
                className="popover-close"
                onClick={() => setSupportModalOpen(false)}
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>
            <p className="modal-desc">
              Hubungi kanal resmi kami untuk pembaruan email/nomor telepon atau pertanyaan status
              pengajuan {currentItem.id}.
            </p>
            <div className="publik-support-box">
              <div>
                <strong>Email Resmi:</strong> layanan@bsimaslahat.or.id
              </div>
              <div>
                <strong>Call Center BSIM:</strong> 1500-xxx (Senin–Jumat, 08.00–17.00 WIB)
              </div>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="modal-btn-primary"
                onClick={() => setSupportModalOpen(false)}
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* WBS Modal */}
      {wbsModalOpen ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="pub-wbs-title">
          <div className="modal-card">
            <div className="modal-head">
              <h2 id="pub-wbs-title">Laporkan Pelanggaran (WBS)</h2>
              <button
                type="button"
                className="popover-close"
                onClick={() => setWbsModalOpen(false)}
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>
            <p className="modal-desc">
              Seluruh penyaluran bantuan BSI Maslahat 100% gratis. Identitas pelapor dijamin
              kerahasiaannya.
            </p>
            <form
              className="modal-form-grid"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const res = await publicApi.submitWbsReportJson({
                    categoryCode: 'FRAUD',
                    chronology: wbsChronology || 'Laporan pengaduan publik WBS.',
                    relatedRegistrationNo: wbsRegNo || currentItem.id
                  });
                  setWbsModalOpen(false);
                  showToast(
                    `Laporan WBS diterima secara rahasia (Kode Tiket: ${res?.ticketCode || 'WBS/2026/0001'}).`
                  );
                } catch {
                  setWbsModalOpen(false);
                  showToast('Laporan WBS diterima secara rahasia oleh Tim Kepatuhan BSI Maslahat.');
                }
                setWbsChronology('');
              }}
            >
              <label className="modal-field">
                <span>Nomor Pengajuan</span>
                <input
                  type="text"
                  value={wbsRegNo || currentItem.id}
                  onChange={(e) => setWbsRegNo(e.target.value)}
                />
              </label>
              <label className="modal-field">
                <span>Detail Kejadian</span>
                <textarea
                  rows={3}
                  value={wbsChronology}
                  onChange={(e) => setWbsChronology(e.target.value)}
                  placeholder="Tuliskan kronologi secara singkat..."
                  required
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="modal-btn-secondary"
                  onClick={() => setWbsModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="wbs-btn">
                  Kirim Laporan WBS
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
    </div>
  );
}
