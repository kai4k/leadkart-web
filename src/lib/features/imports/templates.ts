/**
 * The template file each kind of import offers ("Download the template"): its headers and example rows. The files in
 * `static/import-templates/` are written from these. Only the kinds that import today have one: the team's, and each
 * workbook kind's, which is its v1 sheet (`WORKBOOK_SHEETS`: its columns' headers, its example rows).
 */
import type { ImportKindKey } from './types.ts';
import {
	WORKBOOK_SHEETS,
	exampleCells,
	sheetHeaders,
	type WorkbookKindKey
} from './workbook/sheets.ts';

type Template = { file: string; headers: readonly string[]; example: readonly string[][] };

const workbookTemplate = (key: WorkbookKindKey): Template => {
	const sheet = WORKBOOK_SHEETS[key];
	return { file: sheet.template.file, headers: sheetHeaders(sheet), example: exampleCells(sheet) };
};

export const TEMPLATES = {
	users: {
		file: '/import-templates/team.xlsx',
		headers: ['First name', 'Last name', 'Email', 'Role', 'Reports to (email)'],
		example: [
			['Meera', 'Sharma', 'meera.sharma@example.com', 'Area Manager', ''],
			['Arjun', 'Patel', 'arjun.patel@example.com', 'MR', 'meera.sharma@example.com']
		]
	},
	suppliers: workbookTemplate('suppliers'),
	products: workbookTemplate('products'),
	batches: workbookTemplate('batches'),
	customer_accounts: workbookTemplate('customer_accounts'),
	opening_bills: workbookTemplate('opening_bills')
} satisfies Partial<Record<ImportKindKey, Template>>;
