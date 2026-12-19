/** The Targets list: its key, its band filter, and the rows the band, the team, the search and the sort leave. */
import { beforeEach, describe, expect, it } from 'vitest';
import { SalesTargetNode } from '#lib/api/generated/index.ts';
import { TARGETS_LIST } from '#lib/features/targets/list-config.ts';
import { achievementBand, targetList } from '#lib/features/targets/view-models.ts';
import { fake } from '../../../support/fake/vitest.ts';

const node = (name: string, depth: number, achieved: number, target: number | null = 100) =>
	fake(SalesTargetNode, {
		name,
		depth,
		team_target_paise: target,
		team_achieved_paise: achieved
	});

const tree = () => [
	node('Meera', 0, 90),
	node('Asha', 1, 120),
	node('Chetan', 2, 10),
	node('Bina', 1, 0, null)
];
const names = (rows: ReturnType<typeof targetList>) => rows.map((r) => `${r.node.name}:${r.depth}`);
let nodes: ReturnType<typeof tree>;
beforeEach(() => {
	nodes = tree();
});
const list = (over: Partial<Parameters<typeof targetList>[1]> = {}) =>
	names(
		targetList(nodes, { team: undefined, band: undefined, search: '', sort: 'team:asc', ...over })
	);

describe('achievementBand edges', () => {
	it('below 80, on track 80 to 99, above from 100; none without a target', () => {
		expect([0, 79, 80, 99, 100, 140].map(achievementBand)).toEqual([
			'below',
			'below',
			'on_track',
			'on_track',
			'above',
			'above'
		]);
		expect(achievementBand(null)).toBeNull();
	});
});

describe('the list', () => {
	it('is registered under Go’s key, with the reporting tree as its default order', () => {
		expect(TARGETS_LIST.key).toBe('targets.targets');
		expect(list()).toEqual(['Meera:0', 'Asha:1', 'Chetan:2', 'Bina:1']);
	});

	it('a team is that member and those under them, indented from the member', () => {
		expect(list({ team: nodes[1].membership_id })).toEqual(['Asha:0', 'Chetan:1']);
		expect(list({ team: 'nobody' })).toEqual([]);
	});

	it('a band, a search or a sort gives a flat list', () => {
		expect(list({ band: 'on_track' })).toEqual(['Meera:0']);
		expect(list({ band: 'above' })).toEqual(['Asha:0']);
		expect(list({ search: ' CHE ' })).toEqual(['Chetan:0']);
		expect(list({ sort: 'achievement:desc' })).toEqual(['Asha:0', 'Meera:0', 'Chetan:0', 'Bina:0']);
		expect(list({ sort: 'name:asc' })).toEqual(['Asha:0', 'Bina:0', 'Chetan:0', 'Meera:0']);
	});
});
