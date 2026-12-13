import { describe, expect, it } from 'vitest';
import {
	actorLine,
	eventTitle,
	isRequestRow,
	requestRow
} from '#lib/features/audit/view-models.ts';
import type { ActivityDto } from '#lib/features/audit/schemas.ts';

const row = (over: Partial<ActivityDto> = {}): ActivityDto => ({
	id: 'e-1',
	event_type: 'api.write',
	actor_id: null,
	actor_name: null,
	by_support: false,
	occurred_at: '2026-12-13T10:00:00Z',
	succeeded: true,
	failure_reason: null,
	trace_id: null,
	payload: {},
	...over
});
const write = (method: string, route: string, extra: Record<string, unknown> = {}) =>
	row({ payload: { method, route: `${method} ${route}`, status: 200, ...extra } });

describe('isRequestRow', () => {
	it('is the edge row, not a domain event', () => {
		expect(isRequestRow(row())).toBe(true);
		expect(isRequestRow(row({ event_type: 'crm.lead_created.v1' }))).toBe(false);
	});
});

describe('requestRow title: verb from the method, noun from the route', () => {
	it.each([
		['PATCH', '/v1/imports/inbox/{rowId}', 'Updated import inbox'],
		['POST', '/v1/leads', 'Submitted leads'],
		['PUT', '/v1/products/{productId}/rate-card', 'Updated rate card'],
		['DELETE', '/v1/leads/{leadId}/reminders/{id}', 'Removed reminders'],
		['POST', '/v1/auth/sign_in', 'Submitted sign in'],
		['POST', '/v1/{x}', 'Submitted request']
	])('%s %s reads "%s"', (method, route, title) => {
		expect(requestRow(write(method, route)).title).toBe(title);
	});

	it('a method it does not know is a plain change; no route is a plain request', () => {
		expect(requestRow(write('OPTIONS', '/v1/leads')).title).toBe('Changed leads');
		expect(requestRow(row()).title).toBe('Changed request');
	});
});

describe('requestRow refusals', () => {
	it('carries the problem code of a refusal, only from a refusal', () => {
		const refused = row({
			succeeded: false,
			payload: { method: 'POST', route: 'POST /v1/leads', status: 409, code: 'duplicate_phone' }
		});
		expect(requestRow(refused).code).toBe('duplicate_phone');
		expect(
			requestRow(write('POST', '/v1/leads', { code: 'duplicate_phone' })).code
		).toBeUndefined();
	});

	it('ignores a code that is not a string', () => {
		const refused = row({
			succeeded: false,
			payload: { method: 'POST', route: 'POST /v1/x', code: 7 }
		});
		expect(requestRow(refused).code).toBeUndefined();
	});

	it('names a refusal before routing', () => {
		const early = row({
			succeeded: false,
			payload: { method: 'PATCH', route: 'PATCH /v1/leads/{id}', stage: 'before_routing' }
		});
		expect(requestRow(early).early).toBe(true);
		expect(requestRow(write('PATCH', '/v1/leads/{id}')).early).toBe(false);
	});
});

describe('eventTitle and actorLine', () => {
	it('an event reads as its action; a request row as its request', () => {
		expect(eventTitle(row({ event_type: 'identity.user.role_assigned' }))).toBe(
			'identity.user.role assigned'
		);
		expect(eventTitle(write('PATCH', '/v1/imports/inbox/{rowId}'))).toBe('Updated import inbox');
	});

	it('names the actor when Go does, LeadKart support when it marks one, else nobody', () => {
		expect(actorLine(row({ actor_name: 'Asha Rao' }))).toBe('Asha Rao');
		expect(actorLine(row({ by_support: true }))).toBe('LeadKart support');
		expect(actorLine(row())).toBeUndefined();
	});
});
