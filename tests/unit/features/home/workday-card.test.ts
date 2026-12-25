/** The day card: Start / End stamps the caller's own day; an ended day offers neither. */
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import WorkdayCard from '#lib/features/home/components/WorkdayCard.svelte';

const stamp = vi.hoisted(() => vi.fn());
vi.mock('#lib/features/attendance/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	dayStampMutation: () => ({ isPending: false, mutate: stamp })
}));

let card: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (card) unmount(card);
	document.body.innerHTML = '';
	stamp.mockClear();
});

function render(state: 'not_started' | 'working' | 'ended') {
	card = mount(WorkdayCard, {
		target: document.body,
		props: {
			slot: { key: 'workday', app: 'team' } as never,
			data: { state, report_mode: 'off', worked_minutes: 0, late: false } as never
		}
	});
	flushSync();
	return [...document.querySelectorAll('button')];
}

describe('WorkdayCard', () => {
	it.each([
		['not_started', 'start'],
		['working', 'end']
	] as const)('a %s day sends "%s"', (state, sent) => {
		render(state)[0]!.click();
		expect(stamp).toHaveBeenCalledWith(sent);
	});

	it('an ended day has no button', () => {
		expect(render('ended')).toHaveLength(0);
	});
});
