/**
 * One toolbar everywhere (W3 lists plan 2 Task 4, spec §5): every stable app's list draws its search, filters, status
 * chips and chips through `ListToolbar`, never a search box or a chip row of its own beside it. The lists are found,
 * not listed (review A-M12): every component of a stable feature that draws a list, a list toolbar or one of its
 * parts.
 */
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** CLAUDE.md "stable features": the ones a shared piece migrates in the same commit. */
const STABLE = '{auth,home,tenant,users,roles,permission-requests,operator,audit,search}';

/** A list, its toolbar, or a part only the toolbar may draw. */
const LIST_PART =
	/<(ListPane|ResourceListPage|ListToolbar|SearchInput|FilterBar|FilterChips|StatusChips)\b/;

const discovered = [
	...globSync(`src/lib/features/${STABLE}/**/*.svelte`),
	// Platform access and every list on the page template
	'src/lib/components/data/ResourceListPage.svelte'
]
	.map((f) => f.replaceAll('\\', '/'))
	.filter((f) => LIST_PART.test(readFileSync(f, 'utf8')))
	.sort();

/** The source with every `{#snippet status()}…{/snippet}` (the toolbar's status slot) taken out. */
const outsideStatusSlot = (src: string) =>
	src.replace(/\{#snippet status\(\)\}[\s\S]*?\{\/snippet\}/g, '');

describe('every stable list has the one list toolbar', () => {
	it('finds the stable lists (a discovery that found none would check nothing)', () => {
		expect(discovered).toEqual(
			expect.arrayContaining([
				'src/lib/features/roles/components/RolesApp.svelte',
				'src/lib/features/operator/tenants/components/CompaniesApp.svelte',
				'src/lib/features/operator/people/components/PeopleApp.svelte',
				'src/lib/features/operator/people/components/StaffEmailChanges.svelte',
				'src/lib/features/users/components/TeamApp.svelte',
				'src/lib/features/audit/components/ActivityFeed.svelte',
				'src/lib/components/data/ResourceListPage.svelte'
			])
		);
	});

	it.each(discovered)('%s', (file) => {
		const src = readFileSync(file, 'utf8');
		expect(src).not.toMatch(/<SearchInput\b/);
		expect(outsideStatusSlot(src)).not.toMatch(/<StatusChips\b/);
		expect(src).not.toMatch(/<FilterBar\b|<FilterChips\b/);
		// a list with a toolbar above it draws that toolbar as the one ListToolbar
		if (
			/<(ListPane|ResourceListPage)\b/.test(src) &&
			/toolbar/.test(src) &&
			!/<ResourceListPage\b/.test(src)
		)
			expect(src).toMatch(/<ListToolbar\b/);
	});
});
