import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { read, utils } from 'xlsx';
import { TEMPLATES } from '#lib/features/imports/templates.ts';
import {
	WORKBOOK_SHEETS,
	exampleCells,
	sheetHeaders
} from '#lib/features/imports/workbook/sheets.ts';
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

	it.each(Object.entries(TEMPLATES))(
		'%s: the file in static/ is the template (scripts/imports/build-templates.mjs wrote it)',
		(_, template) => {
			const book = read(readFileSync(join(process.cwd(), 'static', template.file)), {
				cellStyles: true
			});
			expect(book.SheetNames).toEqual([template.sheet]);
			const sheet = book.Sheets[template.sheet];
			const rows = utils.sheet_to_json<string[]>(sheet, { header: 1, defval: '' });
			expect(rows[0]).toEqual(template.headers);
			expect(rows.slice(1)).toEqual(template.example);
			expect(sheet['!cols']).toHaveLength(template.headers.length);
		}
	);
});
