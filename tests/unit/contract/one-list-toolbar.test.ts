/**
 * One toolbar everywhere (W3 lists plan 2 Task 4, spec §5): every stable app's list draws its search, filters, status
 * chips and chips through `ListToolbar`, never a search box or a chip row of its own beside it.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const STABLE_LISTS = [
	'src/lib/features/roles/components/RolesApp.svelte',
	'src/lib/features/operator/tenants/components/CompaniesApp.svelte',
	'src/lib/features/operator/people/components/PeopleApp.svelte',
	'src/lib/features/operator/people/components/StaffEmailChanges.svelte',
	'src/lib/features/users/components/TeamApp.svelte',
	'src/lib/features/audit/components/ActivityFeed.svelte',
	// Platform access, through the page template
	'src/lib/components/data/ResourceListPage.svelte'
];

/** The source with every `{#snippet status()}…{/snippet}` (the toolbar's status slot) taken out. */
const outsideStatusSlot = (src: string) =>
	src.replace(/\{#snippet status\(\)\}[\s\S]*?\{\/snippet\}/g, '');

describe('every stable list has the one list toolbar', () => {
	it.each(STABLE_LISTS)('%s', (file) => {
		const src = readFileSync(file, 'utf8');
		expect(src).toMatch(/<ListToolbar\b/);
		expect(src).not.toMatch(/<SearchInput\b/);
		expect(outsideStatusSlot(src)).not.toMatch(/<StatusChips\b/);
		expect(src).not.toMatch(/<FilterBar\b|<FilterChips\b/);
	});
});
