import { globSync } from 'node:fs';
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
