import React, { createContext, useContext, useMemo, useState } from 'react';
import { INITIAL_SUBMISSIONS, toSubmissionSlug } from '../data/mockHcdData';

const HcdContext = createContext(null);

const INITIAL_AUDIT_LOGS = [
  {
    id: 'log-1',
    timeDesktop: '19 Nov 09:42:18',
    timeTablet: '19 Nov 09:42 WIB',
    timeMobile: '19 Nov 09:42',
    actor: 'Amil Erawan (Asmen)',
    actorTablet: 'Amil Erawan (Asmen HCD)',
    actorShort: 'Amil Erawan (Disposisi)',
    initials: 'AE',
    module: 'Disposisi PIC',
    moduleTablet: 'Disposisi PIC',
    category: 'STAGE',
    detail: 'Menugaskan Amil Budi sebagai PIC Asesmen untuk surat HCD/2026/0401 (Unit CAG).',
    detailMobile: 'Menunjuk Amil Budi sbg PIC Asesmen surat HCD/2026/0401 (CAG).',
    submissionId: 'HCD/2026/0401',
    result: 'Sukses',
    ip: '10.22.4.18',
    tone: 'blue'
  },
  {
    id: 'log-2',
    timeDesktop: '19 Nov 09:15:04',
    timeTablet: '19 Nov 09:15 WIB',
    timeMobile: '19 Nov 09:15',
    actor: 'Pak Hendra (Tim DBG)',
    actorTablet: 'Pak Hendra (Tim DBG)',
    actorShort: 'Pak Hendra (Akses Rekening)',
    initials: 'PH',
    module: 'Akses Rekening',
    moduleTablet: 'Akses Rekening T10',
    category: 'ACCOUNT',
    detail: 'Membuka verifikasi rekening penuh penerima HCD/2026/0397 pada Review Berkas Tahap 10.',
    detailMobile: 'Membuka rekening penuh HCD/2026/0397 pada Review Berkas Tahap 10 DBG.',
    submissionId: 'HCD/2026/0397',
    result: 'Diaudit',
    ip: '10.22.5.10',
    tone: 'mint'
  },
  {
    id: 'log-3',
    timeDesktop: '18 Nov 16:40:12',
    timeTablet: '18 Nov 16:40 WIB',
    timeMobile: '18 Nov 16:40',
    actor: 'Amil Citra (Admin BSIM)',
    actorTablet: 'Amil Citra (Admin BSIM)',
    actorShort: 'Amil Citra (Export FSG)',
    initials: 'AC',
    module: 'Export FSG',
    moduleTablet: 'Export Handoff FSG',
    category: 'EXPORT',
    detail: 'Export Paket_Handoff_FSG_18Nov.xlsx: 12 berkas lolos Tahap 10 diserahkan ke sistem FSG.',
    detailMobile: 'Export 12 berkas lolos Tahap 10 ke FSG & Email resmi pemohon terkirim.',
    submissionId: 'HCD/2026/0397',
    result: 'Sukses',
    ip: '10.22.4.11',
    tone: 'sky'
  },
  {
    id: 'log-4',
    timeDesktop: '18 Nov 14:22:55',
    timeTablet: '18 Nov 14:22 WIB',
    timeMobile: '18 Nov 14:22',
    actor: 'Amil Budi (PIC)',
    actorTablet: 'Amil Budi (PIC Asesmen)',
    actorShort: 'Amil Budi (Asesmen)',
    initials: 'AB',
    module: 'Asesmen Tahap 5',
    moduleTablet: 'Asesmen Tahap 5',
    category: 'STAGE',
    detail: 'Mengisi skor kelayakan lapangan (84/100) & meloloskan HCD/2026/0398 ke Tahap 6 (Review).',
    detailMobile: 'Skor kelayakan 84/100 untuk HCD/2026/0398 (Tahap 6).',
    submissionId: 'HCD/2026/0398',
    result: 'Sukses',
    ip: '10.22.6.03',
    tone: 'amber',
    hideOnTabletMobile: true
  },
  {
    id: 'log-5',
    timeDesktop: '18 Nov 11:05:31',
    timeTablet: '18 Nov 11:05 WIB',
    timeMobile: '18 Nov 11:05',
    actor: 'Amil Erawan (Asmen)',
    actorTablet: 'Amil Erawan (Asmen HCD)',
    actorShort: 'Amil Erawan (Tolak)',
    initials: 'AE',
    module: 'Tolak Berkas',
    moduleTablet: 'Penolakan Berkas',
    category: 'REJECT_WBS',
    detail: 'Menolak HCD/2026/0392 (Alasan: Proposal ganda di tahun berjalan) & kirim notifikasi Email Resmi.',
    detailMobile: 'Menolak HCD/2026/0392 (Proposal ganda) & mengirim Email resmi pemohon.',
    submissionId: 'HCD/2026/0392',
    result: 'Ditolak',
    ip: '10.22.4.18',
    tone: 'red'
  },
  {
    id: 'log-6',
    timeDesktop: '17 Nov 17:30:02',
    timeTablet: '17 Nov 17:30 WIB',
    timeMobile: '17 Nov 17:30',
    actor: 'Pelapor Anonim (WBS)',
    actorTablet: 'Pelapor Anonim (WBS)',
    actorShort: 'Pelapor Anonim (WBS)',
    initials: 'WB',
    module: 'Laporan WBS',
    moduleTablet: 'Pengaduan Terenkripsi',
    category: 'REJECT_WBS',
    detail: 'Laporan terenkripsi kode WBS-2026-019 diteruskan otomatis ke Tim Kepatuhan BSI Maslahat.',
    detailMobile: 'Laporan pengaduan WBS-2026-019 diteruskan ke Tim Kepatuhan.',
    submissionId: null,
    result: 'Terkunci',
    ip: 'Anonim',
    tone: 'gray',
    hideOnMobile: true
  }
];

export function HcdProvider({ children }) {
  const [submissions, setSubmissions] = useState(INITIAL_SUBMISSIONS);
  const [auditLogs, setAuditLogs] = useState(INITIAL_AUDIT_LOGS);

  function appendAudit({ actor, module, category, detail, submissionId = null, result = 'Sukses', tone = 'blue' }) {
    const now = new Date();
    const hhmmss = now.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
    const hhmm = hhmmss.slice(0, 5);
    const initials = (actor || 'AE')
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('');

    const entry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      timeDesktop: `Hari ini ${hhmmss}`,
      timeTablet: `Hari ini ${hhmm} WIB`,
      timeMobile: `Hari ini ${hhmm}`,
      actor: `${actor} (Staf HCD)`,
      actorTablet: `${actor} (Portal HCD)`,
      actorShort: `${actor} (${module})`,
      initials: initials || 'AE',
      module,
      moduleTablet: module,
      category,
      detail,
      detailMobile: detail,
      submissionId,
      result,
      ip: '10.22.4.18',
      tone
    };
    setAuditLogs((prev) => [entry, ...prev]);
  }

  const nextSubmissionId = useMemo(() => {
    const maxSeq = submissions.reduce((max, item) => {
      const match = /HCD\/2026\/(\d+)/.exec(item.id || '');
      const num = match ? parseInt(match[1], 10) : 0;
      return num > max ? num : max;
    }, 422);
    return `HCD/2026/${String(maxSeq + 1).padStart(4, '0')}`;
  }, [submissions]);

  function createSubmission(payload, actorName) {
    const newId = nextSubmissionId;
    const slug = toSubmissionSlug(newId);
    const unitCode = payload.unit === 'CRG' ? 'CRG' : 'CAG';
    const unitLabel = unitCode === 'CRG' ? 'Care & Rescue' : 'Charity Group';
    const isRejected = Boolean(payload.rejectReason && payload.rejectReason.trim());
    const cleanAmount = payload.amount?.trim() || 'Rp 0';
    const shortAmount = cleanAmount.length > 14 ? cleanAmount.split('|')[0].trim() : cleanAmount;
    const entryDate = payload.receivedDate?.trim() || '09 Nov 2026';

    const newItem = {
      id: newId,
      entryDate,
      applicant: payload.applicant.trim(),
      program: payload.program.trim(),
      shortProgram: payload.program.trim().slice(0, 32),
      unitCode,
      unitLabel,
      amount: shortAmount,
      shortAmount,
      stage: isRejected ? 1 : 2,
      rejected: isRejected,
      completed: false,
      taskCategory: isRejected ? undefined : 'dbg_admin',
      taskTimeLabel: 'Baru dicatat hari ini',
      rejectedStageLabel: isRejected ? 'Ditolak di Tahap 1' : undefined,
      rejectedShortBadge: isRejected ? 'Ditolak Tahap 1' : undefined,
      rejectedReason: isRejected ? payload.rejectReason.trim() : undefined,
      rejectedMeta: isRejected ? `Dicatat: ${entryDate} oleh ${actorName}` : undefined,
      totalWorkingDays: '1 hari kerja',
      stageTitle: isRejected
        ? 'Ditolak di Tahap 1: Pemeriksaan Awal'
        : 'Tahap 2 dari 10: Disposisi Tim DBG ke Unit Kerja',
      stageShort: isRejected ? 'Ditolak Tahap 1' : 'Tahap 2: Disposisi DBG',
      stageCompactBadge: isRejected ? 'Ditolak Tahap 1' : 'Tentukan Unit',
      stageSummary: isRejected
        ? payload.rejectReason.trim()
        : `Surat masuk dicatat oleh ${actorName}, menunggu disposisi Tim DBG ke Unit ${unitCode}.`,
      picName: actorName,
      picCurrentName: 'Tim DBG',
      picRole: isRejected ? 'Admin HCD (Tahap 1)' : 'Tim DBG (Tahap 2)',
      slaBadge: isRejected ? 'Ditolak' : 'Hari ke-1',
      slaDetailBadge: isRejected
        ? 'Ditolak di Tahap 1'
        : 'Tahap 2: Disposisi Tim DBG ke Unit Kerja',
      slaTabletBadge: isRejected ? 'Ditolak di Tahap 1' : 'Baru dicatat',
      slaDetail: isRejected ? 'Arsip HCD' : 'SLA: 1 hari kerja',
      slaStatus: isRejected ? 'rejected' : 'normal',
      trackerHighlight: isRejected
        ? 'Ditolak pada Tahap 1: Pemeriksaan Awal'
        : `Tahap 2/10: Disposisi Tim DBG ke Unit ${unitCode}`,
      trackerCompact: isRejected ? 'Ditolak pada Tahap 1' : `Tahap 2/10: Unit ${unitCode}`,
      stageNotes: isRejected
        ? [
            'Ditolak • Pemeriksaan Awal',
            'Dihentikan',
            'Dihentikan',
            'Dihentikan',
            'Dihentikan',
            'Dihentikan',
            'Dihentikan',
            'Dihentikan',
            'Dihentikan',
            'Dihentikan'
          ]
        : [
            `Selesai • ${entryDate}`,
            `Aktif • Unit ${unitCode}`,
            'Menunggu',
            'Menunggu',
            'Menunggu',
            'Menunggu',
            'Menunggu',
            'Menunggu',
            'Menunggu',
            'Menunggu'
          ],
      documents: (payload.files || []).length
        ? payload.files.map((f) => ({
            label: f.name,
            meta: f.sizeLabel,
            status: 'Lengkap'
          }))
        : [
            { label: 'Surat permohonan resmi', meta: 'PDF terlampir', status: 'Lengkap' },
            { label: 'Proposal & rencana anggaran', meta: 'Verifikasi awal', status: 'Lengkap' }
          ],
      timeline: [
        {
          step: 1,
          title: isRejected
            ? 'Surat ditolak pada pemeriksaan awal'
            : 'Surat permohonan masuk dicatat',
          meta: `${entryDate}  |  ${actorName}  |  Via ${payload.channel || 'Loket Kantor Pusat BSIM'}`,
          duration: isRejected ? 'Ditolak' : 'Selesai',
          state: isRejected ? 'alert' : 'done'
        }
      ],
      notes: [],
      applicantInfo: {
        originLetterNo: `${payload.originLetterNo || '024/YAN/2026'} (Tanggal: ${entryDate})`,
        contact: payload.contact.trim(),
        channel: `${payload.channel || 'Loket Kantor Pusat BSIM'}`,
        trackingUrl: `lacak.bsimaslahat.or.id/${slug}`
      }
    };

    setSubmissions((prev) => [newItem, ...prev]);
    appendAudit({
      actor: actorName,
      module: isRejected ? 'Tolak Berkas' : 'Catat Surat',
      category: isRejected ? 'REJECT_WBS' : 'STAGE',
      detail: isRejected
        ? `Menolak awal ${newId} (${payload.applicant.trim()}) — ${payload.rejectReason.trim()}.`
        : `Mencatat surat masuk baru ${newId} (${payload.applicant.trim()}) untuk Unit ${unitCode}.`,
      submissionId: newId,
      result: isRejected ? 'Ditolak' : 'Sukses',
      tone: isRejected ? 'red' : 'blue'
    });
    return newItem;
  }

  function addNote(submissionId, authorName, content) {
    const trimmed = content.trim();
    if (!trimmed) return;

    const now = new Date();
    const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const newNote = {
      id: `note-${Date.now()}`,
      author: `${authorName} (Asmen HCD)`,
      timestamp: `Hari ini, ${timeStr} WIB`,
      content: trimmed
    };

    setSubmissions((prev) =>
      prev.map((item) =>
        item.id === submissionId ? { ...item, notes: [...(item.notes || []), newNote] } : item
      )
    );
  }

  function handoffToFsg(submissionId, actorName) {
    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== submissionId) return item;
        const nextStageNotes = [...(item.stageNotes || [])];
        nextStageNotes[9] = 'Selesai • Diserahkan FSG';
        return {
          ...item,
          stage: 10,
          completed: true,
          rejected: false,
          slaStatus: 'done',
          slaBadge: 'Diserahkan ke FSG',
          slaDetailBadge: 'Selesai Tahap 10: Diserahkan ke FSG',
          slaTabletBadge: 'Diserahkan ke FSG',
          slaDetail: 'Handoff FSG selesai',
          stageTitle: 'Selesai Tahap 10: Diserahkan ke FSG',
          stageShort: 'Selesai Tahap 10: Diserahkan ke FSG',
          stageCompactBadge: 'Selesai Tahap 10: FSG',
          stageSummary: `Review berkas pencairan diselesaikan oleh ${actorName} dan diserahkan ke sistem FSG.`,
          trackerHighlight: 'Selesai Tahap 10: Diserahkan ke FSG',
          trackerCompact: 'Selesai Tahap 10: Diserahkan ke FSG',
          stageNotes: nextStageNotes,
          timeline: (item.timeline || []).map((t) =>
            t.step === 10
              ? {
                  ...t,
                  title: 'Review selesai & diserahkan ke sistem FSG',
                  meta: `Baru saja  |  ${actorName}  |  Paket data diteruskan satu arah ke FSG`,
                  duration: 'Selesai',
                  state: 'done'
                }
              : t
          )
        };
      })
    );
    appendAudit({
      actor: actorName,
      module: 'Export FSG',
      category: 'EXPORT',
      detail: `Menyelesaikan Review Tahap 10 & menyerahkan ${submissionId} ke sistem FSG.`,
      submissionId,
      result: 'Sukses',
      tone: 'sky'
    });
  }

  function rejectSubmission(submissionId, actorName, reason) {
    const cleanReason = (reason || 'Dokumen tidak memenuhi ketentuan penyaluran.').trim();
    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== submissionId) return item;
        const nextStageNotes = [...(item.stageNotes || [])];
        nextStageNotes[item.stage - 1] = 'Ditolak';
        return {
          ...item,
          rejected: true,
          completed: false,
          slaStatus: 'rejected',
          slaBadge: 'Ditolak',
          slaDetailBadge: `Ditolak pada Tahap ${item.stage}`,
          slaTabletBadge: 'Ditolak',
          slaDetail: 'Arsip HCD',
          stageTitle: `Ditolak pada Tahap ${item.stage}`,
          stageShort: `Ditolak Tahap ${item.stage}`,
          stageCompactBadge: `Ditolak Tahap ${item.stage}`,
          stageSummary: cleanReason,
          trackerHighlight: `Ditolak pada Tahap ${item.stage} oleh ${actorName}`,
          trackerCompact: `Ditolak pada Tahap ${item.stage}`,
          stageNotes: nextStageNotes,
          notes: [
            ...(item.notes || []),
            {
              id: `note-reject-${Date.now()}`,
              author: `${actorName} (Penolakan)`,
              timestamp: 'Baru saja',
              content: `Pengajuan ditolak: ${cleanReason}`
            }
          ]
        };
      })
    );
    appendAudit({
      actor: actorName,
      module: 'Tolak Berkas',
      category: 'REJECT_WBS',
      detail: `Menolak ${submissionId} (Alasan: ${cleanReason}) & kirim notifikasi Email Resmi.`,
      submissionId,
      result: 'Ditolak',
      tone: 'red'
    });
  }

  function approveAsmenToDbg(submissionId, actorName) {
    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== submissionId) return item;
        const nextStageNotes = [...(item.stageNotes || [])];
        nextStageNotes[5] = 'Selesai • Disetujui';
        nextStageNotes[6] = 'Aktif • Review Risiko';
        return {
          ...item,
          stage: 7,
          slaStatus: 'warning',
          slaBadge: 'Review Risiko DBG',
          slaDetailBadge: 'Tahap 7: Menunggu Review Risiko DBG',
          slaTabletBadge: 'Review Risiko DBG',
          slaDetail: 'SLA: 2 hari kerja',
          stageTitle: 'Tahap 7 dari 10: Review Risiko DBG',
          stageShort: 'Tahap 7 dari 10: Review Risiko',
          stageCompactBadge: 'Tahap 7/10: Risiko DBG',
          stageSummary: `Disetujui ${actorName}, menunggu telaah risiko Tim DBG.`,
          trackerHighlight: 'Tahap 7/10: Review Risiko DBG (PIC: Tim DBG)',
          trackerCompact: 'Tahap 7/10: Review Risiko DBG',
          stageNotes: nextStageNotes
        };
      })
    );
  }

  function requestPicRevision(submissionId, actorName, reason) {
    const cleanReason = (reason || 'Mohon lengkapi dokumentasi hasil kunjungan lokasi.').trim();
    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== submissionId) return item;
        const nextStageNotes = [...(item.stageNotes || [])];
        nextStageNotes[4] = 'Revisi Diminta';
        return {
          ...item,
          stage: 5,
          slaStatus: 'warning',
          slaBadge: 'Revisi PIC',
          stageTitle: 'Tahap 5 dari 10: Revisi Hasil Asesmen PIC',
          stageShort: 'Tahap 5: Revisi Asesmen PIC',
          stageCompactBadge: 'Revisi PIC',
          stageSummary: cleanReason,
          stageNotes: nextStageNotes,
          notes: [
            ...(item.notes || []),
            {
              id: `note-rev-${Date.now()}`,
              author: `${actorName} (Permintaan Revisi)`,
              timestamp: 'Baru saja',
              content: cleanReason
            }
          ]
        };
      })
    );
  }

  function assignPic(submissionId, picName, actorName) {
    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== submissionId) return item;
        const nextStageNotes = [...(item.stageNotes || [])];
        nextStageNotes[3] = `Selesai • ${picName}`;
        nextStageNotes[4] = 'Aktif • Asesmen PIC';
        return {
          ...item,
          stage: 5,
          picName,
          picCurrentName: picName,
          picRole: `PIC Asesmen ${item.unitCode}`,
          slaStatus: 'normal',
          slaBadge: 'Hari ke-1',
          stageTitle: 'Tahap 5 dari 10: Hasil Asesmen PIC',
          stageShort: 'Tahap 5 dari 10: Hasil Asesmen',
          stageCompactBadge: 'Tahap 5/10: Asesmen',
          stageSummary: `Ditugaskan oleh ${actorName} ke ${picName}. Notifikasi Email & Dashboard terkirim.`,
          stageNotes: nextStageNotes
        };
      })
    );
  }

  function dispatchUnit(submissionId, unitCode, actorName) {
    const unitLabel = unitCode === 'CRG' ? 'Care & Rescue' : 'Charity Group';
    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== submissionId) return item;
        const nextStageNotes = [...(item.stageNotes || [])];
        nextStageNotes[1] = `Selesai • Ke Unit ${unitCode}`;
        nextStageNotes[2] = 'Aktif • Diterima Unit';
        return {
          ...item,
          stage: 3,
          unitCode,
          unitLabel,
          slaStatus: 'normal',
          slaBadge: 'Diteruskan ke Unit',
          stageTitle: `Tahap 3 dari 10: Diterima Unit ${unitCode}`,
          stageShort: `Tahap 3: Diterima Unit ${unitCode}`,
          stageCompactBadge: `Unit ${unitCode}`,
          stageSummary: `Diteruskan oleh ${actorName} ke Unit ${unitCode} (${unitLabel}).`,
          stageNotes: nextStageNotes
        };
      })
    );
  }

  function reopenSubmission(submissionId, actorName) {
    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== submissionId) return item;
        const targetStage = item.stage <= 1 ? 2 : item.stage;
        return {
          ...item,
          rejected: false,
          completed: false,
          stage: targetStage,
          slaStatus: 'normal',
          slaBadge: 'Dibuka Kembali',
          slaDetailBadge: `Dibuka Kembali (Tahap ${targetStage})`,
          slaTabletBadge: `Aktif Tahap ${targetStage}`,
          slaDetail: 'SLA: 5 hari kerja',
          stageTitle: `Tahap ${targetStage} dari 10: Dibuka Kembali`,
          stageShort: `Tahap ${targetStage}: Dibuka Kembali`,
          stageCompactBadge: `Tahap ${targetStage}`,
          stageSummary: `Berkas dibuka kembali oleh ${actorName} setelah kelengkapan dokumen terpenuhi.`,
          notes: [
            ...(item.notes || []),
            {
              id: `note-reopen-${Date.now()}`,
              author: `${actorName} (Reopen)`,
              timestamp: 'Baru saja',
              content: 'Berkas dibuka kembali dari Arsip Ditolak.'
            }
          ]
        };
      })
    );
  }

  function handoffBatchToFsg(ids, actorName) {
    const idSet = new Set(ids);
    setSubmissions((prev) =>
      prev.map((item) => {
        if (!idSet.has(item.id)) return item;
        const nextStageNotes = [...(item.stageNotes || [])];
        nextStageNotes[9] = 'Selesai • Diserahkan FSG';
        return {
          ...item,
          stage: 10,
          completed: true,
          rejected: false,
          slaStatus: 'done',
          slaBadge: 'Diserahkan ke FSG',
          slaDetailBadge: 'Selesai Tahap 10: Diserahkan ke FSG',
          slaTabletBadge: 'Diserahkan ke FSG',
          slaDetail: 'Handoff FSG selesai',
          stageTitle: 'Selesai Tahap 10: Diserahkan ke FSG',
          stageShort: 'Selesai Tahap 10: Diserahkan ke FSG',
          stageCompactBadge: 'Selesai Tahap 10: FSG',
          stageSummary: `Diserahkan ke FSG oleh ${actorName}.`,
          trackerHighlight: 'Selesai Tahap 10: Diserahkan ke FSG',
          trackerCompact: 'Selesai Tahap 10: Diserahkan ke FSG',
          stageNotes: nextStageNotes
        };
      })
    );
    appendAudit({
      actor: actorName,
      module: 'Export FSG',
      category: 'EXPORT',
      detail: `Export Handoff FSG batch: ${ids.join(', ')} (${ids.length} berkas) diserahkan ke sistem FSG.`,
      submissionId: ids[0] || null,
      result: 'Sukses',
      tone: 'sky'
    });
  }

  function updateSubmissionStage(submissionId, newStageNum, actorName, noteText) {
    const stageNum = Math.min(10, Math.max(1, Number(newStageNum) || 10));
    const isFsgDone = stageNum === 10 && /selesai|fsg/i.test(noteText || '');

    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== submissionId) return item;
        const nextStageNotes = [...(item.stageNotes || [])];
        for (let i = 0; i < stageNum - 1; i += 1) {
          if (!nextStageNotes[i] || nextStageNotes[i] === 'Menunggu') {
            nextStageNotes[i] = 'Selesai';
          }
        }
        nextStageNotes[stageNum - 1] = isFsgDone ? 'Selesai • Diserahkan FSG' : 'Aktif • Diperbarui';

        return {
          ...item,
          stage: stageNum,
          completed: isFsgDone,
          rejected: false,
          slaStatus: isFsgDone ? 'done' : 'normal',
          slaBadge: isFsgDone ? 'Diserahkan ke FSG' : `Tahap ${stageNum}/10`,
          stageTitle: isFsgDone
            ? 'Selesai Tahap 10: Diserahkan ke FSG'
            : `Tahap ${stageNum} dari 10: Diperbarui`,
          stageShort: isFsgDone
            ? 'Selesai Tahap 10: Diserahkan ke FSG'
            : `Tahap ${stageNum} dari 10`,
          stageSummary: noteText?.trim() || item.stageSummary,
          stageNotes: nextStageNotes,
          notes: noteText?.trim()
            ? [
                ...(item.notes || []),
                {
                  id: `note-stage-${Date.now()}`,
                  author: `${actorName} (Ubah Tahap ${stageNum})`,
                  timestamp: 'Baru saja',
                  content: noteText.trim()
                }
              ]
            : item.notes
        };
      })
    );
    appendAudit({
      actor: actorName,
      module: 'Ubah Tahap',
      category: 'STAGE',
      detail: `Mengubah tahap ${submissionId} ke Tahap ${stageNum}${noteText?.trim() ? ` (${noteText.trim()})` : ''}.`,
      submissionId,
      result: 'Sukses',
      tone: 'blue'
    });
  }

  return (
    <HcdContext.Provider
      value={{
        submissions,
        auditLogs,
        appendAudit,
        nextSubmissionId,
        createSubmission,
        updateSubmissionStage,
        addNote,
        handoffToFsg,
        handoffBatchToFsg,
        rejectSubmission,
        approveAsmenToDbg,
        requestPicRevision,
        assignPic,
        dispatchUnit,
        reopenSubmission
      }}
    >
      {children}
    </HcdContext.Provider>
  );
}

export function useHcd() {
  const ctx = useContext(HcdContext);
  if (!ctx) {
    throw new Error('useHcd must be used inside HcdProvider');
  }
  return ctx;
}
