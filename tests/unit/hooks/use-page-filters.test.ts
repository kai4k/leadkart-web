import { beforeEach, describe, expect, it, vi } from 'vitest';

const pageState = vi.hoisted(() => ({
	page: {
		url: new URL('http://localhost/leads/all'),
		route: { id: '/(app)/leads/[view=leadview]/[[id=uuid]]' },
		data: {} as Record<string, unknown>
	}
}));
vi.mock('$app/state', () => pageState);

import { createPageFilters, type PageFiltersSchema } from '#lib/hooks/use-page-filters.svelte.ts';

type Leads = { owner: string[] | undefined; phone: string | undefined };
const SCHEMA: PageFiltersSchema<Leads> = {
	owner: { type: 'string[]', label: 'Owner', member: true },
	phone: { type: 'string', label: 'Phone' }
};
const ASHA = '0f6b3c1e-7d1a-4c8e-9a51-2b0c7e4d9a11';

function signInAs(personId: string | null) {
	pageState.page.data = personId ? { capabilities: { person_id: personId } } : {};
}

describe('createPageFilters', () => {
	beforeEach(() => signInAs('p1'));

	it('two history entries of one mounted list keep their own filters (A-M7)', () => {
		const f = createPageFilters(SCHEMA, 'crm.leads');
		f.set('owner', [ASHA]);
		const entryA = f.snapshot.capture();
		f.set('owner', ['m-b']);
		const entryB = f.snapshot.capture();
		// Back to the A entry: its owner, not the later one
		f.snapshot.restore(entryA);
		expect(f.values.owner).toEqual([ASHA]);
		f.snapshot.restore(entryB);
		expect(f.values.owner).toEqual(['m-b']);
	});

	it('holds values in the page, with chips named by what the field resolved', () => {
		const f = createPageFilters(SCHEMA, 'crm.leads');
		expect(f.hasActive).toBe(false);
		f.set('owner', [ASHA]);
		f.name(ASHA, 'Asha Rao');
		f.set('phone', '98765');
		expect(f.values).toEqual({ owner: [ASHA], phone: '98765' });
		expect(f.chips.map((c) => [c.key, c.label, c.value])).toEqual([
			['owner', 'Owner', 'Asha Rao'],
			['phone', 'Phone', '98765']
		]);
		f.chips[0]!.onRemove();
		expect(f.values.owner).toBeUndefined();
		f.clearAll();
		expect(f.hasActive).toBe(false);
	});

	it('createPageFilters: snapshot holds only an opaque key', () => {
		const a = createPageFilters(SCHEMA, 'crm.leads');
		a.set('owner', [ASHA]);
		a.name(ASHA, 'Asha Rao');
		a.set('phone', '9876543210');
		const saved = a.snapshot.capture();
		const kept = JSON.stringify(saved);
		expect(kept).not.toContain(ASHA);
		expect(kept).not.toContain('Asha');
		expect(kept).not.toContain('9876543210');
		expect(kept).not.toContain('p1');
		// Back: the same person on the same list gets the filters and their names back
		const b = createPageFilters(SCHEMA, 'crm.leads');
		b.snapshot.restore(saved);
		expect(b.values).toEqual({ owner: [ASHA], phone: '9876543210' });
		expect(b.chips[0]!.value).toBe('Asha Rao');
	});

	it('createPageFilters: another person restoring the key gets nothing', () => {
		const a = createPageFilters(SCHEMA, 'crm.leads');
		a.set('owner', [ASHA]);
		const saved = a.snapshot.capture();
		signInAs('p2');
		const b = createPageFilters(SCHEMA, 'crm.leads');
		b.snapshot.restore(saved);
		expect(b.hasActive).toBe(false);
		// nor on another list, nor from a key nobody handed out
		signInAs('p1');
		const c = createPageFilters(SCHEMA, 'crm.leads');
		c.set('owner', [ASHA]);
		const again = c.snapshot.capture();
		const other = createPageFilters(SCHEMA, 'orders.orders');
		other.snapshot.restore(again);
		expect(other.hasActive).toBe(false);
		other.snapshot.restore('made-up' as string);
		expect(other.hasActive).toBe(false);
	});

	it('memberValues lists the member keys only (what a saved view may store)', () => {
		const f = createPageFilters(SCHEMA, 'crm.leads');
		f.set('owner', [ASHA]);
		f.set('phone', '98765');
		expect(f.memberValues).toEqual({ owner: [ASHA] });
		f.setMany({ owner: undefined, phone: undefined });
		expect(f.hasActive).toBe(false);
	});
});
