/**
 * The lead picker's options (FWR-M4): "State not set" is said only where a state matters (the quotation's customer:
 * GST is worked out from it), never in the cheque's customer picker, which shares the picker.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('#lib/hooks/use-typeahead.svelte.ts', () => ({
	createTypeahead: (config: () => unknown) => config()
}));

import { createLeadPicker } from '#lib/features/leads/lead-picker.svelte.ts';
import { fakeLead } from '../../../support/fake/vitest.ts';

type Config = {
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
});
