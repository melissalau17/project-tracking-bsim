import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';

test.describe('Input Surat Masuk form', () => {

    test.beforeEach(async ({ page }) => {
        await page.goto(`${BASE_URL}/catat-surat`);
        await expect(page).toHaveURL(/catat-surat$/);
    });

    test('Form contains visible input controls', async ({ page }) => {
        const field = page.locator(
            'input:visible, textarea:visible, select:visible'
        ).first();

        await expect(field).toBeVisible();
    });

    test('Save draft button is visible', async ({ page }) => {
        await expect(
            page.getByRole('button', {
                name: 'Simpan Draft',
                exact: true
            })
        ).toBeVisible();
    });

    test('Form fits mobile viewport', async ({ page }) => {

        await page.setViewportSize({
            width: 390,
            height: 844
        });

        await expect(page).toHaveURL(/catat-surat$/);

        // Draft button is intentionally hidden on mobile.
        await expect(
            page.getByRole('button', {
                name: 'Simpan Draft',
                exact: true
            })
        ).toBeVisible();

        // Primary submission button remains visible.
        await expect(
            page.getByRole('button', {
                name: 'Simpan & Kirim ke Tim DBG'
            })
        ).toBeVisible();

        // Mobile-specific cancellation link is visible.
        await expect(
            page.getByRole('link', {
                name: 'Batal dan kembali ke beranda'
            })
        ).toBeVisible();

        // Verify no horizontal page overflow.
        await expect.poll(async () => {
            return page.evaluate(() =>
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth
            );
        }).toBeLessThanOrEqual(1);
    });
});