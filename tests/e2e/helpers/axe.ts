import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { settleForScan } from './settle';

/**
 * The one axe scan of the browser suites: WCAG 2.2 AA plus best-practice, blocking from `moderate` up. No other file
 * builds an AxeBuilder (eslint), so no suite can scan against a weaker rule set.
 */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const BLOCKING_IMPACTS = new Set(['critical', 'serious', 'moderate']);

/** The annotation each scan leaves: the pathname it scanned (tests/a11y/route-coverage.ts). */
export const SCANNED = 'a11y-scanned';

type Violation = Awaited<ReturnType<AxeBuilder['analyze']>>['violations'][number];

/** The settled page (or the part of it in `scope`) holds nothing at a blocking impact. */
export async function expectAccessible(page: Page, scope?: string, label = ''): Promise<void> {
	await settleForScan(page);
	test.info().annotations.push({ type: SCANNED, description: new URL(page.url()).pathname });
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
