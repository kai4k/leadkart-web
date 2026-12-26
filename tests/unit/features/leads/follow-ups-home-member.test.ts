/**
 * The follow-ups worklist opened from a Home figure: the members in page state become the Owner filter once, then
 * leave the history entry; a caller who may not pick members gets no filter.
 */
import { flushSync } from 'svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import FollowUpsApp from '#lib/features/leads/followups/components/FollowUpsApp.svelte';
import { FOLLOW_UPS_LIST } from '#lib/features/leads/followups/list-config.ts';
import { createListState } from '#lib/hooks/use-list-state.svelte.ts';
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
vi.mock('#lib/features/saved-views/index.ts', async () => ({
	SavedViewsMenu: (await import('../../stubs/Empty.svelte')).default
}));
vi.mock('#lib/features/users/index.ts', () => ({
	nameMemberFilters: () => {},
	memberNamesQuery: () => ({ data: new Map() }),
	attributionName: (_m: unknown, id: string) => id
}));
vi.mock('#lib/features/leads/components/LeadDetail.svelte', async () => ({
	default: (await import('../../stubs/Empty.svelte')).default
}));
vi.mock('#lib/features/leads/queries.ts', () => ({
	followUpsList: (getParams: () => Record<string, unknown>) => {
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
	},
	reminderMutation: () => ({ isPending: false, mutate: () => {} }),
	exportReminders: vi.fn()
}));
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
vi.mock('$app/navigation', () => ({
	replaceState: h.replaceState,
	goto: vi.fn(),
	pushState: vi.fn(),
	beforeNavigate: vi.fn(),
	afterNavigate: vi.fn()
}));
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../../helpers/reactive-page.svelte.ts');
	h.page = createReactiveUrlPage(new URL('http://localhost/leads/followups'));
	return { page: h.page };
});

beforeEach(() => {
	h.held = new Set([P.crmLeadsRead, P.crmLeadsReadTeam, P.crmLeadsAssign]);
	h.replaceState.mockReset();
});

function open(members: string[]) {
	h.page.state = { homeMembers: members };
	show(FollowUpsApp, {
		listState: createListState(FOLLOW_UPS_LIST),
		memberField: MemberFieldStub
	});
	flushSync();
}

describe('members handed over from Home', () => {
	it('filter the follow-ups by owner and are taken off the history entry', () => {
		open(['m1', 'm2']);
		const asked = JSON.stringify(h.params());
		expect(asked).toContain('m1');
		expect(asked).toContain('m2');
		expect(h.replaceState).toHaveBeenCalledWith('/leads/followups', { homeMembers: undefined });
	});

	it('are left alone for a caller with no member filter', () => {
		h.held = new Set([P.crmLeadsRead]);
		open(['m3']);
		expect(JSON.stringify(h.params())).not.toContain('m3');
		expect(h.replaceState).not.toHaveBeenCalled();
	});
});
