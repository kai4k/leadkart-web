/**
 * Tap to call and WhatsApp (W3 lists 4, Task 3): `tel:` links from a stored number, the national digits of an Indian
 * one, and the sender a greeting names. WhatsApp links are built by `waMeLink` (`#lib/utils/whatsapp.ts`), never here.
 */
import { describe, expect, it } from 'vitest';
import { contactSender, nationalDigits, telLink } from '#lib/utils/contact-links.ts';

describe('contact-links', () => {
	it('national digits from E.164 only for +91', () => {
		expect(nationalDigits('+919876543210')).toBe('9876543210');
		expect(nationalDigits('+14155550123')).toBeNull();
		expect(nationalDigits('+91987654')).toBeNull();
		expect(nationalDigits('9876543210')).toBeNull();
		expect(nationalDigits(null)).toBeNull();
		expect(nationalDigits('')).toBeNull();
	});

	it('a tel link keeps the plus and the digits, whatever the stored spacing', () => {
		expect(telLink('+919876543210')).toBe('tel:+919876543210');
		expect(telLink('+91 98765 43210')).toBe('tel:+919876543210');
		expect(telLink('+14155550123')).toBe('tel:+14155550123');
	});

	it('a number a supplier typed without the country code is read as Indian', () => {
		expect(telLink('98765 43210')).toBe('tel:+919876543210');
		expect(telLink('098765-43210')).toBe('tel:+919876543210');
	});

	it('no number, or one that is no number, is no link', () => {
		expect(telLink(null)).toBeNull();
		expect(telLink(undefined)).toBeNull();
		expect(telLink('')).toBeNull();
		expect(telLink('call the shop')).toBeNull();
		expect(telLink('12345')).toBeNull();
	});

	it("names the person and the company a greeting is sent from, from the caller's capabilities", () => {
		const who = { first_name: 'Neha', last_name: 'Verma', email: 'neha@acme.test' };
		const caps = {
			...who,
			tenant_id: 't1',
			companies: [
				{ tenant_id: 't0', company_name: 'Other' },
				{ tenant_id: 't1', company_name: 'Acme Pharma' }
			]
		};
		expect(contactSender(caps)).toEqual({ member: 'Neha Verma', company: 'Acme Pharma' });
		expect(contactSender({ ...caps, first_name: '', last_name: '' })).toEqual({
			member: 'neha',
			company: 'Acme Pharma'
		});
		expect(contactSender({ ...caps, companies: [] }).company).toBe('');
		expect(contactSender(null)).toEqual({ member: '', company: '' });
	});
});
