/**
 * Reading a spreadsheet the person picked: .xlsx, .xls (BIFF8) and .csv give the same table; the parser (SheetJS) is
 * reached by the worker alone, so it never joins a main-thread chunk.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type * as XLSX from 'xlsx';
import { utils, write, type BookType, type ParsingOptions } from 'xlsx';

// a reader that hands over date cells (`t: 'd'`, a Date) rather than serials, when a test asks for one: the real
// SheetJS reading with `cellDates`, as another build or format may give them
const dated = vi.hoisted(() => ({ on: false }));
vi.mock('xlsx', async (importOriginal) => {
	const real = await importOriginal<typeof XLSX>();
	return {
		...real,
		read: (data: unknown, opts?: ParsingOptions) =>
			real.read(data, dated.on ? { ...opts, cellDates: true } : opts)
	};
});
import { MAX_FILE_BYTES, MAX_FILE_ROWS, type CellReading } from '#lib/features/imports/types.ts';
import { parseWorkbook } from '#lib/features/imports/read-sheet.ts';
import {
	readBookFile,
	readSpreadsheet,
	ReadFileError,
	writeResultFile
} from '#lib/features/imports/read-file.ts';
import { importsOf, resolveSpec } from '../../../support/module-graph.ts';

/** A one-sheet workbook of `rows`, written as `bookType`, as the bytes a file input hands over. */
function book(rows: unknown[][], bookType: BookType = 'xlsx'): ArrayBuffer {
	const wb = utils.book_new();
	utils.book_append_sheet(wb, utils.aoa_to_sheet(rows), 'Team');
	return write(wb, { bookType, type: 'array' }) as ArrayBuffer;
}

const text = (s: string): ArrayBuffer => new TextEncoder().encode(s).buffer as ArrayBuffer;

describe('parseWorkbook', () => {
	it.each<BookType>(['xlsx', 'biff8', 'biff2', 'csv'])(
		'reads the same table from .%s',
		(bookType) => {
			expect(
				parseWorkbook(
					book(
						[
							['First name', 'Email'],
							['Meera', 'meera@x.in']
						],
						bookType
					)
				)
			).toEqual({
				sheet: expect.any(String),
				headers: ['First name', 'Email'],
				rows: [['Meera', 'meera@x.in']],
				rowNumbers: [2]
			});
		}
	);

	// row 1 blank, header on row 2, Meera on 3, row 4 blank, Arjun on 5: "row 5" is the row the person sees in Excel
	const GAPPED = [
		[],
		['First name', 'Email'],
		['Meera', 'meera@x.in'],
		[],
		['Arjun', 'arjun@x.in']
	];
	it.each<BookType>(['xlsx', 'biff8', 'csv'])(
		'numbers each row as the sheet does, blank rows skipped (.%s)',
		(bookType) => {
			expect(parseWorkbook(book(GAPPED, bookType))).toMatchObject({
				rows: [
					['Meera', 'meera@x.in'],
					['Arjun', 'arjun@x.in']
				],
				rowNumbers: [3, 5]
			});
		}
	);

	it('numbers a CSV file the same way', () => {
		const table = parseWorkbook(
			text('\r\nFirst name,Email\r\nMeera,meera@x.in\r\n,\r\nArjun,arjun@x.in\r\n')
		);
		expect(table).toMatchObject({ rowNumbers: [3, 5] });
	});

	it('numbers rows of a sheet whose data starts below row 1, past a formatted empty cell', () => {
		const ws = utils.aoa_to_sheet([]);
		utils.sheet_add_aoa(ws, [['Email'], ['a@x.in']], { origin: 'B3' });
		ws.A1 = { t: 'z' }; // formatted, no value: not data
		ws['!ref'] = 'A1:B1000';
		const wb = utils.book_new();
		utils.book_append_sheet(wb, ws, 'Team');
		expect(parseWorkbook(write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer)).toEqual({
			sheet: 'Team',
			headers: ['Email'],
			rows: [['a@x.in']],
			rowNumbers: [4]
		});
	});

	it('skips blank leading rows and trailing blank rows', () => {
		const table = parseWorkbook(
			book([[], ['', ''], ['First name', 'Email'], ['Meera', 'meera@x.in'], ['', '  '], []])
		);
		expect(table).toMatchObject({
			headers: ['First name', 'Email'],
			rows: [['Meera', 'meera@x.in']]
		});
	});

	it('names blank and repeated headers', () => {
		const table = parseWorkbook(
			book([
				['', 'Email', 'Email'],
				['a', 'b', 'c']
			])
		);
		expect(table).toMatchObject({ headers: ['Column 1', 'Email', 'Email (2)'] });
	});

	it('pads every row to the header width and trims cells', () => {
		const table = parseWorkbook(text('First name,Email,Role\r\n  Meera ,meera@x.in\r\n'));
		expect(table).toMatchObject({ rows: [['Meera', 'meera@x.in', '']] });
	});

	it('keeps a 10-digit number as its digits', () => {
		const table = parseWorkbook(book([['Phone'], [9876543210]]));
		expect(table).toMatchObject({ rows: [['9876543210']] });
	});

	it('reads a UTF-8 CSV with a BOM', () => {
		const table = parseWorkbook(text('\uFEFFFirst name,Email\r\nMeera,meera@x.in\r\n'));
		expect(table).toMatchObject({ headers: ['First name', 'Email'] });
	});

	it('reads a UTF-8 CSV without a BOM as UTF-8, not Latin-1', () => {
		const table = parseWorkbook(text('First name,City\r\nMéera,दिल्ली\r\n'));
		expect(table).toMatchObject({ rows: [['Méera', 'दिल्ली']] });
	});

	it('reads a Windows-1252 CSV (Excel on Windows) when it is not UTF-8', () => {
		const ansi = Uint8Array.from('Name\r\nMéera\r\n', (c) => c.charCodeAt(0)); // é is 0xE9, alone: not UTF-8
		expect(parseWorkbook(ansi.buffer)).toMatchObject({ rows: [['Méera']] });
	});

	it('keeps a CSV cell as written (no number or date guessing)', () => {
		const table = parseWorkbook(text('Phone,Joined\r\n0987654321,03/12/2026\r\n'));
		expect(table).toMatchObject({ rows: [['0987654321', '03/12/2026']] });
	});

	it('refuses garbage and an empty sheet', () => {
		// not a workbook and not text: a binary that is neither a zip (.xlsx) nor an OLE file (.xls)
		const garbage = new Uint8Array(4096).map((_, i) => (i * 7919 + 13) % 256);
		expect(parseWorkbook(garbage.buffer)).toBe('unreadable');
		expect(parseWorkbook(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]).buffer)).toBe(
			'unreadable'
		);
		expect(parseWorkbook(new ArrayBuffer(0))).toBe('empty');
		expect(parseWorkbook(book([[], ['', ' ']]))).toBe('empty');
	});

	it('refuses more than MAX_FILE_ROWS rows', () => {
		const lines = (n: number) => `Email\r\n${'a@x.in\r\n'.repeat(n)}`;
		expect(parseWorkbook(text(lines(MAX_FILE_ROWS)))).toMatchObject({ headers: ['Email'] });
		expect(parseWorkbook(text(lines(MAX_FILE_ROWS + 1)))).toBe('too_many_rows');
	});

	it('takes the first sheet with a non-blank cell', () => {
		const wb = utils.book_new();
		utils.book_append_sheet(wb, utils.aoa_to_sheet([['']]), 'Notes');
		utils.book_append_sheet(wb, utils.aoa_to_sheet([['Email'], ['a@x.in']]), 'Team');
		const table = parseWorkbook(write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer);
		expect(table).toEqual({
			sheet: 'Team',
			headers: ['Email'],
			rows: [['a@x.in']],
			rowNumbers: [2]
		});
	});
});

describe("parseWorkbook, cells read as values (the workbook kinds: the CLI's reading rules)", () => {
	/** A one-sheet .xlsx whose second row holds `cells`, each with its number format. */
	function formatted(cells: Array<{ v: unknown; z?: string; t?: string }>): ArrayBuffer {
		const ws = utils.aoa_to_sheet([cells.map((_, i) => `C${i}`), cells.map((c) => c.v)]);
		cells.forEach((cell, i) => {
			const at = ws[utils.encode_cell({ r: 1, c: i })] as { z?: string; t?: string };
			if (cell.z) at.z = cell.z;
			if (cell.t) at.t = cell.t;
		});
		const wb = utils.book_new();
		utils.book_append_sheet(wb, ws, 'Suppliers');
		return write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
	}
	const rowOf = (bytes: ArrayBuffer) => {
		const table = parseWorkbook(bytes, 'values');
		if (typeof table === 'string') throw new Error(table);
		return table.rows[0];
	};

	it('undoes Excel formatting only: a date is ISO, a percent its percent, a number its digits', () => {
		expect(
			rowOf(
				formatted([
					{ v: 46022, z: 'dd/mm/yyyy' },
					{ v: 46022, z: 'mmm-yy' },
					{ v: 0.12, z: '0%' },
					{ v: 1234567.5, z: '#,##0.00' },
					{ v: 0.1 + 0.2 },
					{ v: 30049099 },
					{ v: 98290123456789 },
					{ v: -0 },
					{ v: 'Mumbai' }
				])
			)
		).toEqual([
			'2025-12-31',
			'2025-12-31',
			'12',
			'1234567.5',
			'0.3',
			'30049099',
			'98290123456789',
			'0',
			'Mumbai'
		]);
	});

	// SheetJS gives a date cell as a Date at UTC midnight of the day: the day is read in UTC (never `toISOString`, and
	// never the local day, which is the day before west of Greenwich)
	it.each(['Asia/Kolkata', 'America/New_York', 'UTC'])(
		'a date cell reads its own day in %s',
		(zone) => {
			const tz = process.env.TZ;
			process.env.TZ = zone;
			dated.on = true;
			try {
				// the zone is live in this worker (a pool that ignores TZ would make the case vacuous): a UTC midnight is
				// the day before in New York
				const local = new Date(Date.UTC(2025, 11, 31)).getDate();
				expect(local).toBe(zone === 'America/New_York' ? 30 : 31);
				expect(rowOf(formatted([{ v: 46022, z: 'dd/mm/yyyy' }]))).toEqual(['2025-12-31']);
			} finally {
				dated.on = false;
				process.env.TZ = tz;
			}
		}
	);

	it('a TRUE/FALSE cell reads TRUE or FALSE; an error value reads empty', () => {
		expect(
			rowOf(formatted([{ v: true }, { v: false }, { v: 0x2a, t: 'e' }, { v: '#N/A' }, { v: 'x' }]))
		).toEqual(['TRUE', 'FALSE', '', '', 'x']);
	});

	it("the shown mode is unchanged: Excel's own text", () => {
		const table = parseWorkbook(
			formatted([
				{ v: 46022, z: 'dd/mm/yyyy' },
				{ v: 0.12, z: '0%' }
			])
		);
		expect(typeof table !== 'string' && table.rows[0]).toEqual(['31/12/2025', '12%']);
	});

	it('keeps a row of only unreadable cells, and drops one whose formula computes to empty text', () => {
		const ws = utils.aoa_to_sheet([['Name', 'Rate'], [], [], ['Zen', '1']]);
		ws['A2'] = { t: 'e', v: 23, w: '#REF!' };
		ws['B2'] = { t: 'n', f: 'A1+1' } as XLSX.WorkSheet[string];
		ws['A3'] = { t: 's', v: '', f: 'IF(1,"","x")' };
		const wb = utils.book_new();
		utils.book_append_sheet(wb, ws, 'Suppliers');
		const table = parseWorkbook(write(wb, { bookType: 'xlsx', type: 'array' }), 'values');
		expect(table).toMatchObject({
			rows: [
				['', ''],
				['Zen', '1']
			],
			rowNumbers: [2, 4]
		});
	});

	it('takes the header from the first row that reads, not a broken cell above it', () => {
		const ws = utils.aoa_to_sheet([[], ['Name'], ['Asha']]);
		ws['A1'] = { t: 'e', v: 23, w: '#REF!' };
		ws['!ref'] = 'A1:A3';
		const broken = utils.aoa_to_sheet([[]]);
		broken['A1'] = { t: 'e', v: 23, w: '#REF!' };
		broken['!ref'] = 'A1';
		const wb = utils.book_new();
		utils.book_append_sheet(wb, broken, 'Notes');
		utils.book_append_sheet(wb, ws, 'Suppliers');
		expect(parseWorkbook(write(wb, { bookType: 'xlsx', type: 'array' }), 'values')).toMatchObject({
			sheet: 'Suppliers',
			headers: ['Name'],
			rows: [['Asha']]
		});
	});

	it('a CSV reads as written in either mode', () => {
		const csv = text('Date,Rate\r\n31/12/2025,"1,234.50"\r\n');
		expect(parseWorkbook(csv, 'values')).toMatchObject({ rows: [['31/12/2025', '1,234.50']] });
	});
});

describe('readSpreadsheet', () => {
	const FAIL = Symbol('fail');
	const NEVER = Symbol('never');
	interface Made {
		url: string;
		options?: WorkerOptions;
		transfer: unknown[];
		cells: CellReading | undefined;
		terminated: boolean;
	}
	/**
	 * A stand-in for the browser's Worker that answers what `answer` gives for the bytes (the real worker answers
	 * `parseWorkbook`), fails as a worker does when its script throws (FAIL), or never answers (NEVER).
	 */
	function stubWorker(
		answer: (bytes: ArrayBuffer, cells?: CellReading, message?: Record<string, unknown>) => unknown
	): Made[] {
		const made: Made[] = [];
		vi.stubGlobal(
			'Worker',
			function FakeWorker(this: Record<string, unknown>, url: URL, options?: WorkerOptions) {
				const record: Made = {
					url: String(url),
					options,
					transfer: [],
					cells: undefined,
					terminated: false
				};
				made.push(record);
				this.terminate = () => (record.terminated = true);
				this.postMessage = (
					message: { bytes: ArrayBuffer; cells: CellReading } & Record<string, unknown>,
					transfer: unknown[]
				) => {
					record.transfer = transfer;
					record.cells = message.cells;
					const data = answer(message.bytes, message.cells, message);
					if (data === NEVER) return;
					queueMicrotask(() =>
						data === FAIL
							? (this.onerror as (e: Pick<Event, 'preventDefault'>) => void)({
									preventDefault() {}
								})
							: (this.onmessage as (e: { data: unknown }) => void)({ data })
					);
				};
			}
		);
		return made;
	}
	afterEach(() => vi.unstubAllGlobals());

	const file = (bytes: ArrayBuffer) => new File([bytes], 'team.csv', { type: 'text/csv' });

	it('reads the file in a module worker, hands the bytes over and ends the worker', async () => {
		const made = stubWorker(parseWorkbook);
		const table = await readSpreadsheet(file(text('Email\r\na@x.in\r\n')));
		expect(table).toMatchObject({ headers: ['Email'], rows: [['a@x.in']] });
		expect(made).toEqual([
			{
				url: expect.stringContaining('read-sheet.worker.ts'),
				options: { type: 'module' },
				transfer: [expect.any(ArrayBuffer)],
				cells: 'shown',
				terminated: true
			}
		]);
	});

	it('asks the worker for the cells as values when the import reads them so', async () => {
		const made = stubWorker(parseWorkbook);
		await readSpreadsheet(file(text('Email\r\na@x.in\r\n')), undefined, 'values');
		expect(made[0]!.cells).toBe('values');
	});

	it('rejects with the reason the worker gave, and ends the worker', async () => {
		const made = stubWorker(() => 'too_many_rows');
		const read = readSpreadsheet(file(text('Email\r\n')));
		await expect(read).rejects.toBeInstanceOf(ReadFileError);
		await expect(read).rejects.toMatchObject({ reason: 'too_many_rows' });
		expect(made[0].terminated).toBe(true);
	});

	it('a worker that fails is an unreadable file, and ends the worker', async () => {
		const made = stubWorker(() => FAIL);
		await expect(readSpreadsheet(file(text('Email\r\n')))).rejects.toMatchObject({
			reason: 'unreadable'
		});
		expect(made[0].terminated).toBe(true);
	});

	it('an abandoned read ends the worker and rejects with the reason', async () => {
		const made = stubWorker(() => NEVER);
		const controller = new AbortController();
		const read = readSpreadsheet(file(text('Email\r\n')), controller.signal);
		await vi.waitFor(() => expect(made).toHaveLength(1));
		controller.abort(new DOMException('picked another file', 'AbortError'));
		await expect(read).rejects.toMatchObject({ name: 'AbortError' });
		expect(made[0].terminated).toBe(true);
	});

	it('does not read a file over MAX_FILE_BYTES', async () => {
		const made = stubWorker(parseWorkbook);
		const big = new File([new Uint8Array(MAX_FILE_BYTES + 1)], 'big.xlsx');
		await expect(readSpreadsheet(big)).rejects.toMatchObject({ reason: 'unreadable' });
		expect(made).toEqual([]);
	});

	const workbook = (bytes: ArrayBuffer) => new File([bytes], 'company.xlsx');

	it('reads a whole workbook in the worker: the sheets asked for, and every name', async () => {
		let asked: unknown;
		const made = stubWorker((_bytes, _cells, message) => {
			asked = message?.book;
			return { sheetNames: ['Suppliers'], sheets: [] };
		});
		const book = await readBookFile(workbook(text('x')), ['Suppliers', 'Products']);
		expect(book).toEqual({ sheetNames: ['Suppliers'], sheets: [] });
		expect(asked).toEqual(['Suppliers', 'Products']);
		expect(made[0]).toMatchObject({ transfer: [expect.any(ArrayBuffer)], terminated: true });
	});

	it('a whole workbook is an .xlsx: another file is refused unread', async () => {
		const made = stubWorker(() => ({ sheetNames: [], sheets: [] }));
		const csv = new File([text('Source key')], 'company.csv');
		await expect(readBookFile(csv, ['Suppliers'])).rejects.toMatchObject({ reason: 'not_xlsx' });
		expect(made).toEqual([]);
	});

	it('rejects with the reason the worker gave for a workbook', async () => {
		stubWorker(() => 'too_many_rows');
		await expect(readBookFile(workbook(text('x')), ['Suppliers'])).rejects.toMatchObject({
			reason: 'too_many_rows'
		});
	});

	it('writes the result workbook in the worker, and ends it', async () => {
		let asked: unknown;
		const bytes = new ArrayBuffer(4);
		const made = stubWorker((_bytes, _cells, message) => {
			asked = message?.result;
			return bytes;
		});
		const sheets = [{ name: 'Suppliers', rows: [['Title']] }];
		const blob = await writeResultFile(sheets);
		expect(asked).toEqual(sheets);
		expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
		expect(blob.size).toBe(4);
		expect(made[0]!.terminated).toBe(true);
	});
});

describe('the parser stays in the worker', () => {
	const files = (readdirSync('src', { recursive: true }) as string[])
		.map((f) => posix.join('src', f.replaceAll('\\', '/')))
		.filter((f) => /\.(ts|svelte)$/.test(f));
	const known = new Set(files);
	const isFile = (f: string) => known.has(f);
	const sources = new Map<string, string>();
	const sourceOf = (f: string) => {
		let source = sources.get(f);
		if (source === undefined) sources.set(f, (source = readFileSync(f, 'utf8')));
		return source;
	};
	/**
	 * The files with an import `wanted` accepts. A specifier is written in its file, so one without `mentions` in its
	 * text cannot import it and is not parsed: two parsers over every file of src ran past the test's timeout when the
	 * whole suite shared the machine.
	 */
	const importers = (mentions: string, wanted: (spec: string, from: string) => boolean) =>
		files.filter(
			(f) =>
				sourceOf(f).includes(mentions) &&
				importsOf(sourceOf(f), f).some(({ spec }) => wanted(spec, f))
		);

	it('only the readers import xlsx, and only the worker imports them', () => {
		const SHEET = 'src/lib/features/imports/read-sheet.ts';
		const BOOK = 'src/lib/features/imports/book/book-file.ts';
		const WORKER = 'src/lib/features/imports/read-sheet.worker.ts';
		expect(importers('xlsx', (spec) => spec === 'xlsx' || spec.startsWith('xlsx/')).sort()).toEqual(
			[BOOK, SHEET].sort()
		);
		// the specifier names the module: its file name without the extension is in it
		const of = (file: string) =>
			importers(
				posix.basename(file, '.ts'),
				(spec, from) => resolveSpec(from, spec, isFile) === file
			).sort();
		// the workbook reader shares the sheet reader's cell reading
		expect(of(SHEET)).toEqual([BOOK, WORKER].sort());
		expect(of(BOOK)).toEqual([WORKER]);
	});
});
