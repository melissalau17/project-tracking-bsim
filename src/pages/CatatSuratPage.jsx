import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { toSubmissionSlug } from '../data/mockHcdData';
import '../styles/catat.css';

const DRAFT_STORAGE_KEY = 'bsim_catat_surat_draft';

function loadInitialDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore malformed draft
  }
  return null;
}

export default function CatatSuratPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { nextSubmissionId, createSubmission } = useHcd();

  const savedDraft = loadInitialDraft();

  const [applicant, setApplicant] = useState(savedDraft?.applicant || '');
  const [contact, setContact] = useState(savedDraft?.contact || '');
  const [originLetterNo, setOriginLetterNo] = useState(
    savedDraft?.originLetterNo || '024/YAN/2026'
  );
  const [receivedDate, setReceivedDate] = useState(savedDraft?.receivedDate || '09 Nov 2026');
  const [channel, setChannel] = useState(savedDraft?.channel || 'Loket Kantor Pusat BSIM');
  const [program, setProgram] = useState(savedDraft?.program || '');
  const [amount, setAmount] = useState(savedDraft?.amount || '');
  const [unit, setUnit] = useState(savedDraft?.unit || 'CAG');
  const [rejectEarlyMode, setRejectEarlyMode] = useState(Boolean(savedDraft?.rejectEarlyMode));
  const [rejectReason, setRejectReason] = useState(savedDraft?.rejectReason || '');
  const [errorMsg, setErrorMsg] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  async function handleSaveDraft() {
    const draft = {
      applicant,
      contact,
      originLetterNo,
      receivedDate,
      channel,
      program,
      amount,
      unit,
      rejectEarlyMode,
      rejectReason
    };
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    if (applicant.trim() && contact.trim()) {
      try {
        const created = await createSubmission(
          {
            applicant,
            contact,
            originLetterNo,
            receivedDate,
            channel,
            program: program || 'Draft Surat Masuk',
            amount,
            unit
          },
          user.name,
          { isDraft: true }
        );
        showToast(`Draft (${created.originLetterNo || created.id}) tersimpan.`);
        return;
      } catch (err) {
        setErrorMsg(err?.message || 'Gagal menyimpan draft ke server.');
      }
    }
    showToast(`Draft surat masuk (${originLetterNo}) tersimpan di browser.`);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg(null);

    if (!applicant.trim()) {
      setErrorMsg('Nama Pemohon / Lembaga wajib diisi.');
      return;
    }

    if (!contact.trim()) {
      setErrorMsg('Email & No. Telepon Pemohon wajib diisi untuk kontak koordinasi.');
      return;
    }

    if (!program.trim()) {
      setErrorMsg('Perihal Permohonan Bantuan wajib diisi.');
      return;
    }

    try {
      const created = await createSubmission(
        {
          applicant,
          contact,
          originLetterNo,
          receivedDate,
          channel,
          program,
          amount,
          unit,
          rejectReason: rejectReason.trim() ? rejectReason : ''
        },
        user.name,
        { isDraft: false }
      );
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      showToast(`${created.id} tersimpan & dikirim ke Tim DBG (Tahap 2).`);
      setTimeout(() => navigate(`/pengajuan/${toSubmissionSlug(created.id)}`), 500);
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal mengirim pengajuan ke Tim DBG.');
    }
  }

  return (
    <main className="catat-page">
      {/* Desktop & Tablet Header */}
      <header className="catat-header-row only-tablet-desktop-flex">
        <h1 className="catat-title">Input Surat Masuk</h1>
        <span className="access-pill only-tablet-desktop-inline-flex">
          Akses: Admin BSIM (Tahap 1)
        </span>
      </header>

      {/* Clean Single Form Card on Desktop (Responsive across Tablet & Mobile) */}
      <form className="catat-form-card" onSubmit={handleSubmit} noValidate>
        <h2 className="catat-sec-heading only-desktop-block">
          1. Informasi Surat dan Identitas Pemohon
        </h2>

        <div className="catat-row-2">
          <label className="catat-field">
            <span className="catat-label">
              <span className="only-tablet-desktop-inline">Nama Pemohon / Lembaga *</span>
              <span className="only-mobile-inline">Nama Pemohon atau Lembaga *</span>
            </span>
            <input
              type="text"
              className="catat-input"
              value={applicant}
              onChange={(e) => setApplicant(e.target.value)}
              placeholder="Contoh: Yayasan Amanah Nusantara"
              required
            />
          </label>

          <label className="catat-field">
            <span className="catat-label">
              <span className="only-desktop-inline">
                Email &amp; No. Telepon Pemohon (Kontak Koordinasi) *
              </span>
              <span className="only-mobile-tablet-inline">
                Email &amp; No. Telepon Pemohon (Verifikasi Ganda) *
              </span>
            </span>
            <input
              type="text"
              className="catat-input"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="humas@yayasan.or.id / 08xx-xxxx-xxxx"
              required
            />
          </label>
        </div>

        <div className="catat-row-3">
          <label className="catat-field catat-row-3-first">
            <span className="catat-label">Nomor Surat Asal *</span>
            <input
              type="text"
              className="catat-input"
              value={originLetterNo}
              onChange={(e) => setOriginLetterNo(e.target.value)}
              placeholder="024/YAN/2026"
            />
          </label>

          <label className="catat-field">
            <span className="catat-label">Tanggal Diterima *</span>
            <input
              type="text"
              className="catat-input"
              value={receivedDate}
              onChange={(e) => setReceivedDate(e.target.value)}
              placeholder="09 Nov 2026"
            />
          </label>

          <label className="catat-field">
            <span className="catat-label">Diterima Melalui *</span>
            <div className="catat-select-wrap">
              <select
                className="catat-input"
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
              >
                <option value="Loket Kantor Pusat BSIM">Loket Kantor Pusat BSIM</option>
                <option value="Email Resmi BSIM">Email Resmi BSIM</option>
                <option value="Surat Pos / Ekspedisi">Surat Pos / Ekspedisi</option>
              </select>
              <ChevronDown size={15} className="catat-select-chevron" />
            </div>
          </label>
        </div>

        <h2 className="catat-sec-heading only-desktop-block">
          2. Keperluan Bantuan &amp; Perkiraan Nominal
        </h2>

        <div className="catat-row-program">
          <label className="catat-field">
            <span className="catat-label">Perihal Permohonan Bantuan *</span>
            <input
              type="text"
              className="catat-input"
              value={program}
              onChange={(e) => setProgram(e.target.value)}
              placeholder="Contoh: Bantuan alat belajar & beasiswa yatim"
              required
            />
          </label>

          <label className="catat-field">
            <span className="catat-label">
              <span className="only-tablet-desktop-inline">Nominal Diajukan (Rp)</span>
              <span className="only-mobile-inline">
                Perkiraan Nominal (Rp) &amp; Asal Dana *
              </span>
            </span>
            <input
              type="text"
              className="catat-input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Rp 0"
            />
          </label>
        </div>

        {errorMsg ? (
          <div className="catat-error-banner" role="alert">
            {errorMsg}
          </div>
        ) : null}

        {/* Form Action Buttons */}
        <div className="catat-actions">
          <button
            type="button"
            className="catat-btn-outline only-tablet-desktop-inline-flex"
            onClick={handleSaveDraft}
          >
            Simpan Draft
          </button>

          <button type="submit" className="catat-btn-primary">
            Simpan &amp; Kirim ke Tim DBG
          </button>

          <Link to="/dashboard" className="catat-btn-outline only-mobile-inline-flex">
            Batal &amp; Kembali ke Beranda
          </Link>
        </div>
      </form>

      {/* Desktop Footer */}
      <footer className="dash-footer only-desktop-flex">
        <div>Portal Penyaluran HCD &nbsp;|&nbsp; BSI Maslahat</div>
      </footer>

      {toastMsg ? (
        <div className="dash-toast" role="status">
          {toastMsg}
        </div>
      ) : null}
    </main>
  );
}
