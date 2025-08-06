import { test, expect } from '@playwright/test';

/**
 * Basic E2E test example for wallet connection flow
 */
test('wallet connection flow', async ({ page }) => {
  await page.goto('/');

  // Check if the page loads correctly
  await expect(page).toHaveTitle(/Tidal-fi/);

  // Look for wallet connect button
  const connectButton = page.getByRole('button', { name: /connect/i });
  await expect(connectButton).toBeVisible();

  // Click connect button (this will open wallet selection modal)
  await connectButton.click();

  // Check if wallet selection modal appears
  const walletModal = page.getByRole('dialog');
  await expect(walletModal).toBeVisible();
});