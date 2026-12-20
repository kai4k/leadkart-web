import { describe, expect, it } from 'vitest';
import {
	applyPlan,
	keptText,
	buildPayload,
	groupViews,
	isBareUrl
} from '../../../../src/lib/features/saved-views/view-models.ts';
import { SavedViewDto } from '#lib/api/generated/contract/saved-views.ts';
import { fake } from '../../../support/fake/vitest.ts';
import type { SavedView, ViewTarget } from '../../../../src/lib/features/saved-views/schemas.ts';
import { FOLLOW_UPS_LIST } from '#lib/features/leads/followups/list-config.ts';

const ID = '0190b3f4-1111-7222-8333-944455556666';

function target(over: Partial<ViewTarget> = {}): ViewTarget {
	return {
		saved: { url: ['status', 'placed_from', 'number'], page: ['owner', 'team'] },
		url: { status: ['confirmed'], placed_from: undefined, number: '', secret: 'typed' },
		urlSchema: {
			status: { type: 'string[]' },
			placed_from: { type: 'string' },
			number: { type: 'string' },
			secret: { type: 'string' }
		},
		page: { owner: [ID], team: ID, customer: 'Asha' },
		pageSchema: { owner: { type: 'string[]' }, team: { type: 'string' } },
		sort: 'amount:desc',
		defaultSort: 'placed:desc',
		layout: 'list',
		columns: [],
		...over
	};
}

describe('saved view payload', () => {
	it('save view stores url, member page filters, sort and layout', () => {
		expect(buildPayload(target())).toEqual({
			v: 1,
			layout: 'list',
			sort: 'amount:desc',
			url: { status: ['confirmed'] },
			page: { owner: [ID], team: [ID] }
		});
	});

	it('save view never stores a typed phone or name', () => {
		const json = JSON.stringify(buildPayload(target()));
		expect(json).not.toContain('typed');
		expect(json).not.toContain('Asha');
	});

	it('leaves the default sort and a refused sort out, and keeps columns in the register only', () => {
		expect(buildPayload(target({ sort: 'placed:desc' }))).not.toHaveProperty('sort');
		expect(buildPayload(target({ saved: { sort: false } }))).not.toHaveProperty('sort');
		expect(buildPayload(target({ columns: ['a'] }))).not.toHaveProperty('columns');
		expect(buildPayload(target({ layout: 'register', columns: ['a'] })).columns).toEqual(['a']);
	});

	it('applying clears the list filters Go cannot store, and keeps what is no filter', () => {
		const plan = applyPlan(
			{ v: 1, layout: 'list' },
			target({ saved: { page: ['owner'] } }),
			new URLSearchParams('status=x&placed_from=2026-01-01&customer_lead_id=1')
		);
		expect(plan.search.toString()).toBe('customer_lead_id=1');
	});

	it('applies a view as the whole state: every other stored filter is cleared', () => {
		const plan = applyPlan(
			{ v: 1, layout: 'register', url: { status: ['draft'] }, page: { team: [ID] } },
			target(),
			new URLSearchParams('status=x&sort=amount:desc&number=5&customer_lead_id=1')
		);
		expect(plan.search.toString()).toBe('customer_lead_id=1&status=draft');
		expect(plan.page).toEqual({ team: ID });
		expect(plan.layout).toBe('register');
	});

	it('default view applies only to a bare list URL', () => {
		expect(isBareUrl(new URLSearchParams(''))).toBe(true);
		expect(isBareUrl(new URLSearchParams('status=draft'))).toBe(false);
	});

	it('lists mine first, then the team, and only the creator may change one', () => {
		const view = (name: string, mine: boolean): SavedView => ({
			...fake(SavedViewDto, {
				id: mine ? ID : ID.replace(/6$/, '7'),
				name,
				visibility: mine ? 'private' : 'team',
				mine,
				is_default: false
			}),
			payload: { v: 1, layout: 'list' }
		});
		const [own, shared] = [view('a', true), view('b', false)];
		expect(groupViews([shared, own])).toEqual([
			{ label: 'My views', views: [own] },
			{ label: 'Team views', views: [shared] }
		]);
	});
});

describe('the follow-ups due range', () => {
	const saved = FOLLOW_UPS_LIST.saved ?? {};
	const followUps = (url: ViewTarget['url']) => target({ saved, url, page: {} });

	it('is stored under the names Go takes', () => {
		const payload = buildPayload(
			followUps({ due_range_from: '2026-12-01', due_range_to: '2026-12-31' })
		);
		expect(payload.url).toEqual({ due_from: ['2026-12-01'], due_to: ['2026-12-31'] });
	});

	it('comes back under the names the list uses, replacing the range in the address', () => {
		const plan = applyPlan(
			{ v: 1, layout: 'list', url: { due_from: ['2026-12-01'] } },
			followUps({}),
			new URLSearchParams('due_range_from=2026-01-01&due_range_to=2026-01-31')
		);
		expect(plan.search.toString()).toBe('due_range_from=2026-12-01');
	});
});

describe('what the save dialog says is kept', () => {
	const fields = [
		{ key: 'status', label: 'Status', type: 'select' as const },
		{ key: 'created', label: 'Asked', type: 'date-range' as const },
		{ key: 'owner', label: 'Owner', type: 'member' as const }
	];
	const cleared =
		' Other filters and search text are not saved, and applying the view clears them.';

	it('names only the stored filters when some are left out', () => {
		expect(keptText({ fields, saved: { page: ['owner'] } }, 3, false)).toBe(
			`Keeps the sort and these filters: Owner.${cleared}`
		);
		expect(keptText({ fields, saved: { url: ['created_from', 'created_to'] } }, 1, true)).toBe(
			`Keeps the layout and these filters: Asked.${cleared}`
		);
	});

	it('says only the name is kept when nothing is stored', () => {
		expect(keptText({ fields, saved: {} }, 1, false)).toBe(`Keeps only the name.${cleared}`);
		expect(keptText({ fields }, 3, false)).toBe(`Keeps the sort.${cleared}`);
	});

	it('names a stored page filter the bar config does not list (targets: the team)', () => {
		const config = {
			fields: [fields[0]!],
			page: { team: { label: 'Team' } },
			saved: { page: ['team'], sort: false as const }
		};
		expect(keptText(config, 3, false)).toBe(`Keeps these filters: Team.${cleared}`);
	});

	it('says all the filters when every one is stored', () => {
		const saved = { url: ['status', 'created_from', 'created_to'], page: ['owner'] };
		expect(keptText({ fields, saved }, 3, true)).toBe(
			'Keeps the filters, sort and layout. Search text is never saved.'
		);
		expect(keptText({ fields, saved: { ...saved, sort: false } }, 3, false)).toBe(
			'Keeps the filters. Search text is never saved.'
		);
	});
});

describe('an amount larger than Go stores', () => {
	const saved = {
		url: ['status', 'amount_min', 'amount_max'],
		max: { amount_min: 5_999_999_999, amount_max: 5_999_999_999 }
	};
	const amounts = (min: string, max: string) =>
		target({ saved, url: { status: ['draft'], amount_min: min, amount_max: max } });

	it('is left out, so the rest of the view still saves', () => {
		expect(buildPayload(amounts('5999999999', '6000000000')).url).toEqual({
			status: ['draft'],
			amount_min: ['5999999999']
		});
		expect(buildPayload(amounts('007', '0')).url).toEqual({
			status: ['draft'],
			amount_max: ['0']
		});
	});

	it('is named in the save dialog', () => {
		const list = {
			fields: [
				{ key: 'status', label: 'Status' },
				{ key: 'amount', label: 'Amount' }
			],
			url: { amount_min: { label: 'Amount from' }, amount_max: { label: 'Amount to' } },
			saved
		};
		expect(keptText(list, 1, false, amounts('100', '6000000000').url)).toBe(
			'Keeps the filters. Search text is never saved. Amount to is too large to save, so applying the view clears it.'
		);
		expect(keptText(list, 1, false, amounts('6000000000', '6000000000').url)).toBe(
			'Keeps the filters. Search text is never saved. Amount from and Amount to are too large to save, so applying the view clears them.'
		);
		expect(keptText(list, 1, false, amounts('100', '200').url)).toBe(
			'Keeps the filters. Search text is never saved.'
		);
	});
});
