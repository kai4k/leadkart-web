import { fakeUrlFilters } from '../../support/url-filters-fake.ts';
import { type Component, flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

const pageState = vi.hoisted(() => ({
	page: {
		url: new URL('http://localhost/leads/all'),
		route: { id: '/leads' },
		data: { capabilities: { person_id: 'p1' } } as Record<string, unknown>
	}
}));
vi.mock('$app/state', () => pageState);

import FilterBar, {
	filterAccept,
	type FilterBarField
} from '#lib/components/data/FilterBar.svelte';
import ListToolbar from '#lib/components/data/ListToolbar.svelte';
import { createPageFilters } from '#lib/hooks/use-page-filters.svelte.ts';
import MemberFieldStub from '../stubs/MemberFieldStub.svelte';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';

type Filters = Record<string, string | string[] | undefined>;

function fakeFilters(initial: Filters = {}) {
	const state = reactiveProps<{ filters: Filters }>({ filters: initial });
	const calls = {
		setFilter: vi.fn((key: string, value: string | string[] | undefined) => {
			state.filters = { ...state.filters, [key]: value };
		}),
		setMany: vi.fn((patch: Filters) => {
			state.filters = { ...state.filters, ...patch };
		}),
		clearAll: vi.fn(),
		clearValue: vi.fn()
	};
	return {
		urlFilters: fakeUrlFilters({
			get filters() {
				return state.filters;
			},
			schema: Object.fromEntries(
				['amount_min', 'amount_max', 'days', 'since', 'city'].map((k) => [k, { label: k }])
			),
			get activeChips() {
				return Object.entries(state.filters).flatMap(([key, v]) =>
					(Array.isArray(v) ? v : v ? [v] : []).map((value) => ({ key, label: key, value }))
				);
			},
			hasActive: false,
			clearFilter: vi.fn(),
			...calls
		}),
		calls
	};
}

const FIELDS: FilterBarField[] = [
	{ key: 'amount', label: 'Amount', type: 'amount-range' },
	{ key: 'days', label: 'Expiring within (days)', type: 'number', min: 1, max: 365 },
	{ key: 'since', label: 'Not contacted since', type: 'date' },
	{ key: 'city', label: 'City', type: 'multi-select', freeEntry: true },
	{
		key: 'owner',
		label: 'Owner',
		type: 'member',
		member: { component: MemberFieldStub, multiple: false }
	}
];

let component: ReturnType<typeof mount> | undefined;
let target: HTMLElement;
function render<P extends Record<string, unknown>>(
	component_: Component<P>,
	props: Partial<P> = {}
) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(component_, { target, props: props as P });
	flushSync();
}
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

const byLabel = (text: string) => {
	const label = [...target.querySelectorAll('label')].find((l) => l.textContent?.trim() === text);
	if (!label) throw new Error(`no label ${text}`);
	return target.querySelector<HTMLInputElement>(`#${label.htmlFor}`)!;
};
function typeInto(input: HTMLInputElement, text: string) {
	input.focus();
	input.value = text;
	input.dispatchEvent(new Event('input', { bubbles: true }));
	input.blur();
	input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
	flushSync();
}

describe('FilterBar kinds', () => {
	it('FilterBar amount-range sends paise and shows rupees', () => {
		const { urlFilters, calls } = fakeFilters({ amount_min: '150000' });
		render(FilterBar, { fields: FIELDS, urlFilters, open: true });
		expect(byLabel('Amount from').value).toBe('1500');
		typeInto(byLabel('Amount to'), '2500.50');
		expect(calls.setFilter).toHaveBeenLastCalledWith('amount_max', '250050');
		typeInto(byLabel('Amount from'), '');
		expect(calls.setFilter).toHaveBeenLastCalledWith('amount_min', undefined);
	});

	it('FilterBar number refuses below min', () => {
		const { urlFilters, calls } = fakeFilters();
		render(FilterBar, { fields: FIELDS, urlFilters, open: true });
		const days = byLabel('Expiring within (days)');
		typeInto(days, '0');
		expect(calls.setFilter).not.toHaveBeenCalled();
		expect(days.getAttribute('aria-invalid')).toBe('true');
		typeInto(days, '30');
		expect(calls.setFilter).toHaveBeenLastCalledWith('days', '30');
	});

	it('FilterBar text over its maxLength stays in the field, says why and is not written', () => {
		const { urlFilters, calls } = fakeFilters();
		const fields: FilterBarField[] = [{ key: 'city', label: 'City', type: 'text', maxLength: 5 }];
		render(FilterBar, { fields, urlFilters, open: true });
		const city = byLabel('City');
		typeInto(city, 'Indore');
		expect(calls.setFilter).not.toHaveBeenCalled();
		expect(city.value).toBe('Indore');
		expect(city.getAttribute('aria-invalid')).toBe('true');
		typeInto(city, 'Agra');
		expect(calls.setFilter).toHaveBeenLastCalledWith('city', 'Agra');
	});

	it('FilterBar date writes YYYY-MM-DD', () => {
		const { urlFilters, calls } = fakeFilters({ since: '2026-03-05' });
		render(FilterBar, { fields: FIELDS, urlFilters, open: true });
		const segs = [
			...target.querySelectorAll<HTMLElement>('[data-segment]:not([data-segment="literal"])')
		];
		// the amount, number and date fields: only the date has segments
		expect(segs.map((s) => (s as HTMLInputElement).value ?? s.textContent)).toHaveLength(3);
		segs[0]!.focus();
		segs[0]!.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true })
		);
		flushSync();
		expect(calls.setFilter).toHaveBeenLastCalledWith('since', '2026-03-06');
	});

	it('FilterBar free-entry multi-select keeps typed values as chips', () => {
		const { urlFilters, calls } = fakeFilters({ city: ['Indore'] });
		render(FilterBar, { fields: FIELDS, urlFilters, open: true });
		const city = byLabel('City');
		expect(target.textContent).toContain('Indore');
		city.focus();
		city.value = 'Bhopal,';
		city.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		expect(calls.setFilter).toHaveBeenLastCalledWith('city', ['Indore', 'Bhopal']);
	});

	it('FilterBar member renders the injected field and its chips are removable', () => {
		const { urlFilters } = fakeFilters();
		const pageFilters = createPageFilters(
			{ owner: { type: 'string', label: 'Owner', member: true } },
			'crm.leads'
		);
		render(ListToolbar, { fields: FIELDS, urlFilters, pageFilters, filtersOpen: true });
		const field = target.querySelector('[data-testid="member-field"]')!;
		expect(field.getAttribute('data-multiple')).toBe('false');
		field.querySelector('button')!.click();
		flushSync();
		expect(pageFilters.values.owner).toBe('m-asha');
		const remove = target.querySelector<HTMLButtonElement>('button[aria-label*="Asha Rao"]')!;
		expect(remove).not.toBeNull();
		remove.click();
		flushSync();
		expect(pageFilters.values.owner).toBeUndefined();
		expect(target.querySelector('button[aria-label*="Asha Rao"]')).toBeNull();
	});

	it('filterAccept: amounts are whole paise from 0, numbers in range, a date a civil date, free entry any text', () => {
		const accept = filterAccept(FIELDS);
		expect(accept.amount_min!('0')).toBe(true);
		expect(accept.amount_max!('250050')).toBe(true);
		expect(accept.amount_min!('-1')).toBe(false);
		expect(accept.amount_max!('12.5')).toBe(false);
		expect(accept.days!('30')).toBe(true);
		expect(accept.days!('0')).toBe(false);
		expect(accept.days!('366')).toBe(false);
		expect(accept.since!('2026-02-28')).toBe(true);
		expect(accept.since!('2026-02-30')).toBe(false);
		expect(accept.city!('Navi Mumbai')).toBe(true);
		expect(accept.city!('  ')).toBe(false);
		expect(accept.owner).toBeUndefined();
	});
});

describe('FilterBar: Go takes at most 25 values of one filter (5ag too_many_values)', () => {
	// jsdom has no scrollIntoView; bits Command scrolls the highlighted item into view
	beforeAll(() => {
		Element.prototype.scrollIntoView ??= vi.fn();
	});
	const many = (n: number, prefix = 'City') =>
		Array.from({ length: n }, (_x, i) => `${prefix} ${i + 1}`);

	it('free entry refuses the 26th value with a field message', () => {
		const { urlFilters, calls } = fakeFilters({ city: many(25) });
		render(FilterBar, { fields: FIELDS, urlFilters, open: true });
		const city = byLabel('City');
		city.focus();
		city.value = 'Bhopal,';
		city.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		expect(calls.setFilter).not.toHaveBeenCalled();
		expect(target.textContent).toContain('25');
		expect(city.getAttribute('aria-invalid')).toBe('true');
	});

	it('a checklist at 25 chosen offers no 26th: the unchosen options are disabled', async () => {
		const options = many(30, 'Stage').map((label, i) => ({ value: `s${i + 1}`, label }));
		const field: FilterBarField = { key: 'stage', label: 'Stage', type: 'multi-select', options };
		const { urlFilters, calls } = fakeFilters({ stage: options.slice(0, 25).map((o) => o.value) });
		render(FilterBar, { fields: [field], urlFilters, open: true });
		target.querySelector<HTMLButtonElement>('#filterbar-stage')!.click();
		flushSync();
		await vi.waitFor(() => expect(document.querySelector('[role="option"]')).not.toBeNull());
		const option = (label: string) =>
			[...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
				(o) => o.textContent?.trim() === label
			)!;
		expect(option('Stage 26').getAttribute('aria-disabled')).toBe('true');
		expect(option('Stage 1').getAttribute('aria-disabled')).not.toBe('true');
		option('Stage 26').click();
		flushSync();
		expect(calls.setFilter).not.toHaveBeenCalled();
		expect(document.body.textContent).toContain('25');
	});

	it('an amount range whose end is below its start is not written, and says why', () => {
		const { urlFilters, calls } = fakeFilters({ amount_min: '500000' });
		render(FilterBar, { fields: FIELDS, urlFilters, open: true });
		typeInto(byLabel('Amount to'), '100');
		expect(calls.setFilter).not.toHaveBeenCalled();
		expect(byLabel('Amount to').getAttribute('aria-invalid')).toBe('true');
		typeInto(byLabel('Amount to'), '6000');
		expect(calls.setFilter).toHaveBeenLastCalledWith('amount_max', '600000');
	});
});
