/**
 * The quotation form hands the line editor the caller's own pricing rules (APR-I8): the limit shows on a NEW quote
 * (Go's `GET /orders/quotations/pricing-rules`), and the Rate field shows only where a typed rate is taken from the
 * caller (the company allows one AND they hold `orders.quotations.override_rate`).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	held: new Set<string>(),
	rules: undefined as unknown,
	rulesEnabled: [] as boolean[],
	/** what the create and the revise mutations last failed with */
	error: null as unknown,
	/** the leads the customer typeahead found */
	hits: [] as Array<{ id: string; state_code?: string }>
}));

vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: (...p: string[]) => p.some((x) => h.held.has(x)),
		can: (x: string) => h.held.has(x)
	}
}));
const queries = vi.hoisted(() => {
	const mutation = () => ({
		isPending: false,
		isError: false,
		get error() {
			return h.error;
		},
		mutate: () => {},
		mutateAsync: () => Promise.resolve({ quotation_id: 'q' }),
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
			return h.hits;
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
import { fake, fakeQuotation } from '../../../support/fake/vitest.ts';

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
	h.hits = [];
	(globalThis as { __linesEditor?: unknown }).__linesEditor = undefined;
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

	it('a customer picked without a state says so, with the way to its lead, before anything is sent', () => {
		h.hits = [{ id: U(40) }, { id: U(41), state_code: '27' }];
		render();
		expect(leadLink()).toBeNull();
		pick(U(41));
		expect(leadLink()).toBeNull();
		pick(U(40));
		expect(leadLink()?.textContent).toBe('Open the lead to pick its state');
		expect(leadLink()?.closest('p')?.textContent).toContain('no state yet');
	});

	it("Go's customer_state_missing on a revision points at the quotation's own customer", () => {
		h.error = ApiError.fromResponse(new Response(null, { status: 422 }), {
			error: 'customer_state_missing',
			errors: { customer_lead_id: ['customer_state_missing'] }
		});
		render({ quotation: fakeQuotation({ state: 'draft', customer_lead_id: U(42) }) });
		expect(leadLink()?.getAttribute('href')).toBe('/(app)/leads/[id=uuid]');
		expect(leadLink()?.closest('p')?.textContent).not.toContain('no state yet');
	});

	it('company_gstin_missing leads to the company profile, where the GSTIN is recorded', () => {
		h.error = ApiError.fromResponse(new Response(null, { status: 422 }), {
			error: 'company_gstin_missing'
		});
		render();
		const link = [...document.querySelectorAll('a')].find((a) => a.textContent?.includes('GSTIN'));
		expect(link?.getAttribute('href')).toBe('/(app)/settings/tenant/statutory');
	});
});
