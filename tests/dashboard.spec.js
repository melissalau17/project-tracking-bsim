import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';

test.describe('Dashboard functionality', () => {

    test.beforeEach(async ({ page }) => {
        await page.goto(`${BASE_URL}/dashboard`);
    });

    test('Dashboard loads correctly', async ({ page }) => {
        await expect(page).toHaveURL(/dashboard/);

        await expect(
            page.getByRole('button', {
                name: 'Filter SLA Overdue'
            })
        ).toBeVisible();
    });

    test('Overdue SLA filter can be operated', async ({ page }) => {

        const activateFilter = page.getByRole('button', {
            name: 'Filter SLA Overdue',
            exact: true
        });

        await expect(activateFilter).toBeEnabled();
        await activateFilter.click();

        const resetFilter = page.getByRole('button', {
            name: 'Tampilkan Semua',
            exact: true
        });

        await expect(resetFilter).toBeVisible();
        await expect(resetFilter).toHaveClass(/is-active/);

        // Deactivate the filter.
        await resetFilter.click();

        await expect(activateFilter).toBeVisible();
        await expect(activateFilter).not.toHaveClass(/is-active/);

        await expect(page).toHaveURL(/dashboard/);
    });

    test('Dashboard navigation menu works on mobile', async ({ page }) => {
        await page.setViewportSize({
            width: 390,
            height: 844
        });

        await page.getByRole('button', {
            name: 'Menu',
            exact: true
        }).click();

        await expect(
            page.getByRole('link', {
                name: 'Audit Log'
            })
        ).toBeVisible();
    });
});