import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { INITIAL_SUBMISSIONS, toSubmissionSlug } from '../data/mockHcdData';
import { useAuth } from './AuthContext';
import {
  adminApi,
  applicationsApi,
  auditApi,
  getAccessToken,
  resolveApiUrl
} from '../services/api';

const HcdContext = createContext(null);

const INITIAL_AUDIT_LOGS = [
  {
    id: 'log-1',
    timeDesktop: '19 Nov 09:42:18',
    timeTablet: '19 Nov 09:42 WIB',
    timeMobile: '19 Nov 09:42',
    actor: 'Pak Hendra (Tim DBG)',
    actorTablet: 'Pak Hendra (Tim DBG)',
    actorShort: 'Pak Hendra (Disposisi)',
    initials: 'PH',
    module: 'Disposisi DBG',
    moduleTablet: 'Disposisi DBG',
    category: 'STAGE',
    detail:
      'Pak Hendra (Tim DBG) mendisposisikan surat ke Unit CRG (Manager & Asmen CRG terinfo otomatis).',
    detailMobile: 'Disposisi surat ke Unit CRG (Manager & Asmen CRG terinfo).',
    submissionId: 'HCD/2026/0397',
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
    actorShort: 'Pak Hendra (Edit DBG)',
    initials: 'PH',
    module: 'Edit Surat DBG',
    moduleTablet: 'Edit Surat DBG',
    category: 'EDIT_DBG',
    detail:
      'Tim DBG mengedit koreksi nominal usulan dari Rp 40 jt ke Rp 45 jt pada surat 024/SK-YYS/XI/2026 sebelum disposisi unit.',
    detailMobile: 'Koreksi nominal 024/SK-YYS/XI/2026 dari Rp 40 jt ke Rp 45 jt.',
    submissionId: 'HCD/2026/0418',
    result: 'Diaudit',
    ip: '10.22.5.10',
    tone: 'mint'
  },
  {
    id: 'log-3',
    timeDesktop: '18 Nov 16:40:12',
    timeTablet: '18 Nov 16:40 WIB',
    timeMobile: '18 Nov 16:40',
    actor: 'Pak Hendra (Tim DBG)',
    actorTablet: 'Pak Hendra (Tim DBG)',
    actorShort: 'Pak Hendra (Update FSG)',
    initials: 'PH',
    module: 'Update FSG',
    moduleTablet: 'Update FSG',
    category: 'EXPORT',
    detail:
      'Tim DBG memperbarui status manual berkas lolos Tahap 10 menjadi Diajukan ke FSG, lalu Proses Cair hingga Sudah Cair (PAID).',
    detailMobile: 'Status manual FSG diperbarui ke Diajukan / Proses Cair / Sudah Cair.',
    submissionId: 'HCD/2026/0372',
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
    detail:
      'Amil Budi (PIC) menyelesaikan asesmen lapangan & input manual Nomor Penyaluran HCD/2026/0398.',
    detailMobile: 'Asesmen lapangan & input manual HCD/2026/0398 selesai.',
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
    moduleTablet: 'Tolak Berkas',
    category: 'REJECT_WBS',
    detail:
      'Menolak HCD/2026/0392 (Alasan: Proposal ganda di tahun berjalan) & kirim notifikasi internal ke unit.',
    detailMobile: 'Menolak HCD/2026/0392 (Proposal ganda) & kirim notifikasi ke unit.',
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
    actor: 'Asmen CRG (T8)',
    actorTablet: 'Asmen CRG (T8)',
    actorShort: 'Asmen CRG (Update Direksi)',
    initials: 'AC',
    module: 'Update Direksi',
    moduleTablet: 'Update Direksi',
    category: 'STAGE',
    detail:
      'Asmen Erawan menerima kembali hasil Review Risiko DBG Tahap 7 & memperbarui status ke Persetujuan Direksi (T8).',
    detailMobile: 'Status diperbarui ke Persetujuan Direksi (T8) pasca Review Risiko DBG.',
    submissionId: 'HCD/2026/0411',
    result: 'Sukses',
    ip: '10.22.4.18',
    tone: 'blue',
    hideOnMobile: true
  }
];

const INITIAL_NOTIFICATIONS = [
  {
    id: 'notif-1',
    category: 'SLA Overdue',
    title: 'HCD/2026/0394 melewati SLA Tahap 5',
    detail:
      'PIC: Amil Budi (Jatuh tempo terlewati • Cron Job WIB). Segera tindak lanjuti atau alihkan PIC.',
    time: '5 menit lalu',
    unread: true,
    tone: 'red',
    submissionId: 'HCD/2026/0397'
  },
  {
    id: 'notif-2',
    category: 'Disposisi Unit',
    title: 'Disposisi CAG diteruskan ke Asmen & Manager Unit',
    detail:
      'Tim DBG mendisposisikan surat 024/SK-YYS/XI/26 ke Unit CAG (CC otomatis Manager CAG).',
    time: '24 menit lalu',
    unread: true,
    tone: 'teal',
    submissionId: 'HCD/2026/0418'
  },
  {
    id: 'notif-3',
    category: 'Update FSG',
    title: '12 berkas lolos Tahap 10 diserahkan ke FSG',
    detail:
      'Status diperbarui manual oleh Tim DBG menjadi Diajukan ke FSG dan dipantau hingga Sudah Cair (PAID).',
    time: '2 jam lalu',
    unread: true,
    tone: 'teal',
    submissionId: 'HCD/2026/0372'
  },
  {
    id: 'notif-4',
    category: 'Sudah Dibaca',
    title: 'Review Risiko DBG HCD/2026/0397 kembali ke Asmen CRG',
    detail:
      'Siap lanjut ke pembaruan Persetujuan Direksi (Tahap 8) dan kelengkapan berkas (Tahap 9).',
    time: 'Kemarin, 16:05 WIB',
    unread: false,
    tone: 'gray',
    submissionId: 'HCD/2026/0397'
  }
];

const INITIAL_SLA_CONFIGS = [
  { stageCode: 'STAGE_01_LETTER_INTAKE', stage: 1, name: 'Input surat', target: 1, warn: 1, escalateToRole: null },
  { stageCode: 'STAGE_02_DISPOSITION', stage: 2, name: 'Disposisi DBG', target: 1, warn: 1, escalateToRole: null },
  { stageCode: 'STAGE_03_UNIT_RECEIPT', stage: 3, name: 'Terima unit', target: 1, warn: 1, escalateToRole: null },
  { stageCode: 'STAGE_04_PIC_ASSIGN', stage: 4, name: 'Tunjuk PIC', target: 1, warn: 1, escalateToRole: null },
  { stageCode: 'STAGE_05_ASSESSMENT', stage: 5, name: 'Asesmen PIC', target: 1, warn: 1, escalateToRole: null },
  { stageCode: 'STAGE_06_ASMEN_REVIEW', stage: 6, name: 'Review Asmen', target: 1, warn: 1, escalateToRole: null },
  { stageCode: 'STAGE_07_RISK_REVIEW', stage: 7, name: 'Review risiko', target: 1, warn: 1, escalateToRole: null },
  { stageCode: 'STAGE_08_BOARD_DECISION', stage: 8, name: 'Direksi', target: 1, warn: 1, escalateToRole: null },
  { stageCode: 'STAGE_09_DISBURSEMENT_DOCS', stage: 9, name: 'Berkas cair', target: 1, warn: 1, escalateToRole: null },
  { stageCode: 'STAGE_10_DOC_REVIEW', stage: 10, name: 'Review berkas', target: 1, warn: 1, escalateToRole: null }
];

const INITIAL_HOLIDAYS = [
  { id: 'hol-1', holidayDate: '2026-12-25', date: '25 Des 2026', label: 'Hari Raya Natal' },
  { id: 'hol-2', holidayDate: '2027-01-01', date: '01 Jan 2027', label: 'Tahun Baru 2027' },
  { id: 'hol-3', holidayDate: '2027-01-27', date: '27 Jan 2027', label: 'Isra Mikraj Nabi SAW' }
];

const INITIAL_UNITS = [
  { id: 'cag-unit-id', code: 'CAG', name: 'Unit CAG' },
  { id: 'crg-unit-id', code: 'CRG', name: 'Unit CRG' }
];

const INITIAL_SETTINGS = {
  picMaxActiveAssignments: 6,
  picWarningThreshold: 5,
  staffSessionHours: 8,
  publicLookupLimit: 5
};

function parseStageNum(rawStage) {
  if (typeof rawStage === 'number') return rawStage;
  const match = /STAGE_?0?(\d+)/i.exec(String(rawStage || ''));
  return match ? Number(match[1]) : 1;
}

function formatRupiah(num) {
  const numeric = Number(num);
  if (!Number.isFinite(numeric)) return String(num || 'Rp 0');
  return `Rp ${numeric.toLocaleString('id-ID')}`;
}

function mapApiApplicationToUi(dto, unitsMap) {
  const unitObj = unitsMap.get(dto.unitId) || { code: 'CAG', name: 'Unit CAG' };
  const stageNum = dto.currentStage ? parseStageNum(dto.currentStage) : 1;
  const isRejected = dto.recordStatus === 'REJECTED';
  const isPaid = dto.financeStatus === 'PAID';
  const isHandedOff = dto.financeStatus === 'HANDED_OFF' || dto.financeStatus === 'PROCESSING';
  const slaRaw = String(dto.slaStatus || 'ON_TRACK').toUpperCase();
  const slaTone = isRejected
    ? 'rejected'
    : isPaid || isHandedOff
    ? 'done'
    : slaRaw === 'OVERDUE'
    ? 'overdue'
    : slaRaw === 'WARNING'
    ? 'warning'
    : 'normal';

  const displayId = dto.registrationNo || dto.applicantLetterNo || dto.id;
  const amountFormatted = formatRupiah(dto.requestedAmount || 0);

  return {
    backendId: dto.id,
    id: displayId,
    registrationNo: dto.registrationNo,
    trackingUid: dto.trackingUid,
    recordStatus: dto.recordStatus,
    originLetterNo: dto.applicantLetterNo || '—',
    entryDate: dto.receivedDate || '2026-12-03',
    applicant: dto.applicantName || 'Pemohon HCD',
    program: dto.subject || 'Permohonan Bantuan HCD',
    shortProgram: (dto.subject || 'Permohonan Bantuan').slice(0, 32),
    unitId: dto.unitId,
    unitCode: unitObj.code,
    unitLabel: unitObj.code === 'CRG' ? 'Care & Rescue' : 'Charity Group',
    amount: amountFormatted,
    shortAmount: amountFormatted,
    requestedAmountNumeric: Number(dto.requestedAmount || 0),
    stage: stageNum,
    fsgStatus: dto.financeStatus || 'NONE',
    riskReviewStatus: dto.riskReviewStatus || null,
    disbursementNo: dto.disbursementNo || null,
    assignedPicId: dto.assignedPicId || null,
    rejected: isRejected,
    completed: isPaid || isHandedOff,
    slaStatus: slaTone,
    slaBadge: isRejected
      ? 'Ditolak (REJECTED)'
      : isPaid
      ? 'Sudah Cair (PAID)'
      : isHandedOff
      ? `FSG (${dto.financeStatus})`
      : slaRaw,
    slaDetail: dto.stageDueDate ? `Jatuh tempo ${dto.stageDueDate}` : 'Pantauan SLA WIB',
    stageTitle: `Tahap ${stageNum} dari 10`,
    stageShort: `Tahap ${stageNum}/10`,
    stageCompactBadge: `T${stageNum}/10`,
    picName: dto.assignedPicId ? 'PIC Ditugaskan' : 'Belum ada PIC',
    picRole: `Tahap ${stageNum}`,
    totalWorkingDays: 'Berjalan',
    applicantInfo: {
      contact: [dto.applicantEmail, dto.applicantPhone].filter(Boolean).join(' • ')
    },
    documents: [],
    notes: [],
    timeline: []
  };
}

function mapApiAuditToUi(row) {
  const dateLabel = row.createdAt
    ? new Date(row.createdAt).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      })
    : 'Hari ini';
  const action = String(row.action || 'ACTIVITY');
  const isReject = action.includes('REJECT');
  const isAccount = action.includes('BANK');
  const isEdit = action.includes('UPDATE');
  return {
    id: row.id,
    timeDesktop: dateLabel,
    timeTablet: `${dateLabel} WIB`,
    timeMobile: dateLabel,
    actor: action,
    actorTablet: action,
    actorShort: action,
    initials: action.slice(0, 2),
    module: action,
    moduleTablet: action,
    category: isReject ? 'REJECT_WBS' : isAccount ? 'ACCOUNT' : isEdit ? 'EDIT_DBG' : 'STAGE',
    detail: row.description || action,
    detailMobile: row.description || action,
    submissionId: null,
    result: isReject ? 'Ditolak' : 'Sukses',
    ip: 'API',
    tone: isReject ? 'red' : isAccount ? 'mint' : 'blue'
  };
}

export function HcdProvider({ children }) {
  const { isAuthenticated } = useAuth();

  const [submissions, setSubmissions] = useState(INITIAL_SUBMISSIONS);
  const [summary, setSummary] = useState({
    active: 42,
    assessment: 14,
    disbursementDocs: 9,
    disbursement: 6
  });
  const [units, setUnits] = useState(INITIAL_UNITS);
  const [auditLogs, setAuditLogs] = useState(INITIAL_AUDIT_LOGS);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [slaConfigs, setSlaConfigs] = useState(INITIAL_SLA_CONFIGS);
  const [holidays, setHolidays] = useState(INITIAL_HOLIDAYS);
  const [settings, setSettings] = useState(INITIAL_SETTINGS);
  const [isLiveBackend, setIsLiveBackend] = useState(false);

  const unitsByCode = useMemo(() => {
    const map = new Map();
    units.forEach((u) => map.set(u.code, u));
    return map;
  }, [units]);

  const unitsById = useMemo(() => {
    const map = new Map();
    units.forEach((u) => map.set(u.id, u));
    return map;
  }, [units]);

  const findSubmission = useCallback(
    (idOrKey) => {
      return submissions.find(
        (s) =>
          s.id === idOrKey ||
          s.backendId === idOrKey ||
          s.originLetterNo === idOrKey ||
          s.registrationNo === idOrKey
      );
    },
    [submissions]
  );

  const refreshFromBackend = useCallback(async () => {
    if (!getAccessToken()) return;
    try {
      const [unitList, appList, summaryRes] = await Promise.all([
        applicationsApi.listUnits().catch(() => null),
        applicationsApi.listApplications({ includeRejected: true }).catch(() => null),
        applicationsApi.getSummary().catch(() => null)
      ]);

      const resolvedUnits = Array.isArray(unitList) && unitList.length ? unitList : units;
      if (Array.isArray(unitList) && unitList.length) {
        setUnits(unitList);
      }

      const unitMap = new Map(resolvedUnits.map((u) => [u.id, u]));
      if (Array.isArray(appList) && appList.length) {
        setSubmissions(appList.map((dto) => mapApiApplicationToUi(dto, unitMap)));
        setIsLiveBackend(true);
      }
      if (summaryRes && typeof summaryRes.active === 'number') {
        setSummary(summaryRes);
      }

      // Secondary optional endpoints (fail softly if caller role lacks permission)
      const [slaRes, holRes, setRes, auditRes] = await Promise.all([
        adminApi.getSlaConfigs().catch(() => null),
        adminApi.listHolidays().catch(() => null),
        adminApi.getSettings().catch(() => null),
        auditApi.listAuditLogs().catch(() => null)
      ]);

      if (Array.isArray(slaRes) && slaRes.length) {
        setSlaConfigs(
          slaRes.map((r) => ({
            stageCode: r.stageCode,
            stage: r.stageOrder,
            name: r.stageName,
            target: r.targetBusinessDays,
            warn: r.warningThresholdDays,
            escalateToRole: r.escalateToRole || null
          }))
        );
      }
      if (Array.isArray(holRes)) {
        setHolidays(
          holRes.map((h, i) => ({
            id: `hol-${i}-${h.holidayDate}`,
            holidayDate: h.holidayDate,
            date: h.holidayDate,
            label: h.description
          }))
        );
      }
      if (setRes && typeof setRes.picMaxActiveAssignments === 'number') {
        setSettings(setRes);
      }
      if (Array.isArray(auditRes) && auditRes.length) {
        setAuditLogs(auditRes.map(mapApiAuditToUi));
      }
    } catch {
      // Keep mock fallback gracefully when backend is unreachable
    }
  }, [units]);

  useEffect(() => {
    if (isAuthenticated && getAccessToken()) {
      refreshFromBackend();
    }
  }, [isAuthenticated, refreshFromBackend]);

  const nextSubmissionId = useMemo(() => {
    const maxSeq = submissions.reduce((max, item) => {
      const match = /HCD\/2026\/(\d+)/.exec(item.id || '');
      const num = match ? parseInt(match[1], 10) : 0;
      return num > max ? num : max;
    }, 485);
    return `HCD/2026/${String(maxSeq + 1).padStart(4, '0')}`;
  }, [submissions]);

  function appendAudit({
    actor,
    module,
    category,
    detail,
    submissionId = null,
    result = 'Sukses',
    tone = 'blue'
  }) {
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

  async function createSubmission(payload, actorName, options = {}) {
    const { isDraft = false } = options;
    const unitCode = payload.unit === 'CRG' ? 'CRG' : 'CAG';
    const unitObj = unitsByCode.get(unitCode) || units[0];
    const cleanContact = (payload.contact || '').trim();
    const parts = cleanContact.split(/[\/|,]/).map((s) => s.trim());
    const emailPart = parts.find((p) => p.includes('@')) || 'pemohon@yayasan.or.id';
    const phonePart = parts.find((p) => !p.includes('@')) || '081200000000';
    const numericAmount = Number(String(payload.amount || '0').replace(/[^0-9]/g, '')) || 0;

    let createdBackendId = null;
    let registrationNo = payload.customId || nextSubmissionId;
    let trackingUid = null;

    if (getAccessToken()) {
      const apiBody = {
        applicantName: payload.applicant.trim(),
        applicantEmail: emailPart,
        applicantPhone: phonePart,
        applicantLetterNo: payload.originLetterNo?.trim() || '024/YAN/2026',
        letterDate: '2026-12-01',
        receivedDate: '2026-12-03',
        receivedChannel: /email/i.test(payload.channel) ? 'EMAIL' : 'WALK_IN',
        subject: payload.program.trim(),
        requestedAmount: numericAmount,
        unitId: unitObj?.id
      };
      const created = await applicationsApi.createApplication(apiBody);
      createdBackendId = created?.id || null;

      if (!isDraft && createdBackendId) {
        const subRes = await applicationsApi.submitApplication(createdBackendId);
        registrationNo = subRes?.registrationNo || registrationNo;
        trackingUid = subRes?.trackingUid || null;

        if (payload.rejectReason?.trim()) {
          await applicationsApi.transitionApplication(createdBackendId, {
            action: 'REJECT',
            rejectionReasonCode: 'EARLY_REJECTION',
            rejectionNotes: payload.rejectReason.trim()
          });
        } else {
          await applicationsApi.transitionApplication(createdBackendId, {
            action: 'RECEIVE_UNIT'
          });
        }
      }
    }

    const newId = isDraft ? payload.originLetterNo?.trim() || nextSubmissionId : registrationNo;
    const slug = toSubmissionSlug(newId);
    const unitLabel = unitCode === 'CRG' ? 'Care & Rescue' : 'Charity Group';
    const isRejected = Boolean(payload.rejectReason && payload.rejectReason.trim());
    const cleanAmount = payload.amount?.trim() || formatRupiah(numericAmount);
    const shortAmount = cleanAmount.length > 14 ? cleanAmount.split('|')[0].trim() : cleanAmount;
    const entryDate = payload.receivedDate?.trim() || '09 Nov 2026';
    const originNo = payload.originLetterNo?.trim() || '024/YAN/2026';

    const newItem = {
      backendId: createdBackendId,
      trackingUid,
      recordStatus: isRejected ? 'REJECTED' : isDraft ? 'DRAFT' : 'ACTIVE',
      unitId: unitObj?.id,
      id: newId,
      originLetterNo: originNo,
      entryDate,
      applicant: payload.applicant.trim(),
      program: payload.program.trim(),
      shortProgram: payload.program.trim().slice(0, 32),
      unitCode,
      unitLabel,
      amount: shortAmount,
      shortAmount,
      stage: isDraft ? 1 : isRejected ? 1 : 2,
      fsgStatus: 'NONE',
      rejected: isRejected,
      completed: false,
      taskCategory: isRejected ? undefined : 'dbg_admin',
      taskTimeLabel: isDraft ? 'Draft tersimpan' : 'Baru dicatat hari ini',
      rejectedStageLabel: isRejected ? 'Ditolak di Tahap 1' : undefined,
      rejectedShortBadge: isRejected ? 'Ditolak Tahap 1' : undefined,
      rejectedReason: isRejected ? payload.rejectReason.trim() : undefined,
      rejectedMeta: isRejected ? `Dicatat: ${entryDate} oleh ${actorName}` : undefined,
      totalWorkingDays: '1 hari kerja',
      picName: isRejected ? actorName : 'Tim DBG (Tahap 2)',
      picRole: isRejected ? 'Penolakan Awal' : 'Disposisi DBG',
      slaStatus: isRejected ? 'rejected' : 'normal',
      slaBadge: isRejected ? 'Ditolak Awal' : isDraft ? 'DRAFT' : 'Hari ke-1 (WIB)',
      slaDetail: 'Jatuh tempo 11 Nov WIB',
      slaTabletBadge: isRejected ? 'Ditolak' : 'Hari ke-1',
      stageTitle: isRejected
        ? 'Tahap 1: Ditolak di Intake'
        : isDraft
        ? 'Draft (Belum Submit)'
        : 'Tahap 2 dari 10: Disposisi & Edit DBG',
      stageShort: isRejected ? 'Ditolak di Tahap 1' : 'Tahap 2/10: Disposisi DBG',
      stageCompactBadge: isRejected ? 'T1: Ditolak' : 'T2/10: DBG',
      stageSummary: `Surat asal ${originNo} diterima ${entryDate} via ${payload.channel}.`,
      trackerCompact: isRejected
        ? 'T1: Ditolak Awal (Arsip)'
        : 'T1 Intake: OK | T2 Disposisi DBG: Aktif',
      applicantInfo: {
        address: `Surat asal ${originNo} (${payload.channel})`,
        contact: cleanContact
      },
      documents: [
        { name: 'Surat Permohonan Asal', meta: originNo, complete: true },
        { name: 'Kontak Koordinasi Pemohon', meta: cleanContact, complete: true },
        { name: 'Identitas Rekening Penerima', meta: 'Menunggu verifikasi Tahap 9', complete: false }
      ],
      notes: [
        {
          id: `note-${Date.now()}`,
          author: `${actorName} (Admin BSIM)`,
          timestamp: `${entryDate}, 10.15 WIB`,
          content: isRejected
            ? `Ditolak awal pada Tahap 1. Alasan: ${payload.rejectReason}`
            : `Surat masuk dicatat (${originNo}) dan diteruskan ke Tim DBG.`
        }
      ],
      timeline: [
        {
          step: 1,
          title: 'Input Surat Masuk (Admin BSIM)',
          meta: `${entryDate} | ${actorName} | Asal: ${originNo}`,
          duration: 'Selesai',
          state: 'done'
        }
      ]
    };

    setSubmissions((prev) => [newItem, ...prev]);

    appendAudit({
      actor: actorName,
      module: isDraft ? 'Simpan Draft' : isRejected ? 'Tolak Awal' : 'Input Surat',
      category: isRejected ? 'REJECT_WBS' : 'STAGE',
      detail: `${actorName} mencatat surat ${originNo} (${newItem.applicant})${isDraft ? ' sebagai DRAFT' : ` -> ${newId}`}.`,
      submissionId: slug ? newId : null,
      result: isRejected ? 'Ditolak' : 'Sukses',
      tone: isRejected ? 'red' : 'blue'
    });

    return newItem;
  }

  async function editSubmissionByDbg(submissionId, updates, actorName) {
    const existing = findSubmission(submissionId);
    if (existing?.backendId && getAccessToken()) {
      const unitObj = unitsByCode.get(existing.unitCode) || units[0];
      await applicationsApi.updateApplication(existing.backendId, {
        applicantName: updates.applicant,
        requestedAmount: Number(updates.amount) || existing.requestedAmountNumeric || 0,
        unitId: existing.unitId || unitObj?.id
      });
    }

    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== submissionId && item.originLetterNo !== submissionId && item.backendId !== submissionId) {
          return item;
        }
        const cleanAmount =
          typeof updates.amount === 'number'
            ? formatRupiah(updates.amount)
            : updates.amount || item.amount;
        return {
          ...item,
          applicant: updates.applicant || item.applicant,
          amount: cleanAmount,
          shortAmount: cleanAmount,
          notes: [
            ...(item.notes || []),
            {
              id: `note-${Date.now()}`,
              author: `${actorName} (Tim DBG · Tahap 2)`,
              timestamp: 'Baru saja WIB',
              content: `Koreksi data Admin: ${updates.reason || 'Penyesuaian nominal/lembaga'}`
            }
          ]
        };
      })
    );

    appendAudit({
      actor: actorName,
      module: 'Edit Surat DBG',
      category: 'EDIT_DBG',
      detail: `Tim DBG mengedit data surat ${submissionId} (${updates.reason || 'Koreksi RAB'}).`,
      submissionId,
      result: 'Diaudit',
      tone: 'mint'
    });
  }

  async function updateFsgStatus(submissionId, nextFsgStatus, actorName) {
    const existing = findSubmission(submissionId);
    if (existing?.backendId && getAccessToken()) {
      if (nextFsgStatus === 'HANDED_OFF') {
        await applicationsApi.transitionApplication(existing.backendId, { action: 'HAND_OFF_FSG' });
      } else if (nextFsgStatus === 'PAID') {
        await applicationsApi.transitionApplication(existing.backendId, { action: 'MARK_DISBURSED' });
      }
    }

    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== submissionId && item.backendId !== submissionId) return item;
        const isPaid = nextFsgStatus === 'PAID';
        const isProc = nextFsgStatus === 'PROCESSING';
        return {
          ...item,
          fsgStatus: nextFsgStatus,
          completed: true,
          slaStatus: 'done',
          slaBadge: isPaid
            ? 'Sudah Cair (PAID)'
            : isProc
            ? 'Proses Cair'
            : 'Diajukan ke FSG',
          slaDetail: 'SLA berhenti - Update manual',
          stageTitle: isPaid
            ? 'Status Keuangan FSG: Sudah Cair (PAID)'
            : isProc
            ? 'Status Keuangan FSG: Proses Pencairan (PROCESSING)'
            : 'Status Keuangan FSG: Diajukan ke FSG (HANDED_OFF)'
        };
      })
    );

    appendAudit({
      actor: actorName,
      module: 'Update FSG',
      category: 'EXPORT',
      detail: `Tim DBG memperbarui status FSG ${submissionId} menjadi ${nextFsgStatus}.`,
      submissionId,
      result: 'Sukses',
      tone: 'sky'
    });
  }

  async function addNote(submissionId, actorName, content) {
    if (!content.trim()) return;
    const existing = findSubmission(submissionId);
    if (existing?.backendId && getAccessToken()) {
      await applicationsApi.addNote(existing.backendId, content.trim());
    }

    const newNote = {
      id: `note-${Date.now()}`,
      author: `${actorName}`,
      timestamp: 'Baru saja WIB',
      content: content.trim()
    };

    setSubmissions((prev) =>
      prev.map((item) =>
        item.id === submissionId || item.backendId === submissionId
          ? { ...item, notes: [...(item.notes || []), newNote] }
          : item
      )
    );

    appendAudit({
      actor: actorName,
      module: 'Catatan Internal',
      category: 'STAGE',
      detail: `Menambahkan catatan tim internal pada pengajuan ${submissionId}.`,
      submissionId,
      result: 'Sukses',
      tone: 'blue'
    });
  }

  async function handoffToFsg(submissionId, actorName) {
    await updateFsgStatus(submissionId, 'HANDED_OFF', actorName);
  }

  async function handoffBatchToFsg(ids, actorName) {
    if (!ids.length) return;
    for (const id of ids) {
      await handoffToFsg(id, actorName);
    }
  }

  async function rejectSubmission(
    submissionId,
    actorName,
    reason,
    reasonCode = 'SYARAT_TIDAK_TERPENUHI'
  ) {
    const existing = findSubmission(submissionId);
    const notesText = reason?.trim() || 'Persyaratan administrasi tidak terpenuhi.';

    if (existing?.backendId && getAccessToken()) {
      const stage = existing.stage || 6;
      const body =
        stage === 8
          ? {
              action: 'BOARD_DECIDE',
              decision: 'REJECTED',
              rejectionReasonCode: reasonCode,
              rejectionNotes: notesText
            }
          : stage === 6
          ? {
              action: 'REVIEW_ASSESSMENT',
              decision: 'REJECTED',
              rejectionReasonCode: reasonCode,
              rejectionNotes: notesText
            }
          : {
              action: 'REJECT',
              rejectionReasonCode: reasonCode,
              rejectionNotes: notesText
            };
      await applicationsApi.transitionApplication(existing.backendId, body);
    }

    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== submissionId && item.backendId !== submissionId) return item;
        return {
          ...item,
          rejected: true,
          recordStatus: 'REJECTED',
          completed: false,
          slaStatus: 'rejected',
          slaBadge: 'Ditolak',
          rejectedStageLabel: `Ditolak di Tahap ${item.stage}`,
          rejectedShortBadge: `Ditolak Tahap ${item.stage}`,
          rejectedReason: notesText,
          rejectedMeta: `Dicatat oleh ${actorName}`,
          stageTitle: `Tahap ${item.stage} dari 10: Ditolak (REJECTED)`,
          stageShort: `Ditolak di Tahap ${item.stage}`
        };
      })
    );

    appendAudit({
      actor: actorName,
      module: 'Penolakan Berkas',
      category: 'REJECT_WBS',
      detail: `Menolak ${submissionId} (${reasonCode}: ${notesText}) & hentikan SLA.`,
      submissionId,
      result: 'Ditolak',
      tone: 'red'
    });
  }

  async function approveAsmenToDbg(submissionId, actorName, disbursementNo = 'SALUR-0001') {
    const existing = findSubmission(submissionId);
    if (existing?.backendId && getAccessToken()) {
      await applicationsApi.transitionApplication(existing.backendId, {
        action: 'REVIEW_ASSESSMENT',
        decision: 'APPROVED',
        disbursementNo
      });
    }

    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== submissionId && item.backendId !== submissionId) return item;
        return {
          ...item,
          stage: 7,
          disbursementNo,
          taskCategory: 'dbg_admin',
          slaStatus: 'normal',
          slaBadge: 'Siap Review Risiko DBG',
          stageTitle: 'Tahap 7 dari 10: Review Risiko DBG',
          stageShort: 'Tahap 7/10: Review Risiko DBG'
        };
      })
    );

    appendAudit({
      actor: actorName,
      module: 'Asesmen & Review',
      category: 'STAGE',
      detail: `Asmen ${actorName} menyetujui hasil asesmen ${submissionId} (${disbursementNo}) ke Review Risiko DBG (T7).`,
      submissionId,
      result: 'Sukses',
      tone: 'blue'
    });
  }

  async function returnRiskToAsmenT6(submissionId, actorName, noteText, decision = 'PASSED') {
    const existing = findSubmission(submissionId);
    const cleanDecision = decision === 'RETURNED' ? 'RETURNED' : 'PASSED';

    if (existing?.backendId && getAccessToken()) {
      await applicationsApi.transitionApplication(existing.backendId, {
        action: 'REVIEW_RISK',
        decision: cleanDecision
      });
    }

    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== submissionId && item.backendId !== submissionId) return item;
        return {
          ...item,
          stage: 6,
          riskReviewStatus: cleanDecision,
          slaStatus: cleanDecision === 'RETURNED' ? 'warning' : 'normal',
          slaBadge:
            cleanDecision === 'RETURNED'
              ? 'Risiko RETURNED (Tahan T8)'
              : 'SLA T6 dihitung ulang',
          stageTitle:
            cleanDecision === 'RETURNED'
              ? 'Tahap 6 dari 10: Risiko RETURNED'
              : 'Tahap 6 dari 10: Pasca Risiko DBG (SLA Reset)',
          stageShort: 'Tahap 6/10: Pasca Risiko DBG',
          notes: noteText
            ? [
                ...(item.notes || []),
                {
                  id: `note-${Date.now()}`,
                  author: `${actorName} (Tim DBG · Tahap 7)`,
                  timestamp: 'Baru saja WIB',
                  content: noteText
                }
              ]
            : item.notes
        };
      })
    );

    appendAudit({
      actor: actorName,
      module: 'Review Risiko DBG',
      category: 'STAGE',
      detail: `Tim DBG mencatat REVIEW_RISK ${cleanDecision} pada ${submissionId} -> kembali ke T6.`,
      submissionId,
      result: cleanDecision === 'PASSED' ? 'Sukses' : 'Revisi',
      tone: cleanDecision === 'PASSED' ? 'mint' : 'amber'
    });
  }

  async function updateDireksiAndBerkas(
    submissionId,
    { decision, memoNo, statusText, moveToT10, approvedAmount },
    actorName
  ) {
    const existing = findSubmission(submissionId);
    const isDeferred = decision === 'DEFERRED';
    const isRejected = decision === 'REJECTED';
    const isReturned = decision === 'RETURNED';

    if (existing?.backendId && getAccessToken()) {
      if (existing.stage === 6) {
        await applicationsApi.transitionApplication(existing.backendId, {
          action: 'FORWARD_TO_BOARD'
        });
      }
      if (isDeferred) {
        await applicationsApi.transitionApplication(existing.backendId, {
          action: 'BOARD_DECIDE',
          decision: 'DEFERRED'
        });
      } else if (isReturned) {
        await applicationsApi.transitionApplication(existing.backendId, {
          action: 'BOARD_DECIDE',
          decision: 'RETURNED'
        });
      } else if (isRejected) {
        await applicationsApi.transitionApplication(existing.backendId, {
          action: 'BOARD_DECIDE',
          decision: 'REJECTED',
          rejectionReasonCode: 'BOARD_REJECTED',
          rejectionNotes: statusText || memoNo || 'Ditolak Direksi'
        });
      } else if (existing.stage <= 8) {
        await applicationsApi.transitionApplication(existing.backendId, {
          action: 'BOARD_DECIDE',
          decision: 'APPROVED',
          approvedAmount: Number(approvedAmount) || existing.requestedAmountNumeric || 1500000
        });
      }
      if (moveToT10) {
        await applicationsApi.transitionApplication(existing.backendId, {
          action: 'UPLOAD_DOCS'
        });
      }
    }

    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== submissionId && item.backendId !== submissionId) return item;
        if (isRejected) {
          return {
            ...item,
            rejected: true,
            recordStatus: 'REJECTED',
            slaStatus: 'rejected',
            slaBadge: 'Ditolak Direksi (REJECTED)',
            rejectedReason: statusText || 'Tidak disetujui Direksi'
          };
        }
        return {
          ...item,
          stage: moveToT10 ? 10 : isReturned ? 7 : isDeferred ? 8 : 9,
          slaStatus: isDeferred ? 'normal' : isReturned ? 'warning' : 'normal',
          slaBadge: isDeferred
            ? 'SLA Dijeda (DEFERRED)'
            : moveToT10
            ? 'Review Berkas T10'
            : 'Disetujui Direksi',
          stageTitle: moveToT10
            ? 'Tahap 10 dari 10: Review Berkas Pencairan (DBG)'
            : isDeferred
            ? 'Tahap 8 dari 10: Ditunda Direksi (DEFERRED)'
            : 'Tahap 9 dari 10: Berkas Pencairan',
          stageSummary: `${memoNo ? `${memoNo} · ` : ''}${statusText || ''}`
        };
      })
    );

    appendAudit({
      actor: actorName,
      module: moveToT10 ? 'Kirim Review T10' : 'Update Direksi',
      category: isRejected ? 'REJECT_WBS' : 'STAGE',
      detail: `Asmen memperbarui ${submissionId}: ${decision} (${memoNo || '-'}) -> ${
        moveToT10 ? 'T10' : isDeferred ? 'SLA Dijeda' : 'T9'
      }.`,
      submissionId,
      result: isRejected ? 'Ditolak' : 'Sukses',
      tone: isRejected ? 'red' : isDeferred ? 'amber' : 'blue'
    });
  }

  async function requestPicRevision(submissionId, actorName, reason) {
    const existing = findSubmission(submissionId);
    if (existing?.backendId && getAccessToken()) {
      const action = existing.stage === 10 ? 'VERIFY_DOCS' : 'REVIEW_ASSESSMENT';
      await applicationsApi.transitionApplication(
        existing.backendId,
        action === 'VERIFY_DOCS'
          ? { action: 'VERIFY_DOCS' }
          : { action: 'REVIEW_ASSESSMENT', decision: 'REVISION' }
      );
    }

    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== submissionId && item.backendId !== submissionId) return item;
        const nextStage = item.stage === 10 ? 9 : 5;
        return {
          ...item,
          stage: nextStage,
          slaStatus: 'warning',
          slaBadge: nextStage === 9 ? 'Revisi Berkas (T9)' : 'Perlu Revisi PIC',
          stageTitle:
            nextStage === 9
              ? 'Tahap 9 dari 10: Lengkapi Ulang Berkas'
              : 'Tahap 5 dari 10: Revisi Asesmen PIC',
          stageShort: `Tahap ${nextStage}/10: Revisi`
        };
      })
    );

    appendAudit({
      actor: actorName,
      module: 'Kembalikan Revisi',
      category: 'STAGE',
      detail: `Mengembalikan berkas ${submissionId} untuk revisi (${reason || 'Lengkapi data'}).`,
      submissionId,
      result: 'Revisi',
      tone: 'amber'
    });
  }

  async function assignPic(submissionId, picName, actorName, picUserId = null) {
    const existing = findSubmission(submissionId);
    if (existing?.backendId && getAccessToken() && picUserId) {
      await applicationsApi.transitionApplication(existing.backendId, {
        action: 'ASSIGN_PIC',
        picUserId
      });
    }

    setSubmissions((prev) =>
      prev.map((item) =>
        item.id === submissionId || item.originLetterNo === submissionId || item.backendId === submissionId
          ? {
              ...item,
              stage: 4,
              picName,
              picCurrentName: picName,
              assignedPicId: picUserId || item.assignedPicId,
              stageTitle: 'Tahap 4 dari 10: PIC Ditunjuk',
              stageShort: 'Tahap 4/10: Tunjuk PIC'
            }
          : item
      )
    );

    appendAudit({
      actor: actorName,
      module: 'Disposisi PIC',
      category: 'STAGE',
      detail: `Menunjuk ${picName} sebagai PIC Asesmen untuk ${submissionId} (CC Manager Unit).`,
      submissionId,
      result: 'Sukses',
      tone: 'blue'
    });
  }

  async function dispatchUnit(submissionId, unitCode, actorName) {
    const unitObj = unitsByCode.get(unitCode);
    const existing = findSubmission(submissionId);

    if (existing?.backendId && getAccessToken() && unitObj?.id) {
      await applicationsApi.transitionApplication(existing.backendId, {
        action: 'ROUTE_UNIT',
        unitId: unitObj.id
      });
    }

    setSubmissions((prev) =>
      prev.map((item) =>
        item.id === submissionId || item.originLetterNo === submissionId || item.backendId === submissionId
          ? {
              ...item,
              unitId: unitObj?.id || item.unitId,
              unitCode,
              unitLabel: unitCode === 'CRG' ? 'Care & Rescue' : 'Charity Group',
              stage: 3,
              stageTitle: 'Tahap 3 dari 10: Surat Diterima Unit',
              stageShort: 'Tahap 3/10: Terima Unit'
            }
          : item
      )
    );

    appendAudit({
      actor: actorName,
      module: 'Disposisi DBG',
      category: 'STAGE',
      detail: `Tim DBG mendisposisikan ${submissionId} ke Unit ${unitCode} (CC Manager otomatis).`,
      submissionId,
      result: 'Sukses',
      tone: 'blue'
    });
  }

  async function reopenSubmission(submissionId, actorName, reason = 'Dokumen dilengkapi pemohon.') {
    const existing = findSubmission(submissionId);
    if (existing?.backendId && getAccessToken()) {
      await applicationsApi.reopenApplication(existing.backendId, reason);
    }

    // Per HCD-API-Flow.pdf: POST /applications/:id/reopen ALWAYS lands at Tahap 5!
    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== submissionId && item.backendId !== submissionId) return item;
        return {
          ...item,
          rejected: false,
          recordStatus: 'ACTIVE',
          stage: 5,
          slaStatus: 'normal',
          slaBadge: 'Dibuka Ulang (T5)',
          stageTitle: 'Tahap 5 dari 10: Asesmen PIC (Reopen)',
          stageShort: 'Tahap 5/10: Reopen'
        };
      })
    );

    appendAudit({
      actor: actorName,
      module: 'Reopen Berkas',
      category: 'STAGE',
      detail: `Membuka kembali pengajuan ${submissionId} dari Arsip Ditolak -> Tahap 5.`,
      submissionId,
      result: 'Sukses',
      tone: 'blue'
    });
  }

  async function updateSubmissionStage(submissionId, newStageNum, actorName, noteText, extra = {}) {
    const stageNum = Math.min(10, Math.max(1, Number(newStageNum) || 10));
    const existing = findSubmission(submissionId);

    if (existing?.backendId && getAccessToken()) {
      if (stageNum === 5) {
        // Tahap 4 -> 5: SUBMIT_ASSESSMENT WITHOUT score!
        await applicationsApi.transitionApplication(existing.backendId, {
          action: 'SUBMIT_ASSESSMENT'
        });
      } else if (stageNum === 6 && extra.score !== undefined) {
        // Tahap 5 -> 6: SUBMIT_ASSESSMENT WITH score + programCategoryId
        await applicationsApi.transitionApplication(existing.backendId, {
          action: 'SUBMIT_ASSESSMENT',
          score: Number(extra.score),
          programCategoryId: extra.programCategoryId
        });
      } else if (stageNum === 7) {
        await applicationsApi.transitionApplication(existing.backendId, {
          action: 'REVIEW_ASSESSMENT',
          decision: 'APPROVED',
          disbursementNo: extra.disbursementNo || 'SALUR-0001'
        });
      } else if (stageNum === 8) {
        await applicationsApi.transitionApplication(existing.backendId, {
          action: 'FORWARD_TO_BOARD'
        });
      } else if (stageNum === 10) {
        await applicationsApi.transitionApplication(existing.backendId, {
          action: 'UPLOAD_DOCS'
        });
      }
    }

    const isFsgDone = stageNum === 10 && /selesai|fsg/i.test(noteText || '');

    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== submissionId && item.backendId !== submissionId) return item;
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
          stageSummary: noteText?.trim() || item.stageSummary
        };
      })
    );
    appendAudit({
      actor: actorName,
      module: 'Ubah Tahap',
      category: 'STAGE',
      detail: `Mengubah tahap ${submissionId} ke Tahap ${stageNum}${
        noteText?.trim() ? ` (${noteText.trim()})` : ''
      }.`,
      submissionId,
      result: 'Sukses',
      tone: 'blue'
    });
  }

  async function revealBankAccount(submissionId) {
    const existing = findSubmission(submissionId);
    if (existing?.backendId && getAccessToken()) {
      const res = await applicationsApi.revealBankAccount(existing.backendId);
      return res?.accountNumber || '7140028821';
    }
    return '7140028821';
  }

  async function uploadSubmissionDocument(submissionId, file, category = 'SURAT') {
    const existing = findSubmission(submissionId);
    if (existing?.backendId && getAccessToken()) {
      const res = await applicationsApi.uploadDocument(
        existing.backendId,
        file,
        file.name,
        category
      );
      const docEntry = {
        id: res?.id,
        name: file.name,
        meta: `${category} • Baru diunggah`,
        complete: true
      };
      setSubmissions((prev) =>
        prev.map((it) =>
          it.id === submissionId || it.backendId === submissionId
            ? { ...it, documents: [...(it.documents || []), docEntry] }
            : it
        )
      );
      return res;
    }
    return { id: `doc-${Date.now()}` };
  }

  async function downloadSubmissionDocument(submissionId, documentId) {
    const existing = findSubmission(submissionId);
    if (existing?.backendId && documentId && getAccessToken()) {
      const res = await applicationsApi.getDocumentDownloadUrl(existing.backendId, documentId);
      if (res?.url) {
        window.open(resolveApiUrl(res.url), '_blank', 'noopener,noreferrer');
      }
      return res;
    }
    return null;
  }

  function markAllNotificationsRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  }

  async function addHoliday(date, label, actorName) {
    if (!date.trim() || !label.trim()) return;
    const cleanedDate = date.trim();
    const cleanedLabel = label.trim();
    if (getAccessToken()) {
      await adminApi.addHoliday(cleanedDate, cleanedLabel);
    }
    setHolidays((prev) => [
      ...prev,
      { id: `hol-${Date.now()}`, holidayDate: cleanedDate, date: cleanedDate, label: cleanedLabel }
    ]);
    appendAudit({
      actor: actorName,
      module: 'Setup SLA',
      category: 'STAGE',
      detail: `Menambahkan hari libur ${cleanedDate} (${cleanedLabel}) ke holiday_calendars.`,
      result: 'Sukses',
      tone: 'blue'
    });
  }

  async function deleteHoliday(holidayDate, actorName) {
    if (getAccessToken()) {
      await adminApi.deleteHoliday(holidayDate);
    }
    setHolidays((prev) => prev.filter((h) => h.holidayDate !== holidayDate && h.date !== holidayDate));
    appendAudit({
      actor: actorName,
      module: 'Setup SLA',
      category: 'STAGE',
      detail: `Menghapus hari libur ${holidayDate} dari holiday_calendars.`,
      result: 'Sukses',
      tone: 'blue'
    });
  }

  async function saveSlaConfigs(nextConfigs, actorName) {
    if (getAccessToken()) {
      const payloadStages = nextConfigs.map((c, idx) => ({
        stageCode: c.stageCode || INITIAL_SLA_CONFIGS[idx]?.stageCode,
        targetBusinessDays: Number(c.target) || 1,
        warningThresholdDays: Number(c.warn) || 1,
        escalateToRole: c.escalateToRole || null
      }));
      await adminApi.updateSlaConfigs(payloadStages);
    }
    setSlaConfigs(nextConfigs);
    appendAudit({
      actor: actorName,
      module: 'Setup SLA',
      category: 'STAGE',
      detail: 'Memperbarui konfigurasi target SLA 10 tahap (sla_configs).',
      result: 'Sukses',
      tone: 'blue'
    });
  }

  async function updateAppSettings(nextSettings, actorName) {
    if (getAccessToken()) {
      const res = await adminApi.updateSettings(nextSettings);
      if (res) setSettings(res);
    } else {
      setSettings((prev) => ({ ...prev, ...nextSettings }));
    }
    appendAudit({
      actor: actorName,
      module: 'Pengaturan Global',
      category: 'STAGE',
      detail: 'Memperbarui pengaturan sistem (/api/v1/settings).',
      result: 'Sukses',
      tone: 'blue'
    });
  }

  return (
    <HcdContext.Provider
      value={{
        submissions,
        summary,
        units,
        auditLogs,
        notifications,
        slaConfigs,
        holidays,
        settings,
        isLiveBackend,
        refreshFromBackend,
        appendAudit,
        nextSubmissionId,
        createSubmission,
        editSubmissionByDbg,
        updateFsgStatus,
        updateSubmissionStage,
        addNote,
        handoffToFsg,
        handoffBatchToFsg,
        rejectSubmission,
        approveAsmenToDbg,
        returnRiskToAsmenT6,
        updateDireksiAndBerkas,
        requestPicRevision,
        assignPic,
        dispatchUnit,
        reopenSubmission,
        revealBankAccount,
        uploadSubmissionDocument,
        downloadSubmissionDocument,
        markAllNotificationsRead,
        addHoliday,
        deleteHoliday,
        saveSlaConfigs,
        updateAppSettings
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
