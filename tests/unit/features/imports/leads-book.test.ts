/**
 * The leads workbook (W3-4 Task 8): its Team lookup, the follow-ups' made keys, the book reader over `LEADS_BOOK`, the
 * Excel serial of a follow-up's moment, the kind registry and the contract's row members.
 */
import type { CellObject } from 'xlsx';
import { describe, expect, it } from 'vitest';
import { FollowUpImportRow } from '#lib/api/generated/contract/schema/FollowUpImportRow.ts';
import { LeadImportRow } from '#lib/api/generated/contract/schema/LeadImportRow.ts';
import { readBook } from '#lib/features/imports/book/book.ts';
import type { RawBook, RawSheet } from '#lib/features/imports/book/book-raw-cells.ts';
import { followUpSourceKeys } from '#lib/features/imports/leads-book/follow-up-keys.ts';
import { LEADS_BOOK } from '#lib/features/imports/leads-book/leads-book-layout.ts';
import { teamLookup } from '#lib/features/imports/leads-book/team.ts';
import { valueOf } from '#lib/features/imports/read-sheet.ts';
import {
	KIND_ORDER,
	WORKBOOK_SHEETS,
	kindColumns,
	kindRoute,
	sheetHeaders
} from '#lib/features/imports/workbook/workbook-sheets.ts';

const TEAM = [
	{ Name: 'Meera Sharma', Mobile: '9876500001', Email: 'meera.sharma@example.com' },
	{ Name: 'Arjun Patel', Mobile: '', Email: 'arjun.patel@example.com' }
];

/** A raw sheet of `name` by the exact headers of the workbook's sheet, each row as `{ header: value }`. */
function rawSheet(key: 'leads' | 'lead_follow_ups', rows: Record<string, string>[]): RawSheet {
	const headers = sheetHeaders(WORKBOOK_SHEETS[key]);
	return {
		name: WORKBOOK_SHEETS[key].sheet,
		headers,
		rows: rows.map((row, i) => ({ number: i + 2, cells: headers.map((h) => row[h] ?? '') })),
		merges: []
	};
}
const teamSheet = (): RawSheet => ({
	name: 'Team',
	headers: ['Name', 'Mobile', 'Email'],
	rows: TEAM.map((m, i) => ({ number: i + 2, cells: [m.Name, m.Mobile, m.Email] })),
	merges: []
});
const book = (sheets: RawSheet[], extra: string[] = []): RawBook => ({
	sheetNames: ['Read me', ...sheets.map((s) => s.name), ...extra],
	readMe: { 'Workbook version': '1' },
	sheets
});
const read = (raw: RawBook) => {
	const taken = readBook(raw, () => true, LEADS_BOOK);
	if ('refused' in taken) throw new Error('refused');
	return taken;
};

describe('teamLookup', () => {
	it('finds a member by name, ignoring case and spaces', () => {
		const find = teamLookup(TEAM);
		expect(find('  meera   SHARMA ')).toEqual({
			mobile: '9876500001',
			email: 'meera.sharma@example.com'
		});
		expect(find('Arjun Patel')).toEqual({ email: 'arjun.patel@example.com' });
		expect(find('Nobody')).toBeUndefined();
	});

	it('finds nobody for a name two different people share', () => {
		const find = teamLookup([
			{ Name: 'Ravi Kumar', Mobile: '9000000001' },
			{ Name: 'ravi kumar', Mobile: '9000000002' }
		]);
		expect(find('Ravi Kumar')).toBe('more-than-one');
	});

	it('a namesake with neither mobile nor email still makes the name ambiguous', () => {
		const find = teamLookup([{ Name: 'Ravi Kumar', Mobile: '9000000001' }, { Name: 'Ravi Kumar' }]);
		expect(find('Ravi Kumar')).toBe('more-than-one');
		expect(teamLookup([{ Name: 'Ravi Kumar' }])('Ravi Kumar')).toBeUndefined();
	});

	it('a name two people share warns that it is named more than once, not that it is missing', () => {
		const taken = read(
			book([
				{
					name: 'Team',
					headers: ['Name', 'Mobile', 'Email'],
					rows: [
						{ number: 2, cells: ['Ravi Kumar', '9000000001', ''] },
						{ number: 3, cells: ['Ravi Kumar', '9000000002', ''] }
					],
					merges: []
				},
				rawSheet('leads', [{ 'Source key': 'L1', Name: 'A', 'Owner name': 'Ravi Kumar' }])
			])
		);
		const row = taken.sheets[0]!.rows[0]!;
		expect(row.row.owner_mobile).toBeUndefined();
		expect(row.warnings.join(' ')).toContain(
			'"Ravi Kumar" is named more than once in the Team sheet with different contact details'
		);
		expect(row.warnings.join(' ')).not.toContain('is not a member');
	});
});

describe('the leads workbook read', () => {
	it('owner name resolves through the Team sheet', () => {
		const taken = read(
			book([
				teamSheet(),
				rawSheet('leads', [
					{ 'Source key': 'L1', Name: 'Gupta Medical', 'Owner name': 'Meera Sharma' },
					// a row that names its owner by mobile keeps it: the name is not looked up
					{
						'Source key': 'L2',
						Name: 'Rao Pharma',
						'Owner name': 'Meera Sharma',
						'Owner mobile': '9111111111'
					}
				])
			])
		);
		const [first, second] = taken.sheets[0]!.rows;
		expect(first!.row).toMatchObject({
			owner_mobile: '9876500001',
			owner_email: 'meera.sharma@example.com'
		});
		expect(second!.row.owner_mobile).toBe('9111111111');
		expect(second!.row.owner_email).toBeUndefined();
		// the Team sheet is a lookup: never a sheet to send
		expect(taken.sheets.map((s) => s.name)).toEqual(['Leads']);
	});

	it('a name the Team sheet lacks warns and names no member', () => {
		const taken = read(
			book([
				teamSheet(),
				rawSheet('leads', [{ 'Source key': 'L1', Name: 'A', 'Owner name': 'Ghost' }])
			])
		);
		const row = taken.sheets[0]!.rows[0]!;
		expect(row.row.owner_mobile).toBeUndefined();
		expect(row.warnings.join(' ')).toContain('"Ghost" is not a member of the Team sheet');
	});

	it('a follow-up key is the lead, the minute of the call and a count only among calls at the same minute', () => {
		const calls = [
			{ lead_key: 'L1', date: '2026-12-10 11:00' },
			{ lead_key: 'L1', date: '2026-12-10 16:30' },
			{ lead_key: 'L2', date: '2026-12-10' },
			{ lead_key: 'L1', date: '2026-12-12' },
			{ lead_key: 'L1', date: '2026-12-10 11:00' }
		];
		const keys = followUpSourceKeys(calls);
		expect(keys).toEqual([
			'L1|2026-12-10 11:00|1',
			'L1|2026-12-10 16:30|1',
			'L2|2026-12-10|1',
			'L1|2026-12-12|1',
			'L1|2026-12-10 11:00|2'
		]);
		expect(followUpSourceKeys(calls)).toEqual(keys);
	});

	it('a call added between two others leaves the keys of the others as they were', () => {
		const before = [
			{ lead_key: 'L1', date: '2026-12-10 11:00' },
			{ lead_key: 'L1', date: '2026-12-10 16:30' }
		];
		const after = [before[0]!, { lead_key: 'L1', date: '2026-12-10 12:00' }, before[1]!];
		const was = followUpSourceKeys(before);
		const now = followUpSourceKeys(after);
		expect(now[0]).toBe(was[0]);
		expect(now[2]).toBe(was[1]);
		// the new call's key is its own: it is not one of the old ones
		expect(was).not.toContain(now[1]);
		// the same keys whatever the order of the rows
		expect(followUpSourceKeys([...after].reverse()).sort()).toEqual([...now].sort());
	});

	it('the follow-ups carry their made key, the lead key and who called, by Team', () => {
		const taken = read(
			book([
				teamSheet(),
				rawSheet('leads', [{ 'Source key': 'L1', Name: 'Gupta Medical' }]),
				rawSheet('lead_follow_ups', [
					{ 'Lead key': 'L1', Date: '2026-12-10 11:00', Outcome: 'connected', By: 'Arjun Patel' }
				])
			])
		);
		const call = taken.sheets[1]!.rows[0]!;
		expect(call.row).toEqual({
			source_key: 'L1|2026-12-10 11:00|1',
			lead_key: 'L1',
			date: '2026-12-10 11:00',
			outcome: 'connected',
			by_name: 'Arjun Patel',
			by_email: 'arjun.patel@example.com'
		});
		expect(call.warnings).toEqual([]);
	});

	it('a follow-up to an unknown lead key warns', () => {
		const taken = read(
			book([
				rawSheet('leads', [{ 'Source key': 'L1', Name: 'Gupta Medical' }]),
				rawSheet('lead_follow_ups', [
					{ 'Lead key': 'L1', Date: '2026-12-10' },
					{ 'Lead key': 'L9', Date: '2026-12-10' }
				])
			])
		);
		const [known, unknown] = taken.sheets[1]!.rows;
		expect(known!.warnings).toEqual([]);
		expect(unknown!.warnings.join(' ')).toContain('no lead "L9" in the Leads sheet');
	});

	it('the Lists sheet is ignored silently, and any other sheet is not', () => {
		const sheets = [rawSheet('leads', [{ 'Source key': 'L1', Name: 'A' }])];
		expect(read(book(sheets, ['Lists'])).warnings).toEqual([]);
		expect(read(book(sheets, ['Notes'])).warnings).toHaveLength(1);
	});
});

describe('an Excel date or date-time', () => {
	const cell = (v: number, z: string) => ({ t: 'n', v, z }) as CellObject;
	// 2026-01-15 is serial 46037
	it('a serial becomes ISO: the day, or the day and time when the cell shows one', () => {
		expect(valueOf(cell(46037, 'yyyy-mm-dd'), false)).toBe('2026-01-15');
		expect(valueOf(cell(46037.479166667, 'yyyy-mm-dd hh:mm'), false)).toBe('2026-01-15 11:30');
		// a day-only format keeps only the day, a time of day it does not show is not sent
		expect(valueOf(cell(46037.479166667, 'dd/mm/yyyy'), false)).toBe('2026-01-15');
	});

	it("the book keeps a follow-up's time and a v1 date column does not", () => {
		const taken = read(
			book([
				rawSheet('leads', [
					{ 'Source key': 'L1', Name: 'A', 'Next follow-up': '2026-01-15 11:30' }
				]),
				rawSheet('lead_follow_ups', [{ 'Lead key': 'L1', Date: '2026-01-15 11:30' }])
			])
		);
		expect(taken.sheets[0]!.rows[0]!.row.next_follow_up).toBe('2026-01-15 11:30');
		expect(taken.sheets[1]!.rows[0]!.row.date).toBe('2026-01-15 11:30');
	});
});

describe('the kinds', () => {
	it('the kind registry routes leads and follow-ups', () => {
		expect(kindRoute('leads').path).toBe('/v1/crm/leads/bulk');
		expect(kindRoute('lead_follow_ups').path).toBe('/v1/crm/follow-ups/bulk');
		expect(KIND_ORDER.slice(-2)).toEqual(['leads', 'lead_follow_ups']);
	});

	it("the lead row carries exactly the contract's members (the owner's name is read, never sent)", () => {
		const members = kindColumns('leads').map((c) => c.member);
		expect(members).not.toContain('owner_name');
		expect([...members].sort()).toEqual(Object.keys(LeadImportRow.shape).sort());
	});

	it("the follow-up row is the contract's members: three of them made by the book", () => {
		const members = kindColumns('lead_follow_ups').map((c) => c.member);
		expect([...members, 'source_key', 'by_mobile', 'by_email'].sort()).toEqual(
			Object.keys(FollowUpImportRow.shape).sort()
		);
	});
});
