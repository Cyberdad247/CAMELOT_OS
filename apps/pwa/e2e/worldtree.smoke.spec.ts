import { expect, test } from '@playwright/test';

test.describe('WorldTree R1 smoke', () => {
  test('renders chapters and supports rail selection', async ({ page }) => {
    await page.goto('/worldtree');

    await expect(page.getByRole('heading', { name: /Overture/, level: 2 })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Depth unlock/, level: 2 })).toBeVisible();
    await expect(page.getByText('NOT WIRED').first()).toBeVisible();

    // Rail renders all seven chapter buttons.
    const railButtons = page.locator('.wt-rail-button');
    await expect(railButtons).toHaveCount(7);

    // Click a chapter and confirm the active state updates.
    await page.locator('.wt-rail-button', { hasText: 'Forge' }).click();
    await expect(page.locator('.wt-rail-button[aria-current]')).toContainText('Forge');
    await expect(page.getByText('Chapter V / VII')).toBeVisible();
  });
});
