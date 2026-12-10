/**
 * Gateway for the company commerce policy (`/v1/company/commerce-settings`, ADR 0070). Types and Zod come
 * from the generated contract. HTTP shape and parse only: no business logic, no state.
 *
 * Inside a company an operator reads through the scope header the BFF adds (the same call); Go refuses
 * the write there (`tenant_scope_read_only`).
 */
import { api, type CreatedId, type LoadTransport } from '#lib/api/client.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	bankAccountSchema,
	companySettingsSchema,
	listBankAccountsSchema,
	type BankAccount,
	type BankAccountBody,
	type CompanySettings,
	type PatchCompanySettings
} from './schemas';

const PATH = '/v1/company/commerce-settings';

export function getCompanySettings(
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<CompanySettings> {
	return api.get(PATH, companySettingsSchema, { signal, via });
}

/**
 * Change the supplied settings, against the version the form was loaded at (409 `settings_version_conflict`
 * when it moved). Answers the policy after the change, or `null` for a 204 (Go sends the DTO).
 */
export function patchCompanySettings(body: PatchCompanySettings): Promise<CompanySettings | null> {
	return api.patchResource(PATH, body, companySettingsSchema);
}

// ── Bank accounts (`company_settings.read` or `orders.cheques.reconcile` to read; `company_settings.manage` to write) ──

const BANK_PATH = '/v1/company/bank-accounts';

/** A company has a handful of accounts: the first hundred, newest first. */
export async function listBankAccounts(
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<BankAccount[]> {
	return (
		await api.get(BANK_PATH, listBankAccountsSchema, { query: { page_size: 100 }, signal, via })
	).items;
}

export const addBankAccount = (body: BankAccountBody): Promise<BankAccount | CreatedId | null> =>
	api.createResource(BANK_PATH, body, bankAccountSchema);

/** Replaces the account's name, bank, branch, IFSC and number (the number is write-only, so it is typed again). */
export const updateBankAccount = (id: string, body: BankAccountBody): Promise<BankAccount | null> =>
	api.putResource(`${BANK_PATH}/${seg(id)}`, body, bankAccountSchema);

/** An account is never deleted: a deactivated one takes no new slip, and the slips already paid into it keep their label. */
export const setBankAccountActive = (id: string, active: boolean): Promise<BankAccount | null> =>
	api.postResource(
		`${BANK_PATH}/${seg(id)}/${active ? 'activations' : 'deactivations'}`,
		{},
		bankAccountSchema
	);
