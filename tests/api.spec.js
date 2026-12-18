import { test, expect } from '@playwright/test';

const API_BASE = 'http://localhost:5173/api/v1';

test.describe('API security and connectivity', () => {

    test('Unauthenticated profile request is rejected', async ({ request }) => {
        const response = await request.get(
            `${API_BASE}/auth/me`
        );

        expect([401, 403]).toContain(response.status());
    });

    test('Unauthenticated applications request is rejected', async ({ request }) => {
        const response = await request.get(
            `${API_BASE}/applications`
        );

        expect([401, 403]).toContain(response.status());
    });

    test('Unauthenticated units request is rejected', async ({ request }) => {
        const response = await request.get(
            `${API_BASE}/units`
        );

        expect([401, 403]).toContain(response.status());
    });
});