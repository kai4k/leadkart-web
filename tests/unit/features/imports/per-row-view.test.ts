import { describe, expect, it } from 'vitest';
import {
	doneCards,
	draftGstValues,
	inReviewFilter,
	reviewRows,
	rowErrorText
} from '#lib/features/imports/view-models.ts';
import type { DraftRow, RowVerdict } from '#lib/features/imports/types.ts';
import {
	workbookImportKind,
	type WorkbookRow
} from '#lib/features/imports/workbook/workbook-kind.ts';
import { fakeKind, perRowKind, type KeyedRow } from './fake-kind.ts';

const ID = '5d9c8a1e-2b3f-4a5b-8c6d-7e8f9a0b1c2d';
const { kind } = perRowKind();

function draftOf(verdicts: RowVerdict[]) {
	const rows: DraftRow<KeyedRow>[] = verdicts.map((verdict, index) => ({
		index,
		source: [`k${index}`, 'N'],
		values: { source_key: `k${index}`, name: 'N' },
		row: { source_key: `k${index}`, name: 'N' },
		verdict,
		excluded: false
	}));
	return { kind, table: undefined, rows };
}

describe('Review of a per-row kind', () => {
	it('says how each row lands, with what Go noted and what the record misses', () => {
		const rows = reviewRows(
			draftOf([
				{ state: 'ready', warnings: [], notes: [{ field: 'name', code: 'too_long' }] },
				{ state: 'ready', warnings: [], lands: 'incomplete', missing: ['phone', 'name'] },
				{ state: 'ready', warnings: [], lands: 'already_there' },
				{ state: 'fix', errors: { '': ['duplicate_in_workbook'] } },
				{ state: 'held', errors: { name: ['clashes_with'] } },
				{ state: 'created', id: ID, warnings: [], lands: 'already_there' }
			]),
			false
		);
		expect(rows.map((row) => row.status)).toEqual([
			'ready',
			'incomplete',
			'already_there',
			'fix',
			'held',
			'already_there'
		]);
		// a note sits on the cell of the value it concerns, as a field's error does
		expect(rows[0]!.notes).toEqual([]);
		expect(rows[0]!.fieldNotes).toEqual({ name: 'Name was too long and is left empty.' });
		expect(rows[1]!.notes).toEqual(['Missing: Mobile, Name.']);
		expect(rows[3]!.error).toBe('This source key is on an earlier row: the first row is imported.');
		expect(rows[4]!.error).toBe('Name is already used by another record.');
		expect(rows[4]!.fieldErrors).toEqual({ name: 'Name is already used by another record.' });
	});

	it("a note or an error on Go's own name of a column's field marks that column's cell; one no column carries stays with the row", () => {
		const rows = reviewRows(
			draftOf([
				{
					state: 'ready',
					warnings: [],
					notes: [
						{ field: 'full_name', code: 'invalid' },
						{ field: 'phone', code: 'invalid' }
					]
				},
				{ state: 'fix', errors: { full_name: ['too_long'] } }
			]),
			false
		);
		expect(rows[0]!.fieldNotes).toEqual({ name: 'Name was not valid and is left empty.' });
		expect(rows[0]!.notes).toEqual(['Mobile was not valid and is left empty.']);
		expect(rows[1]!.fieldErrors).toEqual({ name: 'Name is too long.' });
	});

	// the row lands with the rate empty: the note says so and where to set it, never an action the import cannot take
	it('a GST rate no longer valid is left empty, to be set on the medicine', () => {
		const [row] = reviewRows(
			draftOf([
				{
					state: 'ready',
					warnings: [],
					notes: [
						{ field: 'gst_rate', code: 'gst_rate_not_active', original: '12' },
						{ field: 'hsn', code: 'gst_rate_not_active' }
					]
				}
			]),
			false
		);
		expect(row!.notes).toEqual([
			'12% is no longer a valid rate and is left empty: set the GST rate on the medicine.',
			'This GST rate is no longer valid and is left empty: set the GST rate on the medicine.'
		]);
	});

	// lane OW: a customer's owner is named by a member's mobile or email; nobody yet, or two different members
	it("a customer's owner nobody holds yet waits for the member; two owners named, the email wins", () => {
		const customers = workbookImportKind('customers');
		const [row] = reviewRows(
			{
				kind: customers,
				table: undefined,
				rows: [
					{
						index: 0,
						source: [],
						values: { source_key: 'C1', owner_mobile: '9876501234', owner_email: 'r@x.in' },
						row: {},
						excluded: false,
						verdict: {
							state: 'ready',
							warnings: [],
							lands: 'incomplete',
							notes: [
								{ field: 'owner_mobile', code: 'no_member', original: '****1234' },
								{ field: 'owner_email', code: 'no_member', original: 'r***@x.in' }
							]
						}
					}
				]
			},
			false
		);
		expect(row!.fieldNotes).toEqual({
			owner_mobile:
				'Owner mobile ****1234 matches no team member yet; adding a member with this mobile assigns this customer.',
			owner_email:
				'Owner email r***@x.in matches no team member yet; adding a member with this email assigns this customer.'
		});
		const [conflict] = reviewRows(
			{
				kind: customers,
				table: undefined,
				rows: [
					{
						index: 0,
						source: [],
						values: { source_key: 'C1' },
						row: {},
						excluded: false,
						verdict: {
							state: 'ready',
							warnings: [],
							notes: [{ field: 'owner_mobile', code: 'owner_conflict' }]
						}
					}
				]
			},
			false
		);
		expect(conflict!.fieldNotes).toEqual({
			owner_mobile: 'Owner email and Owner mobile name different people; the email was used.'
		});
	});

	// lane DR (BFF 5z): a phone another customer keeps lands the row without it, incomplete, never held
	it('a phone another customer keeps is left empty here, and the row counts with the incomplete ones', () => {
		const customers = workbookImportKind('customers');
		const [row] = reviewRows(
			{
				kind: customers,
				table: undefined,
				rows: [
					{
						index: 0,
						source: [],
						values: { source_key: 'C2' },
						row: {},
						excluded: false,
						verdict: {
							state: 'ready',
							warnings: [],
							lands: 'incomplete',
							missing: ['phone'],
							notes: [{ field: 'phone', code: 'phone_shared_blanked', original: '98765 00001' }]
						}
					}
				]
			},
			false
		);
		expect(row!.fieldNotes).toEqual({
			phone: 'This phone is already on another customer, so it was left empty here.'
		});
	});

	// lane OA (BFF 5aa) and LN (5ac): a value that does not apply to an on-account entry, a fraction of opening stock
	it.each([
		[
			'open_bills',
			{ field: 'due_date', code: 'not_applicable', original: '2026-05-01' },
			'due_date',
			'Due date left out: an on-account entry has none.'
		],
		[
			'batches',
			{ field: 'opening_stock', code: 'not_whole', original: '2.5' },
			'opening_stock',
			'The file said 2.5, which is not a whole count: the batch takes no stock until it is counted in.'
		]
	] as const)('%s: the note %o is said on its cell', (key, note, cell, line) => {
		const [row] = reviewRows(
			{
				kind: workbookImportKind(key),
				table: undefined,
				rows: [
					{
						index: 0,
						source: [],
						values: { source_key: 'K1' },
						row: {},
						excluded: false,
						verdict: { state: 'ready', warnings: [], notes: [note] }
					}
				]
			},
			false
		);
		expect(row!.fieldNotes).toEqual({ [cell]: line });
	});

	it('"Ready" keeps every row Go takes; "Needs a fix" the rows to fix', () => {
		const rows = reviewRows(
			draftOf([
				{ state: 'ready', warnings: [] },
				{ state: 'ready', warnings: [], lands: 'incomplete' },
				{ state: 'ready', warnings: [], lands: 'already_there' },
				{ state: 'fix', errors: { name: ['invalid'] } }
			]),
			false
		);
		expect(rows.filter((row) => inReviewFilter(row, 'ready')).map((r) => r.index)).toEqual([
			0, 1, 2
		]);
		expect(rows.filter((row) => inReviewFilter(row, 'fix')).map((r) => r.index)).toEqual([3]);
	});

	it('the shared codes of the per-row contract read as sentences', () => {
		const copy = (field: string, code: string) =>
			rowErrorText(kind, { state: 'fix', errors: { [field]: [code] } });
		expect(copy('name', 'waiting_for')).toBe('Name names a record that is not imported yet.');
		expect(copy('name', 'not_whole')).toBe('Name must be a whole number.');
		expect(copy('name', 'invalid_characters')).toBe('Name holds a character that cannot be saved.');
		expect(copy('name', 'parent_dismissed')).toBe(
			'Name names a record that was dismissed from the Import inbox.'
		);
	});
});

describe('Done cards', () => {
	const summary = { created: 5, incomplete: 2, alreadyThere: 1, toFix: 3, skipped: 4, failed: 0 };

	it('a strict kind: created, left out, not imported (as the team import always showed)', () => {
		expect(doneCards(fakeKind().kind, summary)).toEqual([
			{ key: 'created', label: 'Created', value: 5 },
			{ key: 'skipped', label: 'Left out', value: 4 },
			{ key: 'failed', label: 'Not imported', value: 0 }
		]);
	});

	it("a per-row kind: the contract's four states", () => {
		expect(doneCards(kind, summary)).toEqual([
			{ key: 'created', label: 'Created', value: 5 },
			{ key: 'incomplete', label: 'Incomplete', value: 2 },
			{ key: 'alreadyThere', label: 'Already there', value: 1 },
			{ key: 'toFix', label: 'To fix', value: 3 }
		]);
	});
});

describe('draftGstValues (the GST % cells Review warns on)', () => {
	const products = workbookImportKind('products');
	const row = (index: number, gst: string, extra: Partial<DraftRow<WorkbookRow>> = {}) => ({
		index,
		source: [],
		values: { source_key: `P${index}`, gst_percent: gst },
		row: {},
		verdict: { state: 'unchecked' } as RowVerdict,
		excluded: false,
		...extra
	});

	it("reads the column carrying Go's GST rate, of the rows still to send", () => {
		const draft = {
			kind: products,
			table: undefined,
			rows: [
				row(0, '12'),
				row(1, '28', { excluded: true }),
				row(2, '5', { verdict: { state: 'created', id: ID, warnings: [] } }),
				row(3, '18')
			]
		};
		expect(draftGstValues(draft)).toEqual(['12', '18']);
	});

	it('a kind with no GST column has none', () => {
		expect(draftGstValues(draftOf([{ state: 'ready', warnings: [] }]))).toEqual([]);
	});
});
