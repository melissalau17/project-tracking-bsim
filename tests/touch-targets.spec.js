import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';

test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true
});

async function checkTouchTarget(locator, name) {
    await expect(locator).toBeVisible();

    const box = await locator.boundingBox();

    expect(box).not.toBeNull();

    expect(
        box.width,
        `${name}: width is ${box.width}px`
    ).toBeGreaterThanOrEqual(44);

    expect(
        box.height,
        `${name}: height is ${box.height}px`
    ).toBeGreaterThanOrEqual(44);
}

test.describe('Mobile touch accessibility', () => {

    test('Mobile navigation menu touch target', async ({ page }) => {
        await page.goto(`${BASE_URL}/dashboard`);

        await checkTouchTarget(
            page.getByRole('button', {
                name: 'Buka menu navigasi'
            }),
            'Navigation menu'
        );
    });

    test('SLA filter touch target', async ({ page }) => {
        await page.goto(`${BASE_URL}/dashboard`);

        await checkTouchTarget(
            page.getByRole('button', {
                name: 'Filter SLA Overdue',
                exact: true
            }),
            'SLA filter'
        );
    });

    test('Account menu touch target', async ({ page }) => {
        await page.goto(`${BASE_URL}/dashboard`);

        await checkTouchTarget(
            page.locator('.user-pill-btn'),
            'Account menu'
        );
    });

    test('Save draft button touch target', async ({ page }) => {
        await page.goto(`${BASE_URL}/catat-surat`);

        await checkTouchTarget(
            page.getByRole('button', {
                name: 'Simpan Draft',
                exact: true
            }),
            'Simpan Draft'
        );
    });

    test('Submit button touch target', async ({ page }) => {
        await page.goto(`${BASE_URL}/catat-surat`);

        await checkTouchTarget(
            page.getByRole('button', {
                name: 'Simpan & Kirim ke Tim DBG'
            }),
            'Submit form'
        );
    });

});