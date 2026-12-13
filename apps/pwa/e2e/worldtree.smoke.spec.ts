import { expect, test } from '@playwright/test';

test.describe('WorldTree R1 smoke', () => {
  test('renders chapters and supports hash/rail navigation', async ({ page }) => {
    await page.goto('/worldtree');

    await expect(page.getByRole('heading', { name: /Overture/, level: 2 })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Depth unlock/, level: 2 })).toBeVisible();
    await expect(page.getByText('NOT WIRED').first()).toBeVisible();

    // Rail renders all seven chapter buttons.
    const railButtons = page.locator('.wt-rail-button');
    await expect(railButtons).toHaveCount(7);

    // Click a chapter and confirm deep-link param updates.
    await page.locator('.wt-rail-button', { hasText: 'Forge' }).click();
    await expect(page).toHaveURL(/[\?&]chapter=forge-reliability/);
    await expect(page.locator('.wt-rail-button[aria-current]')).toContainText('Forge');

    // Deep-link load lands on requested chapter.
    await page.goto('/worldtree?chapter=twin-brains');
    await expect(page).toHaveURL(/[\?&]chapter=twin-brains/);
    await expect(page.locator('.wt-rail-button[aria-current]')).toContainText('Twin Brains');
  });
});
