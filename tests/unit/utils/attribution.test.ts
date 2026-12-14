import { describe, expect, it } from 'vitest';
import { SUPPORT_NAME, attributedTo } from '#lib/utils/attribution.ts';

describe('attributedTo', () => {
	const nameOf = (id: string) => (id === 'm1' ? 'Asha Rao' : 'Someone');

	it('names LeadKart support when staff did it, whatever the member id', () => {
		expect(attributedTo({ bySupport: true, membershipId: 'm1' }, nameOf)).toBe('LeadKart support');
		expect(SUPPORT_NAME).toBe('LeadKart support');
	});

	it('resolves the member otherwise', () => {
		expect(attributedTo({ bySupport: false, membershipId: 'm1' }, nameOf)).toBe('Asha Rao');
	});

	it('hands the resolver an empty id when no member is named', () => {
		expect(attributedTo({ bySupport: false }, (id) => `[${id}]`)).toBe('[]');
	});
});
