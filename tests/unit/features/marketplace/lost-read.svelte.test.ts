import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { ApiError, NotFoundError } from '#lib/api/api-errors.ts';
import { createBuyFlow } from '#lib/features/marketplace/buy-flow.svelte.ts';
import CartLine from '#lib/features/marketplace/components/CartLine.svelte';
import type * as Queries from '#lib/features/marketplace/queries.ts';

const g = vi.hoisted(() => ({
	invalidated: [] as unknown[],
	leadError: null as unknown,
	refetch: () => {}
}));

vi.mock('@tanstack/svelte-query', () => ({
	useQueryClient: () => ({
		invalidateQueries: (f: { queryKey: unknown }) => {
			g.invalidated.push(f.queryKey);
			return Promise.resolve();
		}
	})
}));
vi.mock('#lib/features/marketplace/mutations.ts', () => ({
	requestPurchaseMutation: () => ({
		mutateAsync: () => Promise.reject(new ApiError(409, undefined, 'purchase_pending'))
	})
}));
vi.mock('#lib/features/marketplace/queries.ts', async (actual) => ({
	...(await actual<typeof Queries>()),
	leadDetailQuery: () => ({
		data: undefined,
		isError: true,
		error: g.leadError,
		refetch: () => g.refetch()
	})
}));

let app: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (app) unmount(app);
	app = undefined;
	document.body.innerHTML = '';
	g.invalidated = [];
});

describe('a buy whose answer was lost', () => {
	it('re-reads the open lead, whose own purchase says which to watch', async () => {
		let flow!: ReturnType<typeof createBuyFlow>;
		const stop = $effect.root(() => {
			flow = createBuyFlow(() => undefined);
		});
		await flow.buy('lead-1');
		// the key of the open lead, or a prefix of it
		const open = ['marketplace', 'lead', 'lead-1'];
		expect(
			g.invalidated.some((key) => (key as unknown[]).every((part, i) => part === open[i]))
		).toBe(true);
		stop();
	});
});

describe('a cart line whose lead cannot be read', () => {
	const line = (error: unknown) => {
		g.leadError = error;
		app = mount(CartLine, {
			target: document.body.appendChild(document.createElement('ul')),
			props: { leadId: 'lead-1' }
		});
		flushSync();
		return document.querySelector('[data-testid=cart-line]')!;
	};

	it('is "no longer on sale" when Go does not have it', () => {
		expect(line(new NotFoundError('lead')).textContent).toContain('A lead no longer on sale');
	});

	it('is a failed read with a retry for any other failure', () => {
		g.refetch = vi.fn();
		const el = line(new ApiError(500));
		expect(el.textContent).not.toContain('no longer on sale');
		expect(el.textContent.replace(/\s+/g, ' ')).toContain("Couldn't load this lead");
		el.querySelector('button')!.click();
		expect(g.refetch).toHaveBeenCalledOnce();
	});
});
