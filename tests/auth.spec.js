import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';

test.describe('Authentication', () => {

    test.skip(
        process.env.E2E_AUTH_ENABLED !== 'true',
        'Authentication tests require normal authentication mode'
    );

    test('Login form renders correctly', async ({ page }) => {
        await page.goto(`${BASE_URL}/login`);

        await expect(
            page.getByRole('button', {
                name: 'Login ke Dashboard'
            })
        ).toBeVisible();

        await expect(
            page.locator('input[type="password"]')
        ).toBeVisible();
    });

    test('Unauthenticated user is redirected to login', async ({ page }) => {
        await page.goto(`${BASE_URL}/dashboard`);

        await expect(page).toHaveURL(/\/login$/);

        await expect(
            page.getByRole('button', {
                name: 'Login ke Dashboard'
            })
        ).toBeVisible();
    });

    test('Login page does not enter a redirect loop', async ({ page }) => {
        await page.goto(`${BASE_URL}/login`);

        await expect(page).toHaveURL(/\/login$/);

        await expect(
            page.getByRole('button', {
                name: 'Login ke Dashboard'
            })
        ).toBeVisible();

        await page.reload();

        await expect(page).toHaveURL(/\/login$/);

        await expect(
            page.getByRole('button', {
                name: 'Login ke Dashboard'
            })
        ).toBeVisible();
    });
});