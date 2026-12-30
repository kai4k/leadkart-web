import { describe, expect, it } from 'vitest';
import {
	checkedSupportHours,
	checkedSupportPhone,
	checkedSupportWhatsapp
} from '#lib/config/support-rules.ts';
import { supportMessage, telLink } from '#lib/config/support-channel.ts';
import { variables } from '../../../src/env.ts';

/** A variable's schema as the server runs it (defineEnvVars wraps it as a standard schema). */
const validate = (name: keyof typeof variables, input: unknown) =>
	(
		variables[name].schema as unknown as {
			'~standard': {
				validate(v: unknown): { value?: string; issues?: ReadonlyArray<{ message: string }> };
			};
		}
	)['~standard'].validate(input);

describe('the support settings (src/env.ts schemas)', () => {
	it('src/env.ts wires each rule: a malformed value is a start-up issue, a good one passes, all three public (review M8)', () => {
		expect(validate('PUBLIC_SUPPORT_WHATSAPP', '+919876543210').issues?.[0]?.message).toMatch(
			/PUBLIC_SUPPORT_WHATSAPP must be/
		);
		expect(validate('PUBLIC_SUPPORT_WHATSAPP', '919876543210').value).toBe('919876543210');
		expect(validate('PUBLIC_SUPPORT_PHONE', '919876543210').issues?.[0]?.message).toMatch(
			/PUBLIC_SUPPORT_PHONE/
		);
		expect(validate('PUBLIC_SUPPORT_HOURS', 'Mon\nTue').issues?.[0]?.message).toMatch(
			/PUBLIC_SUPPORT_HOURS/
		);
		for (const name of [
			'PUBLIC_SUPPORT_WHATSAPP',
			'PUBLIC_SUPPORT_PHONE',
			'PUBLIC_SUPPORT_HOURS'
		] as const) {
			expect(variables[name].public, name).toBe(true);
		}
	});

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
	it('the message names the reference when there is one; a call is tel:', () => {
		expect(supportMessage('0b6f4c1e')).toBe('Hello LeadKart support. Reference: 0b6f4c1e');
		expect(supportMessage()).toBe('Hello LeadKart support.');
		expect(telLink('+919876543210')).toBe('tel:+919876543210');
	});
});
