/**
 * Spread a quarter: one member's quarter target split over the open months and saved in one call. The sheet says
 * how many months it spreads over, refuses a missing member or total, sends whole paise, and a changed month (409)
 * says nothing was saved.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	boards: {} as Record<string, unknown>
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{
			createQuery: (options: () => { queryKey: string[]; enabled: boolean }) => ({
				get data() {
					const { queryKey, enabled } = options();
					return enabled ? h.boards[queryKey[2]!] : undefined;
				}
			})
		}
	)
);
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn(), invalidate: vi.fn() }));
const gw = vi.hoisted(() => ({ getBoard: vi.fn(), saveMonths: vi.fn() }));
vi.mock('#lib/features/targets/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));
vi.mock('#lib/features/targets/api', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));

import { ConflictError } from '#lib/api/api-errors.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import SpreadQuarterSheet from '#lib/features/targets/components/SpreadQuarterSheet.svelte';
import { targetsBoardSchema } from '#lib/features/targets/schemas.ts';
import { fake } from '../../../support/fake/vitest.ts';

const M = '00000000-0000-4000-8000-0000000000a1';
const onOpenChange = vi.fn();
const board = (month: string, version: number) =>
	fake(targetsBoardSchema, {
		from: month,
		to: month,
		nodes: [{ ...fake(targetsBoardSchema).nodes[0]!, membership_id: M, version }]
	});

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	vi.clearAllMocks();
	h.qc = createQueryClient();
	vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
	h.boards = { '2026-11': board('2026-11', 4), '2026-12': board('2026-12', 9) };
	target = document.body.appendChild(document.createElement('div'));
	component = mount(SpreadQuarterSheet as never, {
		target,
		props: {
			open: true,
			onOpenChange,
			members: [
				{ id: M, name: 'Priya Nair' },
				{ id: '00000000-0000-4000-8000-0000000000a2', name: 'Ravi Kumar' }
			],
			months: ['2026-11', '2026-12'],
			quarterLabel: 'Q3 FY 2026-27'
		}
	});
	flushSync();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

const totalInput = () =>
	[...document.querySelectorAll<HTMLInputElement>('input')].find(
		(i) => i.labels?.[0]?.textContent?.trim() === 'Quarter target'
	)!;
const choose = (id: string) => {
	const select = document.querySelector<HTMLSelectElement>('select[name="member"]')!;
	select.value = id;
	select.dispatchEvent(new Event('change', { bubbles: true }));
	flushSync();
};
const typeTotal = (rupees: string) => {
	const input = totalInput();
	input.focus();
	input.value = rupees;
	input.dispatchEvent(
		new InputEvent('input', { bubbles: true, inputType: 'insertText', data: rupees })
	);
	input.blur();
	flushSync();
};
const submit = () => {
	document.querySelector<HTMLFormElement>('#spread-quarter-form')!.requestSubmit();
	flushSync();
};

describe('the sheet', () => {
	it('says which quarter and over how many months', () => {
		expect(document.body.textContent).toContain('Q3 FY 2026-27');
		expect(document.body.textContent).toContain('2 months');
	});

	it('offers each member to choose', () => {
		const names = [...document.querySelectorAll<HTMLOptionElement>('select[name="member"] option')]
			.map((o) => o.textContent?.trim())
			.filter(Boolean);
		expect(names).toContain('Priya Nair');
		expect(names).toContain('Ravi Kumar');
	});
});

describe('submitting', () => {
	it('splits the rupees over the open months, in whole paise, in one call', async () => {
		gw.saveMonths.mockResolvedValue(null);
		choose(M);
		typeTotal('10000');
		submit();
		await vi.waitFor(() => expect(gw.saveMonths).toHaveBeenCalledTimes(1));
		const { plans } = gw.saveMonths.mock.calls[0]![0] as {
			plans: { period: string; membership_id: string; value_paise: number }[];
		};
		expect(plans.map((p) => p.period)).toEqual(['2026-11', '2026-12']);
		expect(plans.every((p) => p.membership_id === M)).toBe(true);
		expect(plans.map((p) => p.value_paise)).toEqual([500_000, 500_000]);
		expect(plans).toMatchObject([{ expected_version: 4 }, { expected_version: 9 }]);
	});

	it('shows what each month holds now for the chosen member', () => {
		choose(M);
		expect(document.body.textContent).toContain('November now: ₹');
		expect(document.body.textContent).toContain('December now: ₹');
	});

	it('sends nothing while a month is still unread', async () => {
		delete h.boards['2026-12'];
		choose(M);
		typeTotal('5000');
		submit();
		await vi.waitFor(() => expect(document.body.textContent).toContain('not loaded yet'));
		expect(gw.saveMonths).not.toHaveBeenCalled();
	});

	it('a total that is not whole rupees is refused as typed, never rounded', async () => {
		choose(M);
		typeTotal('10000.5');
		expect(totalInput().value).toBe('10000.5');
		submit();
		await Promise.resolve();
		expect(gw.saveMonths).not.toHaveBeenCalled();
	});

	it('without a member or a total nothing is sent and the fields say why', async () => {
		submit();
		await vi.waitFor(() => expect(document.body.textContent).toContain('Choose a member'));
		expect(document.body.textContent).toContain('Enter the quarter target');
		expect(gw.saveMonths).not.toHaveBeenCalled();
	});

	it('a total typed and then cleared is a missing total, not zero rupees', async () => {
		choose(M);
		typeTotal('5000');
		typeTotal('');
		submit();
		await vi.waitFor(() => expect(document.body.textContent).toContain('Enter the quarter target'));
		expect(gw.saveMonths).not.toHaveBeenCalled();
	});

	it('a month that changed meanwhile (409) says nothing was saved', async () => {
		gw.saveMonths.mockRejectedValue(new ConflictError('stale'));
		choose(M);
		typeTotal('5000');
		submit();
		await vi.waitFor(() => expect(document.body.textContent).toContain('Nothing was saved'));
	});
});
