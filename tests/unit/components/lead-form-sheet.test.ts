/**
 * The lead form: says truly who holds a new lead (Go gives a manual lead to its creator, RW2-M1), builds its profile
 * options from the one label table the lead shows (RW2-M9), and when Go refuses the mobile as another lead's
 * (409 `duplicate_phone`) and names that lead, links to it (RW2-M2).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { ConflictError } from '#lib/api/api-errors.ts';

vi.mock('$app/paths', () => ({
	resolve: (route: string, p: { id?: string } = {}) => route.replace('[id=uuid]', p.id ?? '')
}));
const m = vi.hoisted(() => ({ error: null as unknown }));
vi.mock('#lib/features/leads/settings/queries.ts', () => ({
	leadSettingsQuery: () => ({ data: undefined })
}));
vi.mock('#lib/features/leads/queries.ts', () => ({
	duplicateCheckQuery: () => ({ data: undefined }),
	createLeadMutation: () => ({
		isPending: false,
		get error() {
			return m.error;
		},
		mutateAsync: () => Promise.resolve({ id: 'x' }),
		reset: () => {}
	}),
	updateLeadMutation: () => ({
		isPending: false,
		error: null,
		mutateAsync: () => Promise.resolve(null),
		reset: () => {}
	})
}));

import LeadFormSheet from '#lib/features/leads/components/LeadFormSheet.svelte';
import { BUSINESS_TYPE_LABEL, MEDICINE_SYSTEM_LABEL } from '#lib/features/leads/view-models.ts';

const LEAD = '0b2f6c1e-5d3a-4f7b-9c1d-2e8a7b6c5d4f';
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	m.error = null;
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

function render() {
	const target = document.body.appendChild(document.createElement('div'));
	component = mount(LeadFormSheet, { target, props: { open: true, onOpenChange: () => {} } });
	flushSync();
	return document.querySelector('[role="dialog"]')!;
}
const optionsOf = (sheet: Element, name: string) =>
	[...sheet.querySelectorAll<HTMLOptionElement>(`select[name="${name}"] option`)].map((o) => [
		o.value,
		o.textContent?.trim()
	]);

describe('adding a lead', () => {
	it('says the new lead is held by its creator', () => {
		expect(render().textContent).toContain('It starts in New, held by you.');
	});

	it('offers the profile choices the lead shows, from one label table', () => {
		const sheet = render();
		expect(optionsOf(sheet, 'business_type')).toEqual([
			['', 'Not given'],
			...Object.entries(BUSINESS_TYPE_LABEL)
		]);
		expect(optionsOf(sheet, 'medicine_system')).toEqual([
			['', 'Not given'],
			...Object.entries(MEDICINE_SYSTEM_LABEL)
		]);
	});

	it('links to the lead that already holds the mobile, when Go names it', () => {
		m.error = new ConflictError(
			'Another lead already has this mobile number.',
			undefined,
			undefined,
			undefined,
			LEAD
		);
		const link = render().querySelector<HTMLAnchorElement>('a[href*="/leads/"]');
		expect(link?.getAttribute('href')).toContain(LEAD);
	});

	it('names no lead when Go does not (the caller may not read it)', () => {
		m.error = new ConflictError('Another lead already has this mobile number.');
		expect(render().querySelector('a[href*="/leads/"]')).toBeNull();
	});
});
