/**
 * The quotation form hands the line editor the caller's own pricing rules (APR-I8): the limit shows on a NEW quote
 * (Go's `GET /orders/quotations/pricing-rules`), and the Rate field shows only where a typed rate is taken from the
 * caller (the company allows one AND they hold `orders.quotations.override_rate`).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	held: new Set<string>(),
	/** the caller is an operator inside a company's scope */
	inScope: false,
	rules: undefined as unknown,
	rulesEnabled: [] as boolean[],
	/** what the create and the revise mutations last failed with */
	error: null as unknown,
	/** what a send of the create or the revise fails with */
	reject: null as unknown,
	/** the leads the customer typeahead found (reactive: the search changes them) */
	box: { hits: [] as Array<{ id: string; state_code?: string }> }
}));

vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: (...p: string[]) => p.some((x) => h.held.has(x)),
		can: (x: string) => h.held.has(x),
		get capabilities() {
			return { permissions: [...h.held], effective_permissions: [...h.held], is_super_user: false };
		},
		get inTenantContext() {
			return h.inScope;
		}
	}
}));
// where a link goes, as Kit fills it (FWR-M7)
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
const queries = vi.hoisted(() => {
	const mutation = () => ({
		isPending: false,
		isError: false,
		get error() {
			return h.error;
		},
		mutate: () => {},
		mutateAsync: () =>
			h.reject ? Promise.reject(h.reject) : Promise.resolve({ quotation_id: 'q' }),
		reset: () => {}
	});
	return {
		createQuotationMutation: mutation,
		reviseQuotationMutation: mutation,
		pricingRulesQuery: (enabled: () => boolean) => {
			h.rulesEnabled.push(enabled());
			return {
				get data() {
					return h.rules;
				}
			};
		},
		// the customer's standard terms (the receivables branch's hint under the terms field): not read here
		customerAccountQuery: () => ({ data: undefined })
	};
});
vi.mock('#lib/features/orders/queries.ts', () => queries);
vi.mock('#lib/features/orders/queries', () => queries);
vi.mock('#lib/features/leads/index.ts', () => ({
	createLeadPicker: () => ({
		options: [],
		get hits() {
			return h.box.hits;
		},
		loading: false,
		failed: false,
		emptyState: undefined,
		setQuery: () => {}
	})
}));
vi.mock('#lib/components/form/TypeaheadField.svelte', async () => ({
	default: (await import('../../stubs/CapturePick.svelte')).default
}));
vi.mock('#lib/features/orders/components/QuoteLinesEditor.svelte', async () => ({
	default: (await import('../../stubs/CaptureLinesEditor.svelte')).default
}));

import QuotationFormSheet from '#lib/features/orders/components/QuotationFormSheet.svelte';
import { P } from '#lib/features/auth/permissions.ts';
import { QuotationPricingRulesDto } from '#lib/api/generated/openapi-zod.ts';
import { ApiError } from '#lib/api/errors.ts';
import { fake, fakeOrderLine, fakeQuotation } from '../../../support/fake/vitest.ts';
import { itemToLineForm } from '#lib/features/orders/view-models.ts';
import { reactiveProps } from '../../helpers/reactive-props.svelte.ts';

type Captured = { limitBps?: number; mayTypeRate: boolean };
const rules = (limit: number, typedRate: boolean) =>
	fake(QuotationPricingRulesDto, {
		limit_bps: limit,
		discount_enabled: true,
		cap_bps: 1500,
		rate_override_allowed: typedRate
	});
const captured = () => (globalThis as { __linesEditor?: Captured }).__linesEditor;

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.held = new Set([P.ordersQuotationsManage]);
	h.rules = undefined;
	h.rulesEnabled = [];
	h.error = null;
	h.reject = null;
	h.inScope = false;
	h.box = reactiveProps({ hits: [] as Array<{ id: string; state_code?: string }> });
	(globalThis as { __linesEditor?: unknown }).__linesEditor = undefined;
	(globalThis as { __seedLine?: unknown }).__seedLine = undefined;
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

function render(props: Record<string, unknown> = {}) {
	component = mount(QuotationFormSheet as never, {
		target,
		props: { open: true, onOpenChange: () => {}, ...props }
	});
	flushSync();
}

describe("the quotation form's pricing rules", () => {
	it("shows the caller's limit on a new quote, read while the form is open", () => {
		h.rules = rules(500, false);
		render();
		expect(h.rulesEnabled).toContain(true);
		expect(captured()).toEqual({ limitBps: 500, mayTypeRate: false });
	});

	it('offers the Rate field only where the company takes a typed rate from a caller who may type one', () => {
		h.held.add(P.ordersQuotationsOverrideRate);
		h.rules = rules(800, false);
		render();
		expect(captured()?.mayTypeRate).toBe(false);
		unmount(component!);
		component = undefined;
		h.rules = rules(800, true);
		render();
		expect(captured()).toEqual({ limitBps: 800, mayTypeRate: true });
		unmount(component!);
		component = undefined;
		h.held.delete(P.ordersQuotationsOverrideRate);
		render();
		expect(captured()?.mayTypeRate).toBe(false);
	});

	it("a revision uses its quotation's limit until the rules arrive", () => {
		render({
			quotation: fakeQuotation({ state: 'draft', discount: { bps: 800, limit_bps: 500 } })
		});
		expect(captured()).toEqual({ limitBps: 500, mayTypeRate: false });
	});
});

describe('GST law on the quotation form (BFF 5k)', () => {
	const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
	const leadLink = () =>
		document.querySelector<HTMLAnchorElement>('[data-testid="customer-state-missing"] a');
	const pick = (id: string) => {
		(globalThis as unknown as { __pick: (v: string) => void }).__pick(id);
		flushSync();
	};

	const stateMissing = () =>
		ApiError.fromResponse(new Response(null, { status: 422 }), {
			error: 'customer_state_missing',
			errors: { customer_lead_id: ['customer_state_missing'] }
		});
	/** Sends the form with one valid line (the stub editor puts it in), and lets the refusal land. */
	async function send() {
		document.querySelector<HTMLFormElement>('#quotation-form')!.requestSubmit();
		await new Promise((r) => setTimeout(r, 30));
		flushSync();
	}
	beforeEach(() => {
		// one line as the form holds it, from a generated quote line
		(globalThis as { __seedLine?: unknown }).__seedLine = itemToLineForm(
			fakeOrderLine({ quantity: 1, discount_bps: 0, rate_overridden: false })
		);
	});

	it('a customer picked without a state says so, with the way to its lead, before anything is sent', () => {
		h.box.hits = [{ id: U(40) }, { id: U(41), state_code: '27' }];
		render();
		expect(leadLink()).toBeNull();
		pick(U(41));
		expect(leadLink()).toBeNull();
		pick(U(40));
		expect(leadLink()?.textContent).toBe('Open the lead to pick its state');
		expect(leadLink()?.closest('p')?.textContent).toContain('no state yet');
	});

	it("Go's customer_state_missing on a revision points at the quotation's own customer", async () => {
		h.reject = stateMissing();
		render({ quotation: fakeQuotation({ state: 'draft', customer_lead_id: U(42), items: [] }) });
		await send();
		// the lead's own page, by its id (FWR-M7: the stub's echo of the route id proved nothing)
		expect(leadLink()?.getAttribute('href')).toBe(`/leads/${U(42)}`);
		expect(leadLink()?.closest('p')?.textContent).not.toContain('no state yet');
	});

	// FWR-M3: the note follows the lead that was picked, not the search text nor the last refusal
	it('the note stays while the picked lead stays, whatever is typed next', () => {
		h.box.hits = [{ id: U(40) }];
		render();
		pick(U(40));
		expect(leadLink()).not.toBeNull();
		// the search text changes: the hits no longer hold the picked lead
		h.box.hits = [{ id: U(41), state_code: '27' }];
		flushSync();
		expect(leadLink()?.getAttribute('href')).toBe(`/leads/${U(40)}`);
	});

	it('a refusal about one lead does not follow the next lead picked (it has a state)', async () => {
		h.box.hits = [
			{ id: U(40), state_code: '23' },
			{ id: U(41), state_code: '27' }
		];
		h.reject = stateMissing();
		render();
		pick(U(40));
		await send();
		expect(leadLink()?.getAttribute('href')).toBe(`/leads/${U(40)}`);
		pick(U(41));
		expect(leadLink()).toBeNull();
	});

	describe('company_gstin_missing', () => {
		const gstinLink = () =>
			[...document.querySelectorAll('a')].find((a) => a.textContent?.includes('GSTIN'));
		beforeEach(() => {
			h.error = ApiError.fromResponse(new Response(null, { status: 422 }), {
				error: 'company_gstin_missing'
			});
		});

		it('leads a caller who may open the company profile there, where the GSTIN is recorded', () => {
			h.held.add(P.identityTenantsView);
			render();
			expect(gstinLink()?.getAttribute('href')).toBe('/settings/tenant/statutory');
		});

		// FWR-M2: the page needs identity.tenants.view and is the caller's own company
		it('offers no link to a caller who cannot open it, and says who can', () => {
			render();
			expect(gstinLink()).toBeUndefined();
			expect(document.body.textContent).toContain('Ask an administrator to record the GSTIN');
		});

		it('offers no link to an operator inside a company (the page is their own company)', () => {
			h.held.add(P.identityTenantsView);
			h.inScope = true;
			render();
			expect(gstinLink()).toBeUndefined();
		});
	});
});
