import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';

test.use({
    viewport: { width: 1440, height: 900 }
});

const routes = [
    { label: 'Disposisi DBG', path: '/disposisi-dbg' },
    { label: 'Input Surat Masuk', path: '/catat-surat' },
    { label: 'Laporan', path: '/laporan' },
    { label: 'Manajemen User', path: '/users' },
    { label: 'Audit Log', path: '/audit-log' },
    { label: 'Unit CAG / CRG', path: '/unit-cag-crg' }
];

for (const route of routes) {
    test(`Navigate to ${route.label}`, async ({ page }) => {

        await page.goto(`${BASE_URL}/dashboard`);

        await page.getByRole('link', {
            name: route.label,
            exact: true
        }).click();

        await expect(page).toHaveURL(
            `${BASE_URL}${route.path}`
        );
    });
}