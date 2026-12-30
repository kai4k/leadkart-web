/** Home's period, the member's own layout and the drill behind a number. */
import { describe, it, expect, vi } from 'vitest';
import { drillLink } from '#lib/features/home/home-drill-links.ts';
import { arrangement, visibleBoard, MAX_LANES } from '#lib/features/home/home-layout.ts';
import { addCard, moveCard, moveToLane, setHidden } from '#lib/features/home/layout-edit.ts';
import { meterWidgetOf } from '#lib/features/home/meter-widgets.ts';
import { periodHref, readHomePeriod } from '#lib/features/home/home-date-period.ts';
import { rowWidgetOf } from '#lib/features/home/row-widgets.ts';
import type { HomeLayoutDto } from '#lib/features/home/schemas.ts';
import { caps } from '../../../support/go-personas.ts';
import { homeSummary } from '../../../support/home-fixtures';

vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

const layout = (over: Partial<HomeLayoutDto> = {}): HomeLayoutDto => ({
	kind: 'owner',
	lanes: [['approvals', 'today', 'someone_elses_card']],
	hidden: ['workday'],
	reset: false,
	version: 1,
	...over
});

describe('home period', () => {
	it('reads the address, this month being the address without it', () => {
		const url = new URL('http://x/home?period=this_fy');
		expect(readHomePeriod(url)).toBe('this_fy');
		expect(readHomePeriod(new URL('http://x/home?period=today'))).toBe('this_month');
		expect(periodHref(url, 'this_month')).toBe('/home');
		expect(periodHref(url, 'last_month')).toBe('/home?period=last_month');
	});
});

describe('home layout', () => {
	it('keeps the saved order, unknown keys and places the cards saved before the board had them', () => {
		const a = arrangement('owner', layout());
		expect(a.lanes).toHaveLength(MAX_LANES);
		expect(a.lanes[0].slice(0, 3)).toEqual(['approvals', 'today', 'someone_elses_card']);
		const all = a.lanes.flat();
		expect(all).toContain('workday');
		expect(all).toContain('payments_age');
		expect(new Set(all).size).toBe(all.length);
	});

	it('is the board when reset, and draws the saved order without hidden cards', () => {
		expect(arrangement('owner', layout({ reset: true }))).toEqual(arrangement('owner'));
		const widgets = homeSummary('owner').widgets;
		const keys = visibleBoard('owner', widgets, true, new Set(), layout()).lanes[0].map(
			(s) => s.key
		);
		expect(keys.slice(0, 2)).toEqual(['approvals', 'today']);
		expect(keys).not.toContain('workday');
	});

	it('moves, hides and adds', () => {
		const a = { lanes: [['a', 'x', 'b'], [], [], []], hidden: [] as string[] };
		expect(moveCard(a, 'b', -1, (k) => k !== 'x').lanes[0]).toEqual(['b', 'x', 'a']);
		expect(moveCard(a, 'a', -1, () => true).lanes[0]).toEqual(['a', 'x', 'b']);
		expect(moveToLane(a, 'a', 1).lanes.slice(0, 2)).toEqual([['x', 'b'], ['a']]);
		expect(setHidden(a, 'a', true).hidden).toEqual(['a']);
		expect(addCard({ ...a, hidden: ['n'] }, 'n')).toEqual({
			lanes: [['a', 'x', 'b'], ['n'], [], []],
			hidden: []
		});
	});
});

describe('drill', () => {
	const calls = {
		app: 'calls',
		filters: { from: ['2026-11-01'] },
		page_state: { members: ['m-1'] }
	};

	it('keeps member ids out of the address, and links only what the caller may open', () => {
		const link = drillLink(calls, caps(['crm.leads.read']), false);
		expect(link?.href).toBe('/leads/calls?from=2026-11-01');
		expect(link?.state).toEqual({ homeMembers: ['m-1'] });
		expect(drillLink(calls, caps([]), false)).toBeUndefined();
		expect(drillLink({ app: 'nowhere', filters: {} }, caps([]), false)).toBeUndefined();
	});
});

describe('opt-in cards', () => {
	const t = (key: string) => key;

	it('shows the pool as empty when nothing is unassigned', () => {
		expect(meterWidgetOf('lead_pool', { count: 0 }, t)?.isEmpty).toBe(true);
		expect(meterWidgetOf('lead_pool', { count: 3 }, t)?.isEmpty).toBe(false);
	});

	it('lists each member with their figure', () => {
		const card = rowWidgetOf(
			'team_follow_ups',
			{ total: 4, members: [{ person_id: 'p', name: 'Asha', count: 4 }] },
			t
		);
		expect(card?.rows[0]).toMatchObject({ title: 'Asha', amount: '4' });
	});
});
