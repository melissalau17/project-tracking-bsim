// BSI Maslahat — HCD Tracking API Client (v1)
// Integrated per API-USAGE.md.pdf, including notification bell, templates, and delivery log.

const RAW_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'https://hcd-dev.hearme-foundation.org/';
export const CONFIGURED_BASE_URL = RAW_BASE_URL.replace(/\/$/, '');
const USE_DEV_PROXY = import.meta.env.DEV && import.meta.env.VITE_USE_PROXY === 'true';
export const API_BASE_URL = USE_DEV_PROXY ? '' : CONFIGURED_BASE_URL;
export const API_PREFIX = '/api/v1';

const TOKEN_STORAGE_KEY = 'bsim_access_token';
const REMEMBER_STORAGE_KEY = 'bsim_remember_session';

export class ApiError extends Error {
  constructor(
    message,
    { statusCode = 0, reason = null, subErrors = [], correlationId = null, isNetworkError = false } = {}
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.reason = reason;
    this.subErrors = subErrors;
    this.correlationId = correlationId;
    this.isNetworkError = isNetworkError;
  }
}

export function getAccessToken() {
  try {
    return (
      sessionStorage.getItem(TOKEN_STORAGE_KEY) ||
      localStorage.getItem(TOKEN_STORAGE_KEY) ||
      ''
    );
  } catch {
    return '';
  }
}

/**
 * Stores only the short-lived accessToken (never the HttpOnly refresh_token cookie).
 * `persist` true keeps it in localStorage ("Ingat saya"), false keeps it in sessionStorage.
 * When omitted, preserves the previously selected persistence preference.
 */
export function setAccessToken(token, persist) {
  try {
    const hadPersisted =
      Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)) ||
      localStorage.getItem(REMEMBER_STORAGE_KEY) === '1';
    const shouldPersist = persist === undefined ? hadPersisted : Boolean(persist);

    if (persist !== undefined) {
      localStorage.setItem(REMEMBER_STORAGE_KEY, shouldPersist ? '1' : '0');
    }

    if (token) {
      if (shouldPersist) {
        localStorage.setItem(TOKEN_STORAGE_KEY, token);
        sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      } else {
        sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
        localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage restriction
  }
}

export function isSessionPersisted() {
  try {
    return (
      Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)) ||
      localStorage.getItem(REMEMBER_STORAGE_KEY) === '1'
    );
  } catch {
    return false;
  }
}

let onUnauthorizedCallback = null;
export function registerUnauthorizedHandler(cb) {
  onUnauthorizedCallback = cb;
}

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      qs.set(k, String(v));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export function resolveApiUrl(pathOrUrl) {
  if (!pathOrUrl) return '';
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${API_BASE_URL}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

async function parseErrorResponse(res) {
  let payload = {};
  try {
    payload = await res.json();
  } catch {
    payload = {};
  }
  return new ApiError(payload.message || res.statusText || 'Terjadi kesalahan jaringan', {
    statusCode: payload.statusCode || res.status,
    reason: payload.reason || null,
    subErrors: Array.isArray(payload.subErrors) ? payload.subErrors : [],
    correlationId: payload.correlationId || null
  });
}

let refreshPromise = null;

async function refreshAccessToken() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    let res;
    try {
      res = await fetch(`${API_BASE_URL}${API_PREFIX}/auth/refresh`, {
        method: 'POST',
        credentials: 'include'
      });
    } catch {
      // Distinguish network failures from expired sessions so offline hiccups
      // report a connection issue rather than silently logging the user out.
      throw new ApiError('Gangguan koneksi ke server HCD. Periksa jaringan Anda.', {
        statusCode: 0,
        isNetworkError: true
      });
    }

    // Only an expired or revoked refresh token ends the session. A 403 is an
    // origin/permission failure and must not be treated as refresh expiry.
    if (res.status === 401) {
      setAccessToken('');
      onUnauthorizedCallback?.();
      return null;
    }

    if (!res.ok) {
      throw await parseErrorResponse(res);
    }

    const data = await res.json();
    if (data?.accessToken) {
      setAccessToken(data.accessToken);
      return data.accessToken;
    }
    setAccessToken('');
    onUnauthorizedCallback?.();
    return null;
  })().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

async function apiRequest(
  path,
  {
    method = 'GET',
    body,
    query,
    auth = true,
    rawContentType = null,
    responseType = 'json',
    credentials = 'include',
    usePrefix = true,
    _retried = false
  } = {}
) {
  const fullPath = `${usePrefix ? API_PREFIX : ''}${path}${buildQuery(query)}`;
  const url = `${API_BASE_URL}${fullPath}`;

  const headers = {};
  if (auth) {
    const token = getAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let finalBody = body;
  if (rawContentType) {
    headers['Content-Type'] = rawContentType;
  } else if (body !== undefined && body !== null && !(body instanceof ArrayBuffer) && !(body instanceof Blob)) {
    headers['Content-Type'] = 'application/json';
    finalBody = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: method === 'GET' || method === 'HEAD' ? undefined : finalBody,
      credentials
    });
  } catch {
    throw new ApiError('Gangguan koneksi ke server HCD. Periksa jaringan Anda.', {
      statusCode: 0,
      isNetworkError: true
    });
  }

  if (res.status === 401 && auth && !_retried) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return apiRequest(path, {
        method,
        body,
        query,
        auth,
        rawContentType,
        responseType,
        credentials,
        usePrefix,
        _retried: true
      });
    }
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  if (res.status === 204) return null;
  if (responseType === 'blob') return res.blob();
  if (responseType === 'text') return res.text();
  return res.json();
}

// ============================================================================
// 2. Service Health
// ============================================================================
export const healthApi = {
  checkHealth: () => apiRequest('/health', { auth: false, usePrefix: false }),
  checkReady: () => apiRequest('/ready', { auth: false, usePrefix: false })
};

// ============================================================================
// 3. Autentikasi
// ============================================================================
export const authApi = {
  login: async (email, password) => {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false
    });
    if (res?.accessToken) {
      setAccessToken(res.accessToken);
    }
    return res;
  },
  me: () => apiRequest('/auth/me'),
  refresh: refreshAccessToken,
  logout: async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', auth: false });
    } finally {
      setAccessToken('');
    }
  },
  forgotPassword: (email) =>
    apiRequest('/auth/password/forgot', {
      method: 'POST',
      body: { email },
      auth: false
    }),
  resetPassword: (token, password) =>
    apiRequest('/auth/password/reset', {
      method: 'POST',
      body: { token, password },
      auth: false
    }),
  startMicrosoftSso: () =>
    apiRequest('/auth/sso/microsoft/start', {
      method: 'POST',
      auth: false
    }),
  callbackMicrosoftSso: async (assertion) => {
    const res = await apiRequest('/auth/sso/microsoft/callback', {
      method: 'POST',
      body: { assertion },
      auth: false
    });
    if (res?.accessToken) {
      setAccessToken(res.accessToken);
    }
    return res;
  }
};

// ============================================================================
// 4. Pengguna, Peran, Izin, Pengaturan, SLA Configs & Hari Libur
// ============================================================================
export const adminApi = {
  listUsers: () => apiRequest('/users'),
  listRoles: () => apiRequest('/roles'),
  createUser: (payload) =>
    apiRequest('/users', {
      method: 'POST',
      body: payload
    }),
  updateUser: (id, payload) =>
    apiRequest(`/users/${id}`, {
      method: 'PATCH',
      body: payload
    }),
  updateUserLeave: (id, { availabilityStatus, leaveUntil, delegateUserId }) =>
    apiRequest(`/users/${id}/leave`, {
      method: 'PATCH',
      body: {
        availabilityStatus,
        leaveUntil: availabilityStatus === 'ON_LEAVE' ? leaveUntil : null,
        delegateUserId: delegateUserId || null
      }
    }),
  getRolePermissions: (roleId) => apiRequest(`/roles/${roleId}/permissions`),
  updateRolePermissions: (roleId, permissions) =>
    apiRequest(`/roles/${roleId}/permissions`, {
      method: 'PUT',
      body: { permissions }
    }),
  getSettings: () => apiRequest('/settings'),
  updateSettings: (payload) =>
    apiRequest('/settings', {
      method: 'PATCH',
      body: payload
    }),
  getSlaConfigs: () => apiRequest('/sla-configs'),
  updateSlaConfigs: (stages) =>
    apiRequest('/sla-configs', {
      method: 'PUT',
      body: { stages }
    }),
  listHolidays: () => apiRequest('/holidays'),
  addHoliday: (holidayDate, description) =>
    apiRequest('/holidays', {
      method: 'POST',
      body: { holidayDate, description }
    }),
  deleteHoliday: (holidayDate) =>
    apiRequest(`/holidays/${encodeURIComponent(holidayDate)}`, {
      method: 'DELETE'
    })
};

// ============================================================================
// 5. Pengajuan & 6. Dokumen
// ============================================================================
export const applicationsApi = {
  listUnits: () => apiRequest('/units'),
  listApplications: (query = {}) => apiRequest('/applications', { query }),
  getSummary: () => apiRequest('/applications/summary'),
  getApplication: (id) => apiRequest(`/applications/${id}`),
  createApplication: (payload) => {
    const sanitized = { ...payload };
    delete sanitized.registrationNo;
    delete sanitized.registration_no;
    return apiRequest('/applications', {
      method: 'POST',
      body: sanitized
    });
  },
  updateApplication: (id, payload) => {
    const sanitized = { ...payload };
    delete sanitized.registrationNo;
    delete sanitized.registration_no;
    return apiRequest(`/applications/${id}`, {
      method: 'PATCH',
      body: sanitized
    });
  },
  submitApplication: (id) =>
    apiRequest(`/applications/${id}/submit`, {
      method: 'POST'
    }),
  transitionApplication: (id, payload) =>
    apiRequest(`/applications/${id}/transitions`, {
      method: 'POST',
      body: payload
    }),
  reopenApplication: (id, reason) =>
    apiRequest(`/applications/${id}/reopen`, {
      method: 'POST',
      body: { reason }
    }),
  addNote: (id, bodyText) =>
    apiRequest(`/applications/${id}/notes`, {
      method: 'POST',
      body: { body: bodyText }
    }),
  listNotes: (id) => apiRequest(`/applications/${id}/notes`),
  revealBankAccount: (id) =>
    apiRequest(`/applications/${id}/bank-account/reveal`, {
      method: 'POST'
    }),
  stageOverride: (id, stage, reason) =>
    apiRequest(`/applications/${id}/stage-override`, {
      method: 'POST',
      body: { stage, reason }
    }),
  deleteApplication: (id, reason) =>
    apiRequest(`/applications/${id}/delete`, {
      method: 'POST',
      body: { reason }
    }),
  uploadDocument: (id, fileOrBytes, filename, category = 'SURAT') =>
    apiRequest(`/applications/${id}/documents`, {
      method: 'POST',
      query: { filename, category },
      body: fileOrBytes,
      rawContentType: 'application/octet-stream'
    }),
  listDocuments: (id) => apiRequest(`/applications/${id}/documents`),
  getDocumentDownloadUrl: (id, documentId) =>
    apiRequest(`/applications/${id}/documents/${documentId}/download`),
  getDocumentContentUrl: (urlOrToken) => {
    if (!urlOrToken) return '';
    if (urlOrToken.startsWith('/')) return resolveApiUrl(urlOrToken);
    if (/^https?:\/\//i.test(urlOrToken)) return urlOrToken;
    return `${API_BASE_URL}${API_PREFIX}/documents/content/${urlOrToken}`;
  }
};

// ============================================================================
// 7. Portal Publik & 10. Laporan WBS (Publik)
// ============================================================================
export const publicApi = {
  lookupApplication: ({ registrationNo, phoneNumber, email }) => {
    const body = { registrationNo };
    if (phoneNumber) body.phoneNumber = phoneNumber;
    else if (email) body.email = email;
    return apiRequest('/public/applications/lookup', {
      method: 'POST',
      body,
      auth: false,
      credentials: 'omit'
    });
  },
  getByTrackingLink: (trackingUid) =>
    apiRequest(`/public/applications/by-link/${encodeURIComponent(trackingUid)}`, {
      auth: false,
      credentials: 'omit'
    }),
  getPublicDocumentContentUrl: (previewUrlOrToken) => {
    if (!previewUrlOrToken) return '';
    if (previewUrlOrToken.startsWith('/')) return resolveApiUrl(previewUrlOrToken);
    if (/^https?:\/\//i.test(previewUrlOrToken)) return previewUrlOrToken;
    return `${API_BASE_URL}${API_PREFIX}/public/documents/content/${previewUrlOrToken}`;
  },
  uploadDocumentByLink: (trackingUid, fileOrBytes, filename, category = 'SURAT') =>
    apiRequest(`/public/applications/by-link/${encodeURIComponent(trackingUid)}/documents`, {
      method: 'POST',
      query: { filename, category },
      body: fileOrBytes,
      rawContentType: 'application/octet-stream',
      auth: false,
      credentials: 'omit'
    }),
  getPublicContact: () =>
    apiRequest('/public/contact', {
      auth: false,
      credentials: 'omit'
    }),
  submitWbsReportJson: ({ categoryCode, chronology, relatedRegistrationNo }) => {
    const body = { categoryCode, chronology };
    if (relatedRegistrationNo) body.relatedRegistrationNo = relatedRegistrationNo;
    return apiRequest('/public/wbs-reports', {
      method: 'POST',
      body,
      auth: false,
      credentials: 'omit'
    });
  },
  submitWbsReportFile: (
    fileOrBytes,
    { filename, categoryCode, chronology, relatedRegistrationNo }
  ) =>
    apiRequest('/public/wbs-reports', {
      method: 'POST',
      query: { filename, categoryCode, chronology, relatedRegistrationNo },
      body: fileOrBytes,
      rawContentType: 'application/octet-stream',
      auth: false,
      credentials: 'omit'
    })
};

// ============================================================================
// 9. Keuangan (Baiqcore / FSG Import)
// ============================================================================
export const financeApi = {
  previewImport: (filename, rows) =>
    apiRequest('/finance/imports', {
      method: 'POST',
      body: { filename, rows }
    }),
  commitImport: (importId) =>
    apiRequest(`/finance/imports/${importId}/commit`, {
      method: 'POST'
    })
};

// ============================================================================
// 10. Laporan WBS (Staf) & 11. Laporan & 12. Audit
// ============================================================================
export const wbsStaffApi = {
  listWbsReports: () => apiRequest('/wbs-reports')
};

export const reportsApi = {
  getAnalytics: ({ unitId, stage, slaStatus, from } = {}) =>
    apiRequest('/reports/analytics', {
      query: { unitId, stage, slaStatus, from }
    }),
  exportApplications: async ({ format = 'csv', unitId, stage, slaStatus, from }) => {
    const blob = await apiRequest('/reports/applications', {
      query: { format, unitId, stage, slaStatus, from },
      responseType: 'blob'
    });
    const filename = `laporan-pengajuan.${format}`;
    return { blob, filename };
  }
};

export const auditApi = {
  listAuditLogs: () => apiRequest('/audit-logs')
};

// ============================================================================
// 8. Notifikasi (bell + templates + delivery log)
// ============================================================================
export const notificationsApi = {
  list: () => apiRequest('/notifications'),
  markRead: (notificationId) =>
    apiRequest(`/notifications/${notificationId}/read`, {
      method: 'POST'
    }),
  listTemplates: () => apiRequest('/notification-templates'),
  getTemplate: (eventCode) =>
    apiRequest(`/notification-templates/${encodeURIComponent(eventCode)}`),
  saveTemplate: (eventCode, payload) =>
    apiRequest(`/notification-templates/${encodeURIComponent(eventCode)}`, {
      method: 'PUT',
      body: payload
    }),
  testSend: (eventCode) =>
    apiRequest(`/notification-templates/${encodeURIComponent(eventCode)}/test-send`, {
      method: 'POST'
    }),
  listDeliveries: () => apiRequest('/notification-deliveries'),
  retry: (notificationId) =>
    apiRequest(`/notifications/${notificationId}/retry`, {
      method: 'POST'
    })
};
