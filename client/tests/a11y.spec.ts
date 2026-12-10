import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const baseURL = process.env.TEST_BASE_URL || 'http://localhost:8080';

test.describe('Accessibility & Keyboard Compliance Gate', () => {
  test('should have zero WCAG 2.1 AA violations on the main listing page', async ({ page }) => {
    await page.goto(baseURL);

    await expect(page.locator('article').first()).toBeVisible();
    await expect(page.locator('aside a')).toBeVisible();

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    expect(accessibilityScanResults.violations).toEqual([]);
  });

  test('should allow keyboard navigation across filters, sponsor banner, and property cards', async ({ page }) => {
    await page.goto(baseURL);

    await expect(page.locator('article').first()).toBeVisible();
    await expect(page.locator('aside a')).toBeVisible();

    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.locator('#min-price')).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.locator('#property-type')).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Search Properties' })).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Reset Filters' })).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.locator('aside a')).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.locator('article .favorite-button').first()).toBeFocused();
  });
});
