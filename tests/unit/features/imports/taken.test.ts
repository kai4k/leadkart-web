/**
 * The unique values an import's rows take (lane DR, BFF 5y; the CLI's `cmd/import-workbook/run/taken.go`): Go names
 * them (`takes`), the web only carries them back (`assume_taken`), each kind its own, at most 500 a request.
 */
import { describe, expect, it } from 'vitest';
import {
	assumeTakenOf,
	claimedBy,
	claimsOf,
	MAX_ASSUME_TAKEN,
	sendAgain,
	takenValue,
	type RowTakes
} from '#lib/features/imports/taken.ts';

const phone = (n: string) => takenValue('customers', `+9198765${n}`);
const row = (key: string, ...values: string[]): RowTakes => ({ key, values });

describe('the values an import took', () => {
	it('a value is named with the kind that took it; each kind is sent its own', () => {
		const taken = {
			[phone('00001')]: 'C1',
			[takenValue('opening_payables', 'INV-1')]: 'OB1'
		};
		expect(assumeTakenOf('customers', taken)).toEqual({ '+919876500001': 'C1' });
		expect(assumeTakenOf('opening_payables', taken)).toEqual({ 'INV-1': 'OB1' });
		expect(assumeTakenOf('customer_accounts', taken)).toBeUndefined();
		expect(assumeTakenOf('customers', undefined)).toBeUndefined();
	});

	it('the first row to take a value keeps it; a request carries only what it takes of them', () => {
		const claims = claimsOf([
			row('C1', phone('00001')),
			undefined,
			row('C3', phone('00001'), phone('00003'))
		]);
		expect(Object.fromEntries(claims)).toEqual({ [phone('00001')]: 'C1', [phone('00003')]: 'C3' });
		expect(claimedBy([row('C9', phone('00003')), row('C10', phone('00010'))], claims)).toEqual({
			[phone('00003')]: 'C3'
		});
		expect(claimedBy([row('C10', phone('00010'))], claims)).toBeUndefined();
	});
});

describe('sendAgain: a dry-run chunk whose rows take what an earlier chunk took', () => {
	const size = () => 100;

	it('nothing again when no row takes a value an earlier chunk took', () => {
		const claim = () => undefined;
		expect(sendAgain([row('C1', phone('1'))], claim, size)).toBeUndefined();
	});

	it('the whole chunk again, carrying each claimed value with the row that took it first', () => {
		const claim = (value: string) => (value === phone('1') ? 'C1' : undefined);
		expect(sendAgain([row('C7', phone('7')), row('C8', phone('1'))], claim, size)).toEqual({
			rows: 2,
			taken: { [phone('1')]: 'C1' }
		});
	});

	it('cut so every value its rows could send back fits: at most 500, and the body under the limit', () => {
		const many = Array.from({ length: 600 }, (_, i) => row(`C${i}`, phone(String(i))));
		const claim = (value: string) => (value === phone('599') ? 'C0' : undefined);
		const again = sendAgain(many, claim, size);
		// the rows past 500 values start the next chunk; the claim of row 599 goes with them
		expect(again).toEqual({ rows: MAX_ASSUME_TAKEN, taken: undefined });

		const bytes = (rows: number) => rows * 1000;
		const cut = sendAgain(
			many.slice(0, 10),
			(v) => (v === phone('0') ? 'C9' : undefined),
			bytes,
			4500
		);
		expect(cut).toEqual({ rows: 4, taken: { [phone('0')]: 'C9' } });
	});

	it('one row always goes, however much it takes', () => {
		const huge = row('C1', ...Array.from({ length: 501 }, (_, i) => phone(String(i))));
		expect(sendAgain([huge], () => 'C0', size)?.rows).toBe(1);
	});
});
