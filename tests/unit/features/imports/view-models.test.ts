import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('#lib/features/imports/read-file.ts', () => ({ readSpreadsheet: vi.fn() }));
import { ImportLogEntry } from '#lib/api/generated/contract/imports.ts';
import { readSpreadsheet } from '#lib/features/imports/read-file.ts';
import { createImportDraft } from '#lib/features/imports/draft.svelte.ts';
import {
	doneSummary,
	EDITOR_FORMAT,
	notImportedCsv,
	PAST_IMPORT_STATUS_LABELS,
	PAST_IMPORT_STATUS_OPTIONS,
	pastImportRow,
	REVIEW_STATUS_LABELS,
	REVIEW_STATUS_OPTIONS,
	reviewRows,
	rowErrorText
} from '#lib/features/imports/view-models.ts';
import { fake } from '../../../support/fake/vitest.ts';
import { fakeKind, tableOf } from './fake-kind.ts';

beforeEach(() => vi.mocked(readSpreadsheet).mockReset());

/** A draft on Review over Asha, Ravi, Meera and Kiran (rows 2, 4, 5, 6 of the sheet). */
async function reviewing() {
	const { kind } = fakeKind({ valueSets: [] });
	vi.mocked(readSpreadsheet).mockResolvedValueOnce(tableOf(['Asha', 'Ravi', 'Meera', 'Kiran']));
	const draft = createImportDraft(kind);
	await draft.load(new File(['x'], 'team.xlsx'));
	return { kind, draft };
}

const BOM = String.fromCharCode(0xfeff);

describe('status labels', () => {
	it('each status reads as its pill says (one map per option list)', () => {
		for (const o of REVIEW_STATUS_OPTIONS) expect(REVIEW_STATUS_LABELS[o.value]).toBe(o.label);
		for (const o of PAST_IMPORT_STATUS_OPTIONS)
			expect(PAST_IMPORT_STATUS_LABELS[o.value]).toBe(o.label);
		expect(REVIEW_STATUS_LABELS.fix).toBe('Needs a fix');
		expect(PAST_IMPORT_STATUS_LABELS.stopped).toBe('Stopped');
	});
});

describe('rowErrorText', () => {
	const { kind } = fakeKind();
	it("speaks the kind's copy for its own codes", () => {
		expect(rowErrorText(kind, { state: 'fix', errors: { boss: ['boss_unknown'] } })).toBe(
			'No such boss.'
		);
	});
	it('speaks generic copy, naming the field, for the shared codes', () => {
		const text = (code: string) => rowErrorText(kind, { state: 'fix', errors: { name: [code] } });
		expect(text('required')).toBe('Name is required.');
		expect(text('invalid')).toBe('Name is not valid.');
		expect(text('too_long')).toBe('Name is too long.');
		expect(text('duplicate_in_import')).toBe('Name appears more than once in the file.');
	});
	it('the first error only; a code nobody knows still reads as a sentence', () => {
		expect(
			rowErrorText(kind, { state: 'fix', errors: { email: ['what_is_this', 'invalid'] } })
		).toBe('This row cannot be imported.');
	});
	it('a row with nothing to fix has no error text', () => {
		expect(rowErrorText(kind, { state: 'ready', warnings: [] })).toBe('');
	});
});

describe('reviewRows', () => {
	it('names each row by its sheet row and says where it stands', async () => {
		const { draft } = await reviewing();
		draft.setVerdicts(
			new Map([
				[0, { state: 'ready', warnings: [] }],
				[1, { state: 'fix', errors: { name: ['invalid'] } }]
			])
		);
		draft.exclude(2, true);
		expect(
			reviewRows(draft).map(({ index, rowLabel, status, error }) => ({
				index,
				rowLabel,
				status,
				error
			}))
		).toEqual([
			{ index: 0, rowLabel: 'Row 2', status: 'ready', error: '' },
			{ index: 1, rowLabel: 'Row 4', status: 'fix', error: 'Name is not valid.' },
			{ index: 2, rowLabel: 'Row 5', status: 'excluded', error: '' },
			{ index: 3, rowLabel: 'Row 6', status: 'unchecked', error: '' }
		]);
		// no check running (one failed): a row waiting is not checked, not "Checking"
		expect(reviewRows(draft, false)[3]!.status).toBe('not_checked');
		expect(reviewRows(draft, false)[1]!.fieldErrors).toEqual({ name: 'Name is not valid.' });
	});
});

describe('EDITOR_FORMAT', () => {
	it('an email or a phone cell is typed with its own keyboard and tidy-up; text and tags with none', () => {
		expect(EDITOR_FORMAT).toEqual({
			text: undefined,
			email: 'email',
			phone: 'phone',
			tags: undefined
		});
	});
});

describe('reviewRows: a strict kind’s warnings', () => {
	// the team import's `mobile_invalid` (lane OW): the row is taken, the value is not; a warning without words is not shown
	it('a warning the kind has words for is a note of the row; one it has none for says nothing', async () => {
		const { kind } = fakeKind({
			valueSets: [],
			errorCopy: {
				mobile_invalid: 'Mobile is not an Indian mobile number: the member is added without it.'
			}
		});
		vi.mocked(readSpreadsheet).mockResolvedValueOnce(tableOf(['Asha', 'Ravi']));
		const draft = createImportDraft(kind);
		await draft.load(new File(['x'], 'team.xlsx'));
		draft.setVerdicts(
			new Map([
				[0, { state: 'ready', warnings: ['mobile_invalid'] }],
				[1, { state: 'created', id: crypto.randomUUID(), warnings: ['person_existed'] }]
			])
		);
		const [asha, ravi] = reviewRows(draft);
		expect(asha!.notes).toEqual([
			'Mobile is not an Indian mobile number: the member is added without it.'
		]);
		expect(ravi!.notes).toEqual([]);
	});
});

describe('reviewRows: Go’s lead and follow-up notes', () => {
	it('each note code says what happened to the value, never the generic line', async () => {
		const { draft } = await reviewing();
		const codes = [
			'mapped_to_other',
			'next_step_waiting_for_owner',
			'defaulted',
			'lead_terminal'
		] as const;
		draft.setVerdicts(
			new Map([
				[
					0,
					{
						state: 'ready',
						warnings: [],
						notes: codes.map((code) => ({ field: 'unheld', code, original: 'Rang twice' }))
					}
				]
			])
		);
		expect(reviewRows(draft)[0]!.notes).toEqual([
			'"Rang twice" is not a call outcome in the list, so it is recorded as Other.',
			'The note or follow-up is added when this lead is given an owner.',
			'No reason was given, so “Not given (imported)” is recorded.',
			'A lost lead takes no follow-up, so it is left out.'
		]);
	});
});

describe('doneSummary', () => {
	it('counts created, left out and not imported', async () => {
		const { draft } = await reviewing();
		const id = crypto.randomUUID();
		draft.setVerdicts(
			new Map([
				[0, { state: 'created', id, warnings: [] }],
				[1, { state: 'created', id, warnings: [] }],
				[3, { state: 'fix', errors: { name: ['invalid'] } }]
			])
		);
		draft.exclude(2, true);
		expect(doneSummary(draft)).toEqual({
			created: 2,
			incomplete: 0,
			alreadyThere: 0,
			toFix: 0,
			skipped: 1,
			failed: 1
		});
	});
});

describe('notImportedCsv', () => {
	it('view-models: notImportedCsv keeps the source columns and adds Error', async () => {
		const { draft } = await reviewing();
		draft.setVerdicts(
			new Map([
				[0, { state: 'created', id: crypto.randomUUID(), warnings: [] }],
				[1, { state: 'fix', errors: { name: ['invalid'], boss: ['boss_unknown'] } }],
				[3, { state: 'ready', warnings: [] }]
			])
		);
		draft.exclude(2, true);
		const lines = [
			'Row,Name,Boss,Tag,Error',
			'4,Ravi,,,Name is not valid.; No such boss.',
			'5,Meera,,,Left out of this import.',
			'6,Kiran,,,Not imported.'
		];
		expect(notImportedCsv(draft)).toBe(`${BOM}${lines.map((line) => `${line}\r\n`).join('')}`);
	});
});

describe('pastImportRow', () => {
	it('who imported which file, when, and how it went', () => {
		const by = crypto.randomUUID();
		const entry = fake(ImportLogEntry, {
			file_name: 'team.xlsx',
			actor_membership_id: by,
			by_support: false,
			started_at: '2026-12-01T06:00:00Z',
			created_count: 12,
			failed_count: 3,
			status: 'stopped'
		});
		const row = pastImportRow(entry, (id) => (id === by ? 'Asha Rao' : 'Someone'));
		expect(row).toMatchObject({
			id: entry.id,
			file: 'team.xlsx',
			by: 'Asha Rao',
			created: 12,
			failed: 3,
			state: 'stopped',
			datetime: '2026-12-01T06:00:00Z'
		});
		expect(row.when).toMatch(/2026/);
	});

	it('LeadKart support is never named', () => {
		const entry = fake(ImportLogEntry, { actor_membership_id: undefined, by_support: true });
		expect(pastImportRow(entry, () => 'Operator').by).toBe('LeadKart support');
	});
});
