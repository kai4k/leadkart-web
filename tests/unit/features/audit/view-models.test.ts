import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import en from '../../../../src/lib/i18n/locales/en.json';
import { activityRow, NOUN_STOP_WORDS } from '#lib/features/audit/view-models.ts';
import type { ActivityDto } from '#lib/features/audit/schemas.ts';
import { activityOf } from '../../../support/activity.ts';

const request = (method: string, route: string, extra: Partial<ActivityDto> = {}, p = {}) =>
	activityOf({
		event_type: 'api.write',
		payload: { method, route: `${method} ${route}`, status: 200, ...p },
		...extra
	});
const sentence = (ev: ActivityDto) => {
	const r = activityRow(ev).request!;
	return { verb: r.verbKey, noun: r.noun };
};

describe('activityRow kind', () => {
	it.each(['api.write', 'platform.scope.write', 'platform.scope.read'])(
		'%s is a request row',
		(a) => {
			expect(activityRow(activityOf({ event_type: a })).kind).toBe('request');
		}
	);

	it('a domain event is an event, titled by its action', () => {
		const row = activityRow(activityOf({ event_type: 'identity.user.role_assigned' }));
		expect(row).toMatchObject({ kind: 'event', title: 'identity.user.role assigned' });
		expect(row.request).toBeUndefined();
	});
});

describe('request sentence: verb from the method, noun from the route', () => {
	it.each([
		[
			'PATCH',
			'/api/v1/imports/inbox/{rowId}',
			'audit.request.updated',
			{ key: 'audit.request.nouns.importInbox' }
		],
		['POST', '/api/v1/leads', 'audit.request.submitted', { text: 'leads' }],
		[
			'PUT',
			'/api/v1/products/{productId}/rate-card',
			'audit.request.updated',
			{ text: 'rate card' }
		],
		[
			'DELETE',
			'/api/v1/leads/{leadId}/reminders/{id}',
			'audit.request.removed',
			{ text: 'reminders' }
		],
		['GET', '/api/v1/leads', 'audit.request.viewed', { text: 'leads' }],
		['POST', '/api/v1/auth/sign_in', 'audit.request.submitted', { text: 'sign in' }],
		['POST', '/api/v1/{x}', 'audit.request.submitted', { key: 'audit.request.nouns.request' }],
		['OPTIONS', '/api/v1/leads', 'audit.request.changed', { text: 'leads' }],
		[
			'POST',
			'/api/v1/imports/inbox/{rowId}/dismiss',
			'audit.request.dismissed',
			{ key: 'audit.request.nouns.importInbox' }
		],
		[
			'POST',
			'/api/v1/imports/inbox/{rowId}/retry',
			'audit.request.retried',
			{ key: 'audit.request.nouns.importInbox' }
		],
		['POST', '/api/v1/inventory/products/bulk', 'audit.request.imported', { text: 'products' }],
		[
			'POST',
			'/api/v1/inventory/products/bulk/retry',
			'audit.request.importRetried',
			{ text: 'products' }
		],
		[
			'POST',
			'/api/v1/notifications/{notificationId}/dismiss',
			'audit.request.dismissed',
			{ text: 'notifications' }
		],
		[
			'POST',
			'/api/v1/permission-requests/{id}/deny',
			'audit.request.denied',
			{ text: 'permission requests' }
		]
	])('%s %s', (method, route, verb, noun) => {
		expect(sentence(request(method, route))).toEqual({ verb, noun });
	});

	it('no route is a plain request', () => {
		expect(sentence(activityOf({ event_type: 'api.write', payload: {} }))).toEqual({
			verb: 'audit.request.changed',
			noun: { key: 'audit.request.nouns.request' }
		});
	});
});

describe('refusals', () => {
	const refused = (p: Record<string, unknown>) =>
		request('POST', '/api/v1/leads', { succeeded: false }, p);

	it('carries the problem code of a refusal only', () => {
		expect(activityRow(refused({ code: 'duplicate_phone' })).request!.code).toBe('duplicate_phone');
		expect(
			activityRow(request('POST', '/api/v1/leads', {}, { code: 'x_y' })).request!.code
		).toBeUndefined();
		expect(activityRow(refused({ code: 7 })).request!.code).toBeUndefined();
	});

	it('names a refusal before routing, and a summary row\u2019s count', () => {
		expect(activityRow(refused({ stage: 'before_routing', suppressed: 4 })).request).toMatchObject({
			early: true,
			suppressed: 4
		});
		expect(activityRow(refused({})).request).toMatchObject({ early: false, suppressed: 0 });
		expect(activityRow(refused({ suppressed: 0 })).request!.suppressed).toBe(0);
	});
});

describe('who did it', () => {
	it('names the actor when Go does, LeadKart support when it marks one, else nobody', () => {
		expect(activityRow(activityOf({ actor_name: 'Asha Rao', by_support: true }))).toMatchObject({
			actorName: 'Asha Rao',
			bySupport: false
		});
		expect(activityRow(activityOf({ actor_name: null, by_support: true })).bySupport).toBe(true);
		expect(activityRow(activityOf({ actor_name: null, by_support: false }))).toMatchObject({
			actorName: undefined,
			bySupport: false
		});
	});
});

/** The sentence a reader gets: the verb's copy around the noun, from en.json. */
function titleOf(method: string, route: string): string {
	const r = activityRow(request(method, route)).request!;
	const at = (key: string) =>
		key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], en) as string;
	const noun = 'key' in r.noun ? at(r.noun.key) : r.noun.text;
	return at(r.verbKey).replace('{noun}', noun);
}

describe('every write route Go serves reads as a sentence', () => {
	const spec = parse(readFileSync('src/lib/api/generated/openapi.yaml', 'utf8')) as {
		paths: Record<string, Record<string, unknown>>;
	};
	const writes = Object.entries(spec.paths).flatMap(([path, ops]) =>
		['post', 'put', 'patch', 'delete'].filter((m) => m in ops).map((m) => [m.toUpperCase(), path])
	);

	it('walks the whole spec', () => {
		expect(writes.length).toBeGreaterThan(150);
	});

	it('has no empty title, no brace, and never a qualifier or an action as its noun', () => {
		const bad = writes.flatMap(([method, route]) => {
			const title = titleOf(method!, route!);
			const noun = title.split(' ').at(-1)!;
			const stop =
				NOUN_STOP_WORDS.includes(noun) ||
				NOUN_STOP_WORDS.includes(title.split(' ').slice(1).join(' '));
			return !title.trim() || title.includes('{') || stop
				? [`${method} ${route} -> "${title}"`]
				: [];
		});
		expect(bad).toEqual([]);
	});
});
