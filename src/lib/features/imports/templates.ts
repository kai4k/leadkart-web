/**
 * The template file each kind of import offers ("Download the template"): its headers and example rows. The files in
 * `static/import-templates/` are written from these. Only the kinds that import today have one: the team's, and each
 * workbook kind's, which is its v1 sheet (`WORKBOOK_SHEETS`: named as it, its columns' headers, its example rows), so
 * the templates side by side make a v1 workbook.
 */
import {
	WORKBOOK_SHEETS,
	exampleCells,
	sheetHeaders,
	type WorkbookSheetKey
} from './workbook/sheets.ts';

type Template = {
	file: string;
	/** The file's one sheet: a workbook kind's v1 sheet name. */
	sheet: string;
	headers: readonly string[];
	example: readonly string[][];
};

const workbookTemplate = (key: WorkbookSheetKey): Template => {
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
		headers: ['First name', 'Last name', 'Email', 'Role', 'Reports to (email)', 'Mobile'],
		example: [
			['Meera', 'Sharma', 'meera.sharma@example.com', 'Area Manager', '', '9876500001'],
			['Arjun', 'Patel', 'arjun.patel@example.com', 'MR', 'meera.sharma@example.com', '9876500002']
		]
	},
	suppliers: /*#__PURE__*/ workbookTemplate('suppliers'),
	products: /*#__PURE__*/ workbookTemplate('products'),
	batches: /*#__PURE__*/ workbookTemplate('batches'),
	customers: /*#__PURE__*/ workbookTemplate('customers'),
	open_bills: /*#__PURE__*/ workbookTemplate('open_bills')
} satisfies Partial<Record<'users' | WorkbookSheetKey, Template>>;
