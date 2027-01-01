import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { read, utils } from 'xlsx';
import { TEMPLATES, templateFiles } from '#lib/features/imports/import-template-files.ts';
import {
	WORKBOOK_SHEETS,
	exampleCells,
	sheetHeaders
} from '#lib/features/imports/workbook/workbook-sheets.ts';
import { isPrecached } from '../../../../src/service-worker/precache-filter.ts';

describe('TEMPLATES', () => {
	it('the team template has the documented columns', () => {
		expect(TEMPLATES.users?.headers).toEqual([
			'First name',
			'Last name',
			'Email',
			'Role',
			'Reports to (email)',
			'Mobile'
		]);
		// each example person has a mobile, so the template shows the column filled
		expect(TEMPLATES.users?.example.map((row) => row.at(-1))).toEqual(['9876500001', '9876500002']);
	});

	it.each(Object.entries(WORKBOOK_SHEETS))(
		'%s: the template is the v1 sheet: its headers, its example rows',
		(key, sheet) => {
			const template = TEMPLATES[key as keyof typeof WORKBOOK_SHEETS];
			expect(template.file).toBe(sheet.template.file);
			// named as its v1 sheet: the templates make a v1 workbook side by side
			expect(template.sheet).toBe(sheet.sheet);
			expect(template.headers).toEqual(sheetHeaders(sheet));
			expect(template.example).toEqual(exampleCells(sheet));
			expect(template.example.length).toBeGreaterThan(0);
		}
	);

	it.each(Object.entries(TEMPLATES))(
		'%s: every example row fills every column; the file is fetched on an import view only',
		(_, template) => {
			for (const row of template.example) expect(row).toHaveLength(template.headers.length);
			expect(template.file).toMatch(/^\/import-templates\/[\w-]+\.xlsx$/);
			expect(isPrecached(template.file.slice(1))).toBe(false);
		}
	);

	it.each([...templateFiles()])(
		'%s: the file in static/ is its sheets (scripts/imports/build-templates.mjs wrote it)',
		(file, templates) => {
			const book = read(readFileSync(join(process.cwd(), 'static', file)), { cellStyles: true });
			expect(book.SheetNames).toEqual(templates.map((t) => t.sheet));
			for (const template of templates) {
				const sheet = book.Sheets[template.sheet]!;
				const rows = utils.sheet_to_json<string[]>(sheet, { header: 1, defval: '' });
				expect(rows[0], template.sheet).toEqual(template.headers);
				expect(rows.slice(1), template.sheet).toEqual(template.example);
				expect(sheet['!cols'], template.sheet).toHaveLength(template.headers.length);
			}
		}
	);

	it('the leads template is one workbook: Read me (version 1), Team, Leads, Follow-ups', () => {
		const book = read(readFileSync(join(process.cwd(), 'static', '/import-templates/leads.xlsx')));
		expect(book.SheetNames).toEqual(['Read me', 'Team', 'Leads', 'Follow-ups']);
		const rows = (name: string) =>
			utils.sheet_to_json<string[]>(book.Sheets[name]!, { header: 1, defval: '' });
		expect(rows('Read me')[0]).toEqual(['Workbook version', '1']);
		// exactly the design's headers (spec 7.6): the file a person fills in is the one the reader takes
		expect(rows('Leads')[0]).toEqual([
			'Source key',
			'Name',
			'Contact name',
			'Mobile',
			'Email',
			'Address 1',
			'Address 2',
			'City',
			'District',
			'PIN',
			'State',
			'GSTIN',
			'PAN',
			'Drug licence numbers',
			'Has drug licence',
			'Has GST',
			'Business type',
			'Medicine system',
			'Order value',
			'Buying within',
			'Product ranges',
			'Dosage forms',
			'Stage',
			'Temperature',
			'Lost reason',
			'Next follow-up',
			'Owner name',
			'Owner mobile',
			'Owner email',
			'Lead notes'
		]);
		expect(rows('Leads')).toHaveLength(3); // two example leads
		expect(rows('Follow-ups')[0]).toEqual([
			'Source key',
			'Lead key',
			'Date',
			'Outcome',
			'Notes',
			'By'
		]);
		expect(rows('Follow-ups')).toHaveLength(4); // three example calls
	});
});
