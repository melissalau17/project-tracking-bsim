export const KNOWN_VARIABLES = [
  { key: 'nama_pemohon', label: 'Nama pemohon' },
  { key: 'nomor_surat', label: 'Nomor surat' },
  { key: 'tahap_terbaru', label: 'Tahap terbaru' },
  { key: 'direct_link_status', label: 'Tautan status' }
];

export const SAMPLE_VALUES = {
  nama_pemohon: 'Pemohon',
  nomor_surat: 'HCD/2026/0000',
  tahap_terbaru: 'Input surat',
  direct_link_status: '/api/v1/public/applications/by-link/contoh'
};

export const EVENT_LABELS = {
  APPLICATION_SUBMITTED: 'Surat diajukan',
  UNIT_ROUTED: 'Disposisi unit',
  PIC_ASSIGNED: 'Penugasan PIC',
  ASSESSMENT_SUBMITTED: 'Asesmen dikirim',
  ASSESSMENT_REVISED: 'Asesmen direvisi',
  ASSESSMENT_APPROVED: 'Asesmen disetujui',
  RISK_PASSED: 'Review risiko lolos',
  BOARD_DECIDED: 'Keputusan Direksi',
  DOCS_REQUESTED: 'Berkas siap diperiksa',
  HANDED_OFF: 'Serah terima FSG',
  FUNDS_DISBURSED: 'Dana cair',
  APPLICATION_REJECTED: 'Pengajuan ditolak'
};

export const MAX_DELIVERY_ATTEMPTS = 5;

const VARIABLE_PATTERN = /\{\{\s*([a-z0-9_]+)\s*\}\}/gi;

export function eventLabel(eventCode) {
  return EVENT_LABELS[eventCode] || eventCode;
}

export function renderPreview(source, values = SAMPLE_VALUES) {
  return String(source || '').replace(VARIABLE_PATTERN, (match, name) => {
    const key = String(name).toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(values, key)) return match;
    return values[key] || match;
  });
}

function escapeHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/** Simple HTML preview that matches the outbound staff email layout. */
export function renderEmailPreviewHtml(subject, body) {
  const safeSubject = escapeHtml(subject);
  const safeBody = escapeHtml(body).replaceAll('\n', '<br>');
  return `<!DOCTYPE html><html lang="id"><body style="margin:0;background:#F7F9FA;padding:16px;font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
      <div style="padding:16px 20px;border-bottom:1px solid #E2E8F0;">
        <img src="/assets/bsi-maslahat-logo.webp" alt="BSI Maslahat, Amil Zakat dan Nazhir Wakaf Nasional" width="208" height="54" style="display:block;width:208px;height:auto;border:0;" />
      </div>
      <div style="padding:18px 20px 20px;">
        <div style="display:inline-block;padding:4px 10px;border-radius:999px;background:#E6F4F1;color:#006B63;font-size:11px;font-weight:500;">Notifikasi portal HCD</div>
        <h1 style="margin:10px 0 8px;font-size:18px;color:#111827;">${safeSubject || '—'}</h1>
        <p style="margin:0;line-height:1.55;color:#52606D;font-size:13px;">${safeBody || '—'}</p>
      </div>
    </div>
  </body></html>`;
}

export function unknownVariables(...parts) {
  const known = new Set(KNOWN_VARIABLES.map((item) => item.key));
  const found = [];
  parts.forEach((part) => {
    String(part || '').replace(VARIABLE_PATTERN, (match, name) => {
      const key = String(name).toLowerCase();
      if (!known.has(key) && !found.includes(key)) found.push(key);
      return match;
    });
  });
  return found;
}

export function retryDelayMs(retryCount) {
  return 1000 * 2 ** Math.max(Number(retryCount) - 1, 0);
}

export function nextRetryAt(row) {
  if (!row || row.status !== 'FAILED') return null;
  if (Number(row.retryCount) >= MAX_DELIVERY_ATTEMPTS) return null;
  const from = row.lastAttemptAt || row.createdAt;
  if (!from) return null;
  const stamp = new Date(from).getTime();
  if (Number.isNaN(stamp)) return null;
  return new Date(stamp + retryDelayMs(row.retryCount)).toISOString();
}
