/**
 * The "Set targets" grid: one row per member Go lets the caller set (`can_set`), a money cell per row, only the plans
 * that changed are sent (each at the version it was read at), a past month needs its reason, switching month with
 * unsaved edits asks first, and each refusal says what to do next while what was typed stays.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { createFakeSave, type FakeSave } from './fake-save.svelte.ts';
import { reactiveProps } from '../../helpers/reactive-props.svelte.ts';

const h = vi.hoisted(() => ({
	board: { isPending: false, isError: false, error: null, data: undefined as unknown } as Record<
		string,
		unknown
	>,
	last: { isPending: false, isError: false, error: null, data: undefined as unknown } as Record<
		string,
		unknown
	>,
	getters: [] as (() => { from: string; to: string } | null)[],
	save: undefined as unknown as FakeSave
}));

vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../../helpers/reactive-page.svelte.ts');
	return { page: createReactiveUrlPage(new URL('http://localhost/reports/targets/set')) };
});
const queries = vi.hoisted(() => ({
	targetsBoardQuery: (getRange: () => { from: string; to: string } | null) => {
		h.getters.push(getRange);
		// the grid asks for the month, then for the month before it
		return h.getters.length % 2 === 1 ? h.board : h.last;
	},
	saveTargetsMutation: () => h.save.mutation,
	spreadQuarterMutation: () => h.save.mutation
}));
vi.mock('#lib/features/targets/queries.ts', () => queries);
vi.mock('#lib/features/targets/queries', () => queries);
vi.mock('#lib/features/targets/components/ProductLinesSheet.svelte', async () => ({
	default: (await import('../../stubs/Empty.svelte')).default
}));
vi.mock('#lib/features/targets/components/SpreadQuarterSheet.svelte', async () => ({
	default: (await import('../../stubs/Empty.svelte')).default
}));

import SetTargetsGrid from '#lib/features/targets/components/SetTargetsGrid.svelte';
import { ApiError, ConflictError } from '#lib/api/api-errors.ts';
import {
	SalesTargetNode,
	SalesTargetProduct,
	SalesTargetsResponse
} from '#lib/api/generated/index.ts';
import { addMonths, calendarAt, pastMonths } from '#lib/features/targets/view-models.ts';
import { formatPeriodLong } from '#lib/utils/format.ts';
import { fake } from '../../../support/fake/vitest.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const calendar = calendarAt(new Date('2026-11-18T06:00:00Z'));
const THIS = calendar.thisMonth;
const node = (over: Record<string, unknown>) =>
	fake(SalesTargetNode, { products: [], active: true, can_set: true, version: 1, ...over });
const priya = () =>
	node({ membership_id: U(1), name: 'Priya Nair', target_paise: 5_000_000, version: 3 });
const ravi = () =>
	node({
		membership_id: U(2),
		name: 'Ravi Kumar',
		target_paise: null,
		version: 0,
		products: [
			fake(SalesTargetProduct, { target_qty: 4 }),
			fake(SalesTargetProduct, { target_qty: 9 })
		]
	});
const boss = () => node({ membership_id: U(9), name: 'The Owner', can_set: false });
const boardOf = (nodes: unknown[], mayEditPast = false) =>
	fake(SalesTargetsResponse, { may_edit_past: mayEditPast, nodes: nodes as never[] });

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.board = reactiveProps({
		isPending: false,
		isError: false,
		error: null,
		data: boardOf([boss(), priya(), ravi()]) as unknown
	});
	h.last = { isPending: false, isError: false, error: null, data: undefined };
	h.getters = [];
	h.save = createFakeSave();
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});
function open() {
	component = mount(SetTargetsGrid as never, { target, props: { calendar } });
	flushSync();
}
const text = () => document.body.textContent ?? '';
const button = (name: string | RegExp) =>
	[...document.body.querySelectorAll('button')].find((b) =>
		typeof name === 'string' ? b.textContent?.trim() === name : name.test(b.textContent ?? '')
	) as HTMLButtonElement | undefined;
const cell = (name: string) => {
	const label = [...target.querySelectorAll('label')].find((l) => l.textContent?.trim() === name);
	return document.getElementById(label!.getAttribute('for')!) as HTMLInputElement;
};
const typeInto = (input: HTMLInputElement, value: string) => {
	input.focus();
	input.value = value;
	input.dispatchEvent(
		new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value })
	);
	flushSync();
	input.blur();
	flushSync();
};

describe('the rows', () => {
	it('lists only the members the caller may set, each with its stored target and product count', () => {
		open();
		expect(text()).toContain('Priya Nair');
		expect(text()).toContain('Ravi Kumar');
		expect(text()).not.toContain('The Owner');
		expect(cell('Priya Nair').value).toBe('50000');
		expect(cell('Ravi Kumar').value).toBe('');
		expect(button('2 products')).toBeDefined();
		expect(button('0 products')).toBeDefined();
		// its name starts with what it shows (WCAG 2.5.3), then whose products they are
		expect(button('2 products')!.getAttribute('aria-label')).toBe('2 products for Ravi Kumar');
	});

	it('shows last month beside it once that month is read', () => {
		h.last.data = boardOf([node({ membership_id: U(1), target_paise: 4_500_000 })]);
		open();
		expect(text()).toContain('₹45K');
	});

	it('nobody to set is said, and Spread is not offered', () => {
		h.board.data = boardOf([boss()]);
		open();
		expect(text()).toContain('Nobody to set targets for');
		expect(button('Spread quarter')!.disabled).toBe(true);
	});

	it('reads this month and the month before it', () => {
		open();
		expect(h.getters[0]!()).toEqual({ from: THIS, to: THIS });
		expect(h.getters[1]!()).toEqual({ from: addMonths(THIS, -1), to: addMonths(THIS, -1) });
	});
});

describe('saving', () => {
	it('nothing is saved until something changed', () => {
		open();
		expect(button('Save targets')!.disabled).toBe(true);
	});

	it('sends only the changed plans, each at the version it was read at, in paise', () => {
		open();
		typeInto(cell('Priya Nair'), '75000');
		expect(button('Save targets')!.disabled).toBe(false);
		button('Save targets')!.click();
		flushSync();
		expect(h.save.sent).toHaveLength(1);
		expect(h.save.sent[0]!.vars).toEqual({
			period: THIS,
			body: { plans: [{ membership_id: U(1), value_paise: 7_500_000, expected_version: 3 }] }
		});
	});

	it('clearing a cell sends null (no target), not zero', () => {
		open();
		typeInto(cell('Priya Nair'), '');
		button('Save targets')!.click();
		flushSync();
		expect(h.save.sent[0]!.vars).toMatchObject({
			body: { plans: [{ membership_id: U(1), value_paise: null }] }
		});
	});

	it('retyping the stored value is no change', () => {
		open();
		typeInto(cell('Priya Nair'), '50000');
		expect(button('Save targets')!.disabled).toBe(true);
	});

	it('once the save lands the fields show what is stored and Save rests again', () => {
		open();
		typeInto(cell('Priya Nair'), '75000');
		button('Save targets')!.click();
		flushSync();
		h.save.sent[0]!.onSuccess!();
		flushSync();
		expect(button('Save targets')!.disabled).toBe(true);
		expect(cell('Priya Nair').value).toBe('50000');
	});

	const reread = (priyaOver: Record<string, unknown>) => {
		h.board.data = boardOf([boss(), node({ ...priya(), ...priyaOver }), ravi()]);
		flushSync();
	};
	const saveNow = () => {
		button('Save targets')!.click();
		flushSync();
	};

	it('saves at the version the row was first typed over, not one read since', () => {
		open();
		typeInto(cell('Priya Nair'), '75000');
		reread({ target_paise: 6_000_000, version: 4 });
		saveNow();
		expect(h.save.sent[0]!.vars).toMatchObject({
			body: { plans: [{ membership_id: U(1), value_paise: 7_500_000, expected_version: 3 }] }
		});
	});

	it('after a conflict, saving again applies over the numbers now shown', () => {
		open();
		typeInto(cell('Priya Nair'), '75000');
		saveNow();
		reread({ target_paise: 6_000_000, version: 4 });
		h.save.sent[0]!.onError!(new ConflictError('x'));
		flushSync();
		saveNow();
		expect(h.save.sent[1]!.vars).toMatchObject({ body: { plans: [{ expected_version: 4 }] } });
	});

	it('keeps what was typed while a save was in flight', () => {
		open();
		typeInto(cell('Priya Nair'), '75000');
		saveNow();
		typeInto(cell('Ravi Kumar'), '1000');
		h.save.sent[0]!.onSuccess!();
		flushSync();
		expect(cell('Ravi Kumar').value).toBe('1000');
		expect(cell('Priya Nair').value).toBe('50000');
		expect(button('Save targets')!.disabled).toBe(false);
	});

	it('cannot be pressed twice while it is in flight', () => {
		open();
		typeInto(cell('Priya Nair'), '75000');
		h.save.pending = true;
		flushSync();
		expect(button('Save targets')!.disabled).toBe(true);
	});
});

describe('copy last month', () => {
	it('is offered once last month is read, and fills only who had a target then', () => {
		open();
		expect(button('Copy last month')!.disabled).toBe(true);
		unmount(component!);
		h.getters = [];
		h.last.data = boardOf([
			node({ membership_id: U(1), target_paise: 6_000_000 }),
			node({ membership_id: U(2), target_paise: null })
		]);
		open();
		expect(button('Copy last month')!.disabled).toBe(false);
		button('Copy last month')!.click();
		flushSync();
		expect(cell('Priya Nair').value).toBe('60000');
		expect(cell('Ravi Kumar').value).toBe('');
	});
});

describe('a past month', () => {
	it('is not offered to a caller Go does not allow it', () => {
		open();
		expect(document.body.querySelector('select')).toBeNull();
	});

	it('is picked from the earlier months, needs its reason, and sends it trimmed', () => {
		h.board.data = boardOf([priya()], true);
		open();
		const select = document.body.querySelector<HTMLSelectElement>('select')!;
		const earlier = pastMonths(calendar)[0]!;
		select.value = earlier;
		select.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		expect(text()).toContain(formatPeriodLong(earlier));
		typeInto(cell('Priya Nair'), '1000');
		// no reason, no save
		expect(button('Save targets')!.disabled).toBe(true);
		typeInto(cell('Reason for changing a past month'), '  Correcting a typo  ');
		expect(button('Save targets')!.disabled).toBe(false);
		button('Save targets')!.click();
		flushSync();
		expect(h.save.sent[0]!.vars).toMatchObject({
			period: earlier,
			body: { reason: 'Correcting a typo' }
		});
	});

	it('this month never sends a reason', () => {
		open();
		typeInto(cell('Priya Nair'), '1000');
		button('Save targets')!.click();
		flushSync();
		expect(h.save.sent[0]!.vars).not.toHaveProperty('body.reason');
	});
});

describe('switching month with unsaved edits', () => {
	const next = () => formatPeriodLong(addMonths(THIS, 1));

	it('without edits it switches at once', () => {
		open();
		button(next())!.click();
		flushSync();
		expect(text()).not.toContain('Discard your changes?');
		expect(text()).toContain(`Targets for ${next()}`);
		expect(h.save.resets).toBe(1);
	});

	it('with edits it asks; Keep editing stays on the month with the edits', () => {
		open();
		typeInto(cell('Priya Nair'), '75000');
		button(next())!.click();
		flushSync();
		expect(text()).toContain('Discard your changes?');
		expect(text()).toContain('1 change is not saved yet');
		button('Keep editing')!.click();
		flushSync();
		expect(text()).toContain(`Targets for ${formatPeriodLong(THIS)}`);
		expect(cell('Priya Nair').value).toBe('75000');
	});

	it('Discard and switch moves on and drops what was typed', () => {
		open();
		typeInto(cell('Priya Nair'), '75000');
		button(next())!.click();
		flushSync();
		button('Discard and switch')!.click();
		flushSync();
		expect(text()).toContain(`Targets for ${next()}`);
		expect(cell('Priya Nair').value).toBe('50000');
	});

	it('choosing the month already shown does nothing', () => {
		open();
		typeInto(cell('Priya Nair'), '75000');
		button(formatPeriodLong(THIS))!.click();
		flushSync();
		expect(text()).not.toContain('Discard your changes?');
	});
});

describe('a refusal', () => {
	const fail = (error: Error) => {
		open();
		typeInto(cell('Priya Nair'), '75000');
		h.save.error = error;
		flushSync();
	};

	it('a plan changed meanwhile (409) says to save again and keeps what was typed', () => {
		fail(new ConflictError('x'));
		expect(text()).toContain('save again to apply them over the new numbers');
		expect(cell('Priya Nair').value).toBe('75000');
		expect(button('Save targets')!.disabled).toBe(false);
	});

	it('a product no longer sold says to remove the line', () => {
		fail(new ApiError(422, undefined, 'product_inactive'));
		expect(text()).toContain('Remove that line from the member');
	});

	it('anything else says what could not be done', () => {
		fail(new Error('boom'));
		expect(text()).toContain('The targets could not be saved. Try again.');
	});
});
