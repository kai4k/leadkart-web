import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import ActivityTimeline from '#lib/features/audit/components/ActivityTimeline.svelte';
import type { ActivityDto, ActivityListResponse } from '#lib/features/audit/schemas.ts';
import { AuthError, NetworkError, NotFoundError } from '#lib/api/errors.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

const event = (over: Partial<ActivityDto> = {}): ActivityDto => ({
	id: 'e-1',
	event_type: 'identity.user.role_assigned',
	actor_id: 'p-1',
	actor_name: null,
	by_support: false,
	occurred_at: '2026-11-20T10:00:00Z',
	succeeded: true,
	failure_reason: null,
	trace_id: null,
	payload: {},
	...over
});

type Query = {
	isPending: boolean;
	isError: boolean;
	error: unknown;
	data: ActivityListResponse | undefined;
	refetch?: () => unknown;
};
const loaded = (items: ActivityDto[], next_cursor: string | null = null): Query => ({
	isPending: false,
	isError: false,
	error: null,
	data: { items, next_cursor }
});
const failed = (error: unknown, refetch = vi.fn()): Query => ({
	isPending: false,
	isError: true,
	error,
	data: undefined,
	refetch
});

/** A keyset-paged list over the query: what the timeline reads (its pages are the query's one answer). */
function listOf(query: Query, fetchNextPage = vi.fn()) {
	return {
		query: { ...query, fetchNextPage },
		sentinelRef: null,
		rootRef: null,
		get items() {
			return query.data?.items ?? [];
		},
		get state() {
			return 'ready';
		},
		error: null,
		isFetching: false,
		isFetchingNextPage: false,
		hasNextPage: Boolean(query.data?.next_cursor),
		truncated: false
	};
}

function render(query: Query, fetchNextPage = vi.fn()) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ActivityTimeline as never, {
		target,
		props: { list: listOf(query, fetchNextPage) }
	});
	flushSync();
}
const button = (name: string) =>
	[...target.querySelectorAll<HTMLButtonElement>('button')].find(
		(b) => b.textContent?.trim() === name
	);
const text = () => target.textContent?.replace(/\s+/g, ' ') ?? '';

describe('ActivityTimeline: loading, failure and empty come from the query', () => {
	it('pending: a status that says activity is loading', () => {
		render({ isPending: true, isError: false, error: null, data: undefined });
		expect(target.querySelector('[role="status"]')!.textContent).toContain('Loading activity');
	});

	it('a failure that may pass says so and offers Try again, which refetches', () => {
		const refetch = vi.fn();
		render(failed(new NetworkError(new Error('offline')), refetch));
		expect(text()).toContain("Couldn't load activity");
		button('Try again')!.click();
		expect(refetch).toHaveBeenCalledTimes(1);
	});

	it('a 403 is an answer: "No access", nothing to retry', () => {
		render(failed(new AuthError(403)));
		expect(text()).toContain('No access');
		expect(text()).not.toContain("Couldn't load");
		expect(button('Try again')).toBeUndefined();
	});

	it('a 404 is an answer: "Not found", nothing to retry', () => {
		render(failed(new NotFoundError('tenant')));
		expect(text()).toContain('Not found');
		expect(button('Try again')).toBeUndefined();
	});

	it('a failed background refetch that may pass keeps the loaded events on screen', () => {
		render({
			...loaded([event()]),
			isError: true,
			error: new NetworkError(new Error('offline')),
			refetch: vi.fn()
		});
		expect(text()).toContain("Couldn't refresh activity");
		expect(text()).toContain('identity.user.role assigned');
	});

	it('no events: the empty state, not a blank card', () => {
		render(loaded([]));
		expect(text()).toContain('No activity');
		expect(target.querySelector('[aria-label="Activity timeline"]')).toBeNull();
	});
});

describe('ActivityTimeline: the events', () => {
	it('an event reads as what happened; one with no recorded actor shows no actor at all', () => {
		render(loaded([event(), event({ id: 'e-2', event_type: 'outbox.dispatch', actor_id: null })]));
		expect(text()).toContain('identity.user.role assigned');
		expect(text()).toContain('outbox.dispatch');
		expect(text()).not.toContain('System');
	});

	it('names who did it when Go names them (a member who left keeps their name)', () => {
		render(loaded([event({ actor_name: 'Suresh Yadav' }), event({ id: 'e-2' })]));
		expect(text()).toContain('Suresh Yadav');
		expect(text().match(/Suresh Yadav/g)).toHaveLength(1);
	});

	it('a command that did not go through says so, and never shows Go’s raw reason', () => {
		render(
			loaded([
				event(),
				event({
					id: 'e-2',
					succeeded: false,
					failure_reason: 'pq: duplicate key value violates constraint "tenants_slug_key"'
				})
			])
		);
		expect(text().match(/Did not go through/g)).toHaveLength(1);
		expect(text()).not.toContain('pq:');
		expect(text()).not.toContain('tenants_slug_key');
	});

	it('the reference and the payload are shown when there are any', () => {
		render(loaded([event({ trace_id: 'corr-1', payload: { role: 'admin' } })]));
		expect(text()).toContain('ref: corr-1');
		button('Show details')!.click();
		flushSync();
		expect(target.querySelector('pre')!.textContent).toContain('"role": "admin"');
		expect(button('Hide details')).toBeDefined();
	});
});

describe('ActivityTimeline: request rows (ADR 0087)', () => {
	const request = (over: Partial<ActivityDto> = {}) =>
		event({
			id: 'r-1',
			event_type: 'api.write',
			payload: { method: 'PATCH', route: 'PATCH /v1/imports/inbox/{rowId}', status: 200 },
			...over
		});

	it('a request row reads in plain English beside an event row, with its own icon', () => {
		render(loaded([request(), event()]));
		expect(text()).toContain('Updated import inbox');
		expect(text()).toContain('identity.user.role assigned');
		expect(text()).not.toContain('api.write');
		const icons = [...target.querySelectorAll('li svg')].map((s) => s.getAttribute('class'));
		expect(new Set(icons).size).toBe(2);
	});

	it('a refused request wears the Failed badge and a known code, never an unknown one', () => {
		render(
			loaded([
				request({
					succeeded: false,
					payload: { method: 'POST', route: 'POST /v1/leads', status: 409, code: 'duplicate_phone' }
				}),
				request({
					id: 'r-2',
					succeeded: false,
					payload: { method: 'POST', route: 'POST /v1/leads', status: 500, code: 'pq_table_leads' }
				})
			])
		);
		expect(text().match(/Did not go through/g)).toHaveLength(2);
		expect(text()).not.toContain('pq_table_leads');
		expect(text()).not.toContain('duplicate_phone');
	});

	it('a support row with no name says LeadKart support', () => {
		render(loaded([request({ by_support: true })]));
		expect(text()).toContain('LeadKart support');
	});
});

describe('ActivityTimeline: keyset pages', () => {
	it('Load more is offered when Go has another page, and reads the next one', () => {
		const fetchNextPage = vi.fn();
		render(loaded([event()], 'cursor-2'), fetchNextPage);
		button('Load more')!.click();
		expect(fetchNextPage).toHaveBeenCalledTimes(1);
	});

	it('no Load more on the last page, and no claim that only the latest events are shown', () => {
		render(loaded([event(), event({ id: 'e-2' })], null));
		expect(button('Load more')).toBeUndefined();
		expect(text()).not.toContain('Showing the latest');
	});
});
