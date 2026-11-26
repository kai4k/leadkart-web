import { afterEach, describe, expect, it, vi } from 'vitest';
import { getCompanySettings, patchCompanySettings } from '#lib/features/company-settings/api.ts';
import { ConflictError } from '#lib/api/errors.ts';
import { settingsFixture } from './fixtures.ts';

afterEach(() => vi.unstubAllGlobals());

function answer(status: number, body: unknown) {
	const fetchMock = vi.fn().mockResolvedValue(
		new Response(JSON.stringify(body), {
			status,
			headers: { 'content-type': 'application/json' }
		})
	);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

describe('company settings gateway', () => {
	it("reads the policy from Go's /company/commerce-settings", async () => {
		const fetchMock = answer(200, settingsFixture());
		const settings = await getCompanySettings();
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/company/commerce-settings');
		expect(settings.version).toBe(3);
		expect(settings.policy.doc.invoice_prefix).toBe('INV');
	});

	it('a policy that drifted from the contract is an error, not a half-read form', async () => {
		answer(200, { version: 1 });
		await expect(getCompanySettings()).rejects.toThrow();
	});

	it('saves with the version the form was loaded at, and answers the policy after the change', async () => {
		const after = settingsFixture({ version: 4 });
		const fetchMock = answer(200, after);
		const saved = await patchCompanySettings({
			expected_version: 3,
			changes: { pricing: { discount_max_bps: 1500 } },
			reason: undefined
		});
		const [path, init] = fetchMock.mock.calls[0]!;
		expect(path).toBe('/api/v1/company/commerce-settings');
		expect(init.method).toBe('PATCH');
		expect(JSON.parse(init.body)).toEqual({
			expected_version: 3,
			changes: { pricing: { discount_max_bps: 1500 } }
		});
		expect(saved?.version).toBe(4);
	});

	it('sends the reason a tax change needs', async () => {
		const fetchMock = answer(200, settingsFixture({ version: 4 }));
		await patchCompanySettings({
			expected_version: 3,
			changes: { doc: { invoice_prefix: 'LK' } },
			reason: 'New financial year series'
		});
		expect(JSON.parse(fetchMock.mock.calls[0]![1].body).reason).toBe('New financial year series');
	});

	it('a stale version is a conflict the caller can read', async () => {
		answer(409, { error: 'settings_version_conflict', current_version: 5 });
		await expect(
			patchCompanySettings({
				expected_version: 3,
				changes: { pricing: { discount_enabled: false } }
			})
		).rejects.toBeInstanceOf(ConflictError);
	});
});
