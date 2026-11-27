export const ALLOWLIST_FILE: string;
export const NOT_IMPORTERS: string[];
export function findLegacyImports(
	rel: string,
	src: string
): Array<{ line: number; list: 'drawer' | 'legacyDataTable'; what: string }>;
export function checkLegacyImports(
	allowlist: {
		drawer: string[];
		notes?: Record<string, string>;
		counts?: Record<string, Record<string, number>>;
	},
	files: Map<string, string>
): { violations: string[]; stale: string[] };
