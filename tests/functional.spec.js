import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';

test.describe('Functional testing', () => {

    test('Cancel mobile form returns to dashboard', async ({ page }) => {

        await page.setViewportSize({
            width: 390,
            height: 844
        });

        await page.goto(`${BASE_URL}/catat-surat`);

        await expect(page).toHaveURL(/catat-surat$/);

        await page.getByRole('link', {
            name: 'Batal dan kembali ke beranda'
        }).click();

        await expect(page).toHaveURL(/dashboard$/);
    });

    test('Overdue filter can be activated and cleared', async ({ page }) => {

        await page.goto(`${BASE_URL}/dashboard`);

        const activate = page.getByRole('button', {
            name: 'Filter SLA Overdue',
            exact: true
        });

        await activate.click();

        const clear = page.getByRole('button', {
            name: 'Tampilkan semua',
            exact: true
        });

        await expect(clear).toHaveClass(/is-active/);

        await clear.click();

        await expect(activate).toBeVisible();
        await expect(activate).not.toHaveClass(/is-active/);
    });
});