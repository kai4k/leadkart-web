/**
 * The GST rates section: every rate with its percent, name, confirmation and state. A holder of
 * `company_settings.tax.manage` is offered Add rate and each rate's switch (Deactivate / Reactivate, never Delete);
 * a reader sees the list with nothing to press. A switch asks a reason first (Go requires one).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { fake, fakeGstRate } from '../../../support/fake/vitest.ts';
import { ListCompanyGstRatesResponse } from '../../../../src/lib/api/generated/openapi-zod.ts';

const h = vi.hoisted(() => ({
	held: [] as string[],
	list: undefined as unknown,
	toggle: vi.fn(),
	refetch: vi.fn()
}));

vi.mock('#lib/features/auth/index.ts', async () => {
	const { P } = await import('#lib/features/auth/permissions.ts');
	return { P, session: { can: (p: string) => h.held.includes(p) } };
});
vi.mock('#lib/features/company-settings/queries.ts', () => ({
	gstRatesQuery: () => ({
		isPending: false,
		isError: false,
		error: null,
		data: h.list,
		isFetching: false,
		refetch: h.refetch
	}),
	addGstRateMutation: () => ({ mutateAsync: vi.fn(), reset: vi.fn() }),
	setGstRateActiveMutation: () => ({ mutateAsync: h.toggle, reset: vi.fn() })
}));

import GstRatesPanel from '#lib/features/company-settings/components/GstRatesPanel.svelte';

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
	h.toggle.mockReset();
	h.refetch.mockReset();
});

const MANAGE = 'company_settings.tax.manage';
const rates = () => [
	fakeGstRate({ rate_bps: 1800, label: 'GST 18%', confirmed_by: 'Anita Rao', active: true }),
	fakeGstRate({ rate_bps: 500, label: 'GST 5%', active: false })
];

function open(held: string[], items = rates(), policy_version = 3) {
	h.held = held;
	h.list = fake(ListCompanyGstRatesResponse, { policy_version, items });
	const target = document.body.appendChild(document.createElement('div'));
	component = mount(GstRatesPanel, { target });
	flushSync();
}
const buttons = () =>
	[...document.querySelectorAll<HTMLButtonElement>('button')].map((b) => b.textContent?.trim());
const section = () => document.querySelector('[data-testid="gst-rates"]')!;

describe('GST rates in Company settings', () => {
	it('lists each rate by its percent, with its confirmation and state', () => {
		open([]);
		const titles = [...section().querySelectorAll('[data-part="title"]')].map((t) =>
			t.textContent?.trim()
		);
		expect(titles).toEqual(['5%', '18%']);
		const text = section().textContent ?? '';
		expect(text).toContain('Confirmed by Anita Rao');
		expect(text).toContain('Active');
		expect(text).toContain('Inactive');
	});

	it('a reader is offered nothing to press', () => {
		open(['company_settings.read']);
		expect(buttons()).toEqual([]);
	});

	it('a tax manager may add a rate and switch each one; there is no delete', () => {
		open([MANAGE]);
		expect(buttons()).toEqual(['Add rate', 'Reactivate', 'Deactivate']);
		expect(buttons().some((b) => /delete|remove/i.test(b ?? ''))).toBe(false);
	});

	it('a switch asks a reason before anything is sent', () => {
		open([MANAGE]);
		document.querySelector<HTMLButtonElement>('button[aria-label="Deactivate GST 18%"]')!.click();
		flushSync();
		expect(document.body.textContent).toContain('Deactivate GST 18% (18%)?');
		expect(h.toggle).not.toHaveBeenCalled();
	});

	it('while Go seeds the rates: says they are being set up, holds Add rate, offers a refresh', () => {
		open([MANAGE], [], 0);
		expect(section().textContent).toContain('Your GST rates are being set up');
		expect(section().textContent).not.toContain('No GST rate yet');
		const add = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
			(b) => b.textContent?.trim() === 'Add rate'
		)!;
		expect(add.disabled).toBe(true);
		const refresh = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
			(b) => b.textContent?.trim() === 'Refresh'
		)!;
		refresh.click();
		expect(h.refetch).toHaveBeenCalledOnce();
	});

	it('no rate yet: an empty state that says who adds one', () => {
		open([], []);
		expect(section().textContent).toContain('No GST rate yet');
		expect(section().textContent).toContain('An administrator adds');
	});
});
