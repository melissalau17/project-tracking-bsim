import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';

const viewports = [
    { name: 'mobile', width: 390, height: 844 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'desktop', width: 1440, height: 900 }
];

for (const viewport of viewports) {
    test.describe(`Visual testing - ${viewport.name}`, () => {

        test.use({
            viewport: {
                width: viewport.width,
                height: viewport.height
            }
        });

        test('Dashboard appearance', async ({ page }) => {
            await page.goto(`${BASE_URL}/dashboard`);

            await expect(
                page.getByRole('button', {
                    name: 'Filter SLA Overdue'
                })
            ).toBeVisible();

            await expect(
                page.getByText('Memuat daftar pengajuan HCD…')
            ).toHaveCount(0);

            await expect(
                page.getByRole('region', {
                    name: viewport.name === 'desktop'
                        ? 'Tabel Pengajuan HCD'
                        : 'Daftar Kartu Pengajuan HCD'
                })
            ).toBeVisible();

            await page.evaluate(() => document.fonts.ready);

            await expect(page).toHaveScreenshot(
                `dashboard-${viewport.name}.png`,
                {
                    fullPage: true,
                    animations: 'disabled',
                    maxDiffPixels: viewport.name === 'tablet' ? 250 : 0
                }
            );
        });

        test('Unit CAG/CRG appearance', async ({ page }) => {
            await page.goto(`${BASE_URL}/unit-cag-crg`);

            await expect(
                page.getByRole('heading', {
                    name: 'Unit CAG / CRG: Terima Surat & Disposisi PIC',
                    exact: true
                })
            ).toBeVisible();

            await expect(
                page.getByRole('tab', { name: /T4: Tunjuk PIC/ })
            ).toBeVisible();

            await expect(
                page.getByText('Memuat antrean unit CAG / CRG…')
            ).toHaveCount(0);

            await page.evaluate(() => document.fonts.ready);

            await expect(page).toHaveScreenshot(
                `unit-cag-crg-${viewport.name}.png`,
                {
                    fullPage: true,
                    animations: 'disabled',
                    maxDiffPixels: 150
                }
            );
        });
    });
}