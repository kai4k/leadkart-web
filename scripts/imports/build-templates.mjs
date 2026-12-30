#!/usr/bin/env node
/**
 * Writes the import templates ("Download the template") into static/import-templates/ from `TEMPLATES`
 * (src/lib/features/imports/import-template-files.ts): for each file, its sheets (a workbook kind's v1 sheet name; the leads
 * workbook's file holds its Read me, Team, Leads and Follow-ups) each with the header row, the example rows and a
 * column width per header. Run it after a template changes (`node scripts/imports/build-templates.mjs`); the files
 * are committed, and tests/unit/features/imports/import-template-files.test.ts reads them back. The output is the same bytes on
 * every run (no dates in the workbook, fixed zip times), so a re-run without a change leaves git clean.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as XLSX from 'xlsx';
import { templateFiles } from '../../src/lib/features/imports/import-template-files.ts';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

/** A column as wide as its longest cell, with room to spare (Excel's character widths). */
const widthOf = (cells) => ({ wch: Math.max(...cells.map((c) => c.length)) + 4 });

for (const [file, templates] of templateFiles()) {
	const book = XLSX.utils.book_new();
	for (const template of templates) {
		const rows = [template.headers, ...template.example];
		const sheet = XLSX.utils.aoa_to_sheet(rows.map((row) => [...row]));
		sheet['!cols'] = template.headers.map((_, i) => widthOf(rows.map((row) => row[i] ?? '')));
		XLSX.utils.book_append_sheet(book, sheet, template.sheet);
	}
	const out = join(ROOT, 'static', file);
	mkdirSync(dirname(out), { recursive: true });
	writeFileSync(out, XLSX.write(book, { type: 'buffer', bookType: 'xlsx', compression: true }));
	console.log(`${templates.map((t) => t.sheet).join(' + ')}: ${file}`);
}
