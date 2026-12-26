/**
 * The calls log opened from a Home figure: the member in page state becomes the "Logged by" filter once, then leaves
 * the history entry. The filter takes one member, and only a caller who may pick members has it.
 */
import { flushSync } from 'svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CallsList from '#lib/features/leads/components/CallsList.svelte';
import MemberFieldStub from '../../stubs/MemberFieldStub.svelte';
import { show } from '../../helpers/mount-with-query.ts';
import { P } from '#lib/features/auth/permissions.ts';

const h = vi.hoisted(() => ({
	held: new Set<string>(),
	params: (() => ({})) as () => Record<string, unknown>,
	replaceState: vi.fn(),
	page: undefined as unknown as { url: URL; state: App.PageState }
}));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: { canAny: (...p: string[]) => p.some((x) => h.held.has(x)) }
}));
vi.mock('#lib/features/users/index.ts', () => ({ nameMemberFilters: () => {} }));
vi.mock('#lib/features/leads/queries.ts', () => ({
	companyCallsList: (getParams: () => Record<string, unknown>) => {
		h.params = getParams;
		return {
			query: { error: null, refetch: () => {} },
			sentinelRef: null,
			items: [],
			state: 'empty',
			isFetchingNextPage: false,
			hasNextPage: false,
			truncated: false
		};
	}
}));
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
vi.mock('$app/navigation', () => ({
	replaceState: h.replaceState,
	goto: vi.fn(),
	beforeNavigate: vi.fn()
}));
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../../helpers/reactive-page.svelte.ts');
	h.page = createReactiveUrlPage(new URL('http://localhost/leads/calls'));
	return { page: h.page };
});

beforeEach(() => {
	h.held = new Set([P.crmLeadsRead, P.crmLeadsAssign]);
	h.replaceState.mockReset();
});

function open(members: string[]) {
	h.page.state = { homeMembers: members };
	show(CallsList, { memberField: MemberFieldStub });
	flushSync();
}

describe('a member handed over from Home', () => {
	it('filters the calls and is taken off the history entry', () => {
		open(['m1']);
		expect(JSON.stringify(h.params())).toContain('m1');
		expect(h.replaceState).toHaveBeenCalledWith('/leads/calls', { homeMembers: undefined });
	});

	it('is left alone for several members', () => {
		open(['m1', 'm2']);
		expect(h.replaceState).not.toHaveBeenCalled();
	});

	it('is left alone for a caller with no member filter', () => {
		h.held = new Set([P.crmLeadsRead]);
		open(['m3']);
		expect(JSON.stringify(h.params())).not.toContain('m3');
		expect(h.replaceState).not.toHaveBeenCalled();
	});
});
