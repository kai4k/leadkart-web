/**
 * The Import inbox's pure parts: which kinds each app's inbox holds, why a row is held (one sentence per reason
 * code), the fields a row is edited by (a keyed table over Go's bulk rows; a key only for a row held without one),
 * the list row and the payload a retry sends (an unread cell left alone keeps the workbook's text).
 */
import { describe, expect, it } from 'vitest';
import {
	BulkImportBatchRow,
	BulkImportOpeningPayableRow,
	BulkImportProductRow,
	BulkImportSupplierRow,
	CustomerAccountImportRow,
	CustomerImportRow,
	OpeningReceivableImportRow
} from '#lib/api/generated/openapi-zod.ts';
import {
	ROW_EDITORS,
	ROW_FIELDS,
	ROW_INPUTS,
	fieldChoices,
	rowFields,
	rowFormSchema
} from '#lib/features/imports/inbox/row-fields.ts';
import {
	kindColumns,
	type WorkbookKindKey
} from '#lib/features/imports/workbook/workbook-sheets.ts';
import {
	INBOX_KINDS,
	KIND_APP,
	kindKey,
	editValues,
	inboxRow,
	reasonText,
	retryPayload,
	sheetReasons,
	unreadCells,
	rowFacts
} from '#lib/features/imports/inbox/view-models.ts';
import { fakeInboxRow } from '../../../support/fake/vitest.ts';

describe('INBOX_KINDS', () => {
	it("each app's inbox holds the kinds its module owns: an Open bills sheet's supplier rows are Purchase's", () => {
		expect(INBOX_KINDS).toEqual({
			purchase: ['suppliers', 'opening_payables'],
			stock: ['products', 'batches'],
			payments: ['customers', 'customer_accounts', 'opening_receivables'],
			leads: ['leads', 'lead_follow_ups']
		});
		expect(KIND_APP.lead_follow_ups).toBe('leads');
		expect(KIND_APP.opening_payables).toBe('purchase');
		expect(KIND_APP.customers).toBe('payments');
	});
});

describe('kindKey', () => {
	it("names a kind as its sheet names one record (WORKBOOK_SHEETS' noun)", () => {
		expect(kindKey('products', 'P9')).toBe('Medicine P9');
		expect(kindKey('opening_receivables', 'OB1')).toBe('Open bill OB1');
		expect(kindKey('customer_accounts', 'C1')).toBe('Customer account C1');
		expect(kindKey('batches', '')).toBe('Batch with no key');
	});
});

describe('reasonText', () => {
	it("says each reason in the importer's one wording (import-refusal-reasons.ts), as the wizard does", () => {
		expect(
			reasonText({ code: 'waiting_for', ref: { kind: 'products', source_key: 'P9' } }, 'batches')
		).toBe('Waiting for medicine P9.');
		expect(reasonText({ code: 'clashes_with', field: 'sku' }, 'products')).toBe(
			'SKU is already used by another record.'
		);
		expect(reasonText({ code: 'required', field: 'batch_number' }, 'batches')).toBe(
			'Batch number is required.'
		);
		expect(reasonText({ code: 'not_whole', field: 'opening_stock' }, 'batches')).toBe(
			'Opening stock must be a whole number.'
		);
		expect(reasonText({ code: 'too_long', field: 'source_key' }, 'suppliers')).toBe(
			'Source key is too long.'
		);
	});
});

describe('ROW_FIELDS', () => {
	it("is each kind's columns of its workbook sheet: headers, types, choices and formats", () => {
		for (const [kind, fields] of Object.entries(ROW_FIELDS)) {
			const columns = kindColumns(kind as WorkbookKindKey).filter((c) => c.member !== 'source_key');
			expect(fields.map((f) => [f.member, f.label])).toEqual(
				columns.map((c) => [c.member, c.header])
			);
		}
		const field = (kind: keyof typeof ROW_FIELDS, member: string) =>
			ROW_FIELDS[kind].find((f) => f.member === member);
		// a text column with a fixed list is chosen from it (it drifted to free text when the inbox kept its own table)
		expect(field('products', 'status')).toMatchObject({
			input: 'choice',
			choices: ['Active', 'Inactive']
		});
		expect(field('suppliers', 'gstin')?.format).toBe('gstin');
		expect(field('customers', 'email')?.format).toBe('email');
		// a customer's credit terms are its account's, not its profile's
		expect(field('customer_accounts', 'credit_limit')?.input).toBe('money');
		expect(field('customers', 'credit_limit')).toBeUndefined();
		expect(field('batches', 'expiry')?.input).toBe('month');
	});

	it('never offers the source key or the kind for editing', () => {
		for (const fields of Object.values(ROW_FIELDS))
			expect(fields.map((f) => f.member)).not.toContain('source_key');
	});

	it.each([
		['suppliers', BulkImportSupplierRow],
		['products', BulkImportProductRow],
		['batches', BulkImportBatchRow],
		['customers', CustomerImportRow],
		['customer_accounts', CustomerAccountImportRow],
		['opening_receivables', OpeningReceivableImportRow],
		['opening_payables', BulkImportOpeningPayableRow]
	] as const)('%s: every other member of the bulk row is editable', (kind, schema) => {
		const members = Object.keys(schema.shape).filter((m) => m !== 'source_key');
		expect(ROW_FIELDS[kind].map((f) => f.member).sort()).toEqual(members.sort());
	});
});

describe('inboxRow', () => {
	it('an open row is named by its record and says why it waits', () => {
		const row = inboxRow(
			fakeInboxRow({
				kind: 'products',
				source_key: 'P9',
				status: 'open',
				payload: { name: 'Paracetamol 500' },
				reasons: [{ code: 'clashes_with', field: 'sku' }]
			})
		);
		expect(row.title).toBe('Paracetamol 500');
		expect(row.sub).toBe('SKU is already used by another record.');
		expect(row.meta).toContain('Medicine P9');
		expect(row.stateLabel).toBe('To fix');
	});

	it('a row waiting for its parent says Waiting', () => {
		const row = inboxRow(
			fakeInboxRow({
				kind: 'batches',
				source_key: 'B1',
				status: 'open',
				payload: { batch_number: 'NX01' },
				waiting_for: { kind: 'products', source_key: 'P9' },
				reasons: [
					{ code: 'waiting_for', field: 'product_key', ref: { kind: 'products', source_key: 'P9' } }
				]
			})
		);
		expect(row.title).toBe('NX01');
		expect(row.sub).toBe('Waiting for medicine P9.');
		expect(row.stateLabel).toBe('Waiting');
	});

	it('resolved and dismissed rows say how they ended', () => {
		expect(
			inboxRow(fakeInboxRow({ status: 'resolved', resolved_state: 'incomplete' })).stateLabel
		).toBe('Resolved');
		const dismissed = inboxRow(fakeInboxRow({ status: 'dismissed', dismiss_reason: 'Not ours' }));
		expect(dismissed.stateLabel).toBe('Dismissed');
		expect(dismissed.sub).toBe('Dismissed: Not ours');
	});
});

describe('editing a row', () => {
	const row = fakeInboxRow({
		id: '00000000-0000-4000-8000-0000000000e1',
		kind: 'products',
		source_key: 'P9',
		payload: { source_key: 'P9', name: 'Paracetamol 500', sku: 'PCM-1' }
	});

	it('the form starts from the payload, every field a string', () => {
		const values = editValues(row);
		expect(values.sku).toBe('PCM-1');
		expect(values.hsn_code).toBe('');
		expect(Object.keys(values)).not.toContain('source_key');
	});

	it('a retry sends the whole row with its own key', () => {
		expect(retryPayload(row, { ...editValues(row), sku: 'PCM-2' })).toMatchObject({
			source_key: 'P9',
			name: 'Paracetamol 500',
			sku: 'PCM-2'
		});
	});

	it('the facts list the filled cells by their column', () => {
		expect(rowFacts(row)).toEqual(
			expect.arrayContaining([
				{ label: 'Source key', value: 'P9', mono: true },
				{ label: 'SKU', value: 'PCM-1' }
			])
		);
	});
});

describe('the typed editors', () => {
	const batch = fakeInboxRow({
		id: '00000000-0000-4000-8000-0000000000e3',
		kind: 'batches',
		source_key: 'B1',
		payload: {
			source_key: 'B1',
			expiry: '09/2027',
			manufacture_date: '2026-04-01',
			batch_number: 'BN-1'
		}
	});
	const supplier = fakeInboxRow({
		id: '00000000-0000-4000-8000-0000000000e4',
		kind: 'suppliers',
		source_key: 'S1',
		payload: { source_key: 'S1', name: 'Sun', kind: 'manufacturer', status: 'Gone' }
	});
	const product = fakeInboxRow({
		id: '00000000-0000-4000-8000-0000000000e5',
		kind: 'products',
		source_key: 'P1',
		payload: { source_key: 'P1', name: 'Pcm', own_brand: 'YES' }
	});
	const bill = fakeInboxRow({
		id: '00000000-0000-4000-8000-0000000000e6',
		kind: 'opening_receivables',
		source_key: 'OB1',
		payload: { source_key: 'OB1', bill_date: '31/03/2027', entry: 'opening-difference' }
	});

	it('each input kind is edited by its editor (a keyed table, never a branch)', () => {
		expect(ROW_EDITORS).toEqual({
			text: 'text',
			whole: 'text',
			money: 'text',
			month: 'text',
			date: 'date',
			datetime: 'text',
			choice: 'select',
			yesno: 'select'
		});
		expect(Object.keys(ROW_INPUTS).sort()).toEqual(Object.keys(ROW_EDITORS).sort());
	});

	it("a choice offers the workbook's own words", () => {
		const field = (kind: keyof typeof ROW_FIELDS, member: string) =>
			ROW_FIELDS[kind].find((f) => f.member === member)!;
		expect(fieldChoices(field('suppliers', 'kind'))).toEqual([
			'Manufacturer',
			'Supplier',
			'Packing',
			'Other'
		]);
		expect(fieldChoices(field('products', 'own_brand'))).toEqual(['Yes', 'No']);
		// lane OA: each side takes its own on-account entry; the other side's is Go's `invalid`
		expect(fieldChoices(field('opening_receivables', 'entry'))).toEqual([
			'Bill',
			'Opening difference',
			'On-account receipt'
		]);
		expect(fieldChoices(field('opening_payables', 'entry'))).toEqual([
			'Bill',
			'Opening difference',
			'On-account payment'
		]);
		expect(fieldChoices(field('products', 'name'))).toEqual([]);
	});

	it('a held cell starts as its typed value: a month in Go form, a choice as the workbook word', () => {
		expect(editValues(batch)).toMatchObject({ expiry: '2027-09', manufacture_date: '2026-04-01' });
		expect(editValues(supplier)).toMatchObject({ kind: 'Manufacturer' });
		expect(editValues(product)).toMatchObject({ own_brand: 'Yes' });
		expect(editValues(bill)).toMatchObject({ entry: 'Opening difference' });
	});

	it('a held cell that does not read starts empty, and the cell is kept for the hint', () => {
		expect(editValues(bill).bill_date).toBe('');
		expect(editValues(supplier).status).toBe('');
		expect(unreadCells(bill)).toEqual({ bill_date: '31/03/2027' });
		expect(unreadCells(supplier)).toEqual({ status: 'Gone' });
		expect(unreadCells(batch)).toEqual({});
	});

	it('writes each cell back as Go reads it: a month as YYYY-MM, the rest as edited', () => {
		const sent = retryPayload(batch, {
			...editValues(batch),
			expiry: '3/2028',
			manufacture_date: '2026-05-02'
		});
		expect(sent).toMatchObject({
			source_key: 'B1',
			expiry: '2028-03',
			manufacture_date: '2026-05-02',
			batch_number: 'BN-1'
		});
		expect(retryPayload(supplier, { ...editValues(supplier), status: 'Active' })).toMatchObject({
			kind: 'Manufacturer',
			status: 'Active'
		});
	});

	it('the form refuses a month it cannot read, and takes an empty one', () => {
		const schema = rowFormSchema(batch);
		const values = { ...editValues(batch) };
		expect(schema.safeParse({ ...values, expiry: 'March' }).success).toBe(false);
		// a catalogue key, as every schema message (the batch form's own copy for a printed month)
		expect(schema.safeParse({ ...values, expiry: 'March' }).error?.issues[0]?.message).toBe(
			'form.errors.expiryMonthInvalid'
		);
		expect(schema.safeParse({ ...values, expiry: '' }).success).toBe(true);
		expect(schema.safeParse({ ...values, expiry: '03/2028' }).success).toBe(true);
	});
});

describe('sheetReasons', () => {
	it('lists above the fields every reason no field shows: none, or a member that is not edited', () => {
		const row = fakeInboxRow({
			id: '00000000-0000-4000-8000-0000000000e7',
			kind: 'products',
			reasons: [
				{ code: 'clashes_with', field: 'sku' },
				{ code: 'too_long', field: 'source_key' },
				{ code: 'duplicate_in_workbook' }
			]
		});
		expect(sheetReasons(row).map((r) => r.code)).toEqual(['too_long', 'duplicate_in_workbook']);
	});
});

describe('an unread cell the person leaves alone', () => {
	// Go judges the workbook's text again: an optional date or month lands with a note that keeps it, an Entry or a
	// supplier kind or status is never guessed, a required date stays held for the same reason. "" would mean none.
	const batch = fakeInboxRow({
		id: '00000000-0000-4000-8000-0000000000e8',
		kind: 'batches',
		source_key: 'B2',
		payload: {
			source_key: 'B2',
			batch_number: 'BN-2',
			expiry: '13/2027',
			manufacture_date: '31/03/2026'
		}
	});
	const bill = fakeInboxRow({
		id: '00000000-0000-4000-8000-0000000000e9',
		kind: 'opening_receivables',
		source_key: 'OB2',
		payload: {
			source_key: 'OB2',
			bill_number: 'B-1',
			entry: 'Credit',
			bill_date: '31/03/2027',
			due_date: 'soon'
		}
	});
	const supplier = fakeInboxRow({
		id: '00000000-0000-4000-8000-0000000000ea',
		kind: 'suppliers',
		source_key: 'S2',
		payload: { source_key: 'S2', name: 'Sun', kind: 'Wholesaler', status: 'Gone' }
	});

	it('an optional date or month goes back as the workbook had it', () => {
		expect(retryPayload(batch, { ...editValues(batch), batch_number: 'BN-3' })).toMatchObject({
			batch_number: 'BN-3',
			expiry: '13/2027',
			manufacture_date: '31/03/2026'
		});
	});

	it('an Entry, the required bill date and an optional due date keep the workbook text', () => {
		expect(retryPayload(bill, { ...editValues(bill), bill_number: 'B-2' })).toMatchObject({
			bill_number: 'B-2',
			entry: 'Credit',
			bill_date: '31/03/2027',
			due_date: 'soon'
		});
	});

	it("a supplier's kind and status never fall to Go's default", () => {
		expect(retryPayload(supplier, { ...editValues(supplier), name: 'Sun Ltd' })).toMatchObject({
			name: 'Sun Ltd',
			kind: 'Wholesaler',
			status: 'Gone'
		});
	});

	it('a cell the person typed into and emptied is an edit: it goes empty', () => {
		const typed = new Set(['due_date', 'expiry']);
		expect(retryPayload(bill, { ...editValues(bill), due_date: '' }, typed)).toMatchObject({
			due_date: '',
			entry: 'Credit'
		});
		expect(retryPayload(batch, { ...editValues(batch), expiry: '' }, typed)).toMatchObject({
			expiry: '',
			manufacture_date: '31/03/2026'
		});
	});

	it('a value chosen or typed replaces the workbook text, written as Go reads it', () => {
		const typed = new Set(['expiry', 'entry']);
		expect(retryPayload(batch, { ...editValues(batch), expiry: '03/2028' }, typed)).toMatchObject({
			expiry: '2028-03'
		});
		expect(retryPayload(bill, { ...editValues(bill), entry: 'Bill' }, typed)).toMatchObject({
			entry: 'Bill',
			bill_date: '31/03/2027'
		});
	});
});

describe('a row held without a key', () => {
	// Go lets a keyless row take a key on retry (retry_row.go editedPayload); an existing key is never edited
	const keyless = fakeInboxRow({
		id: '00000000-0000-4000-8000-0000000000eb',
		kind: 'products',
		source_key: '',
		payload: { source_key: '', name: 'Pcm' },
		reasons: [{ code: 'required', field: 'source_key' }]
	});
	const keyed = fakeInboxRow({
		id: '00000000-0000-4000-8000-0000000000ec',
		kind: 'products',
		source_key: 'P1',
		payload: { source_key: 'P1', name: 'Pcm' },
		reasons: [{ code: 'too_long', field: 'source_key' }]
	});

	it('is edited by a key field first, named by its workbook column', () => {
		expect(rowFields(keyless)[0]).toEqual({
			member: 'source_key',
			label: 'Source key',
			input: 'text'
		});
		expect(rowFields(keyless).slice(1)).toEqual(ROW_FIELDS.products);
		expect(rowFields(keyed)).toEqual(ROW_FIELDS.products);
		expect(editValues(keyless).source_key).toBe('');
		expect(Object.keys(editValues(keyed))).not.toContain('source_key');
	});

	it('its key is required and at most 200 characters, as Go checks it', () => {
		const schema = rowFormSchema(keyless);
		const values = editValues(keyless);
		expect(schema.safeParse(values).error?.issues[0]).toMatchObject({
			path: ['source_key'],
			message: 'form.required'
		});
		expect(schema.safeParse({ ...values, source_key: '   ' }).success).toBe(false);
		expect(
			schema.safeParse({ ...values, source_key: 'क'.repeat(200) }).success,
			'200 characters, counted as Go counts them'
		).toBe(true);
		expect(
			schema.safeParse({ ...values, source_key: 'x'.repeat(201) }).error?.issues[0]?.message
		).toBe('form.tooLong');
		expect(schema.safeParse({ ...values, source_key: 'P77' }).success).toBe(true);
		expect(Object.keys(rowFormSchema(keyed).shape)).not.toContain('source_key');
	});

	it('a retry sends the key typed; a keyed row always sends its own', () => {
		expect(
			retryPayload(keyless, { ...editValues(keyless), source_key: 'P77' }, new Set(['source_key']))
		).toMatchObject({ source_key: 'P77', name: 'Pcm' });
		expect(retryPayload(keyed, { ...editValues(keyed), source_key: 'X' })).toMatchObject({
			source_key: 'P1'
		});
	});

	it("its key's reason shows on the key field, not above the fields", () => {
		expect(sheetReasons(keyless)).toEqual([]);
		expect(sheetReasons(keyed).map((r) => r.code)).toEqual(['too_long']);
	});
});
