import type { Page } from '@playwright/test';
import { expect, test } from '../../e2e/helpers/servers';
import { SNAPSHOT_OPTIONS, setPreferencesCookie, stabilise } from '../fixtures/stability';
import { PREFERENCE_VALUES } from '../../../src/lib/features/preferences/schema';
import { CATALOGUE_SECTIONS, catalogueSection } from '../../e2e/helpers/styleguide-sections';
import { pageSettled } from '../../e2e/helpers/page-settled-waits';

/**
 * Visual regression: the design-system catalogue (`/styleguide`, plan Task 12).
 *
 * One shot per catalogue section in the default palette (Iris), light and dark; then one shot per other palette
 * (the patterns and components sections, light) so a palette that breaks a primitive shows up. The sections are the
 * `<section aria-labelledby="<name>-heading">` blocks of Components, Fields, Overlays, Patterns and Foundations
 * (the list is `tests/e2e/helpers/styleguide-sections.ts`). Desktop only (1280x800): the catalogue is a review page, the
 * viewport axis is covered by the route specs.
 *
 * The page is the heaviest the app has, so it loads ONCE per palette and mode and every section is a step of that
 * test: `expect.soft` keeps going after a mismatch, so every section still reports its own diff.
 */

/** the sections that carry the most colour: one shot of each per non-default palette */
const PALETTE_SECTIONS = ['buttons', 'badges', 'patterns'] as const;

async function shootSections(
	page: Page,
	sections: readonly string[],
	file: (name: string) => string
): Promise<void> {
	// a dozen shots of the heaviest page in one test: three times the default budget
	test.slow();
	await page.goto('/styleguide');
	await pageSettled(page);
	await stabilise(page);
	for (const name of sections) {
		await test.step(name, async () => {
			await expect
				.soft(page.locator(catalogueSection(name)))
				.toHaveScreenshot(file(name), { ...SNAPSHOT_OPTIONS });
		});
	}
}

test.describe('@visual catalogue', () => {
	test.use({ viewport: { width: 1280, height: 800 } });

	for (const mode of ['light', 'dark'] as const) {
		test(`every section (iris, ${mode})`, async ({ page }) => {
			await setPreferencesCookie(page, { palette: 'iris', mode });
			await shootSections(page, CATALOGUE_SECTIONS, (name) => `${name}-iris-${mode}.png`);
		});
	}

	for (const palette of PREFERENCE_VALUES.palette.filter((p) => p !== 'iris')) {
		test(`the colour sections (${palette}, light)`, async ({ page }) => {
			await setPreferencesCookie(page, { palette, mode: 'light' });
			await shootSections(page, PALETTE_SECTIONS, (name) => `${name}-${palette}-light.png`);
		});
	}
});
