import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Download, FileText, Upload } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { publicApi } from '../services/api';
import Modal from '../components/Modal';
import Button from '../components/Button';
import ConfirmDialog from '../components/ConfirmDialog';
import Form from '../components/Form';
import FormField from '../components/FormField';
import InlineAlert from '../components/InlineAlert';
import StatusBadge from '../components/StatusBadge';
import { ErrorStateCard, LoadingStateCard } from '../components/UiStateCards';
import '../styles/portal-publik.css';

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const ALLOWED_EXT = /\.(pdf|jpe?g|png)$/i;
const REG_PATTERN = /^HCD\/\d{4}\/\d+$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WBS_CATEGORIES = {
  FRAUD: 'Fraud atau kecurangan',
  PEMAKSAAAN: 'Pemaksaan atau pungutan',
  PELANGGARAN_PROSEDUR: 'Pelanggaran prosedur',
  LAINNYA: 'Lainnya'
};
const EMPTY_WBS = {
  categoryCode: 'FRAUD',
  relatedRegistrationNo: '',
  chronology: ''
};
const HOW_IT_WORKS = [
  {
    title: 'Siapkan nomor dan kontak',
    detail: 'Pakai nomor HCD/YYYY/NNNN serta email atau telepon saat pengajuan.'
  },
  {
    title: 'Tekan Cek status',
    detail: 'Tidak perlu login. Halaman ini hanya membuka data setelah dicek.'
  },
  {
    title: 'Lihat tahap berjalan',
    detail: 'Lima langkah publik tampil berurutan, dari selesai hingga menunggu.'
  },
  {
    title: 'Lengkapi berkas jika diminta',
    detail: 'Unggahan memakai tautan pelacakan resmi dari email BSI Maslahat.'
  },
  {
    title: 'Simpan nomor pendaftaran',
    detail: 'Gunakan nomor yang sama untuk pengecekan berikutnya.'
  }
];

function normalizeSteps(steps = []) {
  return steps.map((step, index) => ({
    code: step.code || `STEP_${index + 1}`,
    name: step.name || `Langkah ${index + 1}`,
    state: step.state || 'upcoming'
  }));
}

function stepStateLabel(state) {
  if (state === 'done') return 'Selesai';
  if (state === 'current') return 'Berjalan';
  return 'Menunggu';
}

function publicError(err, fallback) {
  const message = String(err?.message || err || '').trim();
  if (!message || /\/api\/|https?:\/\//i.test(message)) return fallback;
  return message;
}

function toSummary(errors) {
  return Object.entries(errors).map(([id, message]) => ({ id, message }));
}

function formatFileSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function lookupFieldErrors(regNumber, contactInput, { requireEmpty = true } = {}) {
  const errors = {};
  const reg = regNumber.trim();
  const contact = contactInput.trim();

  if (!reg) {
    if (requireEmpty) errors['publik-reg'] = 'Nomor pendaftaran wajib diisi.';
  } else if (!REG_PATTERN.test(reg)) {
    errors['publik-reg'] = 'Gunakan format HCD/YYYY/NNNN, contoh HCD/2026/0001.';
  }

  if (!contact) {
    if (requireEmpty) {
      errors['publik-contact'] = 'Email atau nomor telepon terdaftar wajib diisi.';
    }
  } else if (contact.includes('@')) {
    if (!EMAIL_PATTERN.test(contact)) {
      errors['publik-contact'] = 'Email belum sesuai. Contoh: nama@contoh.id.';
    }
  } else {
    const digits = contact.replace(/[^\d]/g, '');
    if (digits.length < 8 || digits.length > 15) {
      errors['publik-contact'] =
        'Nomor telepon belum sesuai. Isi 8 sampai 15 digit, atau gunakan email terdaftar.';
    }
  }

  return errors;
}

function fileFieldError(file, { requireEmpty = true } = {}) {
  if (!file) {
    return requireEmpty ? 'Pilih berkas PDF, JPG, atau PNG lebih dulu.' : '';
  }
  if (!ALLOWED_EXT.test(file.name)) {
    return `${file.name} bukan PDF, JPG, atau PNG. Pilih berkas dengan salah satu format itu.`;
  }
  if (file.size > MAX_FILE_BYTES) {
    return `${file.name} berukuran ${formatFileSize(file.size)}. Batas unggahan 15 MB.`;
  }
  return '';
}

function wbsFieldErrors(form, { requireEmpty = true } = {}) {
  const errors = {};
  if (!form.categoryCode) {
    errors['publik-wbs-category'] = 'Kategori laporan wajib dipilih.';
  }
  const related = form.relatedRegistrationNo.trim();
  if (related && !REG_PATTERN.test(related)) {
    errors['publik-wbs-reg'] = 'Gunakan format HCD/YYYY/NNNN, atau kosongkan jika tidak terkait.';
  }
  if (!form.chronology.trim()) {
    if (requireEmpty) errors['publik-wbs-chrono'] = 'Kronologi wajib diisi.';
  } else if (form.chronology.trim().length < 20) {
    errors['publik-wbs-chrono'] =
      'Kronologi terlalu singkat. Tuliskan waktu, tempat, dan pihak yang terlibat.';
  }
  return errors;
}

export default function PortalPublikPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const linkUid = searchParams.get('uid') || '';
  const { isAuthenticated } = useAuth();
  const allowLeaveRef = useRef(false);

  const [regNumber, setRegNumber] = useState('');
  const [contactInput, setContactInput] = useState('');
  const [lookupErrors, setLookupErrors] = useState({});
  const [lookupSummary, setLookupSummary] = useState([]);
  const [activeNav, setActiveNav] = useState('lacak');
  const [guideOpen, setGuideOpen] = useState(false);
  const [record, setRecord] = useState(null);
  const [verifiedQuery, setVerifiedQuery] = useState(null);
  const [contactUrl, setContactUrl] = useState('');

  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState(null);
  const [linkError, setLinkError] = useState(null);
  const [documentError, setDocumentError] = useState(null);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [wbsOpen, setWbsOpen] = useState(false);

  const [uploadFile, setUploadFile] = useState(null);
  const [uploadErrors, setUploadErrors] = useState({});
  const [uploadSummary, setUploadSummary] = useState([]);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadMessage, setUploadMessage] = useState(null);

  const [wbsForm, setWbsForm] = useState(EMPTY_WBS);
  const [wbsBaseline, setWbsBaseline] = useState(EMPTY_WBS);
  const [wbsErrors, setWbsErrors] = useState({});
  const [wbsSummary, setWbsSummary] = useState([]);
  const [wbsBusy, setWbsBusy] = useState(false);
  const [wbsMessage, setWbsMessage] = useState(null);

  const [toast, setToast] = useState(null);
  const [confirmUpload, setConfirmUpload] = useState(false);
  const [confirmWbs, setConfirmWbs] = useState(false);
  const [discardTarget, setDiscardTarget] = useState(null);
  const [leaveTarget, setLeaveTarget] = useState(null);

  const uploadDirty = Boolean(uploadFile);
  const wbsDirty = useMemo(
    () => JSON.stringify(wbsForm) !== JSON.stringify(wbsBaseline),
    [wbsForm, wbsBaseline]
  );
  const pageDirty = uploadDirty || wbsDirty;

  function showToast(message) {
    setToast(message);
    window.setTimeout(() => setToast(null), 3600);
  }

  const applyRecord = useCallback((data, registrationNo) => {
    setRecord({
      steps: normalizeSteps(data?.steps),
      documents: Array.isArray(data?.documents) ? data.documents : [],
      paid: Boolean(data?.paid)
    });
    setVerifiedQuery(registrationNo || 'Tautan pelacakan');
    setLinkError(null);
    setLookupError(null);
  }, []);

  const loadTrackingLink = useCallback(() => {
    if (!linkUid) return;
    setLookupBusy(true);
    setLinkError(null);
    publicApi
      .getByTrackingLink(linkUid)
      .then((data) => {
        applyRecord(data, 'Tautan pelacakan');
        showToast('Data pengajuan dimuat dari tautan pelacakan.');
      })
      .catch((err) => {
        setRecord(null);
        setVerifiedQuery(null);
        setLinkError(
          publicError(err, 'Tautan pelacakan tidak dapat dibuka. Minta tautan baru ke layanan resmi.')
        );
      })
      .finally(() => setLookupBusy(false));
  }, [linkUid, applyRecord]);

  useEffect(() => {
    publicApi
      .getPublicContact()
      .then((res) => {
        if (res?.url) setContactUrl(res.url);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadTrackingLink();
  }, [loadTrackingLink]);

  useEffect(() => {
    setLookupSummary(toSummary(lookupErrors));
  }, [lookupErrors]);

  useEffect(() => {
    setUploadSummary(toSummary(uploadErrors));
  }, [uploadErrors]);

  useEffect(() => {
    setWbsSummary(toSummary(wbsErrors));
  }, [wbsErrors]);

  useEffect(() => {
    if (!pageDirty) return undefined;
    function onBeforeUnload(event) {
      if (allowLeaveRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [pageDirty]);

  useEffect(() => {
    if (!pageDirty) return undefined;
    function onClick(event) {
      if (allowLeaveRef.current) return;
      const link = event.target.closest?.('a[href]');
      if (!link) return;
      const href = link.getAttribute('href');
      if (!href || href.startsWith('#') || link.target === '_blank') return;
      if (/^https?:\/\//i.test(href) && !href.startsWith(window.location.origin)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setLeaveTarget(href);
    }
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [pageDirty]);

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

  function updateLookupField(name, value) {
    if (name === 'reg') setRegNumber(value);
    else setContactInput(value);
    const nextReg = name === 'reg' ? value : regNumber;
    const nextContact = name === 'contact' ? value : contactInput;
    setLookupErrors((prev) => {
      const next = { ...prev };
      const id = name === 'reg' ? 'publik-reg' : 'publik-contact';
      if (!next[id]) return prev;
      const checked = lookupFieldErrors(nextReg, nextContact, { requireEmpty: false });
      if (checked[id]) next[id] = checked[id];
      else delete next[id];
      return next;
    });
  }

  function blurLookupField(name) {
    const checked = lookupFieldErrors(regNumber, contactInput, { requireEmpty: false });
    const id = name === 'reg' ? 'publik-reg' : 'publik-contact';
    setLookupErrors((prev) => {
      const next = { ...prev };
      if (checked[id]) next[id] = checked[id];
      else delete next[id];
      return next;
    });
  }

  async function handleVerify() {
    const errors = lookupFieldErrors(regNumber, contactInput);
    setLookupErrors(errors);
    setLookupError(null);
    if (Object.keys(errors).length) return;

    const reg = regNumber.trim();
    const contact = contactInput.trim();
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
          'Data tidak ditemukan. Pastikan nomor pendaftaran dan email atau nomor telepon sama seperti saat pengajuan.'
        );
      } else {
        setLookupError(publicError(err, 'Pencarian gagal. Coba lagi beberapa saat.'));
      }
    } finally {
      setLookupBusy(false);
    }
  }

  function requestLeave(target) {
    if (pageDirty) {
      setLeaveTarget(target);
      return;
    }
    finishLeave(target);
  }

  function finishLeave(target) {
    allowLeaveRef.current = true;
    setLeaveTarget(null);
    setUploadFile(null);
    setWbsForm(EMPTY_WBS);
    setWbsBaseline(EMPTY_WBS);
    if (target === 'back') {
      if (contactUrl) {
        window.open(contactUrl, '_blank', 'noopener,noreferrer');
        allowLeaveRef.current = false;
        return;
      }
      navigate(isAuthenticated ? '/dashboard' : '/login');
      return;
    }
    if (typeof target === 'string' && target.startsWith('/')) {
      navigate(target);
    }
  }

  function handleBackToMain() {
    if (contactUrl) {
      window.open(contactUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    requestLeave('back');
  }

  function openUpload() {
    setUploadMessage(null);
    setUploadErrors({});
    setUploadOpen(true);
  }

  function requestCloseUpload() {
    if (uploadBusy) return;
    if (uploadDirty) {
      setUploadOpen(false);
      setDiscardTarget('upload');
      return;
    }
    setUploadOpen(false);
    setUploadErrors({});
    setUploadMessage(null);
  }

  function applyUploadFile(file) {
    setUploadFile(file);
    setUploadMessage(null);
    const message = fileFieldError(file, { requireEmpty: false });
    setUploadErrors(message ? { 'publik-upload-file': message } : {});
  }

  function handleUploadSubmit() {
    const message = fileFieldError(uploadFile);
    const errors = message ? { 'publik-upload-file': message } : {};
    if (!linkUid) {
      errors['publik-upload-file'] =
        errors['publik-upload-file'] ||
        'Unggahan hanya dapat dilakukan lewat tautan pelacakan resmi yang dikirim ke email Anda.';
    }
    setUploadErrors(errors);
    setUploadMessage(null);
    if (Object.keys(errors).length) return;
    setUploadOpen(false);
    setConfirmUpload(true);
  }

  async function confirmUploadSubmit() {
    if (!uploadFile || !linkUid) return;
    setUploadBusy(true);
    setUploadMessage(null);
    try {
      await publicApi.uploadDocumentByLink(linkUid, uploadFile, uploadFile.name, 'BERKAS_T9');
      setConfirmUpload(false);
      setUploadFile(null);
      setUploadErrors({});
      showToast(`Berkas ${uploadFile.name} berhasil dikirim.`);
      const refreshed = await publicApi.getByTrackingLink(linkUid);
      applyRecord(refreshed, verifiedQuery);
    } catch (err) {
      setConfirmUpload(false);
      setUploadOpen(true);
      setUploadMessage(
        publicError(
          err,
          'Unggahan tidak dapat diterima pada tahap ini. Unggahan dibuka pada tahap 9, atau tahap 10 yang dikembalikan.'
        )
      );
    } finally {
      setUploadBusy(false);
    }
  }

  function openWbs(prefillRegistration = '') {
    const related = REG_PATTERN.test(prefillRegistration) ? prefillRegistration : '';
    const next = {
      ...EMPTY_WBS,
      relatedRegistrationNo: related
    };
    setWbsForm(next);
    setWbsBaseline(next);
    setWbsErrors({});
    setWbsMessage(null);
    setWbsOpen(true);
  }

  function requestCloseWbs() {
    if (wbsBusy) return;
    if (wbsDirty) {
      setWbsOpen(false);
      setDiscardTarget('wbs');
      return;
    }
    setWbsOpen(false);
    setWbsErrors({});
    setWbsMessage(null);
  }

  function updateWbsField(name, value) {
    setWbsForm((prev) => ({ ...prev, [name]: value }));
    setWbsErrors((prev) => {
      const id =
        name === 'categoryCode'
          ? 'publik-wbs-category'
          : name === 'relatedRegistrationNo'
            ? 'publik-wbs-reg'
            : 'publik-wbs-chrono';
      if (!prev[id]) return prev;
      const nextForm = { ...wbsForm, [name]: value };
      const checked = wbsFieldErrors(nextForm, { requireEmpty: false });
      const next = { ...prev };
      if (checked[id]) next[id] = checked[id];
      else delete next[id];
      return next;
    });
  }

  function blurWbsField(name) {
    const checked = wbsFieldErrors(wbsForm, { requireEmpty: false });
    const id =
      name === 'categoryCode'
        ? 'publik-wbs-category'
        : name === 'relatedRegistrationNo'
          ? 'publik-wbs-reg'
          : 'publik-wbs-chrono';
    setWbsErrors((prev) => {
      const next = { ...prev };
      if (checked[id]) next[id] = checked[id];
      else delete next[id];
      return next;
    });
  }

  function handleWbsSubmit() {
    const errors = wbsFieldErrors(wbsForm);
    setWbsErrors(errors);
    setWbsMessage(null);
    if (Object.keys(errors).length) return;
    setWbsOpen(false);
    setConfirmWbs(true);
  }

  async function confirmWbsSubmit() {
    setWbsBusy(true);
    setWbsMessage(null);
    try {
      const res = await publicApi.submitWbsReportJson({
        categoryCode: wbsForm.categoryCode,
        chronology: wbsForm.chronology.trim(),
        relatedRegistrationNo: wbsForm.relatedRegistrationNo.trim() || undefined
      });
      setConfirmWbs(false);
      setWbsForm(EMPTY_WBS);
      setWbsBaseline(EMPTY_WBS);
      setWbsErrors({});
      showToast(
        `Laporan diterima${res?.ticketCode ? ` dengan kode tiket ${res.ticketCode}` : ''}. Tim kepatuhan akan menindaklanjuti.`
      );
    } catch (err) {
      setConfirmWbs(false);
      setWbsOpen(true);
      setWbsMessage(publicError(err, 'Laporan gagal dikirim. Coba lagi.'));
    } finally {
      setWbsBusy(false);
    }
  }

  function handleOpenDocument(document) {
    const url = publicApi.getPublicDocumentContentUrl(document.previewUrl);
    if (!url) {
      setDocumentError('Tautan berkas tidak tersedia. Muat ulang status, lalu buka berkas lagi.');
      return;
    }
    setDocumentError(null);
    window.open(url, '_blank', 'noopener,noreferrer');
    showToast(`Tautan berkas berlaku ${document.expiresInSeconds || 60} detik.`);
  }

  function discardDraft() {
    if (discardTarget === 'upload') {
      setUploadFile(null);
      setUploadErrors({});
      setUploadMessage(null);
      setUploadOpen(false);
    }
    if (discardTarget === 'wbs') {
      setWbsForm(wbsBaseline);
      setWbsErrors({});
      setWbsMessage(null);
      setWbsOpen(false);
    }
    setDiscardTarget(null);
  }

  const statusTone = record?.paid ? 'done' : currentStep ? 'warning' : 'neutral';
  const statusLabel = record?.paid
    ? 'Dana sudah dicairkan'
    : `${doneCount} dari ${steps.length || 5} langkah selesai`;
  const showStatusRegion = Boolean(record || lookupBusy || lookupError || linkError);

  function resetLookup() {
    setRecord(null);
    setVerifiedQuery(null);
    setLookupError(null);
    setLinkError(null);
    setDocumentError(null);
    setRegNumber('');
    setContactInput('');
    setLookupErrors({});
    window.setTimeout(() => document.getElementById('publik-reg')?.focus(), 0);
  }

  return (
    <div className="publik-page">
      <header className="publik-topbar">
        <div className="publik-topbar-inner">
          <div className="publik-brand-group">
            <BrandLogo variant="compact" />
            <span className="publik-brand-pipe" aria-hidden="true">
              |
            </span>
            <span className="publik-brand-sub">Lacak pengajuan bantuan</span>
          </div>

          <nav className="publik-nav" aria-label="Menu portal publik">
            <button
              type="button"
              className={`publik-nav-link ${activeNav === 'lacak' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveNav('lacak');
                setGuideOpen(false);
              }}
            >
              Lacak pengajuan
            </button>
            <button
              type="button"
              className={`publik-nav-link ${activeNav === 'panduan' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveNav('panduan');
                setGuideOpen(true);
              }}
            >
              Panduan cara mengajukan
            </button>
            <button
              type="button"
              className={`publik-nav-link ${activeNav === 'pengaduan' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveNav('pengaduan');
                openWbs(regNumber.trim());
              }}
            >
              Layanan pengaduan
            </button>
          </nav>

          <button type="button" className="publik-ext-btn" onClick={handleBackToMain}>
            Ke bsimaslahat.or.id
          </button>
        </div>
      </header>

      <section className="publik-hero" aria-label="Verifikasi ganda portal publik">
        <div className="publik-hero-inner">
          <div className="publik-hero-copy">
            <p className="publik-hero-kicker">Portal publik BSI Maslahat</p>
            <h1 className="publik-hero-title">Lacak pencairan bantuan Anda</h1>
            <p className="publik-hero-sub">
              Masukkan nomor pendaftaran dan email atau telepon terdaftar. Status tahap dan berkas
              tampil setelah dicek. Tidak perlu login.
            </p>

            <Form
              className="publik-verify-form"
              errors={lookupSummary}
              summaryTitle="Periksa isian pencarian"
              submitting={lookupBusy}
              onSubmit={handleVerify}
            >
              <div className="publik-verify-fields">
                <FormField
                  id="publik-reg"
                  label="Nomor pendaftaran"
                  required
                  helper="Format HCD/YYYY/NNNN, contoh HCD/2026/0001."
                  error={lookupErrors['publik-reg']}
                >
                  <input
                    type="text"
                    className="ui-input publik-reg-input"
                    value={regNumber}
                    onChange={(e) => updateLookupField('reg', e.target.value)}
                    onBlur={() => blurLookupField('reg')}
                    placeholder="HCD/2026/0001"
                    autoComplete="off"
                    spellCheck="false"
                  />
                </FormField>
                <FormField
                  id="publik-contact"
                  label="Email atau nomor telepon"
                  required
                  helper="Pakai email atau nomor telepon yang sama seperti saat pengajuan."
                  error={lookupErrors['publik-contact']}
                >
                  <input
                    type="text"
                    className="ui-input"
                    value={contactInput}
                    onChange={(e) => updateLookupField('contact', e.target.value)}
                    onBlur={() => blurLookupField('contact')}
                    placeholder="nama@contoh.id atau 08xxxxxxxxxx"
                    autoComplete="off"
                  />
                </FormField>
              </div>
              <Button
                type="submit"
                variant="primary"
                loading={lookupBusy}
                pendingLabel="Memeriksa…"
              >
                Cek status
              </Button>
            </Form>
          </div>

          <div className="publik-hero-media">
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
            <div className="ops-toast" role="status">
              <Check size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>{toast}</span>
            </div>
          ) : null}

          {guideOpen ? (
            <InlineAlert
              tone="info"
              title="Siapkan dua data sebelum mencari"
              recovery="Setelah kedua kolom terisi, tekan Cek status. Jika Anda membuka tautan dari email resmi, status tampil otomatis."
            >
              Siapkan nomor pendaftaran HCD/YYYY/NNNN dan email atau nomor telepon yang Anda pakai
              saat mengajukan.
            </InlineAlert>
          ) : null}

          {!showStatusRegion ? (
            <section className="publik-howto" aria-label="Cara kerja pelacakan">
              <div className="publik-howto-head">
                <h2 className="publik-howto-title">Cara kerja pelacakan</h2>
                <p className="publik-howto-lead">
                  Lima langkah singkat sebelum status pengajuan ditampilkan.
                </p>
              </div>
              <ol className="publik-howto-list">
                {HOW_IT_WORKS.map((item, index) => (
                  <li key={item.title} className="publik-howto-item">
                    <span className="publik-howto-index">{index + 1}</span>
                    <div>
                      <p className="publik-howto-name">{item.title}</p>
                      <p className="publik-howto-detail">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="publik-privacy-note">
                Halaman ini hanya menampilkan lima langkah status dan daftar berkas. Nama petugas,
                catatan penilaian, dan skor tidak ditampilkan.
              </p>
            </section>
          ) : null}

          {showStatusRegion ? (
            <section className="publik-result" aria-live="polite" aria-label="Hasil pelacakan">
              {lookupError ? (
                <InlineAlert
                  tone="error"
                  title="Pencarian belum berhasil"
                  recovery="Periksa nomor pendaftaran dan kontak terdaftar, lalu tekan Cek status lagi."
                  actionLabel="Coba lagi"
                  onAction={handleVerify}
                >
                  {lookupError}
                </InlineAlert>
              ) : null}

              {documentError ? (
                <InlineAlert
                  tone="error"
                  title="Berkas belum dapat dibuka"
                  recovery="Muat ulang status pengajuan, lalu tekan Lihat pada berkas yang sama."
                >
                  {documentError}
                </InlineAlert>
              ) : null}

              {lookupBusy && !record ? (
                <LoadingStateCard
                  title="Memeriksa status pengajuan"
                  description="Mohon tunggu sebentar. Jangan tutup halaman ini."
                  progress={48}
                />
              ) : null}

              {linkError && !record ? (
                <ErrorStateCard
                  title="Tautan pelacakan belum dapat dibuka"
                  description={linkError}
                  recovery="Buka ulang tautan dari email resmi, atau cari dengan nomor pendaftaran dan kontak terdaftar."
                  actionLabel="Coba lagi"
                  onRetry={loadTrackingLink}
                />
              ) : null}

              {record ? (
                <article className="publik-card publik-status-card">
                  <div className="publik-card-head">
                    <div>
                      <p className="publik-reg-meta">
                        Nomor pendaftaran{' '}
                        <span className="publik-reg-id">{verifiedQuery}</span>
                      </p>
                      <h2 className="publik-card-title">{headline}</h2>
                    </div>
                    <StatusBadge tone={statusTone}>{statusLabel}</StatusBadge>
                  </div>

                  <p className="publik-good-banner">
                    {record.paid
                      ? 'Pengajuan Anda sudah selesai dan dana telah dicairkan.'
                      : currentStep
                        ? `Tahap berjalan: ${currentStep.name}. Pengajuan masih diproses pada langkah ini.`
                        : 'Pengajuan Anda sedang diproses.'}{' '}
                    Kabar terbaru juga dikirim ke email resmi yang Anda daftarkan.
                  </p>

                  <ol className="publik-track" aria-label="Lima tahap pencairan">
                    {steps.map((step, index) => (
                      <li
                        key={step.code}
                        className={`publik-track-step ${
                          step.state === 'done'
                            ? 'is-done'
                            : step.state === 'current'
                              ? 'is-current'
                              : 'is-upcoming'
                        }`}
                        aria-current={step.state === 'current' ? 'step' : undefined}
                      >
                        <span className="publik-track-marker" aria-hidden="true">
                          {step.state === 'done' ? (
                            <Check size={16} strokeWidth={1.5} />
                          ) : (
                            index + 1
                          )}
                        </span>
                        <span className="publik-track-kicker">
                          {index + 1}. {stepStateLabel(step.state)}
                        </span>
                        <span className="publik-track-name">{step.name}</span>
                      </li>
                    ))}
                  </ol>

                  <div className="publik-status-grid">
                    <div className="publik-subcard">
                      <h3 className="publik-subcard-title">
                        Berkas pengajuan, {documents.length} berkas
                      </h3>
                      {documents.length === 0 ? (
                        <p className="publik-subcard-desc">
                          Belum ada berkas yang tercatat pada pengajuan ini.
                        </p>
                      ) : (
                        <div className="publik-doc-list">
                          {documents.map((document) => (
                            <div key={document.id} className="publik-doc-row">
                              <FileText size={16} strokeWidth={1.5} aria-hidden="true" />
                              <div className="publik-doc-body">
                                <strong title={document.filename}>{document.filename}</strong>
                                <span>{document.category || 'Berkas'}</span>
                              </div>
                              <Button
                                variant="secondary"
                                onClick={() => handleOpenDocument(document)}
                              >
                                <Download size={16} strokeWidth={1.5} aria-hidden="true" /> Lihat
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="publik-subcard">
                      <h3 className="publik-subcard-title">Unggah berkas pencairan dan bantuan</h3>
                      <p className="publik-subcard-desc">
                        Unggahan dibuka pada tahap 9 untuk berkas pencairan, atau tahap 10 yang
                        dikembalikan untuk perbaikan. Gunakan tautan pelacakan resmi dari email kami.
                      </p>
                      <div className="publik-subcard-actions">
                        <Button variant="primary" onClick={openUpload}>
                          Unggah berkas pencairan
                        </Button>
                        <Button variant="secondary" onClick={() => setSupportOpen(true)}>
                          Hubungi layanan resmi
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="publik-status-foot">
                    <p className="publik-privacy-note">
                      Nama petugas, catatan penilaian, dan skor tidak ditampilkan di halaman publik
                      ini.
                    </p>
                    <Button variant="secondary" onClick={resetLookup}>
                      Cek nomor lain
                    </Button>
                  </div>
                </article>
              ) : null}

              {lookupError || (linkError && !record) ? (
                <div className="publik-status-foot">
                  <Button variant="secondary" onClick={resetLookup}>
                    Cek nomor lain
                  </Button>
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
      </main>

      <footer className="publik-footer">
        <div className="publik-footer-inner">
          <section className="publik-footer-block" aria-label="Layanan bebas pungutan">
            <h2 className="publik-footer-title">Layanan bebas pungutan</h2>
            <p className="publik-footer-text">
              Semua penyaluran BSI Maslahat 100% gratis tanpa potongan. Jika ada oknum meminta
              biaya, segera laporkan.
            </p>
            <Button variant="secondary" onClick={() => openWbs(regNumber.trim())}>
              Laporkan pelanggaran
            </Button>
          </section>

          <section className="publik-footer-block" aria-label="Bantuan pelacakan">
            <h2 className="publik-footer-title">Bantuan</h2>
            <div className="publik-footer-links">
              <button
                type="button"
                className="publik-footer-link"
                onClick={() => {
                  setActiveNav('panduan');
                  setGuideOpen(true);
                  document.getElementById('publik-reg')?.focus();
                }}
              >
                Panduan cara mengajukan
              </button>
              <button
                type="button"
                className="publik-footer-link"
                onClick={() => setSupportOpen(true)}
              >
                Hubungi layanan resmi
              </button>
              <button type="button" className="publik-footer-link" onClick={handleBackToMain}>
                Ke bsimaslahat.or.id
              </button>
            </div>
          </section>

          <section className="publik-footer-block" aria-label="Privasi pelacakan">
            <h2 className="publik-footer-title">Privasi pelacakan</h2>
            <p className="publik-footer-text">
              Status publik hanya menampilkan tahap dan berkas. Nama petugas, catatan penilaian, dan
              skor tidak ditampilkan.
            </p>
          </section>
        </div>
        <div className="publik-footer-brand">
          <span>Portal lacak pengajuan bantuan, BSI Maslahat</span>
          <span>2026 BSI Maslahat, bsimaslahat.or.id</span>
        </div>
      </footer>

      {uploadOpen ? (
        <Modal
          title="Unggah berkas pencairan"
          subtitle="PDF, JPG, atau PNG maksimal 15 MB. Berkas diterima hanya pada tahap 9 atau tahap 10 yang dikembalikan."
          eyebrow="Tahap 9"
          tone="primary"
          size="narrow"
          onClose={requestCloseUpload}
          closeOnBackdrop={false}
        >
          <Form
            className="modal-form-grid"
            errors={uploadSummary}
            summaryTitle="Periksa berkas unggahan"
            submitting={uploadBusy}
            onSubmit={handleUploadSubmit}
          >
            <FormField
              id="publik-upload-file"
              label="Berkas"
              required
              helper="Pilih berkas, atau letakkan berkas pada area di bawah. Maksimal 15 MB."
              error={uploadErrors['publik-upload-file']}
            >
              <input
                type="file"
                className="ui-input publik-file-input"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => applyUploadFile(e.target.files?.[0] || null)}
              />
            </FormField>
            <span
              className="modal-dropzone"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) applyUploadFile(file);
              }}
            >
              <Upload size={16} strokeWidth={1.5} aria-hidden="true" />
              <span className="modal-dropzone-title">
                {uploadFile ? uploadFile.name : 'Letakkan berkas di sini'}
              </span>
              <span className="modal-dropzone-action">
                {uploadFile ? 'Ganti berkas lewat pemilih di atas' : 'Atau pilih berkas di atas'}
              </span>
              <span className="modal-dropzone-sub">
                {uploadFile
                  ? formatFileSize(uploadFile.size)
                  : 'PDF, JPG, atau PNG. Maksimal 15 MB.'}
              </span>
            </span>
            {!linkUid ? (
              <InlineAlert
                tone="warning"
                title="Unggahan membutuhkan tautan pelacakan"
                recovery="Buka tautan dari email resmi kami, lalu unggah berkas dari halaman itu."
              >
                Halaman ini tidak dibuka dari tautan pelacakan, sehingga unggahan tidak dapat
                dikirim.
              </InlineAlert>
            ) : null}
            {uploadMessage ? (
              <InlineAlert
                tone="error"
                title="Unggahan belum terkirim"
                recovery="Periksa jenis dan ukuran berkas, lalu kirim lagi jika tahap unggahan sudah dibuka."
              >
                {uploadMessage}
              </InlineAlert>
            ) : null}
            <div className="modal-actions">
              <Button variant="secondary" onClick={requestCloseUpload}>
                Batal (Esc)
              </Button>
              <Button type="submit" variant="primary" loading={uploadBusy} pendingLabel="Mengirim…">
                Kirim berkas
              </Button>
            </div>
          </Form>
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
          <InlineAlert
            tone="info"
            title="Kanal resmi"
            recovery={
              contactUrl
                ? 'Tekan Buka kontak resmi untuk membuka halaman kontak di tab baru.'
                : 'Coba lagi nanti, atau gunakan tautan pelacakan dari email resmi.'
            }
          >
            {contactUrl
              ? 'Halaman kontak resmi siap dibuka.'
              : 'Halaman kontak resmi belum dikonfigurasi pada server ini.'}
          </InlineAlert>
          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setSupportOpen(false)}>
              Tutup
            </Button>
            <Button
              variant="primary"
              disabled={!contactUrl}
              onClick={() => window.open(contactUrl, '_blank', 'noopener,noreferrer')}
            >
              Buka kontak resmi
            </Button>
          </div>
        </Modal>
      ) : null}

      {wbsOpen ? (
        <Modal
          title="Laporkan pelanggaran"
          subtitle="Laporan diteruskan ke tim kepatuhan. Sertakan kronologi yang jelas agar mudah ditindaklanjuti."
          eyebrow="Layanan pengaduan"
          tone="primary"
          onClose={requestCloseWbs}
          closeOnBackdrop={false}
        >
          <Form
            className="modal-form-grid"
            errors={wbsSummary}
            summaryTitle="Periksa isian laporan"
            submitting={wbsBusy}
            onSubmit={handleWbsSubmit}
          >
            <div className="modal-grid-2">
              <FormField
                id="publik-wbs-category"
                label="Kategori"
                required
                helper="Pilih jenis pelanggaran yang paling sesuai."
                error={wbsErrors['publik-wbs-category']}
              >
                <select
                  className="ui-select"
                  value={wbsForm.categoryCode}
                  onChange={(e) => updateWbsField('categoryCode', e.target.value)}
                  onBlur={() => blurWbsField('categoryCode')}
                >
                  {Object.entries(WBS_CATEGORIES).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField
                id="publik-wbs-reg"
                label="Nomor pendaftaran terkait"
                optional
                helper="Format HCD/YYYY/NNNN jika laporan terkait satu pengajuan."
                error={wbsErrors['publik-wbs-reg']}
              >
                <input
                  type="text"
                  className="ui-input"
                  value={wbsForm.relatedRegistrationNo}
                  onChange={(e) => updateWbsField('relatedRegistrationNo', e.target.value)}
                  onBlur={() => blurWbsField('relatedRegistrationNo')}
                  placeholder="HCD/2026/0001"
                  autoComplete="off"
                />
              </FormField>
            </div>
            <FormField
              id="publik-wbs-chrono"
              label="Kronologi"
              required
              helper="Tuliskan waktu, tempat, dan pihak yang terlibat. Minimal 20 karakter."
              error={wbsErrors['publik-wbs-chrono']}
            >
              <textarea
                className="ui-textarea"
                rows={4}
                value={wbsForm.chronology}
                onChange={(e) => updateWbsField('chronology', e.target.value)}
                onBlur={() => blurWbsField('chronology')}
                placeholder="Jelaskan waktu, tempat, dan pihak yang terlibat"
              />
            </FormField>
            {wbsMessage ? (
              <InlineAlert
                tone="error"
                title="Laporan belum terkirim"
                recovery="Periksa isian, lalu kirim lagi. Nilai yang sudah diisi tetap ada."
              >
                {wbsMessage}
              </InlineAlert>
            ) : null}
            <div className="modal-actions">
              <Button variant="secondary" onClick={requestCloseWbs}>
                Batal (Esc)
              </Button>
              <Button type="submit" variant="primary" loading={wbsBusy} pendingLabel="Mengirim…">
                Kirim laporan
              </Button>
            </div>
          </Form>
        </Modal>
      ) : null}

      <ConfirmDialog
        open={confirmUpload}
        title="Kirim berkas pencairan?"
        impact={
          uploadFile
            ? `Berkas ${uploadFile.name} (${formatFileSize(uploadFile.size)}) akan dikirim untuk pengajuan ini. Unggahan hanya diterima pada tahap 9 atau tahap 10 yang dikembalikan.`
            : 'Berkas akan dikirim untuk pengajuan ini.'
        }
        confirmLabel="Kirim berkas"
        tone="primary"
        busy={uploadBusy}
        onConfirm={confirmUploadSubmit}
        onCancel={() => {
          if (uploadBusy) return;
          setConfirmUpload(false);
          setUploadOpen(true);
        }}
      />

      <ConfirmDialog
        open={confirmWbs}
        title="Kirim laporan pelanggaran?"
        impact={`Laporan ${WBS_CATEGORIES[wbsForm.categoryCode] || wbsForm.categoryCode} akan dikirim ke tim kepatuhan${
          wbsForm.relatedRegistrationNo.trim()
            ? ` terkait ${wbsForm.relatedRegistrationNo.trim()}`
            : ''
        }. Laporan tidak dapat ditarik setelah terkirim.`}
        confirmLabel="Kirim laporan"
        tone="primary"
        busy={wbsBusy}
        onConfirm={confirmWbsSubmit}
        onCancel={() => {
          if (wbsBusy) return;
          setConfirmWbs(false);
          setWbsOpen(true);
        }}
      />

      <ConfirmDialog
        open={Boolean(discardTarget)}
        title="Buang isian yang belum dikirim?"
        impact={
          discardTarget === 'upload'
            ? `Berkas ${uploadFile?.name || 'yang dipilih'} belum dikirim. Menutup dialog akan membuang pilihan itu.`
            : 'Laporan pelanggaran belum dikirim. Menutup dialog akan membuang isian itu.'
        }
        confirmLabel="Buang isian"
        tone="destructive"
        onConfirm={discardDraft}
        onCancel={() => {
          if (discardTarget === 'upload') setUploadOpen(true);
          if (discardTarget === 'wbs') setWbsOpen(true);
          setDiscardTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(leaveTarget)}
        title="Tinggalkan halaman ini?"
        impact="Ada berkas atau laporan yang belum dikirim. Meninggalkan halaman akan membuang isian itu."
        confirmLabel="Tinggalkan halaman"
        tone="destructive"
        onConfirm={() => finishLeave(leaveTarget)}
        onCancel={() => setLeaveTarget(null)}
      />
    </div>
  );
}
