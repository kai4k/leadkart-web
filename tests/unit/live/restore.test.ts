import { describe, expect, it, vi } from 'vitest';
import { restoreTenantProfile, type Api, type ApiAnswer } from '../../live/restore.ts';

const TENANT = '00000000-0000-4000-8000-000000000001';
const VALUES = { legal_name: 'Acme Pharma Pvt Ltd', display_name: 'Acme Pharma' };

/** An API that answers per call from a script, and remembers what it was asked. */
function scripted(answers: Record<string, ApiAnswer[]>) {
	const seen: Array<{ method: string; path: string; body?: unknown }> = [];
	const api: Api = (method, path, body) => {
		seen.push({ method, path, body });
		const queue = answers[`${method} ${path}`];
		const next = queue?.shift();
		if (!next) throw new Error(`unscripted ${method} ${path}`);
		return Promise.resolve(next);
	};
	return { api, seen };
}

const caps: ApiAnswer = { status: 200, body: { tenant_id: TENANT } };
const tenant = (version: number): ApiAnswer => ({ status: 200, body: { version } });

describe('restoreTenantProfile: the live cleanup goes through the API, not the page that may have failed', () => {
	it('reads the tenant and its version, then PATCHes the profile against that version', async () => {
		const { api, seen } = scripted({
			'GET /api/v1/auth/me/capabilities': [caps],
			[`GET /api/v1/tenants/${TENANT}`]: [tenant(7)],
			[`PATCH /api/v1/tenants/${TENANT}/profile`]: [{ status: 200, body: {} }]
		});
		await restoreTenantProfile(api, VALUES);
		expect(seen.at(-1)).toEqual({
			method: 'PATCH',
			path: `/api/v1/tenants/${TENANT}/profile`,
			body: { ...VALUES, expected_version: 7 }
		});
	});

	it('waits out a 429 for the Retry-After Go sent, then goes on', async () => {
		const sleep = vi.fn(() => Promise.resolve());
		const { api } = scripted({
			'GET /api/v1/auth/me/capabilities': [{ status: 429, retryAfterSeconds: 3, body: {} }, caps],
			[`GET /api/v1/tenants/${TENANT}`]: [tenant(1)],
			[`PATCH /api/v1/tenants/${TENANT}/profile`]: [{ status: 204, body: null }]
		});
		await restoreTenantProfile(api, VALUES, { sleep });
		expect(sleep).toHaveBeenCalledWith(3000);
	});

	it('a 409 tenant_version_conflict is retried at the current_version it names', async () => {
		const { api, seen } = scripted({
			'GET /api/v1/auth/me/capabilities': [caps],
			[`GET /api/v1/tenants/${TENANT}`]: [tenant(2)],
			[`PATCH /api/v1/tenants/${TENANT}/profile`]: [
				{ status: 409, body: { error: 'tenant_version_conflict', current_version: 5 } },
				{ status: 200, body: {} }
			]
		});
		await restoreTenantProfile(api, VALUES);
		expect(
			seen.filter((c) => c.method === 'PATCH').map((c) => asBody(c.body).expected_version)
		).toEqual([2, 5]);
	});

	it('gives up after its tries and says which call failed', async () => {
		const sleep = vi.fn(() => Promise.resolve());
		const limited: ApiAnswer = { status: 429, body: {} };
		const { api } = scripted({
			'GET /api/v1/auth/me/capabilities': [limited, limited, limited]
		});
		await expect(restoreTenantProfile(api, VALUES, { attempts: 3, sleep })).rejects.toThrow(
			/GET \/api\/v1\/auth\/me\/capabilities answered 429/
		);
	});

	it('any other refusal fails at once', async () => {
		const { api, seen } = scripted({
			'GET /api/v1/auth/me/capabilities': [{ status: 401, body: {} }]
		});
		await expect(restoreTenantProfile(api, VALUES)).rejects.toThrow(/401/);
		expect(seen).toHaveLength(1);
	});
});

const asBody = (v: unknown) => v as { expected_version: number };
