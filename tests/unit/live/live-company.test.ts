import { describe, expect, it } from 'vitest';
import type { Api, ApiAnswer, Method } from '../../live/api.ts';
import {
	ensureCompany,
	ensureDrugLicence,
	ensureSellingDetails,
	slugOf
} from '../../live/live-company.ts';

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
	it('adapts to a hand-edited company: a PAN it holds is kept and the GSTIN is built on it, in the state it holds', async () => {
		const go = fakeCompany({
			pan_number: 'BBBBB1234B',
			admin_phone: '+919812345678',
			admin_address: {
				street: '9 Mill Road',
				city: 'Ludhiana',
				state: 'Punjab',
				state_code: '03',
				pincode: '141001'
			}
		});
		await ensureSellingDetails(go.api, 't1', noSleep);
		expect(go.calls.map((c) => c.call)).toEqual([
			'GET /api/v1/tenants/t1',
			'PATCH /api/v1/tenants/t1/statutory'
		]);
		// Go refuses a PAN that is not the one inside the GSTIN (gstin_pan_mismatch)
		expect(go.tenant.gst_number).toMatch(/^03BBBBB1234B1Z[0-9A-Z]$/);
		expect(go.tenant.pan_number).toBe('BBBBB1234B');
	});

	it('takes the state from a GSTIN the company holds, naming it as the table does', async () => {
		const go = fakeCompany({ gst_number: '29AAPFU0939F1ZV' });
		await ensureSellingDetails(go.api, 't1', noSleep);
		expect(go.calls.map((c) => c.call)).toEqual([
			'GET /api/v1/tenants/t1',
			'PATCH /api/v1/tenants/t1/admin-contact'
		]);
		expect(go.calls[1]?.body).toMatchObject({
			phone: '+919812345678',
			address: { state: 'Karnataka', state_code: '29' }
		});
	});

	it('builds the GSTIN of a company in Ladakh on its state code', async () => {
		const go = fakeCompany({ admin_address: { state: 'Ladakh', state_code: '38' } });
		await ensureSellingDetails(go.api, 't1', noSleep);
		expect(go.tenant.gst_number).toMatch(/^38/);
	});

	it('fails before writing anything, naming the fix, when what the company holds cannot be built on', async () => {
		for (const [start, fix] of [
			[{ pan_number: 'not-a-pan' }, /PAN/],
			[{ admin_address: { state_code: '45' } }, /state code/],
			[{ admin_address: { pincode: '12' } }, /pincode/],
			[{ admin_phone: '98123' }, /phone/]
		] as const) {
			const go = fakeCompany(start);
			await expect(ensureSellingDetails(go.api, 't1', noSleep)).rejects.toThrow(fix);
			expect(go.calls.map((c) => c.call)).toEqual(['GET /api/v1/tenants/t1']);
		}
	});

	it('says what was written, and how to finish, when the second write is refused', async () => {
		const go = fakeCompany();
		const refuse: Api = (method, path, body) =>
			method === 'PATCH' && path.endsWith('/admin-contact')
				? Promise.resolve({ status: 422, body: { error: 'validation_failed' } })
				: go.api(method, path, body);
		await expect(ensureSellingDetails(refuse, 't1', noSleep)).rejects.toThrow(
			/GSTIN was written.*Settings/s
		);
		expect(go.calls.map((c) => c.call)).toEqual([
			'GET /api/v1/tenants/t1',
			'PATCH /api/v1/tenants/t1/statutory'
		]);
	});

	it('reads a held state name whatever its case, and writes the state code of that name', async () => {
		const go = fakeCompany({
			gst_number: '03AAPFU0939F1ZV',
			admin_address: { street: '1 Road', city: 'Ludhiana', state: 'pUNJAB', pincode: '141001' }
		});
		await ensureSellingDetails(go.api, 't1', noSleep);
		expect(go.calls[1]?.body).toMatchObject({ address: { state: 'Punjab', state_code: '03' } });

		const bare = fakeCompany({ admin_address: { state: 'KARNATAKA' } });
		await ensureSellingDetails(bare.api, 't1', noSleep);
		expect(bare.tenant.gst_number).toMatch(/^29AAPFU0939F1Z/);
		expect((bare.tenant.admin_address as Record<string, string>).state_code).toBe('29');
	});

	it('never falls back to 27 for a state name it does not know, nor for one the GSTIN contradicts', async () => {
		for (const start of [
			{ admin_address: { state: 'Atlantis' } },
			{ gst_number: '29AAPFU0939F1ZV', admin_address: { state: 'Atlantis' } },
			{ gst_number: '29AAPFU0939F1ZV', admin_address: { state: 'Punjab' } }
		]) {
			const go = fakeCompany(start);
			await expect(ensureSellingDetails(go.api, 't1', noSleep)).rejects.toThrow(/state/);
			expect(go.calls.map((c) => c.call)).toEqual(['GET /api/v1/tenants/t1']);
		}
	});

	it('leaves the company as it was, and says so, when the first write is refused', async () => {
		const go = fakeCompany();
		const refuse: Api = (method, path, body) =>
			method === 'PATCH' && path.endsWith('/statutory')
				? Promise.resolve({ status: 422, body: { error: 'validation_failed' } })
				: go.api(method, path, body);
		await expect(ensureSellingDetails(refuse, 't1', noSleep)).rejects.toThrow(
			/Nothing was written.*Settings/s
		);
		expect(go.calls.map((c) => c.call)).toEqual(['GET /api/v1/tenants/t1']);
		expect(go.tenant.gst_number).toBeUndefined();
	});
});

describe('ensureDrugLicence', () => {
	function fakeLicences(items: Array<{ status: string }>) {
		const calls: Array<{ call: string; body?: unknown }> = [];
		const api: Api = (method: Method, path: string, body?: unknown) => {
			calls.push({ call: `${method} ${path}`, body });
			return Promise.resolve(
				method === 'GET' ? ok({ items, has_more: false }) : { status: 201, body: { id: 'l1' } }
			);
		};
		return { api, calls };
	}

	it('gives a company without an active licence one, so it can invoice', async () => {
		for (const items of [[], [{ status: 'expired' }, { status: 'inactive' }]]) {
			const go = fakeLicences(items);
			await ensureDrugLicence(go.api, 't1', noSleep);
			expect(go.calls.map((c) => c.call)).toEqual([
				'GET /api/v1/tenants/t1/drug-licences',
				'POST /api/v1/tenants/t1/drug-licences'
			]);
			expect(go.calls[1]?.body).toMatchObject({ forms: ['20B', '21B'] });
		}
	});

	it('adds nothing when the company holds an active licence', async () => {
		const go = fakeLicences([{ status: 'active' }]);
		await ensureDrugLicence(go.api, 't1', noSleep);
		expect(go.calls.map((c) => c.call)).toEqual(['GET /api/v1/tenants/t1/drug-licences']);
	});
});
