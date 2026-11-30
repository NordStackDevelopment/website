import { test, expect } from '@playwright/test';

test('cards landing page is noindex and uses the site layout', async ({ page }) => {
  await page.goto('/cards');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cards');
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
});
