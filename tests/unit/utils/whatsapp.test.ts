/**
 * The one wa.me builder of the program (`#lib/utils/whatsapp.ts`, owned by the documents slice: name and signature
 * from its plan, created first here): the text always encoded; the number as wa.me wants it (digits only, from an
 * E.164 number or bare digits); without one, a chat the person addresses themselves.
 */
import { describe, expect, it } from 'vitest';
import { waMeLink } from '#lib/utils/whatsapp.ts';

describe('waMeLink', () => {
	it('with a phone: wa.me/<digits>, the text encoded', () => {
		expect(waMeLink('Hello LeadKart support. Reference: ab12&cd?', '+919876543210')).toBe(
			'https://wa.me/919876543210?text=Hello%20LeadKart%20support.%20Reference%3A%20ab12%26cd%3F'
		);
	});

	it('takes bare digits or a formatted number the same way', () => {
		expect(waMeLink('Hi', '919876543210')).toBe('https://wa.me/919876543210?text=Hi');
		expect(waMeLink('Hi', '+91 98765-43210')).toBe('https://wa.me/919876543210?text=Hi');
	});

	it('without a phone (or an empty or null one): a chat the person picks the contact for', () => {
		expect(waMeLink('Invoice #12 / ₹1,000 due')).toBe(
			'https://wa.me/?text=Invoice%20%2312%20%2F%20%E2%82%B91%2C000%20due'
		);
		expect(waMeLink('Hi', '')).toBe('https://wa.me/?text=Hi');
		expect(waMeLink('Hi', null)).toBe('https://wa.me/?text=Hi');
	});

	it('encodes a line break and an emoji in the text', () => {
		expect(waMeLink('a\nb 👍', '919876543210')).toBe(
			'https://wa.me/919876543210?text=a%0Ab%20%F0%9F%91%8D'
		);
	});
});
