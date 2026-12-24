import React, { useRef, useState } from 'react';
import { STAGES } from '../lib/hcd';
import Modal from './Modal';
import '../styles/ui-states.css';

export function EmptyStateCard({
  title = 'Belum ada berkas yang cocok',
  description = 'Filter yang dipilih belum menemukan berkas pengajuan. Reset filter untuk melihat semua daftar.',
  recovery = 'Ubah kata kunci atau reset filter untuk menampilkan daftar lengkap.',
  actionLabel = 'Reset Filter Pencarian',
  onReset,
  busy = false
}) {
  return (
    <div className="ui-state-card is-empty" role="status">
      <h3 className="ui-state-title">{title}</h3>
      <p className="ui-state-desc">{description}</p>
      {recovery ? <p className="ui-state-recovery">{recovery}</p> : null}
      {onReset ? (
        <button
          type="button"
          className="ui-state-btn is-teal"
          onClick={onReset}
          disabled={busy}
          aria-busy={busy || undefined}
        >
          {busy ? 'Memproses…' : actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function LoadingStateCard({
  title = 'Menyimpan pembaruan status pengajuan...',
  description = 'Mohon tunggu sebentar, jangan tutup halaman ini.',
  progress = 34
}) {
  return (
    <div className="ui-state-card is-loading" role="status" aria-live="polite" aria-busy="true">
      <h3 className="ui-state-title is-teal">{title}</h3>
      <p className="ui-state-desc">{description}</p>
      <div className="ui-progress-track" aria-hidden="true">
        <div
          className="ui-progress-bar"
          style={{ transform: `scaleX(${Math.max(0, Math.min(100, progress)) / 100})` }}
        />
      </div>
    </div>
  );
}

export function ErrorStateCard({
  title = 'Format file belum dapat dibaca',
  description = 'Format berkas pencairan tidak sesuai. Pastikan unggah PDF/JPG maksimal 15 MB.',
  recovery = 'Periksa koneksi atau berkas, lalu coba lagi. Jika gagal berulang, muat ulang halaman.',
  actionLabel = 'Pilih File Lain',
  onRetry,
  busy = false
}) {
  return (
    <div className="ui-state-card is-error" role="alert">
      <h3 className="ui-state-title is-red">{title}</h3>
      <p className="ui-state-desc">{description}</p>
      {recovery ? <p className="ui-state-recovery">{recovery}</p> : null}
      {onRetry ? (
        <button
          type="button"
          className="ui-state-btn is-red"
          onClick={onRetry}
          disabled={busy}
          aria-busy={busy || undefined}
        >
          {busy ? 'Memproses…' : actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function QuickStageModalCard({
  submissionId = 'HCD/2026/0397',
  initialStage = 10,
  initialNote = '5 dokumen pencairan valid, diserahkan ke sistem FSG.',
  onClose,
  onSave,
  inline = false,
  busy = false
}) {
  const [selectedStage, setSelectedStage] = useState(String(initialStage));
  const [note, setNote] = useState(initialNote);
  const cancelRef = useRef(null);

  function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;
    onSave?.(Number(selectedStage), note);
  }

  const form = (
    <form onSubmit={handleSubmit} className="ui-modal-form">
      <select
        className="ui-modal-select"
        value={selectedStage}
        onChange={(e) => setSelectedStage(e.target.value)}
        aria-label="Pilih tahap baru"
        disabled={busy}
      >
        <option value="10">Tahap Baru: Tahap 10 Selesai Review DBG ke FSG</option>
        {STAGES.map((stage) => (
          <option key={stage.code} value={stage.order}>
            Tahap {stage.order}: {stage.name} ({stage.roleLabel})
          </option>
        ))}
      </select>

      <input
        type="text"
        className="ui-modal-input"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Catatan perubahan tahap untuk pemohon dan tim"
        aria-label="Catatan perubahan tahap"
        disabled={busy}
      />

      <div className="ui-modal-actions">
        <button
          type="button"
          className="ui-modal-btn-cancel"
          ref={cancelRef}
          onClick={onClose}
          disabled={busy}
        >
          Batal (Esc)
        </button>
        <button type="submit" className="ui-modal-btn-save" disabled={busy}>
          {busy ? 'Menyimpan…' : 'Simpan & Kirim Email Pemohon'}
        </button>
      </div>
    </form>
  );

  if (inline) {
    return (
      <div className="ui-modal-card is-primary">
        <div className="ui-modal-eyebrow">Ubah tahap berkas {submissionId}</div>
        <h3 className="ui-modal-heading">Ubah Tahap &amp; Kabari Pemohon</h3>
        {form}
      </div>
    );
  }

  return (
    <Modal
      eyebrow={`Ubah tahap berkas ${submissionId}`}
      title="Ubah Tahap & Kabari Pemohon"
      tone="primary"
      closeOnBackdrop={false}
      initialFocusRef={cancelRef}
      onClose={() => {
        if (!busy) onClose?.();
      }}
    >
      {form}
    </Modal>
  );
}

export function EditDbgSuratModal({
  letterId = '024/SK-YYS/XI/26',
  initialApplicant = 'Yayasan Pemohon A',
  initialAmount = 'Rp 45.000.000',
  initialReason = 'Koreksi nominal sesuai RAB lampiran surat asli.',
  onClose,
  onSave,
  inline = false,
  busy = false
}) {
  const [selectedPreset, setSelectedPreset] = useState(
    `${initialApplicant} | Nominal: ${initialAmount} (Koreksi dari Rp 40 jt)`
  );
  const [reason, setReason] = useState(initialReason);
  const [reasonError, setReasonError] = useState('');
  const cancelRef = useRef(null);

  function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;
    if (!reason.trim()) {
      setReasonError('Isi alasan koreksi sebelum menyimpan. Alasan ini masuk ke audit log.');
      return;
    }
    onSave?.({
      applicant: initialApplicant,
      amount: initialAmount,
      reason: reason.trim()
    });
  }

  const form = (
    <form onSubmit={handleSubmit} className="ui-modal-form">
      <select
        className="ui-modal-select"
        value={selectedPreset}
        onChange={(e) => setSelectedPreset(e.target.value)}
        aria-label="Pilih ringkasan koreksi"
        disabled={busy}
      >
        <option value={`${initialApplicant} | Nominal: ${initialAmount} (Koreksi dari Rp 40 jt)`}>
          {initialApplicant} | Nominal: {initialAmount} (Koreksi dari Rp 40 jt)
        </option>
        <option value={`${initialApplicant} | Unit Tujuan: Unit CAG (Charity Group)`}>
          {initialApplicant} | Unit Tujuan: Unit CAG (Charity Group)
        </option>
        <option value={`${initialApplicant} | Koreksi Perihal & Alamat Pemohon`}>
          {initialApplicant} | Koreksi Perihal &amp; Alamat Pemohon
        </option>
      </select>

      <label className="ui-action-reason-field">
        <span>Alasan koreksi wajib</span>
        <input
          type="text"
          className={`ui-modal-input${reasonError ? ' is-invalid' : ''}`}
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            if (reasonError) setReasonError('');
          }}
          placeholder="Koreksi nominal sesuai RAB lampiran surat asli."
          required
          disabled={busy}
          aria-invalid={reasonError ? true : undefined}
        />
        {reasonError ? (
          <p className="ui-action-reason-error" role="alert">
            {reasonError}
          </p>
        ) : null}
      </label>

      <div className="ui-modal-actions">
        <button
          type="button"
          className="ui-modal-btn-cancel"
          ref={cancelRef}
          onClick={onClose}
          disabled={busy}
        >
          Batal (Esc)
        </button>
        <button type="submit" className="ui-modal-btn-save" disabled={busy}>
          {busy ? 'Menyimpan…' : 'Simpan Koreksi & Catat Log'}
        </button>
      </div>
    </form>
  );

  if (inline) {
    return (
      <div className="ui-modal-card is-primary">
        <div className="ui-modal-eyebrow">MODAL EDIT SURAT (TIM DBG - TAHAP 2)</div>
        <h3 className="ui-modal-heading">Edit Data Input Admin ({letterId})</h3>
        {form}
      </div>
    );
  }

  return (
    <Modal
      eyebrow="MODAL EDIT SURAT (TIM DBG - TAHAP 2)"
      title={`Edit Data Input Admin (${letterId})`}
      tone="primary"
      closeOnBackdrop={false}
      initialFocusRef={cancelRef}
      onClose={() => {
        if (!busy) onClose?.();
      }}
    >
      {form}
    </Modal>
  );
}
