/**
 * The lead picker's options (FWR-M4): "State not set" is said only where a state matters (the quotation's customer:
 * GST is worked out from it), never in the cheque's customer picker, which shares the picker.
 */
import { describe, expect, it, vi } from 'vitest';

const { listLeads } = vi.hoisted(() => ({ listLeads: vi.fn() }));
vi.mock('@tanstack/svelte-query', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	createQuery: (options: () => unknown) => options()
}));
vi.mock('#lib/features/leads/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	listLeads
}));

vi.mock('#lib/hooks/use-typeahead.svelte.ts', () => ({
	createTypeahead: (config: () => unknown) => config()
}));

import { createLeadPicker } from '#lib/features/leads/lead-picker.svelte.ts';
import { fakeLead } from '../../../support/fake/vitest.ts';

type Config = {
	search: (typed: () => string) => { queryFn: (ctx: { signal: AbortSignal }) => unknown };
	toOptions: (rows: unknown[]) => Array<{ value: string; description?: string }>;
};

describe('the lead picker', () => {
	it('says a lead has no state only when asked to (the quotation form)', () => {
		const lead = fakeLead({ state_code: undefined });
		const quoting = createLeadPicker({ withState: true }) as unknown as Config;
		const cheque = createLeadPicker() as unknown as Config;
		expect(quoting.toOptions([lead])[0]?.description).toContain('State not set');
		expect(cheque.toOptions([lead])[0]?.description ?? '').not.toContain('State not set');
	});

	it('says nothing of a lead that has one', () => {
		const lead = fakeLead({ state_code: '27' });
		const quoting = createLeadPicker({ withState: true }) as unknown as Config;
		expect(quoting.toOptions([lead])[0]?.description ?? '').not.toContain('State not set');
	});

	// LF-SB-3 (Go 5bb): a name search under any other sort is a filter of that sort's walk and may answer a short or
	// empty page that has more; the name index walk is exact, so a picker (one page, no continuation) asks for it
	it('walks the name index: a typed name is asked under the name sort, so one page is the answer', () => {
		const picker = createLeadPicker() as unknown as Config;
		void picker.search(() => 'asha').queryFn({ signal: new AbortController().signal });
		expect(listLeads).toHaveBeenCalledWith(
			{ name: 'asha', sort: 'name:asc', page_size: 20 },
			expect.anything()
		);
	});
});
