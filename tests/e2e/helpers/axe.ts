import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { settleForScan } from './page-settled-waits';

/**
 * The one axe scan of the browser suites: WCAG 2.2 AA plus best-practice, blocking from `moderate` up. No other file
 * imports axe (scripts/arch/check-banned-packages.mjs), so no suite can scan against a weaker rule set.
 */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const BLOCKING_IMPACTS = new Set(['critical', 'serious', 'moderate']);

/** The annotation a page scan leaves: the id of the route whose page was on screen (tests/a11y/route-coverage.ts). */
export const SCANNED = 'a11y-scanned';

/** The scopes that are a route's page: a scan of a fragment (a dialog, the dock) says nothing about the rest of it. */
const PAGE_SCOPES = new Set([undefined, 'main', '[data-shell="screen"]']);

type Violation = Awaited<ReturnType<AxeBuilder['analyze']>>['violations'][number];

/** The settled page (or the part of it in `scope`) holds nothing at a blocking impact. */
export async function expectAccessible(page: Page, scope?: string, label = ''): Promise<void> {
	await settleForScan(page);
	const route = await page.locator('html').getAttribute('data-route');
	if (route && PAGE_SCOPES.has(scope))
		test.info().annotations.push({ type: SCANNED, description: route });
	let builder = new AxeBuilder({ page }).withTags(TAGS);
	if (scope) builder = builder.include(scope);
	const { violations } = await builder.analyze();
	const blocking = violations.filter((v) => v.impact && BLOCKING_IMPACTS.has(v.impact));
	const where = blocking.length > 0 ? await sectionsOf(page, blocking) : [];
	expect(
		blocking,
		`${label} ${scope ?? 'page'} ${where.join(', ')}\n${JSON.stringify(blocking, null, 2)}`
	).toEqual([]);
}

/**
 * The landmark each violating node sits in (the closest `section[aria-labelledby]`: on `/styleguide` that is the
 * catalogue section, so the one whole-page scan names the section a finding is in).
 */
async function sectionsOf(page: Page, violations: Violation[]): Promise<string[]> {
	const targets = violations.flatMap((v) => v.nodes.map((n) => n.target.join(' ')));
	return page.evaluate(
		(selectors) =>
			selectors.map(
				(s) =>
					document
						.querySelector(s)
						?.closest('section[aria-labelledby]')
						?.getAttribute('aria-labelledby') ?? '(no section)'
			),
		targets
	);
}
