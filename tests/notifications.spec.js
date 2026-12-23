import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';
const TEMPLATE = {
  id: '11111111-1111-4111-8111-111111111101',
  eventCode: 'APPLICATION_SUBMITTED',
  audience: 'INTERNAL_USER',
  subject: 'Surat {{nomor_surat}} masuk',
  body: 'Halo {{nama_pemohon}}',
  isActive: true,
  updatedAt: '2026-12-23T07:00:00.000Z'
};
const FAILED_DELIVERY = {
  id: '22222222-2222-4222-8222-222222222201',
  channel: 'EMAIL',
  eventType: 'APPLICATION_SUBMITTED',
  recipientEmail: 'dbg@example.test',
  recipientRole: 'DBG_OFFICER',
  status: 'FAILED',
  retryCount: 3,
  lastError: 'SMTP tidak dikonfigurasi.',
  lastAttemptAt: '2026-12-23T07:10:00.000Z',
  sentAt: null,
  createdAt: '2026-12-23T07:00:00.000Z',
  registrationNo: 'HCD/2026/0001'
};
const BELL_ITEM = {
  id: '33333333-3333-4333-8333-333333333301',
  title: 'Surat HCD/2026/0001 masuk',
  body: 'Surat HCD/2026/0001 dari Sari sudah terbit.',
  eventType: 'APPLICATION_SUBMITTED',
  createdAt: '2026-12-23T07:00:00.000Z',
  readAt: null
};

function json(route, status, body) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body)
  });
}

async function mockPortal(page, state) {
  await page.addInitScript(() => {
    sessionStorage.setItem('bsim_access_token', 'playwright-token');
    sessionStorage.setItem(
      'bsim_user',
      JSON.stringify({
        id: '44444444-4444-4444-8444-444444444401',
        name: 'Super Admin Uji',
        shortName: 'Super A',
        initials: 'SA',
        email: 'super.admin@example.test',
        roleCodes: ['SUPER_ADMIN'],
        unit: null
      })
    );
  });

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^.*\/api\/v1/, '');
    const method = request.method();

    if (path === '/auth/refresh' && method === 'POST') {
      return json(route, 200, { accessToken: 'playwright-token' });
    }
    if (path === '/auth/me' && method === 'GET') {
      return json(route, 200, {
        id: '44444444-4444-4444-8444-444444444401',
        fullName: 'Super Admin Uji',
        email: 'super.admin@example.test',
        roleCodes: ['SUPER_ADMIN']
      });
    }
    if (path === '/roles' && method === 'GET') return json(route, 200, []);
    if (path === '/applications' && method === 'GET') return json(route, 200, []);
    if (path === '/applications/summary' && method === 'GET') {
      return json(route, 200, {
        active: 0,
        assessment: 0,
        disbursementDocs: 0,
        disbursement: 0,
        overdue: 0,
        rejected: 0,
        drafts: 0
      });
    }
    if (path === '/units' && method === 'GET') return json(route, 200, []);
    if (path === '/users' && method === 'GET') return json(route, 200, []);
    if (path === '/audit-logs' && method === 'GET') return json(route, 200, []);
    if (path === '/sla-configs' && method === 'GET') return json(route, 200, []);
    if (path === '/holidays' && method === 'GET') return json(route, 200, []);
    if (path === '/settings' && method === 'GET') {
      return json(route, 200, {
        picMaxActiveAssignments: 6,
        picWarningThreshold: 5,
        staffSessionHours: 8,
        publicLookupLimit: 5
      });
    }
    if (path === '/notifications' && method === 'GET') {
      return json(route, 200, state.notifications);
    }
    if (path.startsWith('/notifications/') && path.endsWith('/read') && method === 'POST') {
      const id = path.split('/')[2];
      state.notifications = state.notifications.map((item) =>
        item.id === id ? { ...item, readAt: '2026-12-23T07:20:00.000Z' } : item
      );
      state.readCalls.push(id);
      return route.fulfill({ status: 204, body: '' });
    }
    if (path === '/notification-templates' && method === 'GET') {
      return json(route, 200, [state.template]);
    }
    if (path === `/notification-templates/${state.template.eventCode}` && method === 'GET') {
      return json(route, 200, state.template);
    }
    if (path === `/notification-templates/${state.template.eventCode}` && method === 'PUT') {
      const payload = request.postDataJSON();
      state.saved = payload;
      state.template = { ...state.template, ...payload, updatedAt: '2026-12-23T08:00:00.000Z' };
      return json(route, 200, { eventCode: state.template.eventCode });
    }
    if (
      path === `/notification-templates/${state.template.eventCode}/test-send` &&
      method === 'POST'
    ) {
      state.testSendCalls += 1;
      if (state.testSendFail) {
        return json(route, 500, {
          statusCode: 500,
          message: 'SMTP tidak dikonfigurasi.',
          error: 'Internal Server Error'
        });
      }
      return json(route, 202, { to: 'super.admin@example.test' });
    }
    if (path === '/notification-deliveries' && method === 'GET') {
      return json(route, 200, state.deliveries);
    }
    if (path.startsWith('/notifications/') && path.endsWith('/retry') && method === 'POST') {
      const id = path.split('/')[2];
      state.retryCalls.push(id);
      state.deliveries = state.deliveries.map((row) =>
        row.id === id ? { ...row, status: 'SENT', retryCount: 0, lastError: null } : row
      );
      return route.fulfill({ status: 204, body: '' });
    }

    return json(route, 200, []);
  });
}

function createState(overrides = {}) {
  return {
    template: { ...TEMPLATE },
    notifications: [{ ...BELL_ITEM }],
    deliveries: [{ ...FAILED_DELIVERY }],
    saved: null,
    readCalls: [],
    retryCalls: [],
    testSendCalls: 0,
    testSendFail: false,
    ...overrides
  };
}

test.describe('Notification frontend integration', () => {
  test('saves the template, renders a safe preview, and keeps unknown variables', async ({
    page
  }) => {
    const state = createState();
    await mockPortal(page, state);
    await page.goto(`${BASE_URL}/sla-email`);

    await expect(page.getByRole('heading', { name: 'Template Email & Microsoft Teams' })).toBeVisible();
    await page.getByLabel('Subjek email').fill('Status {{nomor_surat}} {{asing}}');
    await page
      .getByLabel('Isi email')
      .fill('Halo {{nama_pemohon}} {{tidak_dikenal}} <img src=x onerror=alert(1)>');

    await expect(page.getByTestId('template-preview-subject')).toHaveText(
      'Status HCD/2026/0000 {{asing}}'
    );
    await expect(page.getByTestId('template-preview-body')).toHaveText(
      'Halo Pemohon {{tidak_dikenal}} <img src=x onerror=alert(1)>'
    );
    await expect(page.getByTestId('template-preview-body').locator('img')).toHaveCount(0);
    await expect(
      page.getByText(
        'Variabel tidak dikenali ({{asing}}, {{tidak_dikenal}}) akan dibiarkan apa adanya.'
      )
    ).toBeVisible();

    await page.getByRole('button', { name: 'Simpan template' }).click();
    await expect(
      page.getByRole('region', { name: 'Template email notifikasi' }).getByText(
        'Template APPLICATION_SUBMITTED tersimpan.'
      )
    ).toBeVisible();
    expect(state.saved).toEqual({
      subject: 'Status {{nomor_surat}} {{asing}}',
      body: 'Halo {{nama_pemohon}} {{tidak_dikenal}} <img src=x onerror=alert(1)>',
      isActive: true
    });
  });

  test('shows the inactive notice that email is skipped and the staff bell remains', async ({
    page
  }) => {
    const state = createState();
    await mockPortal(page, state);
    await page.goto(`${BASE_URL}/sla-email`);

    await page.getByLabel('Status template').selectOption('NONAKTIF');
    await expect(
      page.getByText(
        'Template Nonaktif: pengiriman email dilewati. Notifikasi bel staf tetap dibuat.'
      )
    ).toBeVisible();
  });

  test('test send calls the template endpoint and shows success or backend error', async ({
    page
  }) => {
    const state = createState();
    await mockPortal(page, state);
    await page.goto(`${BASE_URL}/sla-email`);

    await page.getByRole('button', { name: 'Kirim uji' }).last().click();
    await expect(
      page.getByRole('region', { name: 'Template email notifikasi' }).getByText(
        'Email uji dikirim ke super.admin@example.test.'
      )
    ).toBeVisible();
    expect(state.testSendCalls).toBe(1);

    state.testSendFail = true;
    await page.getByRole('button', { name: 'Kirim uji' }).last().click();
    await expect(
      page.getByRole('region', { name: 'Template email notifikasi' }).getByText(
        'SMTP tidak dikonfigurasi.'
      )
    ).toBeVisible();
    expect(state.testSendCalls).toBe(2);
  });

  test('staff bell shows unread count and updates after mark as read', async ({ page }) => {
    const state = createState();
    await mockPortal(page, state);
    await page.goto(`${BASE_URL}/dashboard`);

    const bell = page.getByRole('button', { name: 'Notifikasi staf (1 belum dibaca)' });
    await expect(bell).toBeVisible();
    await expect(page.locator('.notif-badge')).toHaveText('1');

    await bell.click();
    await expect(page.getByRole('dialog', { name: 'Notifikasi' })).toBeVisible();
    await expect(page.getByText('Surat HCD/2026/0001 masuk')).toBeVisible();
    await page.getByRole('button', { name: 'Tandai dibaca' }).click();

    await expect(page.getByRole('button', { name: 'Notifikasi staf (0 belum dibaca)' })).toBeVisible();
    await expect(page.locator('.notif-badge')).toHaveCount(0);
    expect(state.readCalls).toEqual([BELL_ITEM.id]);
  });

  test('delivery log shows failed rows and retries through the API', async ({ page }) => {
    const state = createState();
    await mockPortal(page, state);
    await page.goto(`${BASE_URL}/pengiriman-notifikasi`);

    await expect(page.getByRole('heading', { name: 'Log Pengiriman Notifikasi' })).toBeVisible();
    const table = page.getByRole('table');
    await expect(table.getByText('SMTP tidak dikonfigurasi.')).toBeVisible();
    await expect(table.getByText('3/5')).toBeVisible();
    await expect(table.getByText('Gagal')).toBeVisible();

    await table.getByRole('button', { name: 'Coba lagi' }).click();
    await expect(page.getByRole('heading', { name: 'Ulangi pengiriman?' })).toBeVisible();
    await page.getByRole('button', { name: 'Ya, coba lagi' }).click();

    await expect(page.getByText('Pengiriman diulang.')).toBeVisible();
    expect(state.retryCalls).toEqual([FAILED_DELIVERY.id]);
    await expect(page.getByRole('table').getByText('Terkirim')).toBeVisible();
  });
});
