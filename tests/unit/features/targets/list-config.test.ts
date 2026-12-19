/** The Targets list: its key, its band filter, and the rows the band, the team, the search and the sort leave. */
import { beforeEach, describe, expect, it } from 'vitest';
import { SalesTargetNode } from '#lib/api/generated/index.ts';
import { TARGETS_LIST } from '#lib/features/targets/list-config.ts';
import { achievementBand, targetList, targetRow } from '#lib/features/targets/view-models.ts';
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

describe('achievementBand edges (raw amounts, never a rounded percent)', () => {
	it('below 80, on track from 80, above from the target; none without a target', () => {
		const of100 = [0, 79, 80, 99, 100, 140].map((achieved) => achievementBand(achieved, 100));
		expect(of100).toEqual(['below', 'below', 'on_track', 'on_track', 'above', 'above']);
		expect(achievementBand(5, null)).toBeNull();
		expect(achievementBand(5, 0)).toBeNull();
	});

	it('a percent that would round up does not move the band, and the row never claims it', () => {
		// ₹4,000 short of ₹10L, and half a percent short of 80%
		expect(achievementBand(99_600_000, 100_000_000)).toBe('on_track');
		expect(achievementBand(79_500_000, 100_000_000)).toBe('below');
		const percent = (achieved: number) => targetRow(node('A', 0, achieved, 100_000_000), 0).percent;
		expect(percent(99_600_000)).toBe(99);
		expect(percent(79_500_000)).toBe(79);
		expect(percent(80_000_000)).toBe(80);
		expect(percent(100_000_000)).toBe(100);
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

	it('achievement sort goes by the amounts, so two rows that read the same percent still order', () => {
		nodes = [node('Asha', 0, 99_200, 100_000), node('Bina', 1, 99_600, 100_000)];
		expect(list({ sort: 'achievement:desc' })).toEqual(['Bina:0', 'Asha:0']);
	});

	it('a sorted team is flat too: the depth of the tree is dropped', () => {
		expect(list({ team: nodes[1].membership_id, sort: 'name:asc' })).toEqual([
			'Asha:0',
			'Chetan:0'
		]);
	});
});
