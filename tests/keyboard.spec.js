import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';

test.use({
    viewport: { width: 1440, height: 900 }
});

async function tabTo(page, locator) {
    await expect(locator).toBeVisible();

    for (let i = 0; i < 60; i++) {
        const focused = await locator.evaluate(
            element => element === document.activeElement
        );

        if (focused) return;

        await page.keyboard.press('Tab');
    }

    await expect(locator).toBeFocused();
}

test.describe('Keyboard accessibility', () => {

    test.beforeEach(async ({ page }) => {
        await page.goto(`${BASE_URL}/dashboard`);
    });

    test('Sidebar navigation works using keyboard', async ({ page }) => {
        const link = page.getByRole('link', {
            name: 'Input Surat Masuk',
            exact: true
        });

        await tabTo(page, link);
        await expect(link).toBeFocused();

        await page.keyboard.press('Enter');

        await expect(page).toHaveURL(/\/catat-surat$/);
    });

    test('SLA filter works using keyboard', async ({ page }) => {
        const filter = page.getByRole('button', {
            name: 'Filter SLA Overdue',
            exact: true
        });

        await tabTo(page, filter);

        await page.keyboard.press('Space');

        await expect(
            page.getByRole('button', {
                name: 'Tampilkan Semua',
                exact: true
            })
        ).toBeVisible();
    });

    test('Account menu opens using keyboard', async ({ page }) => {
        const account = page.locator('.user-pill-btn');

        await tabTo(page, account);

        await page.keyboard.press('Enter');

        await expect(account).toHaveAttribute(
            'aria-expanded', 'true'
        );

        await expect(
            page.locator('.user-popover')
        ).toBeVisible();
    });

    test('Escape closes account menu and restores focus', async ({ page }) => {
        const account = page.locator('.user-pill-btn');

        await tabTo(page, account);

        await page.keyboard.press('Enter');
        await expect(account).toHaveAttribute(
            'aria-expanded', 'true'
        );

        await page.keyboard.press('Escape');

        await expect(
            page.locator('.user-popover')
        ).toBeHidden();

        await expect(account).toHaveAttribute(
            'aria-expanded', 'false'
        );

        await expect(account).toBeFocused();
    });

});