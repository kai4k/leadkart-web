/**
 * A bank account as its settings row draws it: its name, then the bank, the branch when there is one, the IFSC and
 * the last four digits (the full number is write-only), and whether deposit slips may still go to it.
 */
import { describe, expect, it } from 'vitest';
import { bankAccountRow } from '#lib/features/company-settings/view-models-bank-accounts.ts';
import { fakeBankAccount } from '../../../support/fake/vitest.ts';

describe('bankAccountRow', () => {
	it('names the account; the bank, branch, IFSC and masked number below', () => {
		const account = fakeBankAccount({
			name: 'Main account',
			bank: 'HDFC Bank',
			branch: 'Andheri',
			ifsc: 'HDFC0001234',
			account_number_masked: 'XXXX1234',
			active: true
		});
		expect(bankAccountRow(account)).toEqual({
			id: account.id,
			title: 'Main account',
			sub: 'HDFC Bank, Andheri · HDFC0001234 · XXXX1234',
			active: true,
			account
		});
	});

	it('no branch: none is said', () => {
		const row = bankAccountRow(
			fakeBankAccount({
				bank: 'SBI',
				branch: '',
				ifsc: 'SBIN0000001',
				account_number_masked: 'XXXX9876'
			})
		);
		expect(row.sub).toBe('SBI · SBIN0000001 · XXXX9876');
	});
});
