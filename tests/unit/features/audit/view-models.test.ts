import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import en from '../../../../src/lib/i18n/locales/en.json';
import { activityRow, requestKey, whenChip } from '#lib/features/audit/view-models.ts';
import type { ActivityDto } from '#lib/features/audit/schemas.ts';
import { activityOf } from '../../../support/activity.ts';

const request = (method: string, route: string, extra: Partial<ActivityDto> = {}, p = {}) =>
	activityOf({
		event_type: 'api.write',
		payload: { method, route: `${method} ${route}`, status: 200, ...p },
		...extra
	});

/** en.json by its dotted key (the locale file is nested; svelte-i18n flattens it the same way). */
const copy = (key: string): string | undefined => {
	const flat = (o: object, prefix = ''): [string, unknown][] =>
		Object.entries(o).flatMap(([k, v]) =>
			typeof v === 'object' && v !== null ? flat(v, `${prefix}${k}.`) : [[`${prefix}${k}`, v]]
		);
	return flat(en).find(([k]) => k === key)?.[1] as string | undefined;
};
const sentence = (ev: ActivityDto) => copy(activityRow(ev).request!.key);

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

describe('requestKey', () => {
	it('is the method and the route pattern, without the API prefix and with params blanked', () => {
		expect(requestKey('PATCH', 'PATCH /api/v1/imports/inbox/{rowId}')).toBe(
			'audit.request.patch:/imports/inbox/{}'
		);
		expect(requestKey('post', '/api/v1/auth/login')).toBe('audit.request.post:/auth/login');
	});
});

describe('explicit copy for the routes that matter', () => {
	it.each([
		['POST', '/api/v1/imports/inbox/{rowId}/dismiss', 'Dismissed an import inbox row'],
		['PATCH', '/api/v1/imports/inbox/{rowId}', 'Edited an import inbox row'],
		['POST', '/api/v1/crm/customers/bulk', 'Imported customers'],
		['POST', '/api/v1/inventory/products/bulk/retry', 'Retried a product import row'],
		['POST', '/api/v1/auth/change-password', 'Changed their password'],
		['POST', '/api/v1/notifications/read-all', 'Marked all notifications read'],
		['POST', '/api/v1/permission-requests/{requestId}/approve', 'Approved a permission request']
	])('%s %s', (method, route, title) => {
		expect(sentence(request(method!, route!))).toBe(title);
	});

	it('a route with no copy falls back to its method, never the raw route', () => {
		const row = activityRow(request('POST', '/api/v1/gone/{id}/thing')).request!;
		expect(copy(row.key)).toBeUndefined();
		expect(row.fallbackKey).toBe('audit.request.fallback.post');
		expect(copy('audit.request.fallback.post')).toBe('Made a change');
		expect(copy('audit.request.fallback.patch')).toBe('Updated a record');
		expect(copy('audit.request.fallback.put')).toBe('Updated a record');
		expect(copy('audit.request.fallback.delete')).toBe('Removed a record');
		expect(activityRow(request('GET', '/x')).request!.fallbackKey).toBe(
			'audit.request.fallback.get'
		);
		expect(activityRow(request('OPTIONS', '/x')).request!.fallbackKey).toBe(
			'audit.request.fallback.other'
		);
		expect(
			activityRow(activityOf({ event_type: 'api.write', payload: {} })).request!.fallbackKey
		).toBe('audit.request.fallback.other');
	});
});

describe('refusals', () => {
	const refused = (p: Record<string, unknown>) =>
		request('POST', '/api/v1/crm/leads', { succeeded: false }, p);

	it('carries the problem code of a refusal only', () => {
		expect(activityRow(refused({ code: 'duplicate_phone' })).request!.code).toBe('duplicate_phone');
		expect(
			activityRow(request('POST', '/api/v1/crm/leads', {}, { code: 'x_y' })).request!.code
		).toBeUndefined();
		expect(activityRow(refused({ code: 7 })).request!.code).toBeUndefined();
	});

	it('names a refusal before routing, and a summary row’s count', () => {
		expect(activityRow(refused({ stage: 'before_routing', suppressed: 4 })).request).toMatchObject({
			early: true,
			suppressed: 4
		});
		expect(activityRow(refused({})).request).toMatchObject({ early: false, suppressed: 0 });
		expect(activityRow(refused({ suppressed: 0 })).request!.suppressed).toBe(0);
	});
});

describe('exports', () => {
	const asked = 'POST /api/v1/purchase/job-work-returns/export';
	const file = 'GET /api/v1/exports/{id}/file';
	const row = (route: string, payload: Record<string, unknown>, succeeded = true) =>
		activityOf({ event_type: 'api.export', succeeded, payload: { route, ...payload } });
	/** The sentence as the timeline words it: the list's name, then the values. */
	const read = (ev: ActivityDto) => {
		const { key, export: file } = activityRow(ev).request!;
		const values: Record<string, string> = {
			...file!.values,
			list: copy(file!.listKey) ?? copy('audit.export.name.fallback')!
		};
		return copy(key)!.replace(/\{(\w+)\}/g, (_, name: string) => values[name]!);
	};

	it('says what was asked for, and the format when the route takes one', () => {
		expect(read(row(asked, { method: 'POST' }))).toBe('Requested an export of the ITC-04 return');
		expect(read(row(asked, { method: 'POST', format: 'xlsx' }))).toBe(
			'Requested an export of the ITC-04 return, Excel'
		);
	});

	it('a download names the list by the route that asked, with its rows and format', () => {
		const got = (p: Record<string, unknown>) =>
			read(row(file, { method: 'GET', export_route: asked, ...p }));
		expect(got({ rows: 1234, format: 'json' })).toBe(
			'Exported the ITC-04 return: 1,234 rows, Portal JSON'
		);
		expect(got({ rows: 1, format: 'csv' })).toBe('Exported the ITC-04 return: 1 row, CSV');
		expect(got({ rows: 0 })).toBe('Exported the ITC-04 return: 0 rows');
	});

	it('a refused export says refused, never rows', () => {
		expect(read(row(asked, { method: 'POST', format: 'csv', code: 'x_y' }, false))).toBe(
			'Tried to export the ITC-04 return (refused)'
		);
		expect(read(row(file, { method: 'GET', rows: 5 }, false))).toBe(
			'Tried to export a list (refused)'
		);
		expect(activityRow(row(asked, { code: 'x_y' }, false)).request!.code).toBe('x_y');
	});

	it('a route with no name reads as a list, never the raw route', () => {
		expect(read(row('POST /api/v1/gone/export', { method: 'POST' }))).toBe(
			'Requested an export of a list'
		);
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

describe('the copy table tracks the spec, both ways', () => {
	const spec = parse(readFileSync('src/lib/api/generated/openapi.yaml', 'utf8')) as {
		paths: Record<string, Record<string, unknown>>;
	};
	const writes = Object.entries(spec.paths).flatMap(([path, ops]) =>
		['post', 'put', 'patch', 'delete']
			.filter((m) => m in ops)
			.map((m) => [m.toUpperCase(), path] as const)
	);

	it('walks the whole spec', () => {
		expect(writes.length).toBeGreaterThan(150);
	});

	it('every write operation has plain copy (a new Go route fails here until it is written)', () => {
		const missing = writes
			.filter(([m, p]) => !copy(requestKey(m, p))?.trim())
			.map(([m, p]) => `${m} ${p}`);
		expect(missing).toEqual([]);
	});

	it('the copy carries no braces, no route words and no developer notes', () => {
		const bad = writes
			.map(([m, p]) => [`${m} ${p}`, copy(requestKey(m, p)) ?? ''] as const)
			.filter(([, t]) => /[{}/⟨⟩]|Platform-only|canon/i.test(t) || !/^[A-Z]/.test(t));
		expect(bad).toEqual([]);
	});

	const exportNames = writes
		.filter(([m, p]) => m === 'POST' && p.endsWith('/export'))
		.map(([m, p]) => requestKey(m, p).replace('audit.request.', ''));

	it('every export route has a plain name, and no name is an orphan', () => {
		expect(exportNames.length).toBeGreaterThan(0);
		expect(Object.keys(en.audit.export.name).filter((k) => k !== 'fallback')).toEqual(exportNames);
	});

	it('has no orphan key: every audit.request key is a spec operation or a fallback', () => {
		const known = new Set(writes.map(([m, p]) => requestKey(m, p)));
		const keys = Object.keys(en.audit.request)
			.filter((k) => k !== 'fallback')
			.map((k) => `audit.request.${k}`);
		expect(keys.filter((k) => !known.has(k))).toEqual([]);
		expect(keys.length).toBe(known.size);
	});
});

describe('whenChip (review A-M16)', () => {
	it('reads a day range as the app shows a day, never the wire YYYY-MM-DD', () => {
		expect(whenChip({ start: '2026-12-01', end: '2026-12-05' })).toEqual({
			kind: 'between',
			start: '1 Dec 2026',
			end: '5 Dec 2026'
		});
		expect(whenChip({ start: '2026-12-01', end: '' })).toEqual({
			kind: 'from',
			start: '1 Dec 2026'
		});
		expect(whenChip({ start: '', end: '2026-12-05' })).toEqual({
			kind: 'until',
			end: '5 Dec 2026'
		});
		expect(whenChip({ start: '', end: '' })).toBeNull();
	});
});
