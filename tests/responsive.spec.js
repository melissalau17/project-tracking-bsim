import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';

// Check whether the page extends beyond the viewport.
async function checkResponsiveness(page) {
    await expect.poll(
        async () => {
            return page.evaluate(() => {
                return document.documentElement.scrollWidth
                    - document.documentElement.clientWidth;
            });
        },
        {
            message: 'Page should not have horizontal overflow'
        }
    ).toBeLessThanOrEqual(1);
}

// ============================
// MOBILE
// ============================

test.describe('Mobile responsiveness', () => {
    test.use({
        viewport: { width: 390, height: 844 }
    });

    test('Mobile navigation and dashboard filters', async ({ page }) => {
        await page.goto(`${BASE_URL}/dashboard`);
        await checkResponsiveness(page);

        await page.getByRole('link', {
            name: 'Disposisi',
            exact: true
        }).click();

        await checkResponsiveness(page);

        await page.getByRole('link', {
            name: 'Input',
            exact: true
        }).click();

        await checkResponsiveness(page);

        await page.getByRole('link', {
            name: 'Kembali',
            exact: true
        }).click();

        await page.getByRole('button', {
            name: 'Menu',
            exact: true
        }).click();

        await page.getByRole('link', {
            name: 'Audit Log'
        }).click();

        await expect(page).toHaveURL(/audit-log/);
        await checkResponsiveness(page);

        await page.getByRole('button', {
            name: 'Buka menu navigasi'
        }).click();

        await page.getByRole('link', {
            name: 'Dashboard',
            exact: true
        }).click();

        await expect(page).toHaveURL(/dashboard/);

        await page.getByRole('button', {
            name: 'Filter SLA Overdue'
        }).click();

        await checkResponsiveness(page);
    });
});

// ============================
// TABLET
// ============================

test.describe('Tablet responsiveness', () => {
    test.use({
        viewport: { width: 768, height: 1024 }
    });

    test('Tablet navigation and page interactions', async ({ page }) => {
        await page.goto(`${BASE_URL}/dashboard`);
        await checkResponsiveness(page);

        const menu = page.getByRole('button', {
            name: 'Buka menu navigasi'
        });

        await menu.click();
        await page.getByRole('link', { name: 'Laporan' }).click();

        await expect(page).toHaveURL(/laporan/);
        await checkResponsiveness(page);

        await menu.click();
        await page.getByRole('link', { name: 'Audit Log' }).click();

        await expect(page).toHaveURL(/audit-log/);
        await checkResponsiveness(page);

        await menu.click();
        await page.getByRole('link', {
            name: 'Unit CAG / CRG'
        }).click();

        await expect(page).toHaveURL(/unit-cag-crg/);
        await checkResponsiveness(page);

        await expect(
            page.getByRole('heading', {
                name: 'Unit CAG / CRG: Terima Surat & Disposisi PIC',
                exact: true
            })
        ).toBeVisible();

        await page.getByRole('tab', {
            name: /T4: Tunjuk PIC/
        }).click();

        await checkResponsiveness(page);

        await menu.click();
        await page.getByRole('link', {
            name: 'Input Surat Masuk'
        }).click();

        await expect(page).toHaveURL(/catat-surat/);

        await expect(page.getByRole('button', {
            name: 'Simpan Draft'
        })).toBeVisible();

        await checkResponsiveness(page);

        await menu.click();
        await page.getByRole('link', {
            name: 'SLA & Template Email'
        }).first().click();

        await expect(page).toHaveURL(/sla-email/);
        await checkResponsiveness(page);
    });
});

// ============================
// DESKTOP
// ============================

test.describe('Desktop responsiveness', () => {
    test.use({
        viewport: { width: 1440, height: 900 }
    });

    test('Desktop navigation and administrative interface', async ({ page }) => {
        await page.goto(`${BASE_URL}/dashboard`);
        await checkResponsiveness(page);

        await page.getByRole('link', {
            name: 'Disposisi DBG'
        }).click();

        await expect(page).toHaveURL(/disposisi-dbg/);
        await checkResponsiveness(page);

        await page.getByRole('link', {
            name: 'Input Surat Masuk'
        }).click();

        await checkResponsiveness(page);

        await page.getByRole('link', {
            name: 'Asesmen & Review'
        }).click();

        await checkResponsiveness(page);

        await page.getByRole('link', {
            name: 'Direksi & Berkas'
        }).click();

        await checkResponsiveness(page);

        await page.getByRole('link', {
            name: 'Review Berkas (T10)'
        }).click();

        await checkResponsiveness(page);

        await page.getByRole('link', {
            name: 'Laporan'
        }).click();

        await checkResponsiveness(page);

        await page.getByRole('link', {
            name: 'Manajemen User'
        }).click();

        await expect(page).toHaveURL(/users/);

        await expect(page.getByRole('button', {
            name: 'Simpan SLA',
            exact: true
        })).toBeVisible();

        await expect(page.getByRole('button', {
            name: 'Simpan RBAC & SLA Awal'
        })).toBeVisible();

        await checkResponsiveness(page);

        await page.getByRole('link', {
            name: 'Audit Log'
        }).click();

        await expect(page).toHaveURL(/audit-log/);
        await checkResponsiveness(page);
    });
});