#!/usr/bin/env node
/**
 * Writes the import templates ("Download the template") into static/import-templates/ from `TEMPLATES`
 * (src/lib/features/imports/templates.ts): for each kind, one sheet named as the template says (a workbook kind's v1
 * sheet name) with the header row, the example rows and a
 * column width per header. Run it after a template changes (`node scripts/imports/build-templates.mjs`); the files
 * are committed, and tests/unit/features/imports/templates.test.ts reads them back. The output is the same bytes on
 * every run (no dates in the workbook, fixed zip times), so a re-run without a change leaves git clean.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as XLSX from 'xlsx';
import { TEMPLATES } from '../../src/lib/features/imports/templates.ts';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

/** A column as wide as its longest cell, with room to spare (Excel's character widths). */
const widthOf = (cells) => ({ wch: Math.max(...cells.map((c) => c.length)) + 4 });

for (const [kind, template] of Object.entries(TEMPLATES)) {
	const rows = [template.headers, ...template.example];
	const sheet = XLSX.utils.aoa_to_sheet(rows.map((row) => [...row]));
	sheet['!cols'] = template.headers.map((_, i) => widthOf(rows.map((row) => row[i] ?? '')));
	const book = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(book, sheet, template.sheet);
	const out = join(ROOT, 'static', template.file);
	mkdirSync(dirname(out), { recursive: true });
	writeFileSync(out, XLSX.write(book, { type: 'buffer', bookType: 'xlsx', compression: true }));
	console.log(`${kind}: ${template.file}`);
}
