import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import { reactiveProps } from '../../helpers/reactive-props.svelte.ts';

const goto = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());
const answer = vi.hoisted(() => ({ read: undefined as { data?: unknown[] } | undefined }));

vi.mock('$app/navigation', () => ({ goto }));
vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/orders'), state: {} } }));
vi.mock('svelte-sonner', () => ({ toast: { error: toastError } }));
vi.mock('#lib/features/saved-views/queries.ts', () => ({
	savedViewsQuery: () => answer.read,
	savedViewMutations: () => ({})
}));

import { createSavedViews } from '#lib/features/saved-views/service.svelte.ts';
import type { ViewSource } from '#lib/features/saved-views/saved-view-source.ts';
import type { SavedView } from '#lib/features/saved-views/schemas.ts';
import { SavedViewDto } from '#lib/api/generated/contract/saved-views.ts';
import { fake } from '../../../support/fake/vitest.ts';

const view = (payload: SavedView['payload'], is_default = false): SavedView => ({
	...fake(SavedViewDto, { id: 'v1', name: 'Mine', visibility: 'private', mine: true, is_default }),
	payload
});

function open(typed: string) {
	const search = { value: typed };
	const source = {
		list: {
			config: { key: 'orders.orders', saved: {} },
			search,
			filters: { filters: {}, schema: {} },
			sort: { spec: { options: [] }, value: '' }
		}
	} as unknown as ViewSource;
	let saved!: ReturnType<typeof createSavedViews>;
	$effect.root(() => {
		saved = createSavedViews(() => source);
	});
	return { search, saved };
}

beforeEach(() => {
	vi.clearAllMocks();
	answer.read = reactiveProps<{ data?: unknown[] }>({ data: undefined });
});

describe('saved views: applying', () => {
	it('a default that arrives after a search was typed leaves the search alone', () => {
		const { search } = open('acme');
		flushSync();
		answer.read!.data = [view({ v: 1, layout: 'list' }, true)];
		flushSync();
		expect(search.value).toBe('acme');
	});

	it('a view that cannot be read changes nothing and says so', () => {
		const { search, saved } = open('acme');
		saved.apply(view(null));
		expect(search.value).toBe('acme');
		expect(goto).not.toHaveBeenCalled();
		expect(toastError).toHaveBeenCalledOnce();
		expect(saved.views).toEqual([]);
	});
});
