import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Check, Download, FileText, Upload, X } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { publicApi } from '../services/api';
import Modal from '../components/Modal';
import '../styles/portal-publik.css';

// The public endpoints return exactly: steps[{code,name,state}], documents[],
// and an optional paid flag. Nothing else about the applicant is exposed.
function normalizeSteps(steps = []) {
  return steps.map((step, index) => ({
    code: step.code || `STEP_${index + 1}`,
    name: step.name || `Langkah ${index + 1}`,
    state: step.state || 'upcoming'
  }));
}

export default function PortalPublikPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const linkUid = searchParams.get('uid') || '';
  const { isAuthenticated } = useAuth();

  const [regNumber, setRegNumber] = useState('');
  const [contactInput, setContactInput] = useState('');
  const [activeNav, setActiveNav] = useState('lacak');
  const [record, setRecord] = useState(null);
  const [verifiedQuery, setVerifiedQuery] = useState(null);
  const [contactUrl, setContactUrl] = useState('');

  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState(null);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [wbsOpen, setWbsOpen] = useState(false);

  const [uploadFile, setUploadFile] = useState(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadMessage, setUploadMessage] = useState(null);

  const [wbsForm, setWbsForm] = useState({
    categoryCode: 'FRAUD',
    relatedRegistrationNo: '',
    chronology: ''
  });
  const [wbsBusy, setWbsBusy] = useState(false);
  const [wbsMessage, setWbsMessage] = useState(null);

  const [toast, setToast] = useState(null);

  function showToast(message, tone = 'success') {
    setToast({ message, tone });
    window.setTimeout(() => setToast(null), 3600);
  }

  const applyRecord = useCallback((data, registrationNo) => {
    setRecord({
      steps: normalizeSteps(data?.steps),
      documents: Array.isArray(data?.documents) ? data.documents : [],
      paid: Boolean(data?.paid)
    });
    setVerifiedQuery(registrationNo || 'Tautan pelacakan');
  }, []);

  useEffect(() => {
    publicApi
      .getPublicContact()
      .then((res) => {
        if (res?.url) setContactUrl(res.url);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!linkUid) return;
    setLookupBusy(true);
    publicApi
      .getByTrackingLink(linkUid)
      .then((data) => {
        applyRecord(data, 'Tautan pelacakan');
        showToast('Data pengajuan dimuat dari tautan pelacakan.');
      })
      .catch((err) => {
        setLookupError(err?.message || 'Tautan pelacakan tidak dapat dibuka.');
      })
      .finally(() => setLookupBusy(false));
  }, [linkUid, applyRecord]);

  const steps = record?.steps || [];
  const documents = record?.documents || [];
  const currentStep = steps.find((step) => step.state === 'current');
  const doneCount = steps.filter((step) => step.state === 'done').length;

  const headline = useMemo(() => {
    if (!record) return null;
    if (record.paid) return 'Dana sudah dicairkan';
    if (currentStep) return currentStep.name;
    if (steps.length > 0 && doneCount === steps.length) return 'Seluruh langkah selesai';
    return 'Menunggu proses';
  }, [record, currentStep, steps.length, doneCount]);

  async function handleVerify(event) {
    event.preventDefault();
    const reg = regNumber.trim();
    const contact = contactInput.trim();
    setLookupError(null);

    if (!reg || !contact) {
      setLookupError('Nomor pendaftaran dan email/nomor telepon terdaftar wajib diisi.');
      return;
    }

    const payload = contact.includes('@')
      ? { registrationNo: reg, email: contact }
      : { registrationNo: reg, phoneNumber: contact };

    setLookupBusy(true);
    try {
      const data = await publicApi.lookupApplication(payload);
      applyRecord(data, reg);
      showToast(`Status ${reg} berhasil diverifikasi.`);
    } catch (err) {
      setRecord(null);
      setVerifiedQuery(null);
      const status = err?.statusCode;
      if (status === 429) {
        setLookupError(
          'Terlalu banyak percobaan pencarian dari jaringan ini. Tunggu beberapa menit lalu coba lagi.'
        );
      } else if (status === 404) {
        setLookupError(
          'Data tidak ditemukan. Pastikan nomor pendaftaran dan email/nomor telepon persis seperti saat pengajuan.'
        );
      } else {
        setLookupError(err?.message || 'Pencarian gagal. Coba lagi beberapa saat.');
      }
    } finally {
      setLookupBusy(false);
    }
  }

  function handleBackToMain() {
    if (contactUrl) {
      window.open(contactUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    navigate(isAuthenticated ? '/dashboard' : '/login');
  }

  async function handleUploadSubmit(event) {
    event.preventDefault();
    if (!uploadFile) {
      setUploadMessage('Pilih berkas PDF/JPG/PNG lebih dulu.');
      return;
    }
    if (!linkUid) {
      setUploadMessage(
        'Unggahan hanya dapat dilakukan lewat tautan pelacakan resmi yang dikirim ke email Anda.'
      );
      return;
    }
    if (uploadFile.size > 15 * 1024 * 1024) {
      setUploadMessage('Ukuran berkas melebihi 15 MB.');
      return;
    }
    setUploadBusy(true);
    setUploadMessage(null);
    try {
      await publicApi.uploadDocumentByLink(linkUid, uploadFile, uploadFile.name, 'BERKAS_T9');
      setUploadOpen(false);
      setUploadFile(null);
      showToast(`Berkas ${uploadFile.name} berhasil dikirim.`);
      const refreshed = await publicApi.getByTrackingLink(linkUid);
      applyRecord(refreshed, verifiedQuery);
    } catch (err) {
      setUploadMessage(
        err?.message ||
          'Unggahan tidak dapat diterima pada tahap ini. Unggahan dibuka pada Tahap 9 (atau Tahap 10 yang dikembalikan).'
      );
    } finally {
      setUploadBusy(false);
    }
  }

  async function handleWbsSubmit(event) {
    event.preventDefault();
    if (!wbsForm.chronology.trim()) {
      setWbsMessage('Kronologi wajib diisi.');
      return;
    }
    setWbsBusy(true);
    setWbsMessage(null);
    try {
      const res = await publicApi.submitWbsReportJson({
        categoryCode: wbsForm.categoryCode,
        chronology: wbsForm.chronology.trim(),
        relatedRegistrationNo: wbsForm.relatedRegistrationNo.trim() || undefined
      });
      setWbsOpen(false);
      setWbsForm({ categoryCode: 'FRAUD', relatedRegistrationNo: '', chronology: '' });
      showToast(
        `Laporan diterima${res?.ticketCode ? ` dengan kode tiket ${res.ticketCode}` : ''}. Tim kepatuhan akan menindaklanjuti.`
      );
    } catch (err) {
      setWbsMessage(err?.message || 'Laporan gagal dikirim. Coba lagi.');
    } finally {
      setWbsBusy(false);
    }
  }

  function handleOpenDocument(document) {
    const url = publicApi.getPublicDocumentContentUrl(document.previewUrl);
    if (!url) {
      showToast('Tautan berkas tidak tersedia.', 'error');
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
    showToast(`Tautan berkas berlaku ${document.expiresInSeconds || 60} detik.`);
  }

  return (
    <div className="publik-page">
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
                showToast(
                  'Siapkan nomor pendaftaran (HCD/YYYY/NNNN) dan email atau nomor telepon yang Anda pakai saat mengajukan.'
                );
              }}
            >
              Panduan Cara Mengajukan
            </button>
            <button
              type="button"
              className={`publik-nav-link ${activeNav === 'pengaduan' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveNav('pengaduan');
                setWbsOpen(true);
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

      <section className="publik-hero" aria-label="Verifikasi Ganda Portal Publik">
        <div className="publik-hero-inner">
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
                Masukkan Nomor Pendaftaran serta No. Telepon atau Email terdaftar (verifikasi ganda
                tanpa login) untuk memantau status atau mengunggah berkas.
              </span>
              <span className="only-mobile-inline">
                Masukkan Nomor Pendaftaran dan No. Telepon atau Email terdaftar (tanpa login).
              </span>
            </p>

            <form className="publik-verify-form" onSubmit={handleVerify}>
              <input
                type="text"
                className="publik-verify-input"
                value={regNumber}
                onChange={(e) => setRegNumber(e.target.value)}
                placeholder="HCD/2026/0001"
                aria-label="Nomor Pendaftaran"
                autoComplete="off"
              />
              <input
                type="text"
                className="publik-verify-input"
                value={contactInput}
                onChange={(e) => setContactInput(e.target.value)}
                placeholder="Email atau nomor telepon terdaftar"
                aria-label="No. Telepon atau Email Terdaftar"
                autoComplete="off"
              />
              <button type="submit" className="publik-verify-btn" disabled={lookupBusy}>
                <span className="only-desktop-inline">
                  {lookupBusy ? 'Memeriksa…' : 'Verifikasi & Cek'}
                </span>
                <span className="only-tablet-inline">
                  {lookupBusy ? 'Memeriksa…' : 'Verifikasi & Lacak'}
                </span>
                <span className="only-mobile-inline">
                  {lookupBusy ? 'Memeriksa…' : 'Verifikasi & Cek Status'}
                </span>
              </button>
            </form>
          </div>

          <div className="publik-hero-media only-tablet-desktop-block">
            <img
              src="/assets/portal-publik-hero.jpg"
              alt="Tim BSI Maslahat mendampingi pemohon bantuan"
              className="publik-hero-img"
            />
          </div>
        </div>
      </section>

      <main className="publik-main">
        <div className="publik-container">
          {toast ? (
            <div className={`ops-toast ${toast.tone === 'error' ? 'is-error' : ''}`} role="status">
              {toast.tone === 'error' ? <AlertTriangle size={16}  strokeWidth={1.5}/> : <Check size={16}  strokeWidth={1.5}/>}
              <span>{toast.message}</span>
            </div>
          ) : null}

          {lookupError ? (
            <div className="ops-toast is-error" role="alert">
              <AlertTriangle size={16}  strokeWidth={1.5}/>
              <span>{lookupError}</span>
            </div>
          ) : null}

          {!record ? (
            <section className="publik-card" aria-label="Panduan verifikasi">
              <h2 className="publik-card-title">Belum ada pengajuan yang ditampilkan</h2>
              <p className="publik-subcard-desc">
                Masukkan <strong>nomor pendaftaran</strong> (format HCD/YYYY/NNNN) dan{' '}
                <strong>email atau nomor telepon</strong> yang terdaftar pada pengajuan, lalu tekan
                tombol verifikasi. Demi privasi, halaman ini hanya menampilkan lima langkah status
                dan daftar berkas — bukan nama petugas, catatan penilaian, atau skor.
              </p>
              <p className="publik-subcard-desc">
                Jika Anda membuka tautan pelacakan dari email resmi, status akan tampil otomatis di
                halaman ini.
              </p>
            </section>
          ) : (
            <>
              <section className="publik-card" aria-label="Status Pengajuan">
                <div className="publik-card-head only-desktop-flex">
                  <div>
                    <div className="publik-reg-meta">
                      Nomor Pendaftaran: {verifiedQuery} (Terverifikasi Ganda)
                    </div>
                    <h2 className="publik-card-title">{headline}</h2>
                  </div>
                  <span className="publik-stage-badge">
                    {record.paid
                      ? 'Dana sudah dicairkan'
                      : `${doneCount} dari ${steps.length || 5} langkah selesai`}
                  </span>
                </div>

                <h2 className="publik-card-title only-tablet-block">{headline}</h2>

                <div className="publik-good-banner">
                  <p>
                    <strong>
                      {record.paid
                        ? 'Pengajuan Anda sudah selesai dan dana telah dicairkan.'
                        : currentStep
                        ? `Tahap berjalan: ${currentStep.name}.`
                        : 'Pengajuan Anda sedang diproses.'}
                    </strong>
                    <br />
                    Kabar terbaru juga dikirim ke email resmi yang Anda daftarkan. Simpan nomor
                    pendaftaran untuk pengecekan berikutnya.
                  </p>
                </div>

                <div className="publik-steps-desktop only-desktop-grid">
                  {steps.map((step, index) => (
                    <div
                      key={step.code}
                      className={`publik-step-box ${
                        step.state === 'done'
                          ? 'is-done'
                          : step.state === 'current'
                          ? 'is-active'
                          : ''
                      }`}
                    >
                      <div className="publik-step-check">
                        {step.state === 'done' ? <Check size={16} strokeWidth={1.5} /> : index + 1}
                      </div>
                      <div
                        className={`publik-step-kicker ${
                          step.state === 'current' ? 'is-amber' : ''
                        }`}
                      >
                        {index + 1}.{' '}
                        {step.state === 'done'
                          ? 'SELESAI'
                          : step.state === 'current'
                          ? 'BERJALAN'
                          : 'MENUNGGU'}
                      </div>
                      <div className="publik-step-name">{step.name}</div>
                    </div>
                  ))}
                </div>

                <div className="publik-steps-tablet only-tablet-grid">
                  {steps.map((step, index) => (
                    <div
                      key={step.code}
                      className={`publik-step-box ${
                        step.state === 'done' ? 'is-done-light' : ''
                      }`}
                    >
                      <div className="publik-step-inline-kicker">
                        {step.state === 'done' ? <Check size={16} strokeWidth={1.5} /> : null}
                        <span>
                          {index + 1}.{' '}
                          {step.state === 'done'
                            ? 'SELESAI'
                            : step.state === 'current'
                            ? 'BERJALAN'
                            : 'MENUNGGU'}
                        </span>
                      </div>
                      <div className="publik-step-name">{step.name}</div>
                    </div>
                  ))}
                </div>

                <div className="publik-subcards-desktop only-desktop-grid">
                  <div className="publik-subcard">
                    <h3 className="publik-subcard-title">
                      Berkas Pengajuan ({documents.length} berkas)
                    </h3>
                    {documents.length === 0 ? (
                      <p className="publik-subcard-desc">
                        Belum ada berkas yang tercatat pada pengajuan ini.
                      </p>
                    ) : (
                      <div className="publik-doc-list">
                        {documents.map((document) => (
                          <div key={document.id} className="publik-doc-row">
                            <FileText size={16}  strokeWidth={1.5}/>
                            <div className="publik-doc-body">
                              <strong>{document.filename}</strong>
                              <span>{document.category || 'BERKAS'}</span>
                            </div>
                            <button
                              type="button"
                              className="publik-btn-outline"
                              onClick={() => handleOpenDocument(document)}
                            >
                              <Download size={16}  strokeWidth={1.5}/> Lihat
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="publik-subcard">
                    <h3 className="publik-subcard-title">
                      Unggah Berkas Pencairan &amp; Bantuan
                    </h3>
                    <p className="publik-subcard-desc">
                      Unggahan dibuka pada Tahap 9 (berkas pencairan) atau Tahap 10 yang
                      dikembalikan untuk perbaikan. Gunakan tautan pelacakan resmi dari email kami.
                    </p>
                    <button
                      type="button"
                      className="publik-btn-teal"
                      onClick={() => {
                        setUploadMessage(null);
                        setUploadOpen(true);
                      }}
                    >
                      Unggah Berkas Pencairan
                    </button>
                    <button
                      type="button"
                      className="publik-btn-outline publik-btn-full"
                      style={{ marginTop: 8 }}
                      onClick={() => setSupportOpen(true)}
                    >
                      Hubungi Layanan Resmi
                    </button>
                  </div>
                </div>
              </section>

              <section className="publik-card only-mobile-flex" aria-label="Perjalanan Berkas">
                <h3 className="publik-mob-card-title">Perjalanan Berkas Anda</h3>
                <div className="publik-mob-steps">
                  {steps.map((step, index) => (
                    <div key={step.code} className="publik-mob-step-row">
                      <div className="publik-mob-step-left">
                        {step.state === 'done' ? <Check size={16} className="publik-mob-check"  strokeWidth={1.5}/> : null}
                        <span>
                          <strong>
                            {index + 1}. {step.name}
                          </strong>{' '}
                          {step.state === 'current'
                            ? '(berjalan)'
                            : step.state === 'upcoming'
                            ? '(menunggu)'
                            : ''}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="publik-card only-mobile-flex" aria-label="Berkas dan bantuan">
                <h3 className="publik-mob-card-title">Berkas &amp; Bantuan</h3>
                {documents.map((document) => (
                  <button
                    key={document.id}
                    type="button"
                    className="publik-btn-outline publik-btn-full"
                    onClick={() => handleOpenDocument(document)}
                  >
                    <FileText size={16}  strokeWidth={1.5}/> {document.filename}
                  </button>
                ))}
                <button
                  type="button"
                  className="publik-btn-teal publik-btn-full"
                  onClick={() => {
                    setUploadMessage(null);
                    setUploadOpen(true);
                  }}
                >
                  Unggah Berkas Pencairan
                </button>
                <button
                  type="button"
                  className="publik-btn-outline publik-btn-full"
                  onClick={() => setSupportOpen(true)}
                >
                  Tanya ke Layanan Resmi BSIM
                </button>
              </section>
            </>
          )}

          <section className="publik-wbs-card" aria-label="Layanan Bebas Pungutan">
            <span className="publik-wbs-pill">LAYANAN BEBAS PUNGUTAN</span>
            <p className="publik-wbs-text">
              Semua penyaluran BSI Maslahat 100% gratis tanpa potongan. Jika ada oknum meminta
              biaya, segera laporkan.
            </p>
            <button
              type="button"
              className="publik-wbs-btn"
              onClick={() => {
                setWbsMessage(null);
                setWbsForm((prev) => ({ ...prev, relatedRegistrationNo: regNumber.trim() }));
                setWbsOpen(true);
              }}
            >
              Laporkan Pelanggaran (WBS)
            </button>
          </section>

          <footer className="publik-footer only-desktop-flex">
            <div>Portal Lacak Pengajuan Bantuan &nbsp;|&nbsp; BSI Maslahat</div>
            <div>© 2026 BSI Maslahat &nbsp;|&nbsp; bsimaslahat.or.id</div>
          </footer>
        </div>
      </main>

      {uploadOpen ? (
        <Modal
          title="Unggah berkas pencairan"
          subtitle="PDF, JPG, atau PNG maksimal 15 MB. Berkas diterima hanya pada Tahap 9 atau Tahap 10 yang dikembalikan."
          eyebrow="Tahap 9"
          size="narrow"
          onClose={() => setUploadOpen(false)}
        >
          <form className="modal-form-grid" onSubmit={handleUploadSubmit}>
            <label className="modal-field">
              <span>Berkas</span>
              <span
                className="modal-dropzone"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (file) setUploadFile(file);
                }}
              >
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                />
                <Upload size={16} strokeWidth={1.5} aria-hidden="true" />
                <span className="modal-dropzone-title">
                  {uploadFile ? uploadFile.name : 'Letakkan berkas di sini'}
                </span>
                <span className="modal-dropzone-action">
                  {uploadFile ? 'Ganti berkas' : 'Pilih berkas'}
                </span>
                <span className="modal-dropzone-sub">
                  {uploadFile
                    ? `${(uploadFile.size / 1024).toFixed(0)} KB`
                    : 'PDF, JPG, atau PNG. Maksimal 15 MB.'}
                </span>
              </span>
            </label>
            {!linkUid ? (
              <div className="modal-alert is-warning">
                <AlertTriangle size={16}  strokeWidth={1.5}/>
                <span>
                  Halaman ini tidak dibuka dari tautan pelacakan, sehingga unggahan tidak dapat
                  dikirim. Buka tautan dari email resmi kami.
                </span>
              </div>
            ) : null}
            {uploadMessage ? (
              <div className="modal-alert is-danger">
                <AlertTriangle size={16}  strokeWidth={1.5}/>
                <span>{uploadMessage}</span>
              </div>
            ) : null}
            <div className="modal-actions">
              <button
                type="button"
                className="modal-btn-secondary"
                onClick={() => setUploadOpen(false)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="modal-btn-primary"
                disabled={uploadBusy || !linkUid}
              >
                {uploadBusy ? 'Mengirim…' : 'Kirim berkas'}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {supportOpen ? (
        <Modal
          title="Hubungi layanan resmi BSI Maslahat"
          subtitle="Gunakan kanal resmi berikut. Petugas tidak pernah meminta biaya dalam bentuk apa pun."
          eyebrow="Bantuan"
          size="narrow"
          onClose={() => setSupportOpen(false)}
        >
          <div className="modal-alert is-info">
            <Check size={16}  strokeWidth={1.5}/>
            <span>
              {contactUrl
                ? 'Tekan tombol di bawah untuk membuka halaman kontak resmi.'
                : 'Halaman kontak resmi belum dikonfigurasi pada server ini.'}
            </span>
          </div>
          <div className="modal-actions">
            <button
              type="button"
              className="modal-btn-secondary"
              onClick={() => setSupportOpen(false)}
            >
              Tutup
            </button>
            <button
              type="button"
              className="modal-btn-primary"
              disabled={!contactUrl}
              onClick={() => window.open(contactUrl, '_blank', 'noopener,noreferrer')}
            >
              Buka kontak resmi
            </button>
          </div>
        </Modal>
      ) : null}

      {wbsOpen ? (
        <Modal
          title="Laporkan pelanggaran (WBS)"
          subtitle="Laporan diteruskan ke tim kepatuhan. Sertakan kronologi yang jelas agar mudah ditindaklanjuti."
          eyebrow="Whistleblowing System"
          onClose={() => setWbsOpen(false)}
        >
          <form className="modal-form-grid" onSubmit={handleWbsSubmit}>
            <div className="modal-grid-2">
              <label className="modal-field">
                <span>Kategori</span>
                <select
                  value={wbsForm.categoryCode}
                  onChange={(e) => setWbsForm((prev) => ({ ...prev, categoryCode: e.target.value }))}
                >
                  <option value="FRAUD">Fraud / kecurangan</option>
                  <option value="PEMAKSAAAN">Pemaksaan / pungutan</option>
                  <option value="PELANGGARAN_PROSEDUR">Pelanggaran prosedur</option>
                  <option value="LAINNYA">Lainnya</option>
                </select>
              </label>
              <label className="modal-field">
                <span>Nomor pendaftaran terkait (opsional)</span>
                <input
                  type="text"
                  value={wbsForm.relatedRegistrationNo}
                  onChange={(e) =>
                    setWbsForm((prev) => ({ ...prev, relatedRegistrationNo: e.target.value }))
                  }
                  placeholder="HCD/2026/0001"
                />
              </label>
            </div>
            <label className="modal-field">
              <span>Kronologi (wajib)</span>
              <textarea
                rows={4}
                value={wbsForm.chronology}
                onChange={(e) => setWbsForm((prev) => ({ ...prev, chronology: e.target.value }))}
                placeholder="Jelaskan waktu, tempat, dan pihak yang terlibat."
                required
              />
            </label>
            {wbsMessage ? (
              <div className="modal-alert is-danger">
                <AlertTriangle size={16}  strokeWidth={1.5}/>
                <span>{wbsMessage}</span>
              </div>
            ) : null}
            <div className="modal-actions">
              <button type="button" className="modal-btn-secondary" onClick={() => setWbsOpen(false)}>
                Batal
              </button>
              <button type="submit" className="modal-btn-primary" disabled={wbsBusy}>
                {wbsBusy ? 'Mengirim…' : 'Kirim laporan'}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
