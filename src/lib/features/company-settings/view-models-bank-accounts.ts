/**
 * The company's bank accounts as the settings section draws them (`ActiveListSection`). Pure: no async, no DOM, no
 * i18n calls.
 */
import type { ActiveListRow } from '#lib/components/data/active-state.ts';
import type { BankAccount } from './schemas';

/** An account's row: its name, then where it is (the full number is write-only: its last four digits only). */
export interface BankAccountRow extends ActiveListRow {
	/** The account itself: what Change opens. */
	account: BankAccount;
}

export const bankAccountRow = (account: BankAccount): BankAccountRow => ({
	id: account.id,
	title: account.name,
	sub: `${account.bank}${account.branch ? `, ${account.branch}` : ''} · ${account.ifsc} · ${account.account_number_masked}`,
	active: account.active,
	account
});
