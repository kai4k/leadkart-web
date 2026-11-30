/**
 * The Home fixtures (shared by the unit tests and the e2e mock server) are answers Go could send: each Home parses
 * with the generated `HomeSummary`, and a widget Go does not build is not among them.
 */
import { describe, expect, it } from 'vitest';
import { caps, NO_PERMISSIONS, OFFICE_EXECUTIVE } from '../../../support/go-personas.ts';
import { P } from '#lib/features/auth/permissions.ts';
import {
	GO_ROW_CAPS,
	GO_TODAY_KINDS,
	GO_TODAY_ROWS,
	homeSummary,
	homeSummaryFor,
	PURCHASE_SUMMARY,
	REP_REMINDERS
} from '../../../support/home-fixtures.ts';
import { summarySchema } from '#lib/features/purchase/schemas.ts';
import { homeSummarySchema } from '#lib/features/home/schemas.ts';
import { listRemindersResponseSchema } from '#lib/features/leads/schemas.ts';

/** Today's cap is the kinds the Home has; every other list's is Go's `HomeListRows`. */
const capOf = (kind: keyof typeof GO_TODAY_ROWS, key: string, cap = 0) =>
	key === 'today' ? GO_TODAY_ROWS[kind] : cap;

const ABSENT_BY_GO = ['route', 'leads_nearby'];

describe.each(['owner', 'office', 'rep', 'accounts'] as const)('the %s Home fixture', (kind) => {
	it('parses with the generated Go contract', () => {
		const parsed = homeSummarySchema.safeParse(homeSummary(kind));
		expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true);
	});

	it('holds no list longer than Go sends it (HomeListRows, one row per Today kind the Home has)', () => {
		const widgets = homeSummary(kind).widgets as Record<string, { items?: unknown[] } | undefined>;
		for (const [key, cap] of Object.entries(GO_ROW_CAPS)) {
			const items = widgets[key]?.items;
			if (items) expect(items.length, `${kind}/${key}`).toBeLessThanOrEqual(capOf(kind, key, cap));
		}
	});

	it('lists only Today kinds Go sends this Home, in Go’s order (RR2-M6)', () => {
		const kinds = homeSummary(kind).widgets.today?.items.map((r) => r.kind) ?? [];
		const goOrder = GO_TODAY_KINDS[kind];
		expect(
			kinds.every((k) => goOrder.includes(k)),
			kinds.join()
		).toBe(true);
		expect(kinds).toEqual(goOrder.filter((k) => kinds.includes(k)));
		if (kind === 'owner') expect(kinds).toEqual(goOrder);
	});

	it('carries no widget Go leaves out by ruling', () => {
		const keys = Object.keys(homeSummary(kind).widgets);
		for (const absent of ABSENT_BY_GO) expect(keys).not.toContain(absent);
	});
});

describe('the Purchase summary fixture (Go: GET /v1/purchase/summary)', () => {
	it('parses with the generated Go contract', () => {
		const parsed = summarySchema.safeParse(PURCHASE_SUMMARY);
		expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true);
	});
});

describe('the rep’s reminders fixture (Go: GET /v1/crm/reminders?responsible=me)', () => {
	it('parses with the generated Go contract', () => {
		const parsed = listRemindersResponseSchema.safeParse(REP_REMINDERS);
		expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true);
	});
});

describe('what the e2e mock answers a caller (Go: GET /v1/home/summary)', () => {
	it('a member who holds none of the route permissions gets 200 with no widget, and it parses', () => {
		const empty = homeSummaryFor(NO_PERMISSIONS, 'office');
		expect(empty.widgets).toEqual({});
		expect(homeSummarySchema.safeParse(empty).success).toBe(true);
	});
	it('a member who holds one gets the Home of the kind', () => {
		expect(Object.keys(homeSummaryFor(caps([P.dispatchRead]), 'office').widgets)).toContain(
			'campus'
		);
		// the office executive's role holds tasks only: Go has no Home widget for it either
		expect(homeSummaryFor(OFFICE_EXECUTIVE, 'office').widgets).toEqual({});
	});
});
