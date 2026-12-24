import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = 'http://localhost:5173';
const AUTH_DIR = path.join(process.cwd(), 'test-results', '.auth');
const AUTH_FILE = path.join(AUTH_DIR, 'staff.json');

export default async function globalSetup() {
  fs.mkdirSync(AUTH_DIR, { recursive: true });

  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });

  const loginButton = page.getByRole('button', { name: 'Login ke Dashboard' });
  const dashboardHeading = page.getByRole('heading', {
    name: 'Dashboard Penyaluran HCD'
  });

  if (await loginButton.isVisible().catch(() => false)) {
    await page.locator('#login-email').fill(
      process.env.E2E_EMAIL || 'catur.prasetyaw@gmail.com'
    );
    await page.locator('#login-password').fill(
      process.env.E2E_PASSWORD || 'change-me-now'
    );
    await loginButton.click();
    await dashboardHeading.waitFor({ timeout: 20000 });
  } else {
    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'domcontentloaded' });
    await dashboardHeading.waitFor({ timeout: 20000 });
  }

  await page.context().storageState({ path: AUTH_FILE });
  await browser.close();
}
