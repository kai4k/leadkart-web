import { describe, expect, it } from 'vitest';
import {
	defaultView,
	isBareListUrl,
	savedViewGroups,
	savedViewSearch,
	toSavedPayload
} from '#lib/features/saved-views/view-models.ts';
import { savedViewSchema, type SavedViewDto } from '#lib/features/saved-views/schemas.ts';
import { fake } from '../../../support/fake/vitest.ts';

const ME = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const ASHA = '33333333-3333-4333-8333-333333333333';
const VIEW_A = '55555555-5555-4555-8555-555555555551';
const VIEW_B = '55555555-5555-4555-8555-555555555552';

// the view as Go answers it, from the saved-views schema; a test sets only what it reads
const view = (over: Partial<SavedViewDto>): SavedViewDto =>
	fake(savedViewSchema, {
		membership_id: ME,
		is_default: false,
		visibility: 'private',
		...over
	});

describe('saved views view-models', () => {
	it('save view stores url, member page filters, sort and layout', () => {
		const payload = toSavedPayload(
			{
				url: { stage: ['new', 'contacted'], city: 'Indore', empty: '', none: [] },
				page: { owner: ASHA },
				sort: 'name:asc',
				defaultSort: 'created:desc',
				layout: 'register',
				columns: ['name', 'outstanding']
			},
			['owner', 'team']
		);
		expect(payload).toEqual({
			v: 1,
			url: { stage: ['new', 'contacted'], city: 'Indore' },
			page: { owner: ASHA },
			sort: 'name:asc',
			layout: 'register',
			columns: ['name', 'outstanding']
		});
	});

	it('the default sort is not stored', () => {
		const payload = toSavedPayload(
			{ url: {}, page: {}, sort: 'created:desc', defaultSort: 'created:desc' },
			[]
		);
		expect(payload).toEqual({ v: 1, url: {}, page: {} });
	});

	it('save view never stores a typed phone or name', () => {
		const payload = toSavedPayload(
			{
				url: {},
				page: { owner: ASHA, phone: '9876543210', name: 'Mahesh', requester: OTHER },
				sort: 'created:desc',
				defaultSort: 'created:desc'
			},
			// the list declares owner only: requester is not kept either
			['owner']
		);
		expect(payload.page).toEqual({ owner: ASHA });
		expect(JSON.stringify(payload)).not.toMatch(/9876543210|Mahesh/);
	});

	it('a team view is read-only to a reader who is not its creator', () => {
		const groups = savedViewGroups(
			[
				view({ id: VIEW_A, name: 'Mine' }),
				view({ id: VIEW_B, name: 'Theirs', visibility: 'team', membership_id: OTHER })
			],
			ME
		);
		expect(groups.mine.map((v) => [v.name, v.editable])).toEqual([['Mine', true]]);
		expect(groups.team.map((v) => [v.name, v.editable])).toEqual([['Theirs', false]]);
	});

	it('the default view is the one Go marks', () => {
		expect(defaultView([view({ id: VIEW_A }), view({ id: VIEW_B, is_default: true })])?.id).toBe(
			VIEW_B
		);
		expect(defaultView([view({})])).toBeUndefined();
	});

	it('a bare list URL has no filter key and no sort', () => {
		const keys = ['stage', 'city'];
		expect(isBareListUrl(new URLSearchParams(''), keys)).toBe(true);
		expect(isBareListUrl(new URLSearchParams('view=x'), keys)).toBe(true);
		expect(isBareListUrl(new URLSearchParams('stage=new'), keys)).toBe(false);
		expect(isBareListUrl(new URLSearchParams('sort=name:asc'), keys)).toBe(false);
	});
});

describe('savedViewSearch', () => {
	it('replaces the list filters and sort, keeps any other param', () => {
		const search = savedViewSearch(
			new URLSearchParams('stage=won&sort=name:asc&new=1'),
			['stage', 'city'],
			{ v: 1, url: { stage: ['new', 'contacted'], stray: 'x' }, page: {}, sort: 'created:asc' }
		);
		expect(search).toBe('?new=1&stage=new&stage=contacted&sort=created%3Aasc');
	});

	it('a view without a sort opens the default order', () => {
		expect(
			savedViewSearch(new URLSearchParams('sort=name:asc'), ['stage'], { v: 1, url: {}, page: {} })
		).toBe('');
	});
});
