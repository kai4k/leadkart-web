/**
 * The leads search box (W3 lists 4, Task 2): what is typed is a phone when it is only a phone's characters (four
 * digits or more), nothing while it is a few digits, and a name otherwise. Go parses a number in any typed form, so the
 * trimmed text goes as typed (ruling 4); the digits never reach the URL (page state, `createListSearch`).
 */
import { describe, expect, it } from 'vitest';
import {
	leadSearchParams,
	PHONE_HINT,
	searchHint
} from '#lib/features/leads/lead-search-params.ts';

describe('leadSearchParams', () => {
	it('digits search phone, text searches name', () => {
		expect(leadSearchParams('9876543210')).toEqual({ phone: '9876543210' });
		expect(leadSearchParams('98765')).toEqual({ phone: '98765' });
		expect(leadSearchParams('Mahesh')).toEqual({ name: 'Mahesh' });
		expect(leadSearchParams('Mahesh 2')).toEqual({ name: 'Mahesh 2' });
	});

	it('strips +91 and a leading zero to count the digits, and sends what was typed, trimmed', () => {
		expect(leadSearchParams('  +91 98765-43210 ')).toEqual({ phone: '+91 98765-43210' });
		expect(leadSearchParams('098765 43210')).toEqual({ phone: '098765 43210' });
		// +91 and the zero are not digits of the number: the four that follow are
		expect(leadSearchParams('+91 9876')).toEqual({ phone: '+91 9876' });
		expect(leadSearchParams('09876')).toEqual({ phone: '09876' });
	});

	it('three digits search nothing, and say why', () => {
		expect(leadSearchParams('987')).toEqual({});
		expect(leadSearchParams('+91 98')).toEqual({});
		expect(leadSearchParams('0987')).toEqual({});
		expect(searchHint('987')).toBe(PHONE_HINT);
		expect(PHONE_HINT).toBe('Type at least 4 digits');
		expect(searchHint('9876')).toBeUndefined();
		expect(searchHint('Mahesh')).toBeUndefined();
	});

	it('an empty box searches nothing and says nothing', () => {
		expect(leadSearchParams('   ')).toEqual({});
		expect(searchHint('')).toBeUndefined();
	});

	it('digits mixed with letters are a name, not a phone', () => {
		expect(leadSearchParams('Shop 12')).toEqual({ name: 'Shop 12' });
		expect(leadSearchParams('9876abc')).toEqual({ name: '9876abc' });
	});
});
