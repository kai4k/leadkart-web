import { describe, expect, it } from 'vitest';
import type { Api, ApiAnswer, Method } from '../../live/api.ts';
import { ensureCompany, slugOf } from '../../live/company.ts';

/** The suite's company fixture: found by name, activated when not active, registered when missing, never duplicated. */
const noSleep = { sleep: () => Promise.resolve() };
const ok = (body: unknown): ApiAnswer => ({ status: 200, body });

function fakeGo(tenants: Array<{ id: string; display_name: string; status: string }>) {
	const calls: string[] = [];
	const api: Api = (method: Method, path: string, body?: unknown) => {
		calls.push(`${method} ${path.split('?')[0]}`);
		if (method === 'GET') {
			const q = decodeURIComponent(/q=([^&]*)/.exec(path)?.[1] ?? '');
			return Promise.resolve(
				ok({ tenants: tenants.filter((t) => t.display_name.includes(q)), has_more: false })
			);
		}
		if (path.endsWith('/activate')) {
			const t = tenants.find((x) => path.includes(x.id));
			if (t) t.status = 'active';
			return Promise.resolve(ok({}));
		}
		const b = body as Record<string, string>;
		tenants.push({ id: 'new-id', display_name: b.display_name!, status: 'active' });
		return Promise.resolve({ status: 201, body: { tenant_id: 'new-id' } });
	};
	return { api, calls, tenants };
}

describe('slugOf', () => {
	it('lowercases and joins words with single hyphens', () => {
		expect(slugOf('Acme Pharma')).toBe('acme-pharma');
		expect(slugOf('  Acme & Sons -- Pharma! ')).toBe('acme-sons-pharma');
	});
});

describe('ensureCompany', () => {
	it('registers the company when a fresh database has none', async () => {
		const go = fakeGo([]);
		expect(await ensureCompany(go.api, 'Acme Pharma', noSleep)).toBe('new-id');
		expect(go.calls).toEqual(['GET /api/v1/platform/tenants', 'POST /api/v1/tenants']);
	});

	it('adds nothing when an active company of the name exists', async () => {
		const go = fakeGo([{ id: 'a1', display_name: 'Acme Pharma', status: 'active' }]);
		expect(await ensureCompany(go.api, 'Acme Pharma', noSleep)).toBe('a1');
		expect(go.calls).toEqual(['GET /api/v1/platform/tenants']);
	});

	it('activates a company that is not active, and registers no second one', async () => {
		const go = fakeGo([{ id: 's1', display_name: 'Acme Pharma', status: 'suspended' }]);
		expect(await ensureCompany(go.api, 'Acme Pharma', noSleep)).toBe('s1');
		expect(go.calls).toEqual(['GET /api/v1/platform/tenants', 'POST /api/v1/tenants/s1/activate']);
		expect(go.tenants[0]?.status).toBe('active');
	});

	it('does not take a company whose name only contains the name', async () => {
		const go = fakeGo([{ id: 'x', display_name: 'Acme Pharma Distributors', status: 'active' }]);
		expect(await ensureCompany(go.api, 'Acme Pharma', noSleep)).toBe('new-id');
	});
});
