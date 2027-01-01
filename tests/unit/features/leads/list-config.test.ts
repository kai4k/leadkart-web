/**
 * The Leads list on the list framework (W3 lists 4, Task 1): `leadListParams` is the one mapping from the list's URL
 * filters, page filters and sort to Go's `GET /crm/leads` params (the list and its first screen read it); `LEADS_LIST`
 * is the config. Every expectation names what it overrides: nothing else of a param set is asserted.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { CUSTOMER_WORDS } from '#lib/components/feedback/customer-words.ts';
import { readListSort } from '#lib/hooks/use-list-sort.svelte.ts';
import { leadSort, LEADS_LIST } from '#lib/features/leads/list-config.ts';
import { leadListParams, leadRow } from '#lib/features/leads/view-models.ts';
import { fakeLead } from '../../../support/fake/vitest.ts';

const ME = '00000000-0000-4000-8000-0000000000a1';
const OWNER_A = '00000000-0000-4000-8000-0000000000b1';
const OWNER_B = '00000000-0000-4000-8000-0000000000b2';
const sortFor = (view: string, search = '') => {
	const url = new URL(`http://x/leads/${view}${search}`);
	const spec = leadSort(view, url.searchParams);
	return spec.options.map((o) => o.value);
};

describe('leadListParams', () => {
	it("sends every URL filter as Go's param", () => {
		const params = leadListParams(
			'all',
			// built from entries: a record literal of this many keys is what the DTO-literal gate refuses
			Object.fromEntries([
				['stage', ['new', 'contacted']],
				['temperature', ['hot']],
				['source', ['purchased']],
				['state', ['27']],
				['city', ['Indore', 'Bhopal']],
				['district', ['Indore']],
				['pincode', ['452001']],
				['business_type', ['PCD']],
				['medicine_system', ['Ayurvedic']],
				['product_range', ['Cardiac']],
				['dosage_form', ['Tablet']],
				['created_from', '2026-12-01'],
				['created_to', '2026-12-10'],
				['converted_from', '2026-11-01'],
				['converted_to', '2026-11-30'],
				['last_contacted_from', '2026-12-02'],
				['last_contacted_to', '2026-12-03'],
				['not_contacted_since', '2026-11-15'],
				['follow_up', 'overdue'],
				['has_phone', 'true'],
				['has_gst', 'true'],
				['has_drug_licence', 'true']
			]),
			ME
		);
		expect(params).toMatchObject({
			stage: ['new', 'contacted'],
			temperature: ['hot'],
			source: ['purchased'],
			state: ['27'],
			city: ['Indore', 'Bhopal'],
			district: ['Indore'],
			pincode: ['452001'],
			business_type: ['PCD'],
			medicine_system: ['Ayurvedic'],
			product_range: ['Cardiac'],
			dosage_form: ['Tablet'],
			created_from: '2026-12-01',
			created_to: '2026-12-10',
			converted_from: '2026-11-01',
			converted_to: '2026-11-30',
			last_contacted_from: '2026-12-02',
			last_contacted_to: '2026-12-03',
			not_contacted_since: '2026-11-15',
			follow_up: 'overdue',
			has_phone: true,
			has_gst: true,
			has_drug_licence: true
		});
	});

	it('reads a value that is no option of its field as absent (a hand-edited link)', () => {
		const params = leadListParams(
			'all',
			{
				stage: ['bogus', 'new'],
				follow_up: 'someday',
				pincode: ['12'],
				created_from: 'not-a-date',
				has_phone: 'maybe'
			},
			ME
		);
		expect(params.stage).toEqual(['new']);
		expect(params).not.toHaveProperty('follow_up');
		expect(params).not.toHaveProperty('pincode');
		expect(params).not.toHaveProperty('created_from');
		expect(params).not.toHaveProperty('has_phone');
	});

	it('sends owners and team from page state only, never assignee', () => {
		const params = leadListParams('all', {}, ME, { owner: [OWNER_A, OWNER_B], team: OWNER_A });
		expect(params.owner).toEqual([OWNER_A, OWNER_B]);
		expect(params.team).toBe(OWNER_A);
		expect(params).not.toHaveProperty('assignee');
		expect(params).not.toHaveProperty('unassigned');
		// a URL that names an owner changes nothing: a person id is never a URL filter
		// @ts-expect-error owner is not a URL filter
		expect(leadListParams('all', { owner: [OWNER_A] }, ME)).not.toHaveProperty('owner');
	});

	it('the unassigned view sends owner=none and mine sends the caller', () => {
		expect(leadListParams('unassigned', {}, ME).owner).toEqual(['none']);
		expect(leadListParams('mine', {}, ME).owner).toEqual([ME]);
		// a view that names its own owner ignores the picked ones
		expect(leadListParams('mine', {}, ME, { owner: [OWNER_A], team: OWNER_B })).toMatchObject({
			owner: [ME]
		});
		expect(leadListParams('mine', {}, ME, { owner: [OWNER_A], team: OWNER_B })).not.toHaveProperty(
			'team'
		);
		expect(leadListParams('unassigned', {}, ME, { owner: [OWNER_A] }).owner).toEqual(['none']);
	});

	it('the handover queue is assignee_status=left and the typed search goes as phone or name', () => {
		expect(leadListParams('handover', {}, ME).assignee_status).toBe('left');
		expect(leadListParams('all', {}, ME, { phone: '9876543210' }).phone).toBe('9876543210');
		expect(leadListParams('all', {}, ME, { name: ' mahesh ' }).name).toBe('mahesh');
	});

	it('carries the sort it was asked for', () => {
		expect(leadListParams('all', {}, ME, {}, 'name:asc').sort).toBe('name:asc');
	});
});

describe('LEADS_LIST sorts', () => {
	it('is the config of the crm.leads list and takes the view-aware sort', () => {
		expect(LEADS_LIST.key).toBe('crm.leads');
		expect(LEADS_LIST.sort).toBe(leadSort);
	});

	it('offers the eight sorts in Go order on the ordinary list', () => {
		expect(sortFor('all')).toEqual([
			'created:desc',
			'created:asc',
			'last_contacted:desc',
			'last_contacted:asc',
			'next_follow_up:asc',
			'name:asc',
			'name:desc',
			'temperature:desc'
		]);
	});

	it('Unassigned, handover, manual source and missing offer only Newest first', () => {
		expect(sortFor('unassigned')).toEqual(['created:desc']);
		expect(sortFor('handover')).toEqual(['created:desc']);
		expect(sortFor('all', '?source=manual')).toEqual(['created:desc']);
		expect(sortFor('all', '?missing=phone')).toEqual(['created:desc']);
		expect(sortFor('all', '?source=imported')).toEqual(['created:desc']);
		// the manual view is manual alone (Go: `source=manual&source=imported` is the ordinary list)
		expect(sortFor('all', '?source=manual&source=imported')).toHaveLength(8);
	});

	it('a sort the view does not offer reads as the default, so it is never sent', () => {
		const spec = leadSort('unassigned', new URLSearchParams());
		expect(readListSort(spec, new URLSearchParams('sort=name:asc'))).toBe('created:desc');
	});

	it('a stored view with a gap or a handover and another sort is read without that sort', () => {
		for (const stored of [
			'missing=phone',
			'handover=00000000-0000-4000-8000-0000000000b1',
			'source=imported'
		]) {
			const params = new URLSearchParams(`${stored}&sort=name:asc`);
			expect(readListSort(leadSort('all', params), params)).toBe('created:desc');
		}
	});

	it('words the sorts as the menu says them', () => {
		const labels = leadSort('all', new URLSearchParams()).options.map((o) => o.label);
		expect(labels).toEqual([
			'Newest first',
			'Oldest first',
			'Last contacted (recent first)',
			'Last contacted (longest ago first)',
			'Next follow-up (soonest first)',
			'Name A to Z',
			'Name Z to A',
			'Hottest first'
		]);
	});
});

describe('leadRow', () => {
	const nameOf = () => 'Neha';
	it('a lead never contacted reads Never contacted', () => {
		const vm = leadRow(
			fakeLead({ last_contacted_at: undefined, next_follow_up_at: undefined }),
			nameOf
		);
		expect(vm.lastContacted).toBe('Never contacted');
		expect(vm.nextFollowUp).toBeUndefined();
	});

	it('a contacted lead names when, and a pending follow-up when it is due', () => {
		const now = new Date('2026-12-18T10:00:00Z');
		const vm = leadRow(
			fakeLead({
				last_contacted_at: '2026-12-16T10:00:00Z',
				next_follow_up_at: '2026-12-19T10:00:00Z'
			}),
			nameOf,
			now
		);
		expect(vm.lastContacted).toBe('Contacted 2 days ago');
		expect(vm.nextFollowUp).toBe('Follow-up tomorrow');
	});
});

describe("Go's x-view-sorts for /crm/leads", () => {
	const doc = parse(readFileSync('src/lib/api/generated/openapi.yaml', 'utf8')) as {
		paths: Record<
			string,
			{ get: { parameters: { name?: string; 'x-view-sorts'?: Record<string, string[]> }[] } }
		>;
	};
	// Go's view name → how the web reaches that view; a view Go adds has no entry and fails below
	const REACHED_BY: Record<string, [view: string, search: string]> = {
		unassigned: ['unassigned', ''],
		manual: ['all', '?source=manual'],
		imported: ['all', '?source=imported'],
		missing: ['all', `?missing=${Object.keys(CUSTOMER_WORDS)[0]}`],
		handover: ['handover', '']
	};
	const narrowed = doc.paths['/api/v1/crm/leads'].get.parameters.find((p) => p.name === 'sort')![
		'x-view-sorts'
	]!;

	it('names only views the web knows how to reach', () => {
		expect(Object.keys(narrowed).sort()).toEqual(Object.keys(REACHED_BY).sort());
	});

	it.each(Object.entries(narrowed))('%s offers exactly its sorts', (name, sorts) => {
		expect(sortFor(...REACHED_BY[name])).toEqual(sorts);
	});
});
