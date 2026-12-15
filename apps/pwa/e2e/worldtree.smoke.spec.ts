import { expect, test } from '@playwright/test';

test.describe('WorldTree R1 smoke', () => {
  test('renders chapters and supports keyboard rail selection', async ({ page }) => {
    await page.goto('/worldtree');

    await expect(page.getByRole('heading', { name: /Overture/, level: 2 })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Depth unlock/, level: 2 })).toBeVisible();
    await expect(page.getByText('NOT WIRED').first()).toBeVisible();

    // Rail renders all seven chapter buttons (G3/G5 structure).
    const railButtons = page.locator('.wt-rail-button');
    await expect(railButtons).toHaveCount(7);
    await expect(page.getByRole('navigation', { name: 'Chapters' })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Chapter rail' })).toBeVisible();
    await expect(page.locator('.wt-rail-button[aria-current="step"]')).toHaveCount(1);
    await expect(page.getByRole('complementary', { name: 'Inspector' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Approve \(NOT WIRED\)/ })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Capability matrix' })).toBeVisible();

    // Keyboard nav: ] moves chapter forward, [ moves back (G5).
    const current = page.locator('.wt-rail-button[aria-current="step"]');
    await expect(current).toBeVisible();
    const before = (await current.textContent()) ?? '';

    await page.keyboard.press(']');
    await expect(current).not.toHaveText(before ?? '');

    await page.keyboard.press('[');
    await expect(current).toHaveText(before ?? '');
  });
});
