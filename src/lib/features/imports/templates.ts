/**
 * The template file each kind of import offers ("Download the template"): its headers and example rows. The files in
 * `static/import-templates/` are written from these. Only the kinds that import today have one: the team's, and each
 * workbook kind's, which is its v1 sheet (`WORKBOOK_SHEETS`: named as it, its columns' headers, its example rows), so
 * the templates side by side make a v1 workbook.
 */
import type { ImportKindKey } from './types.ts';
import {
	WORKBOOK_SHEETS,
	exampleCells,
	sheetHeaders,
	type WorkbookKindKey
} from './workbook/sheets.ts';

type Template = {
	file: string;
	/** The file's one sheet: a workbook kind's v1 sheet name. */
	sheet: string;
	headers: readonly string[];
	example: readonly string[][];
};

const workbookTemplate = (key: WorkbookKindKey): Template => {
	const sheet = WORKBOOK_SHEETS[key];
	return {
		file: sheet.template.file,
		sheet: sheet.sheet,
		headers: sheetHeaders(sheet),
		example: exampleCells(sheet)
	};
};

// every entry is pure: a module that reads the barrel but not TEMPLATES (the users gateway, on first loads) drops it
export const TEMPLATES = {
	users: {
		file: '/import-templates/team.xlsx',
		sheet: 'Team',
		headers: ['First name', 'Last name', 'Email', 'Role', 'Reports to (email)'],
		example: [
			['Meera', 'Sharma', 'meera.sharma@example.com', 'Area Manager', ''],
			['Arjun', 'Patel', 'arjun.patel@example.com', 'MR', 'meera.sharma@example.com']
		]
	},
	suppliers: /*#__PURE__*/ workbookTemplate('suppliers'),
	products: /*#__PURE__*/ workbookTemplate('products'),
	batches: /*#__PURE__*/ workbookTemplate('batches'),
	customer_accounts: /*#__PURE__*/ workbookTemplate('customer_accounts'),
	opening_bills: /*#__PURE__*/ workbookTemplate('opening_bills')
} satisfies Partial<Record<ImportKindKey, Template>>;
