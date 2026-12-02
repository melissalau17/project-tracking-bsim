export const TRACKER_STAGE_TEMPLATES = [
  { stage: 1, role: 'ADMIN BSIM', label: 'Input Surat Masuk', shortLabel: 'Input' },
  { stage: 2, role: 'TIM DBG', label: 'Disposisi & Distribusi', shortLabel: 'DBG' },
  { stage: 3, role: 'ASMEN CRG', label: 'Surat Diterima Unit', shortLabel: 'Unit' },
  { stage: 4, role: 'ASMEN CRG', label: 'Disposisi ke PIC', shortLabel: 'PIC' },
  { stage: 5, role: 'PIC ASESMEN', label: 'Hasil Asesmen', shortLabel: 'Asesmen' },
  { stage: 6, role: 'ASMEN CRG', label: 'Review Asesmen', shortLabel: 'Asmen' },
  { stage: 7, role: 'TIM DBG', label: 'Review Risiko', shortLabel: 'Risiko' },
  { stage: 8, role: 'DIREKSI', label: 'Persetujuan Direksi', shortLabel: 'Direksi' },
  { stage: 9, role: 'PEMOHON', label: 'Kelengkapan Berkas', shortLabel: 'Berkas' },
  { stage: 10, role: 'TIM DBG (AKHIR)', label: 'Review Berkas Pencairan', shortLabel: 'Rev DBG' }
];

export const STAGE_CHART_DATA = [
  { key: 'T1', label: 'T1 Input', count: 3, tone: 'teal' },
  { key: 'T2', label: 'T2 DBG', count: 4, tone: 'teal' },
  { key: 'T3', label: 'T3 Unit', count: 2, tone: 'teal' },
  { key: 'T4', label: 'T4 PIC', count: 3, tone: 'teal' },
  { key: 'T5', label: 'T5 Ases', count: 9, tone: 'amber' },
  { key: 'T6', label: 'T6 Asmen', count: 5, tone: 'teal' },
  { key: 'T7', label: 'T7 Risiko', count: 4, tone: 'teal' },
  { key: 'T8', label: 'T8 Direksi', count: 3, tone: 'amber' },
  { key: 'T9', label: 'T9 Berkas', count: 4, tone: 'teal' },
  { key: 'T10', label: 'T10 DBG', count: 5, tone: 'red', alert: true }
];

export const WORKLOAD_DATA = [
  {
    id: 'amil-b',
    name: 'Amil B',
    note: 'Penuh - 2 SLA Overdue',
    used: 5,
    capacity: 6,
    percent: 83,
    tone: 'red'
  },
  {
    id: 'amil-e',
    name: 'Amil E',
    note: 'Hampir penuh',
    used: 4,
    capacity: 6,
    percent: 67,
    tone: 'amber'
  },
  {
    id: 'amil-f',
    name: 'Amil F',
    note: 'Siap terima tugas baru',
    used: 2,
    capacity: 6,
    percent: 33,
    tone: 'teal'
  }
];

export function toSubmissionSlug(id) {
  return (id || '').replace(/\//g, '-');
}

export function fromSubmissionSlug(slug) {
  return (slug || '').replace(/-/g, '/');
}

export const INITIAL_SUBMISSIONS = [
  {
    id: 'HCD/2026/0397',
    entryDate: '13 Okt 2026',
    applicant: 'Lembaga Pemohon C',
    program: 'Bantuan Kesehatan & Biaya Pengobatan',
    shortProgram: 'Bantuan Biaya Pengobatan',
    unitCode: 'CRG',
    unitLabel: 'Care & Rescue',
    amount: 'Rp 85.000.000',
    shortAmount: 'Rp 85 Jt',
    stage: 10,
    totalWorkingDays: '16 hari kerja',
    stageTitle: 'Tahap 10 dari 10: Review Berkas Pencairan (DBG)',
    stageShort: 'Tahap 10 dari 10: Review Berkas',
    stageCompactBadge: 'Tahap 10/10: Review DBG',
    stageSummary: 'Tim DBG memeriksa kelengkapan berkas sebelum diserahkan ke FSG.',
    picName: 'Amil B',
    picCurrentName: 'Amil H',
    picRole: 'Tim DBG (Tahap 10)',
    slaBadge: 'Hari ke-6 (Lewat)',
    slaDetailBadge: 'SLA Overdue (Hari ke-6 dari 5 hari kerja)',
    slaTabletBadge: 'SLA Overdue (Hari ke-6)',
    slaDetail: 'SLA: 5 hari kerja',
    slaStatus: 'overdue',
    trackerHighlight: 'Tahap 10/10: Review Berkas Pencairan (PIC: Tim DBG) • SLA Overdue Hari ke-6',
    trackerCompact: 'Tahap 10/10: Review Berkas DBG (SLA Overdue H+6)',
    stageNotes: [
      'Selesai • 13 Okt',
      'Selesai • Ke Unit CRG',
      'Selesai • 15 Okt',
      'Selesai • Amil B',
      'Selesai • Skor 86/100',
      'Selesai • Disetujui',
      'Selesai • Risiko Rendah',
      'Selesai • Disetujui 23 Okt',
      'Selesai • 5/5 Lengkap',
      'Aktif • Hari ke-6 (Overdue)'
    ],
    documents: [
      { label: 'Surat permohonan resmi', meta: 'PDF 1,2 MB', status: 'Lengkap' },
      { label: 'Proposal & rencana anggaran', meta: 'XLSX 428 KB', status: 'Lengkap' },
      { label: 'Hasil asesmen & persetujuan Asmen', meta: 'Disetujui 21 Okt', status: 'Lengkap', pill: true },
      { label: 'Dokumen legalitas penerima', meta: 'PDF 840 KB', status: 'Lengkap' },
      { label: 'Rekening tujuan (4 digit akhir)', meta: 'BSI **** 8821', status: 'Lengkap', highlight: true }
    ],
    timeline: [
      {
        step: 1,
        title: 'Surat diterima dan dicatat',
        meta: '13 Okt 2026, 09.12 WIB  |  Amil F (Resepsionis / Admin BSIM)',
        duration: 'Selesai',
        state: 'done'
      },
      {
        step: 2,
        title: 'Diteruskan ke unit kerja CRG',
        meta: '13 Okt 2026, 14.30 WIB  |  Amil G (Tim DBG)',
        duration: '5 jam',
        state: 'done'
      },
      {
        step: 3,
        title: 'Tercatat di administrasi unit CRG',
        meta: '13 Okt 2026, 15.10 WIB  |  Amil C (Admin HCD)',
        duration: '40 menit',
        state: 'done'
      },
      {
        step: 4,
        title: 'Disposisi ke PIC Asesmen (Amil B)',
        meta: '14 Okt 2026  |  Amil E (Asisten Manajer)  |  Notifikasi Email & Dashboard terkirim',
        duration: '1 hari kerja',
        state: 'done'
      },
      {
        step: 5,
        title: 'Hasil penilaian pemohon selesai disusun',
        meta: '16 Okt 2026  |  Amil B (PIC Asesmen)  |  Kunjungan lokasi dan cek kelayakan selesai',
        duration: '2 hari kerja',
        state: 'done'
      },
      {
        step: 6,
        title: 'Hasil asesmen ditinjau dan disetujui',
        meta: '21 Okt 2026  |  Amil E (Asisten Manajer)',
        duration: '3 hari kerja',
        state: 'done'
      },
      {
        step: 7,
        title: 'Review risiko selesai oleh Tim DBG (Tahap 7)',
        meta: '21 Okt 2026  |  Amil G (Tim DBG - Pengendalian Risiko)',
        duration: '3 hari kerja',
        state: 'done'
      },
      {
        step: 8,
        title: 'Keputusan Persetujuan Direksi (Tahap 8)',
        meta: '23 Okt 2026  |  Direksi BSI Maslahat  |  Disetujui penuh (Rp 85.000.000)',
        duration: 'Selesai (2 hr)',
        state: 'done',
        boxed: true
      },
      {
        step: 9,
        title: 'Kelengkapan berkas pencairan diunggah pemohon (Tahap 9)',
        meta: '26 Okt 2026  |  Pemohon via Verifikasi Ganda Portal Publik  |  5 dari 5 berkas lengkap',
        duration: '3 hari kerja',
        state: 'done'
      },
      {
        step: 10,
        title: 'Review berkas pencairan DBG (Tahap Akhir menuju FSG)',
        meta: '26 Okt 2026 s.d. Sekarang  |  Amil H (Tim DBG)  |  Selesai review diteruskan ke FSG (sistem terpisah)',
        duration: 'Hari ke-6 (Overdue)',
        state: 'alert'
      }
    ],
    notes: [
      {
        id: 'note-1',
        author: 'Amil B (PIC Asesmen)',
        timestamp: '2 Nov 2026, 15.20 WIB',
        content:
          'Pemohon menanyakan posisi berkas. Seluruh 5 berkas pencairan sudah lengkap sejak 26 Okt, mohon tim DBG tuntaskan Review Tahap 10 sebelum serah terima FSG.'
      }
    ],
    applicantInfo: {
      originLetterNo: '018/SK-PK/X/2026 (Tanggal: 12 Okt 2026)',
      contact: 'humas@lembagac.or.id  |  +62 812-0000-0397',
      channel: 'Loket Kantor Pusat BSIM  |  Alamat: Kab. Bogor, Jawa Barat',
      trackingUrl: 'lacak.bsimaslahat.or.id/HCD-2026-0397'
    }
  },
  {
    id: 'HCD/2026/0418',
    entryDate: '28 Okt 2026',
    excludeFromTaskQueue: true,
    applicant: 'Yayasan Pemohon A',
    program: 'Bantuan Sarana Belajar & Beasiswa Santri',
    shortProgram: 'Beasiswa Santri',
    unitCode: 'CAG',
    unitLabel: 'Charity Group',
    amount: 'Rp 45.000.000',
    shortAmount: 'Rp 45 Jt',
    stage: 5,
    totalWorkingDays: '5 hari kerja',
    stageTitle: 'Tahap 5 dari 10: Hasil Asesmen PIC',
    stageShort: 'Tahap 5 dari 10: Hasil Asesmen',
    stageCompactBadge: 'Tahap 5/10: Asesmen',
    stageSummary: 'Petugas meninjau lokasi dan memeriksa rencana biaya.',
    picName: 'Amil B',
    picCurrentName: 'Amil B',
    picRole: 'PIC Asesmen CAG',
    slaBadge: '2 hari kerja',
    slaDetailBadge: 'Dalam SLA (Hari ke-2 dari 5 hari kerja)',
    slaTabletBadge: 'Dalam SLA (2 hari kerja)',
    slaDetail: 'SLA: 5 hari kerja',
    slaStatus: 'normal',
    trackerHighlight: 'Tahap 5/10: Hasil Asesmen PIC (PIC: Amil B) • Dalam SLA (2 hari kerja)',
    trackerCompact: 'Tahap 5/10: Hasil Asesmen (2 hari kerja)',
    stageNotes: [
      'Selesai • 28 Okt',
      'Selesai • Ke Unit CAG',
      'Selesai • 29 Okt',
      'Selesai • Amil B',
      'Aktif • Hari ke-2',
      'Menunggu',
      'Menunggu',
      'Menunggu',
      'Menunggu',
      'Menunggu'
    ],
    documents: [
      { label: 'Surat permohonan resmi', meta: 'PDF 980 KB', status: 'Lengkap' },
      { label: 'Proposal & rencana anggaran', meta: 'XLSX 310 KB', status: 'Lengkap' },
      { label: 'Hasil asesmen & persetujuan Asmen', meta: 'Dalam proses PIC', status: 'Proses' },
      { label: 'Dokumen legalitas penerima', meta: 'PDF 620 KB', status: 'Lengkap' },
      { label: 'Rekening tujuan', meta: 'Menunggu Tahap 9', status: 'Menunggu' }
    ],
    timeline: [
      {
        step: 1,
        title: 'Surat diterima dan dicatat',
        meta: '28 Okt 2026, 10.05 WIB  |  Amil F (Admin BSIM)',
        duration: 'Selesai',
        state: 'done'
      },
      {
        step: 2,
        title: 'Diteruskan ke unit kerja CAG',
        meta: '28 Okt 2026, 14.15 WIB  |  Amil G (Tim DBG)',
        duration: '4 jam',
        state: 'done'
      },
      {
        step: 3,
        title: 'Tercatat di administrasi unit CAG',
        meta: '29 Okt 2026, 09.00 WIB  |  Amil C (Admin HCD)',
        duration: '1 hari kerja',
        state: 'done'
      },
      {
        step: 4,
        title: 'Disposisi ke PIC Asesmen (Amil B)',
        meta: '29 Okt 2026  |  Amil E (Asisten Manajer)',
        duration: '1 hari kerja',
        state: 'done'
      },
      {
        step: 5,
        title: 'Penyusunan hasil asesmen lapangan',
        meta: '30 Okt 2026 s.d. Sekarang  |  Amil B (PIC Asesmen)',
        duration: 'Hari ke-2',
        state: 'active'
      }
    ],
    notes: [
      {
        id: 'note-418-1',
        author: 'Amil B (PIC Asesmen)',
        timestamp: '31 Okt 2026, 11.10 WIB',
        content: 'Kunjungan survei dijadwalkan selesai minggu ini, RAB sarana belajar sedang diverifikasi.'
      }
    ],
    applicantInfo: {
      originLetterNo: '044/YP-A/X/2026 (Tanggal: 27 Okt 2026)',
      contact: 'sekretariat@yayasana.or.id  |  +62 813-4421-0418',
      channel: 'Email Resmi BSIM  |  Alamat: Kota Depok, Jawa Barat',
      trackingUrl: 'lacak.bsimaslahat.or.id/HCD-2026-0418'
    }
  },
  {
    id: 'HCD/2026/0411',
    entryDate: '25 Okt 2026',
    applicant: 'Masjid Pemohon B',
    program: 'Perbaikan Sarana Air Bersih & Tempat Ibadah',
    shortProgram: 'Sarana Air Bersih',
    unitCode: 'CRG',
    unitLabel: 'Care & Rescue',
    amount: 'Rp 60.000.000',
    shortAmount: 'Rp 60 Jt',
    stage: 7,
    totalWorkingDays: '9 hari kerja',
    stageTitle: 'Tahap 7 dari 10: Review Risiko DBG',
    stageShort: 'Tahap 7 dari 10: Review Risiko',
    stageCompactBadge: 'Tahap 7/10: Risiko DBG',
    stageSummary: 'Tim DBG menelaah review risiko sebelum persetujuan Direksi.',
    picName: 'Amil E',
    picCurrentName: 'Amil G',
    picRole: 'Tim DBG (Tahap 7)',
    slaBadge: 'Hari ke-2 (Hampir)',
    slaDetailBadge: 'Mendekati Batas SLA (Hari ke-2 dari 2 hari kerja)',
    slaTabletBadge: 'Hampir SLA (Hari ke-2)',
    slaDetail: 'SLA: 2 hari kerja',
    slaStatus: 'warning',
    trackerHighlight: 'Tahap 7/10: Review Risiko DBG (PIC: Amil G) • Mendekati Batas SLA',
    trackerCompact: 'Tahap 7/10: Review Risiko (Hampir SLA)',
    stageNotes: [
      'Selesai • 25 Okt',
      'Selesai • Ke Unit CRG',
      'Selesai • 26 Okt',
      'Selesai • Amil E',
      'Selesai • Skor 82/100',
      'Selesai • Disetujui',
      'Aktif • Hari ke-2',
      'Menunggu',
      'Menunggu',
      'Menunggu'
    ],
    documents: [
      { label: 'Surat permohonan resmi', meta: 'PDF 1,0 MB', status: 'Lengkap' },
      { label: 'Proposal & rencana anggaran', meta: 'XLSX 390 KB', status: 'Lengkap' },
      { label: 'Hasil asesmen & persetujuan Asmen', meta: 'Disetujui 30 Okt', status: 'Lengkap', pill: true },
      { label: 'Dokumen legalitas penerima', meta: 'PDF 710 KB', status: 'Lengkap' },
      { label: 'Rekening tujuan', meta: 'Menunggu Tahap 9', status: 'Menunggu' }
    ],
    timeline: [
      {
        step: 1,
        title: 'Surat diterima dan dicatat',
        meta: '25 Okt 2026  |  Amil F (Admin BSIM)',
        duration: 'Selesai',
        state: 'done'
      },
      {
        step: 6,
        title: 'Asesmen unit CRG disetujui Asmen',
        meta: '30 Okt 2026  |  Amil E (Asisten Manajer)',
        duration: '4 hari kerja',
        state: 'done'
      },
      {
        step: 7,
        title: 'Review risiko oleh Tim DBG',
        meta: '31 Okt 2026 s.d. Sekarang  |  Amil G (Tim DBG)',
        duration: 'Hari ke-2 (Hampir)',
        state: 'warning'
      }
    ],
    notes: [],
    applicantInfo: {
      originLetterNo: '029/DKM-B/X/2026 (Tanggal: 24 Okt 2026)',
      contact: 'dkm@masjidb.or.id  |  +62 812-8890-0411',
      channel: 'Loket Kantor Pusat BSIM  |  Alamat: Kab. Bekasi, Jawa Barat',
      trackingUrl: 'lacak.bsimaslahat.or.id/HCD-2026-0411'
    }
  },
  {
    id: 'HCD/2026/0390',
    entryDate: '19 Okt 2026',
    excludeFromTaskQueue: true,
    applicant: 'Komunitas Pemohon D',
    program: 'Bantuan Modal Usaha & Alat Kerja UMKM',
    shortProgram: 'Modal Usaha UMKM',
    unitCode: 'CAG',
    unitLabel: 'Charity Group',
    amount: 'Rp 120.000.000',
    shortAmount: 'Rp 120 Jt',
    stage: 9,
    totalWorkingDays: '12 hari kerja',
    stageTitle: 'Tahap 9 dari 10: Kelengkapan Berkas Pencairan',
    stageShort: 'Tahap 9 dari 10: Kelengkapan Berkas',
    stageCompactBadge: 'Tahap 9/10: Berkas',
    stageSummary: 'Menunggu pemohon unggah berkas via Verifikasi Ganda Portal Publik.',
    picName: 'Amil J',
    picCurrentName: 'Amil J',
    picRole: 'PIC Asesmen CAG',
    slaBadge: '3 hari kerja',
    slaDetailBadge: 'Dalam SLA (Hari ke-3 dari 5 hari kerja)',
    slaTabletBadge: 'Dalam SLA (3 hari kerja)',
    slaDetail: 'SLA: 5 hari kerja',
    slaStatus: 'normal',
    trackerHighlight: 'Tahap 9/10: Kelengkapan Berkas (PIC: Amil J) • 3 hari kerja',
    trackerCompact: 'Tahap 9/10: Kelengkapan Berkas (3 hari kerja)',
    stageNotes: [
      'Selesai • 19 Okt',
      'Selesai • Ke Unit CAG',
      'Selesai • 20 Okt',
      'Selesai • Amil J',
      'Selesai • Skor 90/100',
      'Selesai • Disetujui',
      'Selesai • Risiko Rendah',
      'Selesai • Disetujui 26 Okt',
      'Aktif • 4/5 Berkas',
      'Menunggu'
    ],
    documents: [
      { label: 'Surat permohonan resmi', meta: 'PDF 1,4 MB', status: 'Lengkap' },
      { label: 'Proposal & rencana anggaran', meta: 'XLSX 512 KB', status: 'Lengkap' },
      { label: 'Hasil asesmen & persetujuan Asmen', meta: 'Disetujui 23 Okt', status: 'Lengkap', pill: true },
      { label: 'Dokumen legalitas penerima', meta: 'PDF 900 KB', status: 'Lengkap' },
      { label: 'Rekening tujuan (4 digit akhir)', meta: 'Menunggu unggah', status: 'Proses' }
    ],
    timeline: [
      {
        step: 8,
        title: 'Keputusan Persetujuan Direksi (Tahap 8)',
        meta: '26 Okt 2026  |  Direksi BSI Maslahat  |  Disetujui penuh (Rp 120.000.000)',
        duration: 'Selesai',
        state: 'done',
        boxed: true
      },
      {
        step: 9,
        title: 'Menunggu unggah berkas pencairan pemohon',
        meta: '27 Okt 2026 s.d. Sekarang  |  4 dari 5 berkas terunggah',
        duration: '3 hari kerja',
        state: 'active'
      }
    ],
    notes: [],
    applicantInfo: {
      originLetterNo: '011/KUMKM-D/X/2026 (Tanggal: 18 Okt 2026)',
      contact: 'info@komunitasd.org  |  +62 811-9000-0390',
      channel: 'Portal Publik BSIM  |  Alamat: Kota Bandung, Jawa Barat',
      trackingUrl: 'lacak.bsimaslahat.or.id/HCD-2026-0390'
    }
  },
  {
    id: 'HCD/2026/0372',
    entryDate: '04 Okt 2026',
    applicant: 'Yayasan Pemohon E',
    program: 'Bantuan Tanggap Bencana & Paket Pangan',
    shortProgram: 'Tanggap Bencana',
    unitCode: 'CRG',
    unitLabel: 'Care & Rescue',
    amount: 'Rp 25.000.000',
    shortAmount: 'Rp 25 Jt',
    stage: 10,
    completed: true,
    totalWorkingDays: '9 hari kerja',
    stageTitle: 'Selesai Tahap 10: Diserahkan ke FSG',
    stageShort: 'Selesai Tahap 10: Diserahkan ke FSG',
    stageCompactBadge: 'Selesai Tahap 10: FSG',
    stageSummary: 'Review berkas pencairan selesai, paket data diserahkan ke sistem FSG.',
    picName: 'Amil F',
    picCurrentName: 'Amil H',
    picRole: 'Tim DBG (Tahap 10)',
    slaBadge: 'Diserahkan ke FSG',
    slaDetailBadge: 'Selesai HCD (Total 9 hari kerja)',
    slaTabletBadge: 'Diserahkan ke FSG',
    slaDetail: 'Total HCD: 9 hari kerja',
    slaStatus: 'done',
    trackerHighlight: 'Selesai Tahap 10: Diserahkan ke FSG (Total HCD: 9 hari kerja)',
    trackerCompact: 'Selesai Tahap 10: Diserahkan ke FSG',
    stageNotes: [
      'Selesai • 04 Okt',
      'Selesai • Ke Unit CRG',
      'Selesai • 05 Okt',
      'Selesai • Amil F',
      'Selesai • Skor 91/100',
      'Selesai • Disetujui',
      'Selesai • Risiko Rendah',
      'Selesai • Disetujui 10 Okt',
      'Selesai • 5/5 Lengkap',
      'Selesai • Diserahkan FSG'
    ],
    documents: [
      { label: 'Surat permohonan resmi', meta: 'PDF 820 KB', status: 'Lengkap' },
      { label: 'Proposal & rencana anggaran', meta: 'XLSX 260 KB', status: 'Lengkap' },
      { label: 'Hasil asesmen & persetujuan Asmen', meta: 'Disetujui 08 Okt', status: 'Lengkap', pill: true },
      { label: 'Dokumen legalitas penerima', meta: 'PDF 540 KB', status: 'Lengkap' },
      { label: 'Rekening tujuan (4 digit akhir)', meta: 'BSI **** 3104', status: 'Lengkap', highlight: true }
    ],
    timeline: [
      {
        step: 10,
        title: 'Diserahkan ke sistem FSG / Baiqcore',
        meta: '14 Okt 2026  |  Amil H (Tim DBG)  |  Handoff selesai',
        duration: 'Selesai',
        state: 'done'
      }
    ],
    notes: [],
    applicantInfo: {
      originLetterNo: '005/YE-TB/X/2026 (Tanggal: 03 Okt 2026)',
      contact: 'care@yayasane.or.id  |  +62 812-3311-0372',
      channel: 'Loket Kantor Pusat BSIM  |  Alamat: Kab. Sukabumi, Jawa Barat',
      trackingUrl: 'lacak.bsimaslahat.or.id/HCD-2026-0372'
    }
  },
  {
    id: 'HCD/2026/0402',
    entryDate: '16 Okt 2026',
    excludeFromTaskQueue: true,
    applicant: 'Yayasan Harapan Contoh',
    program: 'Renovasi Asrama & Sanitasi Santri',
    shortProgram: 'Renovasi Asrama',
    unitCode: 'CAG',
    unitLabel: 'Charity Group',
    amount: 'Rp 95.000.000',
    shortAmount: 'Rp 95 Jt',
    stage: 10,
    totalWorkingDays: '15 hari kerja',
    stageTitle: 'Tahap 10 dari 10: Review Berkas Pencairan (DBG)',
    stageShort: 'Tahap 10 dari 10: Review Berkas',
    stageCompactBadge: 'Tahap 10/10: Review DBG',
    stageSummary: 'Menunggu verifikasi tanda tangan pejabat berwenang sebelum ke FSG.',
    picName: 'Amil B',
    picCurrentName: 'Amil H',
    picRole: 'Tim DBG (Tahap 10)',
    slaBadge: 'Hari ke-7 (Lewat)',
    slaDetailBadge: 'SLA Overdue (Hari ke-7 dari 5 hari kerja)',
    slaTabletBadge: 'SLA Overdue (Hari ke-7)',
    slaDetail: 'SLA: 5 hari kerja',
    slaStatus: 'overdue',
    trackerHighlight: 'Tahap 10/10: Review Berkas Pencairan (PIC: Amil H) • SLA Overdue Hari ke-7',
    trackerCompact: 'Tahap 10/10: Review Berkas DBG (SLA Overdue H+7)',
    stageNotes: [
      'Selesai • 16 Okt',
      'Selesai • Ke Unit CAG',
      'Selesai • 17 Okt',
      'Selesai • Amil B',
      'Selesai • Skor 88/100',
      'Selesai • Disetujui',
      'Selesai • Risiko Rendah',
      'Selesai • Disetujui 24 Okt',
      'Selesai • 5/5 Lengkap',
      'Aktif • Hari ke-7 (Overdue)'
    ],
    documents: [
      { label: 'Surat permohonan resmi', meta: 'PDF 1,1 MB', status: 'Lengkap' },
      { label: 'Proposal & rencana anggaran', meta: 'XLSX 490 KB', status: 'Lengkap' },
      { label: 'Hasil asesmen & persetujuan Asmen', meta: 'Disetujui 21 Okt', status: 'Lengkap', pill: true },
      { label: 'Dokumen legalitas penerima', meta: 'PDF 780 KB', status: 'Lengkap' },
      { label: 'Rekening tujuan (4 digit akhir)', meta: 'BSI **** 6190', status: 'Lengkap', highlight: true }
    ],
    timeline: [
      {
        step: 10,
        title: 'Review berkas pencairan DBG (Tahap Akhir menuju FSG)',
        meta: '25 Okt 2026 s.d. Sekarang  |  Amil H (Tim DBG)',
        duration: 'Hari ke-7 (Overdue)',
        state: 'alert'
      }
    ],
    notes: [],
    applicantInfo: {
      originLetterNo: '021/PP-F/X/2026 (Tanggal: 15 Okt 2026)',
      contact: 'admin@pesantrenf.sch.id  |  +62 813-7744-0402',
      channel: 'Loket Kantor Pusat BSIM  |  Alamat: Kab. Garut, Jawa Barat',
      trackingUrl: 'lacak.bsimaslahat.or.id/HCD-2026-0402'
    }
  },
  {
    id: 'HCD/2026/0415',
    entryDate: '27 Okt 2026',
    applicant: 'Klinik Sosial G',
    program: 'Pengadaan Alat Kesehatan Layanan Dhuafa',
    shortProgram: 'Alat Kesehatan',
    unitCode: 'CRG',
    unitLabel: 'Care & Rescue',
    amount: 'Rp 75.000.000',
    shortAmount: 'Rp 75 Jt',
    stage: 5,
    totalWorkingDays: '8 hari kerja',
    stageTitle: 'Tahap 5 dari 10: Hasil Asesmen PIC',
    stageShort: 'Tahap 5 dari 10: Hasil Asesmen',
    stageCompactBadge: 'Tahap 5/10: Asesmen',
    stageSummary: 'PIC sedang melengkapi berita acara kunjungan lapangan.',
    picName: 'Amil B',
    picCurrentName: 'Amil B',
    picRole: 'PIC Asesmen CRG',
    slaBadge: 'Hari ke-6 (Lewat)',
    slaDetailBadge: 'SLA Overdue (Hari ke-6 dari 5 hari kerja)',
    slaTabletBadge: 'SLA Overdue (Hari ke-6)',
    slaDetail: 'SLA: 5 hari kerja',
    slaStatus: 'overdue',
    trackerHighlight: 'Tahap 5/10: Hasil Asesmen PIC (PIC: Amil B) • SLA Overdue Hari ke-6',
    trackerCompact: 'Tahap 5/10: Hasil Asesmen (SLA Overdue H+6)',
    stageNotes: [
      'Selesai • 27 Okt',
      'Selesai • Ke Unit CRG',
      'Selesai • 28 Okt',
      'Selesai • Amil B',
      'Aktif • Hari ke-6 (Overdue)',
      'Menunggu',
      'Menunggu',
      'Menunggu',
      'Menunggu',
      'Menunggu'
    ],
    documents: [
      { label: 'Surat permohonan resmi', meta: 'PDF 1,3 MB', status: 'Lengkap' },
      { label: 'Proposal & rencana anggaran', meta: 'XLSX 365 KB', status: 'Lengkap' },
      { label: 'Hasil asesmen & persetujuan Asmen', meta: 'Menunggu PIC', status: 'Proses' },
      { label: 'Dokumen legalitas penerima', meta: 'PDF 640 KB', status: 'Lengkap' },
      { label: 'Rekening tujuan', meta: 'Menunggu Tahap 9', status: 'Menunggu' }
    ],
    timeline: [
      {
        step: 5,
        title: 'Penyusunan hasil asesmen PIC',
        meta: '29 Okt 2026 s.d. Sekarang  |  Amil B (PIC Asesmen)',
        duration: 'Hari ke-6 (Overdue)',
        state: 'alert'
      }
    ],
    notes: [],
    applicantInfo: {
      originLetterNo: '039/KSG/X/2026 (Tanggal: 26 Okt 2026)',
      contact: 'layanan@klinikg.or.id  |  +62 812-5566-0415',
      channel: 'Email Resmi BSIM  |  Alamat: Kota Tangerang, Banten',
      trackingUrl: 'lacak.bsimaslahat.or.id/HCD-2026-0415'
    }
  },
  {
    id: 'HCD/2026/0388',
    entryDate: '12 Okt 2026',
    applicant: 'Kelompok Usaha Contoh G',
    program: 'Modal Usaha Mikro',
    shortProgram: 'Modal Usaha Mikro',
    unitCode: 'CAG',
    unitLabel: 'Charity Group',
    amount: 'Rp 50.000.000',
    shortAmount: 'Rp 50 Jt',
    stage: 5,
    rejected: true,
    rejectedStageLabel: 'Ditolak di Tahap 5 (Asesmen)',
    rejectedShortBadge: 'Ditolak Tahap 5',
    rejectedReason:
      'Hasil kunjungan lapangan menunjukkan usaha belum berjalan aktif sesuai syarat program.',
    rejectedMeta: 'Dicatat: 18 Okt 2026 oleh Amil B & disetujui Amil E',
    totalWorkingDays: '6 hari kerja',
    stageTitle: 'Ditolak pada Tahap 5: Hasil Asesmen',
    stageShort: 'Ditolak Tahap 5: Asesmen',
    stageCompactBadge: 'Ditolak Tahap 5',
    stageSummary:
      'Hasil kunjungan lapangan menunjukkan usaha belum berjalan aktif sesuai syarat program.',
    picName: 'Amil B',
    picCurrentName: 'Amil E',
    picRole: 'PIC Asesmen CAG',
    slaBadge: 'Ditolak',
    slaDetailBadge: 'Pengajuan Ditolak pada Tahap 5',
    slaTabletBadge: 'Ditolak di Tahap 5',
    slaDetail: 'Arsip HCD',
    slaStatus: 'rejected',
    trackerHighlight: 'Ditolak pada Tahap 5: Hasil Asesmen',
    trackerCompact: 'Ditolak pada Tahap 5',
    stageNotes: [
      'Selesai • 12 Okt',
      'Selesai • Ke Unit CAG',
      'Selesai • 13 Okt',
      'Selesai • Amil B',
      'Ditolak • Usaha Belum Aktif',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan'
    ],
    documents: [
      { label: 'Surat permohonan resmi', meta: 'PDF 890 KB', status: 'Lengkap' },
      { label: 'Proposal & rencana anggaran', meta: 'XLSX 280 KB', status: 'Lengkap' },
      { label: 'Hasil asesmen & persetujuan Asmen', meta: 'Tidak memenuhi syarat', status: 'Ditolak' },
      { label: 'Dokumen legalitas penerima', meta: 'PDF 420 KB', status: 'Lengkap' },
      { label: 'Rekening tujuan', meta: 'Dihentikan', status: 'Dihentikan' }
    ],
    timeline: [
      {
        step: 5,
        title: 'Pengajuan ditolak pada Hasil Asesmen PIC',
        meta: '18 Okt 2026  |  Amil B & Amil E',
        duration: 'Ditolak',
        state: 'alert'
      }
    ],
    notes: [],
    applicantInfo: {
      originLetterNo: '009/KUG/X/2026 (Tanggal: 11 Okt 2026)',
      contact: 'pengurus@usahag.org  |  +62 812-1122-0388',
      channel: 'Loket Kantor Pusat BSIM  |  Alamat: Kab. Cianjur, Jawa Barat',
      trackingUrl: 'lacak.bsimaslahat.or.id/HCD-2026-0388'
    }
  },
  {
    id: 'HCD/2026/0420',
    entryDate: '02 Nov 2026',
    applicant: 'Pondok Pesantren Contoh H',
    program: 'Renovasi Ruang Belajar Santri',
    shortProgram: 'Renovasi Ruang Belajar',
    unitCode: 'CAG',
    unitLabel: 'Charity Group',
    amount: 'Rp 35.000.000',
    shortAmount: 'Rp 35 Jt',
    stage: 4,
    taskCategory: 'asmen_pic',
    taskTimeLabel: 'Masuk unit hari ini, 09.40 WIB',
    taskBadgeLabel: 'Tahap 4: Perlu Tunjuk PIC Asesmen',
    taskDescription:
      'Pengajuan Rp 35.000.000 [Contoh]. Pilih petugas yang bebannya masih longgar lalu kirim tugas beserta notifikasi Email & Dashboard otomatis.',
    totalWorkingDays: '2 hari kerja',
    stageTitle: 'Tahap 4 dari 10: Perlu Tunjuk PIC Asesmen',
    stageShort: 'Tahap 4: Tunjuk PIC Asesmen',
    stageCompactBadge: 'Pilih PIC',
    stageSummary: 'Menunggu Asisten Manajer menunjuk PIC Asesmen lapangan.',
    picName: 'Belum ditunjuk',
    picCurrentName: 'Amil E',
    picRole: 'Asmen CAG (Tahap 4)',
    slaBadge: 'Masuk hari ini',
    slaDetailBadge: 'Tahap 4: Perlu Tunjuk PIC Asesmen',
    slaTabletBadge: 'Masuk hari ini',
    slaDetail: 'SLA: 2 hari kerja',
    slaStatus: 'normal',
    trackerHighlight: 'Tahap 4/10: Menunggu Disposisi PIC (Asmen CAG)',
    trackerCompact: 'Tahap 4/10: Tunjuk PIC Asesmen',
    stageNotes: [
      'Selesai • 01 Nov',
      'Selesai • Ke Unit CAG',
      'Selesai • 02 Nov',
      'Aktif • Pilih PIC',
      'Menunggu',
      'Menunggu',
      'Menunggu',
      'Menunggu',
      'Menunggu',
      'Menunggu'
    ],
    documents: [
      { label: 'Surat permohonan resmi', meta: 'PDF 1,1 MB', status: 'Lengkap' },
      { label: 'Proposal & rencana anggaran', meta: 'XLSX 305 KB', status: 'Lengkap' },
      { label: 'Hasil asesmen', meta: 'Menunggu PIC', status: 'Proses' },
      { label: 'Dokumen legalitas penerima', meta: 'PDF 720 KB', status: 'Lengkap' },
      { label: 'Rekening tujuan', meta: 'Menunggu Tahap 9', status: 'Menunggu' }
    ],
    timeline: [
      {
        step: 1,
        title: 'Surat diterima dan dicatat',
        meta: '01 Nov 2026  |  Amil F (Admin BSIM)',
        duration: 'Selesai',
        state: 'done'
      },
      {
        step: 4,
        title: 'Menunggu penunjukan PIC Asesmen oleh Asmen CAG',
        meta: '02 Nov 2026, 09.40 WIB  |  Amil E (Asisten Manajer)',
        duration: 'Hari ke-1',
        state: 'active'
      }
    ],
    notes: [],
    applicantInfo: {
      originLetterNo: '052/PPH/XI/2026 (Tanggal: 01 Nov 2026)',
      contact: 'admin@pesantrenh.sch.id  |  +62 813-2200-0420',
      channel: 'Loket Kantor Pusat BSIM  |  Alamat: Kab. Tasikmalaya, Jawa Barat',
      trackingUrl: 'lacak.bsimaslahat.or.id/HCD-2026-0420'
    }
  },
  {
    id: 'HCD/2026/0421',
    entryDate: '01 Nov 2026',
    applicant: 'Ibu Siti Contoh (Perorangan)',
    program: 'Bantuan Alat Bantu Dengar & Pengobatan',
    shortProgram: 'Alat Bantu Dengar',
    unitCode: 'CRG',
    unitLabel: 'Care & Rescue',
    amount: 'Rp 15.000.000',
    shortAmount: 'Rp 15 Jt',
    stage: 2,
    taskCategory: 'dbg_admin',
    taskTimeLabel: 'Diterima Admin BSIM kemarin',
    taskBadgeLabel: 'Tahap 2: Disposisi Tim DBG ke Unit Kerja',
    taskDescription:
      'Surat permohonan bantuan kesehatan perorangan telah diverifikasi Admin BSIM. Teruskan ke unit kerja terkait.',
    totalWorkingDays: '1 hari kerja',
    stageTitle: 'Tahap 2 dari 10: Disposisi Tim DBG ke Unit Kerja',
    stageShort: 'Tahap 2: Disposisi DBG',
    stageCompactBadge: 'Tentukan Unit',
    stageSummary: 'Menunggu Tim DBG meneruskan surat masuk ke Unit CRG atau CAG.',
    picName: 'Amil G',
    picCurrentName: 'Amil G',
    picRole: 'Tim DBG (Tahap 2)',
    slaBadge: '4 jam di Resepsionis',
    slaDetailBadge: 'Tahap 2: Disposisi Tim DBG',
    slaTabletBadge: 'Diterima kemarin',
    slaDetail: 'SLA: 1 hari kerja',
    slaStatus: 'normal',
    trackerHighlight: 'Tahap 2/10: Disposisi Tim DBG ke Unit Kerja',
    trackerCompact: 'Tahap 2/10: Disposisi Unit DBG',
    stageNotes: [
      'Selesai • 01 Nov',
      'Aktif • Tentukan Unit',
      'Menunggu',
      'Menunggu',
      'Menunggu',
      'Menunggu',
      'Menunggu',
      'Menunggu',
      'Menunggu',
      'Menunggu'
    ],
    documents: [
      { label: 'Surat permohonan resmi', meta: 'PDF 640 KB', status: 'Lengkap' },
      { label: 'Rincian kebutuhan alat medis', meta: 'PDF 410 KB', status: 'Lengkap' },
      { label: 'Hasil asesmen', meta: 'Menunggu Tahap 5', status: 'Menunggu' },
      { label: 'KTP & Surat Keterangan Tidak Mampu', meta: 'PDF 520 KB', status: 'Lengkap' },
      { label: 'Rekening tujuan', meta: 'Menunggu Tahap 9', status: 'Menunggu' }
    ],
    timeline: [
      {
        step: 1,
        title: 'Surat diterima dan dicatat',
        meta: '01 Nov 2026  |  Amil F (Admin BSIM)',
        duration: 'Selesai',
        state: 'done'
      },
      {
        step: 2,
        title: 'Disposisi Tim DBG ke Unit Kerja',
        meta: 'Menunggu distribusi unit',
        duration: 'Hari ke-1',
        state: 'active'
      }
    ],
    notes: [],
    applicantInfo: {
      originLetterNo: 'PER/0421/XI/2026 (Tanggal: 01 Nov 2026)',
      contact: 'siti.keluarga@gmail.com  |  +62 812-7700-0421',
      channel: 'Loket Kantor Pusat BSIM  |  Alamat: Jakarta Timur',
      trackingUrl: 'lacak.bsimaslahat.or.id/HCD-2026-0421'
    }
  },
  {
    id: 'HCD/2026/0422',
    entryDate: '02 Nov 2026',
    applicant: 'Paguyuban Tani Sejahtera',
    program: 'Bantuan Bibit & Modal Pertanian',
    shortProgram: 'Bantuan Bibit & Modal',
    unitCode: 'CAG',
    unitLabel: 'Charity Group',
    amount: 'Rp 40.000.000',
    shortAmount: 'Rp 40 Jt',
    stage: 2,
    taskCategory: 'dbg_admin',
    taskTimeLabel: '4 jam di Resepsionis',
    taskBadgeLabel: 'Tahap 2: Tentukan Unit Kerja',
    taskDescription: 'Surat baru masuk dari resepsionis, perlu diteruskan ke Unit CAG.',
    totalWorkingDays: '1 hari kerja',
    stageTitle: 'Tahap 2 dari 10: Disposisi ke Unit Kerja',
    stageShort: 'Tahap 2: Tentukan Unit',
    stageCompactBadge: 'Tentukan Unit',
    stageSummary: 'Menunggu Tim DBG meneruskan pengajuan ke Unit CAG.',
    picName: 'Amil G',
    picCurrentName: 'Amil G',
    picRole: 'Tim DBG (Tahap 2)',
    slaBadge: '4 jam di Resepsionis',
    slaDetailBadge: 'Surat Baru • Tahap 2',
    slaTabletBadge: '4 jam',
    slaDetail: 'SLA: 1 hari kerja',
    slaStatus: 'warning',
    trackerHighlight: 'Tahap 2/10: Menunggu Disposisi Unit CAG',
    trackerCompact: 'Tahap 2/10: Tentukan Unit',
    stageNotes: [
      'Selesai • 02 Nov',
      'Aktif • Tentukan Unit',
      'Menunggu',
      'Menunggu',
      'Menunggu',
      'Menunggu',
      'Menunggu',
      'Menunggu',
      'Menunggu',
      'Menunggu'
    ],
    documents: [
      { label: 'Surat permohonan resmi', meta: 'PDF 780 KB', status: 'Lengkap' },
      { label: 'Proposal rencana tanam', meta: 'PDF 540 KB', status: 'Lengkap' }
    ],
    timeline: [
      {
        step: 1,
        title: 'Surat diterima di Resepsionis',
        meta: '02 Nov 2026  |  Amil F',
        duration: '4 jam',
        state: 'done'
      }
    ],
    notes: [],
    applicantInfo: {
      originLetterNo: '003/PTS/XI/2026',
      contact: 'paguyuban@tanisejahtera.org  |  +62 813-9900-0422',
      channel: 'Loket Kantor Pusat BSIM  |  Alamat: Kab. Subang, Jawa Barat',
      trackingUrl: 'lacak.bsimaslahat.or.id/HCD-2026-0422'
    }
  },
  {
    id: 'HCD/2026/0409',
    entryDate: '28 Okt 2026',
    applicant: 'Majelis Contoh F',
    program: 'Bantuan Perlengkapan Mengaji',
    shortProgram: 'Perlengkapan Mengaji',
    unitCode: 'CAG',
    unitLabel: 'Charity Group',
    amount: 'Rp 20.000.000',
    shortAmount: 'Rp 20 Jt',
    stage: 1,
    rejected: true,
    rejectedStageLabel: 'Ditolak di Tahap 1',
    rejectedShortBadge: 'Ditolak Tahap 1',
    rejectedReason:
      'Surat permohonan belum ditandatangani pengurus dan tidak ada rincian kebutuhan dana.',
    rejectedMeta: 'Dicatat: 28 Okt 2026 oleh Amil C (Admin HCD)',
    totalWorkingDays: '1 hari kerja',
    stageTitle: 'Ditolak di Tahap 1: Verifikasi Surat Masuk',
    stageShort: 'Ditolak Tahap 1',
    stageCompactBadge: 'Ditolak Tahap 1',
    stageSummary:
      'Surat permohonan belum ditandatangani pengurus dan tidak ada rincian kebutuhan dana.',
    picName: 'Amil C',
    picCurrentName: 'Amil C',
    picRole: 'Admin HCD (Tahap 1)',
    slaBadge: 'Ditolak',
    slaDetailBadge: 'Ditolak di Tahap 1',
    slaTabletBadge: 'Ditolak di Tahap 1',
    slaDetail: 'Arsip HCD',
    slaStatus: 'rejected',
    trackerHighlight: 'Ditolak pada Tahap 1: Administrasi Surat Masuk',
    trackerCompact: 'Ditolak pada Tahap 1',
    stageNotes: [
      'Ditolak • Berkas Tidak Lengkap',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan'
    ],
    documents: [
      { label: 'Surat permohonan resmi', meta: 'Belum ditandatangani', status: 'Ditolak' },
      { label: 'Rincian kebutuhan dana', meta: 'Tidak terlampir', status: 'Ditolak' }
    ],
    timeline: [
      {
        step: 1,
        title: 'Surat ditolak pada pemeriksaan awal',
        meta: '28 Okt 2026  |  Amil C (Admin HCD)',
        duration: 'Ditolak',
        state: 'alert'
      }
    ],
    notes: [],
    applicantInfo: {
      originLetterNo: '015/MCF/X/2026',
      contact: 'majelis.f@gmail.com  |  +62 812-4090-0409',
      channel: 'Loket Kantor Pusat BSIM  |  Alamat: Kota Bogor, Jawa Barat',
      trackingUrl: 'lacak.bsimaslahat.or.id/HCD-2026-0409'
    }
  },
  {
    id: 'HCD/2026/0381',
    entryDate: '09 Okt 2026',
    applicant: 'Yayasan Karya Bersama',
    program: 'Bantuan Operasional Rumah Singgah',
    shortProgram: 'Rumah Singgah',
    unitCode: 'CRG',
    unitLabel: 'Care & Rescue',
    amount: 'Rp 55.000.000',
    shortAmount: 'Rp 55 Jt',
    stage: 5,
    rejected: true,
    rejectedStageLabel: 'Ditolak di Tahap 5',
    rejectedShortBadge: 'Ditolak Tahap 5',
    rejectedReason:
      'Pemohon belum melampirkan akta legalitas yayasan dan rekening resmi lembaga.',
    rejectedMeta: 'Dicatat: 14 Okt 2026 oleh Amil B',
    totalWorkingDays: '5 hari kerja',
    stageTitle: 'Ditolak di Tahap 5: Kelengkapan Legalitas',
    stageShort: 'Ditolak Tahap 5',
    stageCompactBadge: 'Ditolak Tahap 5',
    stageSummary:
      'Pemohon belum melampirkan akta legalitas yayasan dan rekening resmi lembaga.',
    picName: 'Amil B',
    picCurrentName: 'Amil B',
    picRole: 'PIC Asesmen CRG',
    slaBadge: 'Ditolak',
    slaDetailBadge: 'Ditolak di Tahap 5',
    slaTabletBadge: 'Ditolak Tahap 5',
    slaDetail: 'Arsip HCD',
    slaStatus: 'rejected',
    trackerHighlight: 'Ditolak pada Tahap 5: Legalitas Belum Lengkap',
    trackerCompact: 'Ditolak Tahap 5',
    stageNotes: [
      'Selesai',
      'Selesai',
      'Selesai',
      'Selesai',
      'Ditolak • Akta & Rekening',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan'
    ],
    documents: [
      { label: 'Akta legalitas yayasan', meta: 'Belum terlampir', status: 'Ditolak' },
      { label: 'Rekening resmi lembaga', meta: 'Belum terlampir', status: 'Ditolak' }
    ],
    timeline: [
      {
        step: 5,
        title: 'Pengajuan ditolak karena legalitas tidak lengkap',
        meta: '14 Okt 2026  |  Amil B',
        duration: 'Ditolak',
        state: 'alert'
      }
    ],
    notes: [],
    applicantInfo: {
      originLetterNo: '008/YKB/X/2026',
      contact: 'info@karyabersama.or.id  |  +62 812-3810-0381',
      channel: 'Email Resmi BSIM  |  Alamat: Kota Bekasi, Jawa Barat',
      trackingUrl: 'lacak.bsimaslahat.or.id/HCD-2026-0381'
    }
  },
  {
    id: 'HCD/2026/0375',
    entryDate: '06 Okt 2026',
    applicant: 'Lembaga Sosial Harapan I',
    program: 'Santunan Pendidikan Anak Yatim',
    shortProgram: 'Santunan Pendidikan',
    unitCode: 'CAG',
    unitLabel: 'Charity Group',
    amount: 'Rp 30.000.000',
    shortAmount: 'Rp 30 Jt',
    stage: 3,
    rejected: true,
    rejectedStageLabel: 'Ditolak di Tahap 3',
    rejectedShortBadge: 'Ditolak Tahap 3',
    rejectedReason: 'Program pengajuan duplikat dengan pengajuan aktif bulan berjalan.',
    rejectedMeta: 'Dicatat: 08 Okt 2026 oleh Amil C (Admin HCD)',
    totalWorkingDays: '2 hari kerja',
    stageTitle: 'Ditolak di Tahap 3: Duplikasi Pengajuan',
    stageShort: 'Ditolak Tahap 3',
    stageCompactBadge: 'Ditolak Tahap 3',
    stageSummary: 'Program pengajuan duplikat dengan pengajuan aktif bulan berjalan.',
    picName: 'Amil C',
    picCurrentName: 'Amil C',
    picRole: 'Admin HCD',
    slaBadge: 'Ditolak',
    slaDetailBadge: 'Ditolak di Tahap 3',
    slaTabletBadge: 'Ditolak Tahap 3',
    slaDetail: 'Arsip HCD',
    slaStatus: 'rejected',
    trackerHighlight: 'Ditolak pada Tahap 3: Duplikasi Berkas',
    trackerCompact: 'Ditolak Tahap 3',
    stageNotes: [
      'Selesai',
      'Selesai',
      'Ditolak • Duplikasi',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan',
      'Dihentikan'
    ],
    documents: [],
    timeline: [],
    notes: [],
    applicantInfo: {
      originLetterNo: '002/LSHI/X/2026',
      contact: 'sekretariat@harapani.or.id  |  +62 813-3750-0375',
      channel: 'Loket Kantor Pusat BSIM  |  Alamat: Jakarta Selatan',
      trackingUrl: 'lacak.bsimaslahat.or.id/HCD-2026-0375'
    }
  },
  {
    id: 'HCD/2026/0419',
    entryDate: '29 Okt 2026',
    excludeFromTaskQueue: true,
    applicant: 'Masjid Al-Ikhlas Contoh',
    program: 'Renovasi Tempat Wudhu & Sarana Ibadah',
    shortProgram: 'Sarana Ibadah',
    unitCode: 'CRG',
    unitLabel: 'Care & Rescue',
    amount: 'Rp 40.000.000',
    shortAmount: 'Rp 40 Jt',
    stage: 9,
    totalWorkingDays: '10 hari kerja',
    stageTitle: 'Tahap 9 dari 10: Revisi Pakta Integritas',
    stageShort: 'Tahap 9: Revisi Berkas',
    stageCompactBadge: 'Revisi T9',
    stageSummary: 'Berkas Pakta Integritas bermeterai belum jelas terbaca saat review DBG.',
    picName: 'Amil E',
    picCurrentName: 'Amil H',
    picRole: 'Tim DBG (Tahap 10)',
    slaBadge: 'Revisi T9',
    slaDetailBadge: 'Menunggu Revisi Berkas Tahap 9',
    slaTabletBadge: 'Revisi T9',
    slaDetail: 'SLA: 5 hari kerja',
    slaStatus: 'warning',
    trackerHighlight: 'Tahap 9/10: Revisi Pakta Integritas (Email revisi T9)',
    trackerCompact: 'Tahap 9/10: Revisi T9',
    stageNotes: [
      'Selesai',
      'Selesai',
      'Selesai',
      'Selesai',
      'Selesai',
      'Selesai',
      'Selesai',
      'Selesai',
      'Revisi • Pakta Integritas',
      'Menunggu'
    ],
    documents: [
      { label: 'Surat permohonan resmi', meta: 'PDF 1,1 MB', status: 'Lengkap' },
      { label: 'Pakta Integritas bermeterai', meta: 'Perlu unggah ulang', status: 'Revisi' }
    ],
    timeline: [
      {
        step: 9,
        title: 'Email revisi Tahap 9 dikirim ke pemohon',
        meta: '02 Nov 2026  |  Amil H (Tim DBG)',
        duration: 'Menunggu pemohon',
        state: 'warning'
      }
    ],
    notes: [],
    applicantInfo: {
      originLetterNo: '041/MAI/X/2026',
      contact: 'dkm@alikhlas.or.id  |  +62 812-4190-0419',
      channel: 'Portal Publik BSIM  |  Alamat: Kota Bogor, Jawa Barat',
      trackingUrl: 'lacak.bsimaslahat.or.id/HCD-2026-0419'
    }
  }
];
