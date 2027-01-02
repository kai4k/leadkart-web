/** The Schemes screen: the list, the chosen scheme, and the sheet that changes it. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { until } from '../../helpers/wait.ts';
import { fakeScheme } from '../../../support/fake/vitest.ts';

const SCHEME = '0190a000-0000-7000-8000-000000000001';
const PRODUCT = '0190a000-0000-7000-8000-000000000002';
const ASHA = '0190a000-0000-7000-8000-000000000003';
const RAVI = '0190a000-0000-7000-8000-000000000004';

const h = vi.hoisted(() => ({
	manage: true,
	scheme: undefined as ReturnType<typeof fakeScheme> | undefined,
	update: vi.fn().mockResolvedValue(null),
	toggle: vi.fn()
}));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: () => h.manage,
		can: () => h.manage,
		principal: { membershipId: 'me' },
		get capabilities() {
			return { effective_permissions: [], is_super_user: false };
		},
		inTenantContext: false
	}
}));
vi.mock('#lib/features/schemes/queries', () => {
	const mutation = (fn: ReturnType<typeof vi.fn>) => () => ({
		mutate: fn,
		mutateAsync: fn,
		reset: () => {},
		isPending: false,
		error: null
	});
	return {
		schemesList: () => ({
			items: [h.scheme],
			isPending: false,
			isError: false,
			error: null,
			hasNextPage: false,
			isFetchingNextPage: false,
			fetchNextPage: () => {},
			refetch: () => {}
		}),
		schemeQuery: () => ({
			data: h.scheme,
			isPending: false,
			isError: false,
			error: null,
			refetch: () => {}
		}),
		createSchemeMutation: mutation(vi.fn()),
		updateSchemeMutation: mutation(h.update),
		setSchemeActiveMutation: mutation(h.toggle)
	};
});
vi.mock('#lib/features/inventory/index.ts', () => ({
	createProductPicker: () => ({ options: [], setQuery: () => {}, loading: false })
}));
vi.mock('#lib/features/leads/index.ts', () => ({
	createLeadPicker: () => ({ options: [], setQuery: () => {}, loading: false })
}));
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../../helpers/reactive-page.svelte.ts');
	return { page: createReactiveUrlPage(new URL('http://localhost/orders/schemes')) };
});
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

import SchemesApp from '#lib/features/schemes/components/SchemesApp.svelte';
import SchemeFormSheet from '#lib/features/schemes/components/SchemeFormSheet.svelte';
import { reactiveProps } from '../../helpers/reactive-props.svelte.ts';

let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.update.mockClear();
	h.scheme = fakeScheme({
		id: SCHEME,
		name: 'Diwali offer',
		product_id: PRODUCT,
		product_name: 'Tablet',
		sku: 'TAB-1',
		buy_quantity: 10,
		free_quantity: 1,
		applies_to: 'customers',
		customer_count: 2,
		customers: [
			{ lead_id: ASHA, name: 'Asha' },
			{ lead_id: RAVI, name: 'Ravi' }
		],
		customers_hidden: 0,
		valid_from: '2026-01-01',
		valid_to: '2026-12-31',
		status: 'active',
		display_status: 'active',
		version: 4
	});
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

const button = (label: string) =>
	[...document.querySelectorAll('button')].find(
		(b) => b.textContent?.trim() === label || b.getAttribute('aria-label') === label
	);

describe('SchemesApp', () => {
	it('shows the scheme, deactivates it and saves an edit with its version', async () => {
		component = mount(SchemesApp, { target: document.body, props: { id: SCHEME } });
		flushSync();
		expect(document.body.textContent).toContain('Buy 10, get 1 free');
		expect(document.body.textContent).toContain('Asha, Ravi');

		button('Deactivate')!.click();
		expect(h.toggle).toHaveBeenCalledWith({ id: SCHEME, active: false });

		button('Edit')!.click();
		await until(() => Boolean(button('Remove Ravi')));
		button('Remove Ravi')!.click();
		flushSync();
		button('Save scheme')!.click();
		await until(() => h.update.mock.calls.length > 0);
		expect(h.update).toHaveBeenCalledWith({
			id: SCHEME,
			req: expect.objectContaining({ customer_lead_ids: [ASHA], expected_version: 4 })
		});
	});

	it('saves at the version the sheet was opened with, not one read since', async () => {
		const props = reactiveProps({ open: true, onOpenChange: () => {}, scheme: h.scheme });
		component = mount(SchemeFormSheet, { target: document.body, props });
		flushSync();
		props.scheme = { ...h.scheme!, name: 'Renamed by someone else', version: 5 };
		flushSync();
		button('Save scheme')!.click();
		await until(() => h.update.mock.calls.length > 0);
		expect(h.update).toHaveBeenCalledWith({
			id: SCHEME,
			req: expect.objectContaining({ name: 'Diwali offer', expected_version: 4 })
		});
	});

	it('offers no changes to a reader', () => {
		h.manage = false;
		component = mount(SchemesApp, { target: document.body, props: { id: SCHEME } });
		flushSync();
		expect(button('Deactivate')).toBeUndefined();
		expect(button('New scheme')).toBeUndefined();
	});
});
