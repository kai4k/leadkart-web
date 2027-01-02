/**
 * LeadKart staff's queue of email-change requests (ADR 0078), the People app's other view at
 * `/operator/email-change-requests/{id?}` (Go's notification link). It lists every pending request and narrows by who
 * decides it; a request is a link; one asked for by link that is not (or no longer) in the queue says so.
 */
import type { InfiniteListState } from '#lib/hooks/use-infinite-list.svelte.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	items: [] as unknown[],
	state: 'ready' as InfiniteListState,
	hasNextPage: false,
	approverAsked: [] as Array<string | undefined>,
	byId: { data: undefined as unknown, error: null as unknown, isPending: true, isError: false },
	byIdEnabled: (() => false) as () => boolean
}));

vi.mock('#lib/features/operator/people/queries.ts', () => ({
	staffEmailChangeList: (_enabled: () => boolean, getApprover: () => string | undefined) =>
		fakeInfiniteList({
			query: { isPending: false, isError: false, error: null },
			get items() {
				h.approverAsked.push(getApprover());
				return h.items;
			},
			get state(): InfiniteListState {
				return h.state;
			},
			get hasNextPage() {
				return h.hasNextPage;
			},
			isFetching: false,
			isFetchingNextPage: false,
			error: null,
			truncated: false
		}),
	staffEmailChangeQuery: (_id: () => string, enabled: () => boolean) => ({
		get data() {
			h.byIdEnabled = enabled;
			return h.byId.data;
		},
		get error() {
			return h.byId.error;
		},
		get isPending() {
			return h.byId.isPending;
		},
		get isError() {
			return h.byId.isError;
		}
	}),
	approveStaffEmailChangeMutation: () => ({ isPending: false, error: null }),
	denyStaffEmailChangeMutation: () => ({ isPending: false, error: null })
}));
// the app's views come from nav.ts by the caller's capabilities; this suite reads the queue
vi.mock('#lib/features/auth/index.ts', () => ({ session: { capabilities: null } }));
vi.mock('$app/paths', async () => ({
	resolve: (await import('../helpers/kit-resolve.ts')).fillRoute
}));
vi.mock('$app/navigation', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	goto: vi.fn(() => Promise.resolve())
}));
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../helpers/reactive-page.svelte.ts');
	return {
		page: createReactiveUrlPage(new URL('http://localhost/operator/email-change-requests'))
	};
});

import { NotFoundError, ValidationError } from '#lib/api/api-errors.ts';
import { emailChangeRow } from '#lib/features/email-change-requests/staff-email-change-exports.ts';
import StaffEmailChanges from '#lib/features/operator/people/components/StaffEmailChanges.svelte';
import { fakeEmailChangeRequest } from '../../support/fake/vitest.ts';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

// the page hands in the row and the pane (`email-change-requests/staff-email-change-exports.ts`); the pane here only names its request
const pane = createRawSnippet((args: () => { request: { id: string } }) => ({
	render: () => `<p data-testid="staff-pane">${args().request.id}</p>`
}));

const ID = '00000000-0000-4000-8000-000000000042';
let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.items = [];
	h.state = 'ready';
	h.hasNextPage = false;
	h.approverAsked = [];
	h.byId = { data: undefined, error: null, isPending: true, isError: false };
	h.byIdEnabled = () => false;
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});
const open = (id?: string) => {
	component = mount(StaffEmailChanges, { target, props: { id, row: emailChangeRow, pane } });
	flushSync();
};

describe('StaffEmailChanges', () => {
	it('asks for every pending request, then narrows to staff-only or to the company approvers', () => {
		open();
		expect(h.approverAsked.at(-1)).toBeUndefined();
		const chip = (label: string) =>
			[...target.querySelectorAll<HTMLElement>('[data-slot="toggle-group-item"], button')].find(
				(b) => b.textContent?.trim() === label
			)!;
		chip('Staff only').click();
		flushSync();
		expect(h.approverAsked.at(-1)).toBe('platform');
		chip('Company').click();
		flushSync();
		expect(h.approverAsked.at(-1)).toBe('company');
	});

	it('a request is a link to its own path, a record that may stand in the URL', () => {
		h.items = [fakeEmailChangeRequest({ id: ID, state: 'pending', new_email: 'new@sunrise.in' })];
		open();
		const link = target.querySelector<HTMLAnchorElement>(
			'[data-testid="staff-email-changes-list"] a'
		)!;
		expect(link.getAttribute('href')).toBe(`/operator/email-change-requests/${ID}`);
	});

	it('a request asked for by link that Go does not know (404) says it is not waiting any more', () => {
		h.byId = { data: undefined, error: new NotFoundError('/x'), isPending: false, isError: true };
		open(ID);
		expect(target.textContent).toContain('Not waiting any more');
	});

	it('a link that is not an id (400) says the same', () => {
		h.byId = {
			data: undefined,
			error: new ValidationError({}, 400),
			isPending: false,
			isError: true
		};
		open(ID);
		expect(target.textContent).toContain('Not waiting any more');
	});

	it('a request beyond the first page opens from the read by id', () => {
		h.hasNextPage = true;
		h.byId = {
			data: fakeEmailChangeRequest({ id: ID, new_email: 'late@sunrise.in' }),
			error: null,
			isPending: false,
			isError: false
		};
		open(ID);
		// the pane the page handed in shows that request: none of the empty states
		expect(target.querySelector('[data-testid="staff-pane"]')?.textContent).toBe(ID);
		expect(target.textContent).not.toContain('Not waiting any more');
		expect(target.textContent).not.toContain('Looking for the request');
		expect(target.textContent).not.toContain('Pick a request');
	});

	it('asks Go by id only once the queue answered without the request', () => {
		open(ID);
		expect(h.byIdEnabled()).toBe(true);
		h.state = 'pending';
		unmount(component!);
		open(ID);
		expect(h.byIdEnabled()).toBe(false);
	});

	it('while the queue still loads, it says it is looking', () => {
		h.state = 'pending';
		open(ID);
		expect(target.textContent).toContain('Looking for the request');
	});
});
