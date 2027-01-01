import type { InfiniteListState } from '#lib/hooks/use-infinite-list.svelte.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import ActivityTimeline from '#lib/features/audit/components/ActivityTimeline.svelte';
import type { ActivityDto, ActivityListResponse } from '#lib/features/audit/schemas.ts';
import { activityOf } from '../../support/activity.ts';
import { AuthError, NetworkError, NotFoundError } from '#lib/api/api-errors.ts';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

const event = (over: Partial<ActivityDto> = {}): ActivityDto =>
	activityOf({ id: 'e-1', event_type: 'identity.user.role_assigned', ...over });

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
function listOf(query: Query, fetchNextPage = vi.fn(), extra: object = {}) {
	return fakeInfiniteList({
		query: { ...query, fetchNextPage },
		get items() {
			return query.data?.items ?? [];
		},
		get state(): InfiniteListState {
			return 'ready';
		},
		error: null,
		isFetching: false,
		isFetchingNextPage: false,
		hasNextPage: Boolean(query.data?.next_cursor),
		truncated: false,
		...extra
	});
}

function render(query: Query, fetchNextPage = vi.fn(), extra: object = {}) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ActivityTimeline, {
		target,
		props: { list: listOf(query, fetchNextPage, extra) }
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
			payload: { method: 'PATCH', route: 'PATCH /api/v1/imports/inbox/{rowId}', status: 200 },
			...over
		});

	it('a request row reads in plain English beside an event row, with its own icon', () => {
		render(loaded([request(), event()]));
		expect(text()).toContain('Edited an import inbox row');
		expect(text()).toContain('identity.user.role assigned');
		expect(text()).not.toContain('api.write');
		const icons = [...target.querySelectorAll('li svg')].map((s) => s.getAttribute('class'));
		expect(new Set(icons).size).toBe(2);
	});

	it('an export row words the list, its rows and its format', () => {
		render(
			loaded([
				request({
					event_type: 'api.export',
					payload: {
						method: 'GET',
						route: 'GET /api/v1/exports/{id}/file',
						export_route: 'POST /api/v1/purchase/job-work-returns/export',
						rows: 12,
						format: 'json'
					}
				})
			])
		);
		expect(text()).toContain('Exported the ITC-04 return: 12 rows, Portal JSON');
	});

	const refused = (id: string, payload: Record<string, unknown>) =>
		request({
			id,
			succeeded: false,
			payload: { method: 'POST', route: 'POST /api/v1/crm/leads', ...payload }
		});

	it('a refused request wears the Failed badge and says why when the code is known', () => {
		render(loaded([refused('r-1', { status: 409, code: 'duplicate_phone' })]));
		expect(text().match(/Did not go through/g)).toHaveLength(1);
		expect(text()).toContain('Another lead already has this mobile number.');
		expect(text()).not.toContain('duplicate_phone');
	});

	it('an unknown code is never shown, and Go\u2019s text never is', () => {
		render(loaded([refused('r-1', { status: 500, code: 'pq_table_leads' })]));
		expect(text()).toContain('Did not go through');
		expect(text()).not.toContain('pq_table_leads');
	});

	it('a refusal before routing says it was turned away, and a summary row counts the rest', () => {
		render(loaded([refused('r-1', { stage: 'before_routing', suppressed: 7 })]));
		expect(text()).toContain('Turned away before it was processed.');
		expect(text()).toContain('7 more like it were refused in the same minute.');
	});

	it('a request row offers no raw payload (ids and tier flags stay out of the page)', () => {
		render(
			loaded([
				request({ payload: { method: 'POST', route: 'POST /api/v1/crm/leads', is_platform: true } })
			])
		);
		expect(button('Show details')).toBeUndefined();
		expect(text()).not.toContain('is_platform');
	});

	it('a route Go no longer serves reads as its method\u2019s generic line, never the raw route', () => {
		render(
			loaded([
				request({ payload: { method: 'PATCH', route: 'PATCH /api/v1/gone/{id}', status: 200 } })
			])
		);
		expect(text()).toContain('Updated a record');
		expect(text()).not.toContain('/gone');
	});

	it('one refusal like it is singular', () => {
		render(loaded([refused('r-1', { stage: 'before_routing', suppressed: 1 })]));
		expect(text()).toContain('1 more like it was refused in the same minute.');
	});

	it('a support row with no name says LeadKart support', () => {
		render(loaded([request({ by_support: true })]));
		expect(text()).toContain('LeadKart support');
	});
});

describe('ActivityTimeline: keyset pages', () => {
	it('an empty page with more to come is not "No activity": Keep searching reads on', () => {
		const keepSearching = vi.fn();
		render(loaded([], 'cursor-2'), vi.fn(), { paused: true, keepSearching });
		expect(text()).not.toContain('No activity');
		button('Keep searching')!.click();
		expect(keepSearching).toHaveBeenCalledTimes(1);
	});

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
