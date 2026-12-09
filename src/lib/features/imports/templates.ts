/**
 * The template file each kind of import offers ("Download the template"): its headers and example rows. The files in
 * `static/import-templates/` are written from these. Only the kinds that import today have one.
 */
import type { ImportKindKey } from './types.ts';

type Template = { file: string; headers: readonly string[]; example: readonly string[][] };

export const TEMPLATES = {
	users: {
		file: '/import-templates/team.xlsx',
		headers: ['First name', 'Last name', 'Email', 'Role', 'Reports to (email)'],
		example: [
			['Meera', 'Sharma', 'meera.sharma@example.com', 'Area Manager', ''],
			['Arjun', 'Patel', 'arjun.patel@example.com', 'MR', 'meera.sharma@example.com']
		]
	}
} satisfies Partial<Record<ImportKindKey, Template>>;
