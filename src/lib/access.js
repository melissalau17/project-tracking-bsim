import { hasAnyRole, isSuperAdmin } from './hcd';
import { adminApi, auditApi, getAccessToken, reportsApi } from '../services/api';

const GRANT_FLAGS = [
  'canView',
  'canCreate',
  'canUpdate',
  'canApprove',
  'canExport',
  'canViewUnmaskedBank'
];

const STAGE_ROUTES = {
  '/catat-surat': ['ADMIN_BSIM'],
  '/disposisi-dbg': ['DBG_OFFICER'],
  '/unit-cag-crg': ['ASMEN', 'PIC_ASESMEN'],
  '/asesmen': ['PIC_ASESMEN', 'ASMEN'],
  '/review-risiko': ['DBG_OFFICER'],
  '/direksi-berkas': ['DIREKSI', 'PIC_ASESMEN'],
  '/risiko-direksi': ['DIREKSI', 'PIC_ASESMEN'],
  '/review-fsg': ['DBG_OFFICER', 'FSG_OFFICER']
};

const OPEN_PATHS = new Set([
  '/',
  '/dashboard',
  '/tugas',
  '/notifikasi',
  '/profil',
  '/403',
  '/404',
  '/session-timeout',
  '/error-pages'
]);

const REPORT_PROBE = {
  format: 'csv',
  unitId: '00000000-0000-4000-8000-000000000001',
  stage: 'STAGE_01_LETTER_INTAKE',
  slaStatus: 'ON_TRACK',
  from: '2026-01-01'
};

function emptyGrant(resourceCode) {
  return {
    resourceCode,
    canView: false,
    canCreate: false,
    canUpdate: false,
    canApprove: false,
    canExport: false,
    canViewUnmaskedBank: false
  };
}

export function mergeGrants(lists = []) {
  const map = new Map();
  lists.flat().forEach((grant) => {
    if (!grant?.resourceCode) return;
    const current = map.get(grant.resourceCode) || emptyGrant(grant.resourceCode);
    GRANT_FLAGS.forEach((flag) => {
      current[flag] = Boolean(current[flag] || grant[flag]);
    });
    map.set(grant.resourceCode, current);
  });
  return [...map.values()];
}

export function hasGrant(grants, resourceCode, flag) {
  const grant = (grants || []).find((row) => row.resourceCode === resourceCode);
  return Boolean(grant?.[flag]);
}

export function normalizePath(pathname = '/') {
  if (!pathname) return '/';
  const clean = pathname.split('?')[0].replace(/\/+$/, '');
  return clean || '/';
}

export function canOpenPath(user, grants, pathname) {
  const path = normalizePath(pathname);
  if (path.startsWith('/pengajuan')) return true;
  if (OPEN_PATHS.has(path)) return true;
  if (isSuperAdmin(user)) return true;
  if (STAGE_ROUTES[path]) return hasAnyRole(user, STAGE_ROUTES[path]);
  if (path === '/laporan') return hasGrant(grants, 'REPORTS', 'canExport');
  if (path === '/users') return hasGrant(grants, 'USERS', 'canView');
  if (path === '/audit-log') return hasGrant(grants, 'AUDIT', 'canView');
  if (path === '/sla-email') {
    return hasGrant(grants, 'SLA', 'canView') || hasGrant(grants, 'SETTINGS', 'canView');
  }
  return true;
}

async function probeAllowed(request) {
  try {
    await request();
    return true;
  } catch {
    return false;
  }
}

function grantFromProbe(resourceCode, flags) {
  return { ...emptyGrant(resourceCode), ...flags };
}

async function loadMatrixGrants(user) {
  const roles = await adminApi.listRoles();
  const mine = (Array.isArray(roles) ? roles : []).filter((role) =>
    (user.roleCodes || []).includes(role.code)
  );
  if (!mine.length) return [];
  const lists = await Promise.all(mine.map((role) => adminApi.getRolePermissions(role.id)));
  return mergeGrants(lists);
}

async function probeGrants() {
  const [usersOk, auditOk, reportsOk, slaOk, settingsOk] = await Promise.all([
    probeAllowed(() => adminApi.listUsers()),
    probeAllowed(() => auditApi.listAuditLogs()),
    probeAllowed(() => reportsApi.exportApplications(REPORT_PROBE)),
    probeAllowed(() => adminApi.getSlaConfigs()),
    probeAllowed(() => adminApi.getSettings())
  ]);

  const grants = [];
  if (usersOk) grants.push(grantFromProbe('USERS', { canView: true }));
  if (auditOk) grants.push(grantFromProbe('AUDIT', { canView: true }));
  if (reportsOk) grants.push(grantFromProbe('REPORTS', { canExport: true, canView: true }));
  if (slaOk) grants.push(grantFromProbe('SLA', { canView: true }));
  if (settingsOk) grants.push(grantFromProbe('SETTINGS', { canView: true }));
  return grants;
}

export async function loadAccessProfile(user) {
  if (!user) {
    return { superAdmin: false, grants: [] };
  }

  if (isSuperAdmin(user)) {
    return { superAdmin: true, grants: [] };
  }

  if (!getAccessToken()) {
    return { superAdmin: false, grants: [] };
  }

  try {
    const grants = await loadMatrixGrants(user);
    return { superAdmin: false, grants };
  } catch {
    const grants = await probeGrants();
    return { superAdmin: false, grants };
  }
}
