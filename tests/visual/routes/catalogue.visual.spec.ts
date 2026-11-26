import { expect, test } from '@playwright/test';
import { SNAPSHOT_OPTIONS, setPreferencesCookie, stabilise } from '../fixtures/stability';
import { PREFERENCE_VALUES } from '../../../src/lib/features/preferences/schema';

/**
 * Visual regression: the design-system catalogue (`/styleguide`, plan Task 12).
 *
 * One shot per catalogue section in the default palette (Iris), light and dark; then one shot per other palette
 * (the patterns and components sections, light) so a palette that breaks a primitive shows up. The sections are the
 * `<section aria-labelledby="<name>-heading">` blocks of Components, Fields, Overlays, Patterns and Foundations.
 * Desktop only (1280x800): the catalogue is a review page, the viewport axis is covered by the route specs.
 */

const SECTIONS = [
	'buttons',
	'icon',
	'cards',
	'alerts',
	'badges',
	'progress',
	'navigation',
	'controls',
	'fields',
	'overlays',
	'patterns',
	'foundations'
] as const;

/** the sections that carry the most colour: one shot of each per non-default palette */
const PALETTE_SECTIONS = ['buttons', 'badges', 'patterns'] as const;

const section = (name: string) => `section[aria-labelledby="${name}-heading"]`;

test.describe('@visual catalogue', () => {
	test.use({ viewport: { width: 1280, height: 800 } });

	for (const mode of ['light', 'dark'] as const) {
		for (const name of SECTIONS) {
			test(`${name} (iris, ${mode})`, async ({ page }) => {
				await setPreferencesCookie(page, { palette: 'iris', mode });
				await page.goto('/styleguide');
				await page.waitForLoadState('networkidle');
				await stabilise(page);
				await expect(page.locator(section(name))).toHaveScreenshot(`${name}-iris-${mode}.png`, {
					...SNAPSHOT_OPTIONS
				});
			});
		}
	}

	for (const palette of PREFERENCE_VALUES.palette.filter((p) => p !== 'iris')) {
		for (const name of PALETTE_SECTIONS) {
			test(`${name} (${palette}, light)`, async ({ page }) => {
				await setPreferencesCookie(page, { palette, mode: 'light' });
				await page.goto('/styleguide');
				await page.waitForLoadState('networkidle');
				await stabilise(page);
				await expect(page.locator(section(name))).toHaveScreenshot(`${name}-${palette}-light.png`, {
					...SNAPSHOT_OPTIONS
				});
			});
		}
	}
});
