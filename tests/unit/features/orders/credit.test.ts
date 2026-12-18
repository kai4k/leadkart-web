/**
 * A customer's credit position in Orders: the one copy both trays read, the account's gateway and query wiring, and
 * the tray that says why a confirm was held (and lets a person with the override permission confirm anyway).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { QueryClient, type MutationObserver } from '@tanstack/svelte-query';

type Opts = Record<string, unknown> & {
	queryKey: unknown[];
	enabled?: boolean;
	queryFn: (c: { signal: AbortSignal }) => Promise<unknown>;
};
const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	query: undefined as undefined | (() => Record<string, unknown>)
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{
			createQuery: (fn: () => Record<string, unknown>) => {
				h.query = fn;
				return {};
			}
		}
	)
);
const toast = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('#lib/components/ui/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	toast
}));

import { creditReasonLine, CREDIT_STATE_LABEL } from '#lib/features/orders/credit-copy.ts';
import * as gw from '#lib/features/orders/api.ts';
import { customerAccountQuery, setCustomerAccountMutation } from '#lib/features/orders/queries.ts';
import CreditHoldTray from '#lib/features/orders/components/CreditHoldTray.svelte';
import { fakeCustomerAccount } from '../../../support/fake/vitest.ts';

const LEAD = '00000000-0000-4000-8000-0000000000d2';

describe('the words for a credit position', () => {
	it('names every state of the account, in good standing included', () => {
		expect(CREDIT_STATE_LABEL).toEqual({
			ok: 'In good standing',
			over_limit: 'Over the credit limit',
			overdue: 'Has an invoice overdue',
			on_hold: 'On a manual hold'
		});
	});

	it('joins the reasons a hold gives in one sentence-case line', () => {
		expect(creditReasonLine(['over_limit'])).toBe('Over the credit limit');
		expect(creditReasonLine(['over_limit', 'overdue', 'on_hold'])).toBe(
			'Over the credit limit, has an invoice overdue, on a manual hold'
		);
		expect(creditReasonLine([])).toBe('');
	});
});

describe('the customer account gateway', () => {
	afterEach(() => vi.unstubAllGlobals());
	function answer(body: unknown, status = 200) {
		const f = vi.fn().mockImplementation(() =>
			Promise.resolve(
				status === 204
					? new Response(null, { status })
					: new Response(JSON.stringify(body), {
							status,
							headers: { 'content-type': 'application/json' }
						})
			)
		);
		vi.stubGlobal('fetch', f);
		return f;
	}

	it('reads the account by the customer lead, every default at version 0 for a customer with none', async () => {
		const f = answer(fakeCustomerAccount({ customer_lead_id: LEAD, version: 0 }));
		await expect(gw.getCustomerAccount(LEAD)).resolves.toMatchObject({
			customer_lead_id: LEAD,
			version: 0
		});
		expect(String(f.mock.calls[0]![0])).toBe(`/api/v1/orders/customer-accounts/${LEAD}`);
	});

	it('replaces the whole setting with a PUT against the version read; 204 is null', async () => {
		const req = { hold: 'auto', reason: 'Raised the limit', expected_version: 3 } as const;
		const f = answer(fakeCustomerAccount({ customer_lead_id: LEAD, version: 4 }));
		await expect(gw.setCustomerAccount(LEAD, req)).resolves.toMatchObject({ version: 4 });
		const init = f.mock.calls[0]![1] as RequestInit;
		expect(init.method).toBe('PUT');
		expect(JSON.parse(String(init.body))).toEqual(req);
		answer(null, 204);
		await expect(gw.setCustomerAccount(LEAD, req)).resolves.toBeNull();
	});
});

describe('the customer account hooks', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		h.qc = new QueryClient();
		h.query = undefined;
	});

	it('the read waits for a customer and for a caller who may read payments (Go: 403)', () => {
		let lead = LEAD;
		let may = true;
		customerAccountQuery(
			() => lead,
			() => may
		);
		const o = h.query!() as Opts;
		expect(o.queryKey).toEqual(['orders', 'customer-account', LEAD]);
		expect(o.enabled).toBe(true);
		may = false;
		expect((h.query!() as Opts).enabled).toBe(false);
		may = true;
		lead = '';
		expect((h.query!() as Opts).enabled).toBe(false);
	});

	it('an account change fills the account entry (which the confirm gate reads) and re-reads only the customers list', async () => {
		const account = fakeCustomerAccount({ customer_lead_id: LEAD, version: 5 });
		const spy = vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
		const putResource = vi.spyOn(gw, 'setCustomerAccount').mockResolvedValue(account);
		const observer = setCustomerAccountMutation() as unknown as MutationObserver<
			unknown,
			Error,
			never
		>;
		const req = { hold: 'on', reason: 'Cheque bounced', expected_version: 4 } as const;
		await observer.mutate({ leadId: LEAD, req } as never);
		expect(putResource).toHaveBeenCalledWith(LEAD, req);
		expect(h.qc.getQueryData(['orders', 'customer-account', LEAD])).toEqual(account);
		expect(spy.mock.calls).toEqual([[{ queryKey: ['orders', 'customer-account-list'] }]]);
		expect(toast.success).toHaveBeenCalledWith('Credit account saved', undefined);
	});

	it('a 204 re-reads the account instead', async () => {
		const spy = vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
		vi.spyOn(gw, 'setCustomerAccount').mockResolvedValue(null);
		const observer = setCustomerAccountMutation() as unknown as MutationObserver<
			unknown,
			Error,
			never
		>;
		await observer.mutate({
			leadId: LEAD,
			req: { hold: 'auto', reason: 'x', expected_version: 1 }
		} as never);
		expect(h.qc.getQueryData(['orders', 'customer-account', LEAD])).toBeUndefined();
		expect(spy).toHaveBeenCalledWith({ queryKey: ['orders', 'customer-account', LEAD] });
	});
});

describe('the credit hold tray', () => {
	let target: HTMLElement;
	let component: ReturnType<typeof mount> | undefined;
	beforeEach(() => {
		target = document.body.appendChild(document.createElement('div'));
	});
	afterEach(() => {
		if (component) unmount(component);
		component = undefined;
		target.remove();
	});
	const hold = {
		reasons: ['over_limit', 'overdue'],
		exposurePaise: 150_000,
		limitPaise: 100_000,
		creditToApplyPaise: 0
	} as const;
	const render = (props: Record<string, unknown>) => {
		component = mount(CreditHoldTray, {
			target,
			props: { hold, canOverride: false, onOverride: vi.fn(), ...props }
		});
		flushSync();
	};
	const text = () => target.textContent?.replace(/\s+/g, ' ') ?? '';

	it('names why the confirm stopped and the position it judged', () => {
		render({});
		expect(target.querySelector('[data-testid="credit-hold"]')).not.toBeNull();
		expect(text()).toContain('Credit hold: Over the credit limit, has an invoice overdue');
		expect(text()).toContain('Owes ₹1,500.00 against a limit of ₹1,000.00.');
	});

	it('says only what is owed when the customer has no limit', () => {
		render({ hold: { ...hold, limitPaise: 0 } });
		expect(text()).toContain('Owes ₹1,500.00.');
		expect(text()).not.toContain('against a limit');
	});

	it('tells a person who cannot override who to ask, and offers no form', () => {
		render({ canOverride: false });
		expect(text()).toContain(
			'Ask someone who can override a credit hold, or take a payment first.'
		);
		expect(target.querySelector('form')).toBeNull();
	});

	describe('for a person who can override', () => {
		const typeReason = (v: string) => {
			const ta = target.querySelector<HTMLTextAreaElement>(
				'textarea[name="credit_override_reason"]'
			)!;
			ta.value = v;
			ta.dispatchEvent(new Event('input', { bubbles: true }));
			flushSync();
		};
		const confirm = () =>
			[...target.querySelectorAll('button')].find((b) =>
				b.textContent?.includes('Confirm anyway')
			)!;

		it('cannot confirm without a reason, and a blank one is not a reason', () => {
			const onOverride = vi.fn();
			render({ canOverride: true, onOverride });
			expect(confirm().disabled).toBe(true);
			typeReason('   ');
			expect(confirm().disabled).toBe(true);
			target.querySelector('form')!.requestSubmit();
			expect(onOverride).not.toHaveBeenCalled();
		});

		it('hands the trimmed reason to the parent, which sends it', () => {
			const onOverride = vi.fn();
			render({ canOverride: true, onOverride });
			typeReason('  Long-standing customer, cheque in transit  ');
			expect(confirm().disabled).toBe(false);
			target.querySelector('form')!.requestSubmit();
			expect(onOverride).toHaveBeenCalledWith('Long-standing customer, cheque in transit');
		});

		it('shows Go refusal on the reason field', () => {
			render({ canOverride: true, error: 'You may not override this hold.' });
			expect(text()).toContain('You may not override this hold.');
		});
	});
});
