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
                page.getByRole('button', {
                    name: 'Reset Filter Pencarian'
                })
            ).toBeVisible();

            await page.evaluate(() => document.fonts.ready);

            await expect(page).toHaveScreenshot(
                `unit-cag-crg-${viewport.name}.png`,
                {
                    fullPage: true,
                    animations: 'disabled',
                    maxDiffPixels: 50
                }
            );
        });
    });
}