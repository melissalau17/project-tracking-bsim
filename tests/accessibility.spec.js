import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const BASE_URL = 'http://localhost:5173';

const pages = [
    { name: 'Dashboard', path: '/dashboard' },
    { name: 'Input Surat Masuk', path: '/catat-surat' },
    { name: 'Disposisi DBG', path: '/disposisi-dbg' },
    { name: 'Unit CAG/CRG', path: '/unit-cag-crg' },
    { name: 'Laporan', path: '/laporan' },
    { name: 'Audit Log', path: '/audit-log' },
    { name: 'Manajemen User', path: '/users' }
];

for (const target of pages) {

    test(`${target.name} accessibility`, async ({ page }, testInfo) => {

        await page.goto(`${BASE_URL}${target.path}`);

        await expect(page).toHaveURL(
            `${BASE_URL}${target.path}`
        );

        await page.evaluate(() => document.fonts.ready);

        const results = await new AxeBuilder({ page })
            .withTags([
                'wcag2a',
                'wcag2aa',
                'wcag21a',
                'wcag21aa'
            ])
            .analyze();

        await testInfo.attach('accessibility-results', {
            body: JSON.stringify(results.violations, null, 2),
            contentType: 'application/json'
        });

        console.log(
            JSON.stringify(
                results.violations.map(({ id, nodes }) => ({
                    rule: id,
                    elements: nodes.map(({ target, failureSummary }) => ({
                        target,
                        reason: failureSummary
                    }))
                })),
                null,
                2
            )
        );

        // WCAG 1.4.3: Approved corporate wordmark exception.
        const actionableViolations = results.violations
            .map(violation => ({
                ...violation,
                nodes: violation.nodes.filter(node =>
                    !(
                        violation.id === 'color-contrast' &&
                        node.target.length === 1 &&
                        node.target[0] ===
                        '.brand-logo--sidebar > .brand-wordmark > .brand-maslahat'
                    )
                )
            }))
            .filter(violation => violation.nodes.length > 0);

        expect(actionableViolations).toEqual([]);
    });
}