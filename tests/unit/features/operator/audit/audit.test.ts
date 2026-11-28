/**
 * The platform-access trail (ADR 0076 P4/P5): `GET /api/v1/platform/audit/access`, gated by
 * `platform.audit.view`. Gateway shape, cursor paging and the display view model.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { listPlatformAccess } from '#lib/features/operator/audit/api.ts';
import { platformAccessSchema } from '#lib/features/operator/audit/schemas.ts';
import {
	accessFilters,
	accessKind,
	accessOutcome,
	routeSummary
} from '#lib/features/operator/audit/view-models.ts';
import { fakePlatformAccess } from '../../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const ROW = fakePlatformAccess({
	id: '00000000-0000-4000-8000-0000000000a1',
	kind: 'read',
	operator_person_id: '00000000-0000-4000-8000-0000000000b1',
	tenant_id: '00000000-0000-4000-8000-0000000000c1',
	method: 'GET',
	route: 'GET /api/v1/users/{userId}',
	path_ids: { userId: '00000000-0000-4000-8000-0000000000d1' },
	status: 200,
	reason: 'Support ticket 4411',
	duration_ms: 12
});

const json = (body: unknown) =>
	new Response(JSON.stringify(body), {
		status: 200,
		headers: { 'content-type': 'application/json' }
	});

describe('listPlatformAccess', () => {
	it('reads the trail with the filters and the cursor, and answers a Page', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValue(json({ entries: [ROW], has_more: true, next_cursor: 'c2' }));
		vi.stubGlobal('fetch', fetchMock);
		const page = await listPlatformAccess({
			tenant: ROW.tenant_id,
			operator: ROW.operator_person_id,
			from: '2026-11-01T00:00:00Z',
			to: '2026-11-30T00:00:00Z',
			cursor: 'c1',
			page_size: 50
		});
		const url = new URL(String(fetchMock.mock.calls[0]![0]), 'http://x');
		expect(url.pathname).toBe('/api/v1/platform/audit/access');
		expect(Object.fromEntries(url.searchParams)).toEqual({
			tenant: ROW.tenant_id,
			operator: ROW.operator_person_id,
			from: '2026-11-01T00:00:00Z',
			to: '2026-11-30T00:00:00Z',
			cursor: 'c1',
			page_size: '50'
		});
		expect(page).toEqual({ items: [ROW], has_more: true, next_cursor: 'c2' });
	});

	it('the last page has no cursor', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ entries: [], has_more: false })));
		await expect(listPlatformAccess({})).resolves.toEqual({
			items: [],
			has_more: false,
			next_cursor: undefined
		});
	});

	it('a row without a reason is a contract break, not an empty cell', async () => {
		const { reason: _reason, ...bad } = ROW;
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ entries: [bad], has_more: false })));
		await expect(listPlatformAccess({})).rejects.toThrow();
	});
});

describe('platformAccessSchema', () => {
	it('path_ids is optional', () => {
		const { path_ids: _ids, ...row } = ROW;
		expect(platformAccessSchema.safeParse(row).success).toBe(true);
	});
});

describe('view model', () => {
	it('names the kind and flags a write', () => {
		expect(accessKind('read')).toEqual({ label: 'Read', variant: 'neutral' });
		expect(accessKind('write')).toEqual({ label: 'Write', variant: 'warning' });
	});

	it('an outcome is ok below 400, refused at 4xx and failed at 5xx', () => {
		expect(accessOutcome(200).variant).toBe('success');
		expect(accessOutcome(404).variant).toBe('warning');
		expect(accessOutcome(500).variant).toBe('danger');
		expect(accessOutcome(403).label).toBe('403');
	});

	it('shows the route pattern without the verb and API prefix', () => {
		expect(routeSummary('GET /api/v1/users/{userId}')).toBe('/users/{userId}');
		expect(routeSummary('/weird')).toBe('/weird');
	});

	it('the filters Go takes: the company, and the picked days as [from, to)', () => {
		expect(accessFilters('', { start: '', end: '' })).toEqual({
			tenant: null,
			from: undefined,
			to: undefined
		});
		expect(accessFilters('t1', { start: '2026-11-10', end: '2026-11-12' })).toEqual({
			tenant: 't1',
			from: new Date(2026, 10, 10).toISOString(),
			to: new Date(2026, 10, 13).toISOString()
		});
	});
});
