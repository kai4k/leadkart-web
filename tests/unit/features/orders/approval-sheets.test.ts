/**
 * The two asks of the approvals flow on an order or a quote: "Write off balance" pre-fills what the customer owes
 * and sends the amount in paise with the reason; "Ask for approval" says the discount against the caller's limit
 * and sends the reason. Each says what Go did (posted, or sent for approval).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn() }));
const toastMock = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('#lib/components/ui/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	toast: toastMock
}));
const gw = vi.hoisted(() => ({ postWriteOff: vi.fn(), requestDiscountApproval: vi.fn() }));
vi.mock('#lib/features/orders/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));

import { reactiveProps } from '../../helpers/reactive-props.svelte.ts';
import { settledAfter } from '../../helpers/wait.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import WriteOffSheet from '#lib/features/orders/components/WriteOffSheet.svelte';
import DiscountApprovalSheet from '#lib/features/orders/components/DiscountApprovalSheet.svelte';
import { fake } from '../../../support/fake/vitest.ts';
import { PostWriteOffResponse } from '../../../../src/lib/api/generated/openapi-zod.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	vi.clearAllMocks();
	h.qc = createQueryClient();
	vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

const reason = (value: string) => {
	const el = document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!;
	el.value = value;
	el.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
};
const submit = (formId: string) => {
	document.querySelector<HTMLFormElement>(`#${formId}`)!.requestSubmit();
	flushSync();
};

describe('Write off balance', () => {
	const open = () => {
		component = mount(WriteOffSheet as never, {
			target,
			props: reactiveProps({
				orderId: U(1),
				outstandingPaise: 45_000,
				open: true,
				onOpenChange: vi.fn()
			})
		});
		flushSync();
	};

	it('pre-fills what is owed and sends it in paise with the reason', async () => {
		gw.postWriteOff.mockResolvedValue(
			fake(PostWriteOffResponse, { id: U(2), status: 'pending_approval' })
		);
		open();
		expect(document.body.textContent).toContain('The customer owes ₹450');
		reason('Short payment on delivery');
		submit('write-off-form');
		await vi.waitFor(() => expect(gw.postWriteOff).toHaveBeenCalledTimes(1));
		expect(gw.postWriteOff).toHaveBeenCalledWith(
			U(1),
			{
				amount_paise: 45_000,
				reason: 'Short payment on delivery'
			},
			expect.any(String)
		);
		await vi.waitFor(() =>
			expect(toastMock.success.mock.calls[0]?.[0]).toBe('Write-off sent for approval')
		);
	});

	it('a reason under ten characters is refused before Go is asked', async () => {
		open();
		reason('short');
		await settledAfter(() => submit('write-off-form'));
		expect(gw.postWriteOff).not.toHaveBeenCalled();
	});
});

describe('Ask for approval', () => {
	it('says the discount against the limit and sends the reason', async () => {
		gw.requestDiscountApproval.mockResolvedValue({ id: U(3) });
		component = mount(DiscountApprovalSheet as never, {
			target,
			props: reactiveProps({
				quotationId: U(4),
				discount: { bps: 800, limit_bps: 500 },
				open: true,
				onOpenChange: vi.fn()
			})
		});
		flushSync();
		expect(document.body.textContent).toContain('8% is above your 5% limit');
		reason('A loyal customer for ten years');
		submit('discount-approval-form');
		await vi.waitFor(() =>
			expect(gw.requestDiscountApproval).toHaveBeenCalledWith(
				U(4),
				'A loyal customer for ten years'
			)
		);
		await vi.waitFor(() => expect(toastMock.success.mock.calls[0]?.[0]).toBe('Sent for approval'));
	});
});
