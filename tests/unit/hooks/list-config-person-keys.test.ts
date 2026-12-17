/**
 * CLAUDE.md rule 10 for the list framework (review A-I3): a person, member, staff or company id never reaches the
 * address bar through a list config. The URL part of `ListConfig` is typed so a person key cannot be placed in it,
 * however the config is written (annotated, `satisfies`, `as`, a factory, imported): a filter on an owner, a team or a
 * requester is a page filter (`page`, `member: true`). `createListState` asserts the same at run time under dev and test,
 * for a config the type cannot see (an `any`).
 *
 * The type fixtures below are checked by `npm run check`: each `@ts-expect-error` fails the check if its line compiles.
 */
import { describe, expect, it, vi } from 'vitest';
import { createReactiveUrlPage } from '../helpers/reactive-page.svelte.ts';
import { inRoot } from './root.svelte.ts';

const state = vi.hoisted(() => ({ page: undefined as unknown as { url: URL; state: object } }));
vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
vi.mock('$app/state', () => ({
	get page() {
		return state.page;
	}
}));

import { isPersonKey, type ListConfig } from '#lib/components/data/list-config.ts';
import { createListState } from '#lib/hooks/use-list-state.svelte.ts';
import { OWNER_IN_URL } from './list-config-person-keys.fixture.ts';

type Stage = { stage: string | undefined };
const SORT = { options: [{ value: 'created:desc', label: 'Newest first' }] } as const;
const field = { type: 'string', label: 'Owner' } as const;

/** a config with a clean URL: the person filter is a page filter */
export const CLEAN: ListConfig<Stage, { owner: string | undefined }> = {
	key: 'crm.leads',
	fields: [],
	url: { stage: { type: 'string', label: 'Stage' } },
	accept: {},
	page: { owner: { type: 'string', label: 'Owner', member: true } },
	sort: SORT
};

const BASE = { key: 'crm.leads', fields: [], accept: {}, sort: SORT };
const owners = { type: 'string[]', label: 'Owners' } as const;
type Owners = { assignee_ids: string[] | undefined };
type Manager = { manager_id: string | undefined };
type Owner = { owner: string | undefined };
type Requester = { requester: string | undefined };
type Actor = { actor: string | undefined };
type CreatedBy = { created_by: string | undefined };
type AssignedTo = { assigned_to_id: string | undefined };
type Rep = { rep: string | undefined };

// @ts-expect-error an owner is a person: never a URL filter
export const ANNOTATED: ListConfig<Owner> = { ...BASE, url: { owner: field } };

// @ts-expect-error a person key beside typed filters is refused too
export const STRAY: ListConfig<Stage> = { ...BASE, url: { stage: field, owner: field } };

// @ts-expect-error assignee_ids are people
export const SATISFIES = { ...BASE, url: { assignee_ids: owners } } satisfies ListConfig<Owners>;

// @ts-expect-error a cast does not let a requester into the URL
export const CAST = { ...BASE, url: { requester: field } } as ListConfig<Requester>;

// @ts-expect-error a manager is a person, in a factory too
export const factory = (): ListConfig<Manager> => ({ ...BASE, url: { manager_id: field } });

// @ts-expect-error an actor is a person
export const ACTOR: ListConfig<Actor> = { ...BASE, url: { actor: field } };

// @ts-expect-error created_by is a person
export const CREATED_BY: ListConfig<CreatedBy> = { ...BASE, url: { created_by: field } };

// @ts-expect-error assigned_to_id is a person
export const ASSIGNED_TO: ListConfig<AssignedTo> = { ...BASE, url: { assigned_to_id: field } };

// @ts-expect-error a rep is a person
export const REP: ListConfig<Rep> = { ...BASE, url: { rep: field } };

export function imported() {
	// @ts-expect-error a config declared elsewhere with an owner in its URL is refused where it is used
	return createListState(OWNER_IN_URL);
}

describe('no person key in a list config URL', () => {
	it('isPersonKey knows a person key from a filter key', () => {
		expect(
			[
				'owner',
				'assignee_ids',
				'member_id',
				'requester',
				'tenant',
				'company',
				'reports_to',
				'x_person_id',
				'actor',
				'actor_id',
				'created_by',
				'created_by_id',
				'assigned_to',
				'assigned_to_id',
				'rep',
				'rep_id'
			].filter(isPersonKey)
		).toHaveLength(16);
		expect(
			['stage', 'status', 'state', 'placed_from', 'amount_min', 'city'].filter(isPersonKey)
		).toEqual([]);
	});

	it('createListState refuses a person key the type did not see (an any), under dev and test', () => {
		state.page = Object.assign(createReactiveUrlPage(new URL('http://x/leads')), { state: {} });
		const loose = { ...CLEAN, url: { owner: field } } as unknown as typeof CLEAN;
		expect(() => inRoot(() => createListState(loose))).toThrow(/owner/);
		const { dispose } = inRoot(() => createListState(CLEAN));
		dispose();
	});
});
