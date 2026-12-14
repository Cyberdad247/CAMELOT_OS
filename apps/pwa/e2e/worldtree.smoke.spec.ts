import { expect, test } from '@playwright/test';

test.describe('WorldTree R1 smoke', () => {
  test('renders chapters and supports keyboard rail selection', async ({ page }) => {
    await page.goto('/worldtree');

    await expect(page.getByRole('heading', { name: /Overture/, level: 2 })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Depth unlock/, level: 2 })).toBeVisible();
    await expect(page.getByText('NOT WIRED').first()).toBeVisible();

    // Rail renders all seven chapter buttons.
    const railButtons = page.locator('.wt-rail-button');
    await expect(railButtons).toHaveCount(7);

    // Keyboard nav: ] moves chapter forward, [ moves back (G5).
    const current = page.locator('.wt-rail-button[aria-current]');
    await expect(current).toBeVisible();
    const before = (await current.textContent()) ?? '';

    await page.keyboard.press(']');
    await expect(current).not.toHaveText(before ?? '');
    const afterNext = (await current.textContent()) ?? '';

    await page.keyboard.press('[');
    await expect(current).toHaveText(before ?? '');
  });
});
