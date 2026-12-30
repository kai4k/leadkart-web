/**
 * The member picked in the buy dialog or the cart reaches the request's body, and a line Go says an earlier request
 * already holds is not told as taking this press's member.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type Component } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';
import { CheckoutLineDto, MarketplaceLeadDetailDto } from '#lib/api/generated/openapi-zod.ts';

const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	lead: undefined as unknown
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{
			createQuery: () => ({
				data: h.lead,
				isPending: false,
				isError: false,
				isSuccess: true,
				isFetching: false,
				error: null,
				refetch: () => {}
			})
		}
	)
);
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn(), invalidate: vi.fn() }));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: { can: () => true, canAny: () => true, principal: { tenantId: 'co-1' } }
}));
vi.mock('#lib/features/users/index.ts', () => ({
	createMemberPicker: () => ({
		setQuery: vi.fn(),
		options: [{ value: 'm-asha', label: 'Asha Rao' }],
		loading: false,
		failed: false,
		emptyState: ''
	})
}));
const gw = vi.hoisted(() => ({ requestPurchase: vi.fn(), checkout: vi.fn() }));
vi.mock('#lib/features/marketplace/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));
vi.mock('#lib/features/marketplace/api', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));

import { createQueryClient } from '#lib/api/query-client.ts';
import CartSheet from '#lib/features/marketplace/components/CartSheet.svelte';
import LeadDetail from '#lib/features/marketplace/components/LeadDetail.svelte';
import { marketplaceLeadDetailSchema } from '#lib/features/marketplace/schemas.ts';
import { comboboxTrigger, pickComboboxOption, searchCombobox } from '../helpers/combobox.ts';
import { fake } from '../../support/fake/vitest.ts';

const LEAD = '00000000-0000-4000-8000-000000000001';

let app: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	vi.clearAllMocks();
	// the cart sheet asks which shell it is on
	vi.stubGlobal('matchMedia', () => ({
		matches: false,
		addEventListener: () => {},
		removeEventListener: () => {}
	}));
	h.qc = createQueryClient();
	vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
	const dto = fake(MarketplaceLeadDetailDto);
	h.lead = marketplaceLeadDetailSchema.parse({
		...dto,
		id: LEAD,
		buyers: 0,
		sale_limit: 6,
		owned: false,
		purchase: null
	});
});
afterEach(() => {
	if (app) unmount(app);
	app = undefined;
	document.body.innerHTML = '';
	vi.unstubAllGlobals();
});

function show(component: Component<never>, props: Record<string, unknown>) {
	app = mount(component as unknown as Component<Record<string, unknown>>, {
		target: document.body.appendChild(document.createElement('div')),
		props
	});
	flushSync();
}
const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid=${id}]`);
const button = (text: RegExp) =>
	[...document.querySelectorAll('button')].find((b) => text.test(b.textContent?.trim() ?? ''));

async function pickAsha() {
	await searchCombobox(comboboxTrigger(), 'as');
	await pickComboboxOption('Asha Rao');
}

async function buyWithAsha() {
	show(LeadDetail as never, { id: LEAD });
	byTestId('buy-button')!.click();
	await vi.waitFor(() => expect(byTestId('buy-dialog')).not.toBeNull());
	await pickAsha();
	button(/^Buy for/)!.click();
	await vi.waitFor(() => expect(gw.requestPurchase).toHaveBeenCalledOnce());
}

const cartProps = () => ({
	open: true,
	onOpenChange: vi.fn(),
	cart: { ids: [LEAD], count: 1, remove: vi.fn() }
});

describe('the picked member', () => {
	it('is in the body of a buy from the dialog', async () => {
		gw.requestPurchase.mockResolvedValue({ id: 'p1', purchase: null });
		await buyWithAsha();
		expect(gw.requestPurchase.mock.calls[0]![0]).toEqual({
			lead_id: LEAD,
			assign_to_membership_id: 'm-asha'
		});
	});

	it('is in the body of the cart checkout', async () => {
		gw.checkout.mockResolvedValue([fake(CheckoutLineDto, { lead_id: LEAD, result: 'requested' })]);
		show(CartSheet as never, cartProps());
		await pickAsha();
		byTestId('checkout')!.click();
		await vi.waitFor(() => expect(gw.checkout).toHaveBeenCalledOnce());
		expect(gw.checkout.mock.calls[0]![0]).toEqual({
			lead_ids: [LEAD],
			assign_to_membership_id: 'm-asha'
		});
	});

	it('is not claimed for a cart line an earlier request holds', async () => {
		gw.checkout.mockResolvedValue([
			fake(CheckoutLineDto, { lead_id: LEAD, result: 'purchase_pending' })
		]);
		show(CartSheet as never, cartProps());
		await pickAsha();
		byTestId('checkout')!.click();
		await vi.waitFor(() =>
			expect(byTestId('cart-line-note')?.textContent).toContain('requested earlier')
		);
	});

	it('is not claimed for a buy Go says is already going through', async () => {
		const { ApiError } = await import('#lib/api/api-errors.ts');
		gw.requestPurchase.mockRejectedValue(new ApiError(409, undefined, 'purchase_pending'));
		await buyWithAsha();
		await vi.waitFor(() => expect(document.body.textContent).toContain('requested earlier'));
	});
});
