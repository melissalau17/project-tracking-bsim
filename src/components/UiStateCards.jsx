import React, { useEffect, useState } from 'react';
import { TRACKER_STAGE_TEMPLATES } from '../data/mockHcdData';
import '../styles/ui-states.css';

export function EmptyStateCard({
  title = 'Belum ada berkas yang cocok',
  description = 'Filter yang dipilih belum menemukan berkas pengajuan. Reset filter untuk melihat semua daftar.',
  actionLabel = 'Reset Filter Pencarian',
  onReset
}) {
  return (
    <div className="ui-state-card is-empty" role="status">
      <h3 className="ui-state-title">{title}</h3>
      <p className="ui-state-desc">{description}</p>
      {onReset ? (
        <button type="button" className="ui-state-btn is-teal" onClick={onReset}>
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function LoadingStateCard({
  title = 'Sedang menyiapkan paket export FSG...',
  description = 'Mohon tunggu sebentar, jangan tutup halaman ini.',
  progress = 34
}) {
  return (
    <div className="ui-state-card is-loading" role="status" aria-live="polite">
      <h3 className="ui-state-title is-teal">{title}</h3>
      <p className="ui-state-desc">{description}</p>
      <div className="ui-progress-track" aria-hidden="true">
        <div className="ui-progress-bar" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}

export function ErrorStateCard({
  title = 'Format file belum dapat dibaca',
  description = 'Format berkas pencairan tidak sesuai. Pastikan unggah PDF/JPG maksimal 15 MB.',
  actionLabel = 'Pilih File Lain',
  onRetry
}) {
  return (
    <div className="ui-state-card is-error" role="alert">
      <h3 className="ui-state-title is-red">{title}</h3>
      <p className="ui-state-desc">{description}</p>
      {onRetry ? (
        <button type="button" className="ui-state-btn is-red" onClick={onRetry}>
          {actionLabel}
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
  inline = false
}) {
  const [selectedStage, setSelectedStage] = useState(String(initialStage));
  const [note, setNote] = useState(initialNote);

  useEffect(() => {
    if (inline || !onClose) return undefined;
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [inline, onClose]);

  function handleSubmit(e) {
    e.preventDefault();
    onSave?.(Number(selectedStage), note);
  }

  const card = (
    <div className="ui-modal-card" role={inline ? undefined : 'dialog'} aria-modal={inline ? undefined : 'true'}>
      <div className="ui-modal-eyebrow">UBAH TAHAP BERKAS {submissionId}</div>
      <h3 className="ui-modal-heading">Ubah Tahap &amp; Kabari Pemohon</h3>

      <form onSubmit={handleSubmit} className="ui-modal-form">
        <select
          className="ui-modal-select"
          value={selectedStage}
          onChange={(e) => setSelectedStage(e.target.value)}
          aria-label="Pilih tahap baru"
        >
          <option value="10">Tahap Baru: Tahap 10 Selesai Review DBG ke FSG</option>
          {TRACKER_STAGE_TEMPLATES.map((tpl) => (
            <option key={tpl.stage} value={tpl.stage}>
              Tahap {tpl.stage}: {tpl.label} ({tpl.role})
            </option>
          ))}
        </select>

        <input
          type="text"
          className="ui-modal-input"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Catatan perubahan tahap untuk pemohon & tim..."
          aria-label="Catatan perubahan tahap"
        />

        <div className="ui-modal-actions">
          <button type="button" className="ui-modal-btn-cancel" onClick={onClose}>
            Batal (Esc)
          </button>
          <button type="submit" className="ui-modal-btn-save">
            Simpan &amp; Kirim Email Pemohon
          </button>
        </div>
      </form>
    </div>
  );

  if (inline) return card;

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      {card}
    </div>
  );
}
