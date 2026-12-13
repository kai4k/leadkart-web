import { describe, expect, it } from 'vitest';
import type { Api, ApiAnswer, Method } from '../../live/api.ts';
import { ensureCompany, ensureSellingDetails, slugOf } from '../../live/company.ts';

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

describe('ensureSellingDetails', () => {
	/** Go's company record, as the PATCHes of the statutory IDs and the admin contact change it. */
	function fakeCompany(start: Record<string, unknown> = {}) {
		const calls: Array<{ call: string; body?: Record<string, unknown> }> = [];
		const tenant: Record<string, unknown> = { id: 't1', admin_address: {}, ...start };
		const api: Api = (method: Method, path: string, body?: unknown) => {
			calls.push({ call: `${method} ${path}`, body: body as Record<string, unknown> });
			if (method === 'PATCH' && path.endsWith('/statutory')) Object.assign(tenant, body as object);
			if (method === 'PATCH' && path.endsWith('/admin-contact')) {
				const b = body as { phone: string; address: Record<string, string> };
				Object.assign(tenant, { admin_phone: b.phone, admin_address: b.address });
			}
			return Promise.resolve(ok(tenant));
		};
		return { api, calls, tenant };
	}

	it('gives a company with neither a GSTIN nor a state both, so a quotation can be priced', async () => {
		const go = fakeCompany();
		await ensureSellingDetails(go.api, 't1', noSleep);
		expect(go.calls.map((c) => c.call)).toEqual([
			'GET /api/v1/tenants/t1',
			'PATCH /api/v1/tenants/t1/statutory',
			'PATCH /api/v1/tenants/t1/admin-contact'
		]);
		expect(go.tenant.gst_number).toMatch(/^27[A-Z]{5}\d{4}[A-Z]\d[A-Z][0-9A-Z]$/);
		expect((go.tenant.admin_address as Record<string, string>).state_code).toBe('27');
	});

	it('changes nothing in a company that has them, and keeps what else it holds when it adds one', async () => {
		const has = fakeCompany({
			gst_number: '27AAPFU0939F1ZV',
			admin_address: { state_code: '27', state: 'Maharashtra' }
		});
		await ensureSellingDetails(has.api, 't1', noSleep);
		expect(has.calls.map((c) => c.call)).toEqual(['GET /api/v1/tenants/t1']);

		const half = fakeCompany({
			gst_number: '27AAPFU0939F1ZV',
			pan_number: 'AAPFU0939F',
			admin_phone: '+919812345678',
			admin_address: { city: 'Pune' }
		});
		await ensureSellingDetails(half.api, 't1', noSleep);
		expect(half.calls.map((c) => c.call)).toEqual([
			'GET /api/v1/tenants/t1',
			'PATCH /api/v1/tenants/t1/admin-contact'
		]);
		expect(half.calls[1]?.body).toMatchObject({
			phone: '+919812345678',
			address: { city: 'Pune', state_code: '27' }
		});
	});
});
