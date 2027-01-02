/**
 * Changing a customer's credit: a blank terms or limit is the company's default (null on the wire), the limit is typed
 * in rupees and sent in paise, a hold carries its reason only while it is on, every change needs a reason, and the
 * whole setting goes against the version that was read.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const save = vi.hoisted(() => ({
	mutateAsync: vi.fn().mockResolvedValue(null),
	reset: vi.fn(),
	isPending: false,
	error: null
}));
vi.mock('#lib/features/orders/index.ts', () => ({ setCustomerAccountMutation: () => save }));

import CustomerAccountSheet from '#lib/features/payments/components/CustomerAccountSheet.svelte';
import { fakeCustomerAccount } from '../../../support/fake/vitest.ts';

const LEAD = '00000000-0000-4000-8000-0000000000d2';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	vi.clearAllMocks();
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});
const account = (over: Parameters<typeof fakeCustomerAccount>[0] = {}) =>
	fakeCustomerAccount({
		customer_lead_id: LEAD,
		customer_name: 'Sharma Medicos',
		terms_days: null,
		limit_paise: null,
		hold: 'auto',
		hold_reason: '',
		version: 7,
		effective_terms_days: 30,
		...over
	});
const open = (a = account()) => {
	component = mount(CustomerAccountSheet, {
		target,
		props: { account: a, open: true, onOpenChange: vi.fn() }
	});
	flushSync();
};
const el = <T extends Element>(sel: string) => document.querySelector<T>(sel)!;
const text = () => document.body.textContent?.replace(/\s+/g, ' ') ?? '';
function type(sel: string, value: string) {
	const input = el<HTMLInputElement | HTMLTextAreaElement>(sel);
	input.focus();
	input.value = value;
	input.dispatchEvent(new Event('input', { bubbles: true }));
	input.blur();
	flushSync();
}
const submit = () => {
	el<HTMLFormElement>('#customer-account-form').requestSubmit();
	flushSync();
};

describe('the credit sheet', () => {
	it('names the customer, and says the company default a blank terms keeps', () => {
		open();
		expect(text()).toContain('Credit for Sharma Medicos');
		expect(text()).toContain("Blank keeps the company's default, 30 days.");
	});

	it('opens on what is set: terms, the limit in rupees, the hold', () => {
		open(account({ terms_days: 45, limit_paise: 250_000 }));
		expect(el<HTMLInputElement>('input[name="terms_days"]').value).toBe('45');
		expect(el<HTMLInputElement>('input[name="limit_rupees"]').value).toBe('2500');
		expect(text()).toContain("Blank goes back to the company's default.");
	});

	it('every change needs a reason, kept in the history', async () => {
		open();
		submit();
		await vi.waitFor(() =>
			expect(el('textarea[name="reason"]').getAttribute('aria-invalid')).toBe('true')
		);
		expect(save.mutateAsync).not.toHaveBeenCalled();
	});

	it('sends the whole setting against the version read: blanks are null, the limit is in paise', async () => {
		open();
		type('textarea[name="reason"]', 'Review');
		submit();
		await vi.waitFor(() => expect(save.mutateAsync).toHaveBeenCalledTimes(1));
		expect(save.mutateAsync).toHaveBeenCalledWith({
			leadId: LEAD,
			req: {
				terms_days: null,
				limit_paise: null,
				hold: 'auto',
				hold_reason: undefined,
				reason: 'Review',
				price_tier: 'ptr',
				expected_version: 7
			}
		});
	});

	it('a typed terms and limit are sent as given, the limit in paise; 0 is "no limit", not blank', async () => {
		open();
		type('input[name="terms_days"]', '15');
		type('input[name="limit_rupees"]', '0');
		type('textarea[name="reason"]', 'Cash customer');
		submit();
		await vi.waitFor(() => expect(save.mutateAsync).toHaveBeenCalledTimes(1));
		expect(save.mutateAsync.mock.calls[0]![0].req).toMatchObject({
			terms_days: 15,
			limit_paise: 0
		});
	});

	it('a limit with paise and Indian grouping is read as typed', async () => {
		open();
		type('input[name="limit_rupees"]', '12,500.50');
		type('textarea[name="reason"]', 'Raised');
		submit();
		await vi.waitFor(() => expect(save.mutateAsync).toHaveBeenCalledTimes(1));
		expect(save.mutateAsync.mock.calls[0]![0].req.limit_paise).toBe(1_250_050);
	});

	it('a hold on keeps its reason, and asks for it', async () => {
		open(account({ hold: 'on', hold_reason: 'Cheque bounced twice' }));
		expect(el<HTMLTextAreaElement>('textarea[name="hold_reason"]').value).toBe(
			'Cheque bounced twice'
		);
		type('textarea[name="reason"]', 'Hold after the second bounce');
		submit();
		await vi.waitFor(() => expect(save.mutateAsync).toHaveBeenCalledTimes(1));
		expect(save.mutateAsync.mock.calls[0]![0].req).toMatchObject({
			hold: 'on',
			hold_reason: 'Cheque bounced twice',
			expected_version: 7
		});
	});

	it('no hold reason is asked for, or sent, while the hold is automatic', () => {
		open();
		expect(document.querySelector('textarea[name="hold_reason"]')).toBeNull();
	});
});
