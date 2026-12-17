import { describe, expect, it } from 'vitest';
import {
	checkedSupportHours,
	checkedSupportPhone,
	checkedSupportWhatsapp
} from '#lib/config/support-rules.ts';
import { supportMessage, telLink, whatsappLink } from '#lib/config/support.ts';

describe('the support settings (src/env.ts schemas)', () => {
	it('env: a malformed PUBLIC_SUPPORT_WHATSAPP refuses to start', () => {
		for (const bad of [
			'+919876543210',
			'98765',
			'0919876543210',
			'91 98765 43210',
			'x'.repeat(12)
		]) {
			expect(() => checkedSupportWhatsapp(bad), bad).toThrow(/PUBLIC_SUPPORT_WHATSAPP must be/);
		}
		expect(checkedSupportWhatsapp('919876543210')).toBe('919876543210');
	});

	it('a phone is + and digits; the hours one short line', () => {
		expect(() => checkedSupportPhone('919876543210')).toThrow(/PUBLIC_SUPPORT_PHONE/);
		expect(checkedSupportPhone('+919876543210')).toBe('+919876543210');
		expect(() => checkedSupportHours('x'.repeat(81))).toThrow(/PUBLIC_SUPPORT_HOURS/);
		expect(() => checkedSupportHours('Mon\nTue')).toThrow(/PUBLIC_SUPPORT_HOURS/);
		expect(checkedSupportHours('Mon to Sat, 10 am to 7 pm IST')).toBe(
			'Mon to Sat, 10 am to 7 pm IST'
		);
	});

	it('unset or empty is the empty string', () => {
		expect(checkedSupportWhatsapp(undefined)).toBe('');
		expect(checkedSupportPhone('')).toBe('');
		expect(checkedSupportHours('  ')).toBe('');
	});
});

describe('the support links', () => {
	it('whatsappLink encodes the text', () => {
		expect(whatsappLink('919876543210', 'Hello LeadKart support. Reference: ab12&cd?')).toBe(
			'https://wa.me/919876543210?text=Hello%20LeadKart%20support.%20Reference%3A%20ab12%26cd%3F'
		);
	});

	it('the message names the reference when there is one; a call is tel:', () => {
		expect(supportMessage('0b6f4c1e')).toBe('Hello LeadKart support. Reference: 0b6f4c1e');
		expect(supportMessage()).toBe('Hello LeadKart support.');
		expect(telLink('+919876543210')).toBe('tel:+919876543210');
	});
});
