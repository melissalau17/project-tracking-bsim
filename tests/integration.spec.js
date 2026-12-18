import { test, expect } from '@playwright/test';

const API_BASE = 'http://localhost:5173/api/v1';
const TOKEN = process.env.E2E_ACCESS_TOKEN;

test.use({ trace: 'off' });

test.describe('Authenticated API integration', () => {

    test.skip(
        !TOKEN,
        'Authorized test access token required'
    );

    const endpoints = [
        '/auth/me',
        '/applications',
        '/applications/summary',
        '/units'
    ];

    for (const endpoint of endpoints) {

        test(`GET ${endpoint} succeeds`, async ({ request }) => {

            const response = await request.get(
                `${API_BASE}${endpoint}`,
                {
                    headers: {
                        Authorization: `Bearer ${TOKEN}`
                    }
                }
            );

            expect(response.status()).toBe(200);

            expect(
                response.headers()['content-type']
            ).toContain('application/json');

            const data = await response.json();

            expect(data).not.toBeNull();
        });
    }
});
