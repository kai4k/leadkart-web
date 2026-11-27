/**
 * The Home fixtures (shared by the unit tests and the e2e mock server) are answers Go could send: each Home parses
 * with the generated `HomeSummary`, and a widget Go does not build is not among them.
 */
import { describe, expect, it } from 'vitest';
import { homeSummary } from '../../../support/home-fixtures.ts';
import { homeSummarySchema } from '#lib/features/home/schemas.ts';

const ABSENT_BY_GO = ['sales_target', 'target', 'route', 'cheques_to_deposit', 'leads_nearby'];

describe.each(['owner', 'office', 'rep', 'accounts'] as const)('the %s Home fixture', (kind) => {
	it('parses with the generated Go contract', () => {
		const parsed = homeSummarySchema.safeParse(homeSummary(kind));
		expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true);
	});

	it('carries no widget Go leaves out by ruling', () => {
		const keys = Object.keys(homeSummary(kind).widgets);
		for (const absent of ABSENT_BY_GO) expect(keys).not.toContain(absent);
	});
});
