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
	open_bills: /*#__PURE__*/ workbookTemplate('open_bills'),
	// the leads workbook's sheets share one file (`LEADS_TEMPLATE_SHEETS` adds its Read me and Team)
	leads: /*#__PURE__*/ workbookTemplate('leads'),
	lead_follow_ups: /*#__PURE__*/ workbookTemplate('lead_follow_ups')
} satisfies Partial<Record<'users' | WorkbookSheetKey, Template>>;

/** One sheet of a template file: its name, its first row (the header row; a Read me's first label) and the rows under it. */
export type TemplateSheet = Pick<Template, 'sheet' | 'headers' | 'example'>;

/**
 * The sheets a template file carries before its kinds' own: the leads workbook's Read me (its version, which the reader
 * checks) and Team (the lookup for `Owner name` and `By`).
 */
const FILE_EXTRAS: Readonly<Record<string, readonly TemplateSheet[]>> = {
	'/import-templates/leads.xlsx': [
		{
			sheet: 'Read me',
			headers: ['Workbook version', '1'],
			example: [
				['What this is', "The company's leads, and the calls already made on them."],
				['Team', 'Owner name and By are looked up here, by name, for the mobile or email.'],
				['Follow-ups', 'Lead key is the Source key of a lead on the Leads sheet.'],
				['Lists', 'Optional: dropdown values. It is not read.']
			]
		},
		{
			sheet: 'Team',
			headers: ['Name', 'Mobile', 'Email'],
			example: [
				['Meera Sharma', '9876500001', 'meera.sharma@example.com'],
				['Arjun Patel', '9876500002', 'arjun.patel@example.com']
			]
		}
	]
};

/** Each template file with the sheets it holds, in the order they are written: its extras, then the kinds' sheets. */
export function templateFiles(): Map<string, TemplateSheet[]> {
	const files = new Map<string, TemplateSheet[]>();
	for (const template of Object.values(TEMPLATES)) {
		const sheets = files.get(template.file) ?? [...(FILE_EXTRAS[template.file] ?? [])];
		sheets.push(template);
		files.set(template.file, sheets);
	}
	return files;
}
