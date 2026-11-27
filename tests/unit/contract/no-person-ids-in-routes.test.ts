import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * CLAUDE.md rule 10: a person, a member (membership) or a platform staff profile never has an identifier in the
 * address bar, and neither does a company. They open as page state beside their list. Business records (a lead, an
 * order, a quotation, a product or batch, a consignment note) may be linked by id. So no route under the people
 * apps takes a path parameter.
 */
const PEOPLE_AREAS = [
	'src/routes/(app)/settings/users',
	'src/routes/(app)/operator/persons',
	'src/routes/(app)/operator/scope/members',
	'src/routes/(app)/operator/tenants'
];

/** The route directories (as `/a/[b]`) under an area that hold a page or a server file. */
export function routeDirs(area: string, files: readonly string[]): string[] {
	return [
		...new Set(
			files
				.map((f) => f.replaceAll('\\', '/'))
				.filter((f) => f.startsWith(`${area}/`) && /\/\+(page|server|layout)[^/]*$/.test(f))
				.map((f) => f.replace(/\/[^/]+$/, ''))
		)
	];
}

describe('no person, member, staff or company id in a route', () => {
	const files = globSync('src/routes/**/*');

	it.each(PEOPLE_AREAS)('%s has no path parameter anywhere under it', (area) => {
		const dirs = routeDirs(area, files);
		expect(dirs.length, `${area} holds a page`).toBeGreaterThan(0);
		expect(dirs.filter((d) => /\[/.test(d.slice(area.length)))).toEqual([]);
	});

	it('the fence sees a parameter directory', () => {
		const sample = ['src/routes/(app)/settings/users/[[id=uuid]]/+page.svelte'];
		expect(
			routeDirs(PEOPLE_AREAS[0]!, sample).filter((d) => /\[/.test(d.slice(PEOPLE_AREAS[0]!.length)))
		).toHaveLength(1);
	});
});

/**
 * Nor in the query string (RW3-M13): the people apps keep their URL filters to an allowlist that holds no
 * identifier of a person, member or company (`role` is a role id, which may appear), and no component under them
 * writes a query string of its own. The open record is history state (`createPaneSelection`).
 */
const PEOPLE_COMPONENTS = ['src/lib/features/users', 'src/lib/features/operator'];
const ALLOWED_URL_FILTERS = new Set(['status', 'line', 'role']);

/** The keys a `createUrlFilters({ ... })` call declares in a source file. */
export function urlFilterKeys(source: string): string[] {
	const keys: string[] = [];
	for (const call of source.matchAll(
		/createUrlFilters\s*(?:<[^>]*>)?\s*\(\s*\{([\s\S]*?)\n\t\}\s*[,)]/g
	)) {
		for (const key of call[1]!.matchAll(/^\s*([a-z_]+)\s*:\s*\{/gim)) keys.push(key[1]!);
	}
	return keys;
}

describe('no person, member or company id in a query string', () => {
	const files = PEOPLE_COMPONENTS.flatMap((dir) => globSync(`${dir}/**/*.{svelte,ts}`));
	const read = (f: string) => readFileSync(f, 'utf8');

	it('the people apps declare URL filters from the allowlist only', () => {
		const declared = files.flatMap((f) => urlFilterKeys(read(f)).map((k) => `${f}: ${k}`));
		expect(declared.length, 'the fence reads the apps that declare filters').toBeGreaterThan(0);
		expect(declared.filter((d) => !ALLOWED_URL_FILTERS.has(d.split(': ')[1]!))).toEqual([]);
	});

	it('no component under them writes a query string itself', () => {
		const writes = files.filter((f) =>
			/goto\(\s*[`'"]\?|searchParams\.set\(|[?&](member|person|tenant|company|id)=/.test(read(f))
		);
		expect(writes).toEqual([]);
	});

	it('the fence reads a declared key', () => {
		const sample = `const f = createUrlFilters<X>({\n\t\tmember: { type: 'string', label: 'Member' }\n\t});`;
		expect(urlFilterKeys(sample)).toEqual(['member']);
	});
});
