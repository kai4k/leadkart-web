import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	addBankAccount,
	getCompanySettings,
	patchCompanySettings,
	updateBankAccount
} from '#lib/features/company-settings/api.ts';
import { ConflictError } from '#lib/api/api-errors.ts';
import { settingsFixture } from './company-settings-fixtures.ts';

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

	it('an account added answers the account, or just its id when the caller may not read it back (RCV-I10)', async () => {
		const id = '00000000-0000-4000-8000-000000000001';
		const body = {
			name: 'HDFC',
			bank: 'HDFC Bank',
			ifsc: 'HDFC0001234',
			account_number: '123456789'
		};
		answer(201, { id });
		await expect(addBankAccount(body)).resolves.toEqual({ id });
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
		await expect(addBankAccount(body)).resolves.toBeNull();
	});

	it('an account is changed with a PUT of the whole record, the number typed again (RCV-M17)', async () => {
		const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
		vi.stubGlobal('fetch', fetchMock);
		await updateBankAccount('00000000-0000-4000-8000-000000000001', {
			name: 'HDFC',
			bank: 'HDFC Bank',
			ifsc: 'HDFC0001234',
			account_number: '123456789'
		});
		expect(fetchMock.mock.calls[0]![0]).toBe(
			'/api/v1/company/bank-accounts/00000000-0000-4000-8000-000000000001'
		);
		expect(fetchMock.mock.calls[0]![1].method).toBe('PUT');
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
