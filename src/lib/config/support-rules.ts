/**
 * The rules for the support channel's public settings (spec call 13), shared by `src/env.ts` (which refuses to start
 * on a malformed value) and `src/lib/server/config.ts` (production requires all three). Pure: no server imports.
 *
 *   PUBLIC_SUPPORT_WHATSAPP  10 to 15 digits, country code first, no `+` (what wa.me takes): 919876543210
 *   PUBLIC_SUPPORT_PHONE     `+` and 10 to 15 digits: +919876543210
 *   PUBLIC_SUPPORT_HOURS     the hours in words, at most 80 characters: Mon to Sat, 10 am to 7 pm IST
 *
 * Unset or empty is `''` (the entry is hidden outside production).
 */
const WHATSAPP = /^[1-9][0-9]{9,14}$/;
const PHONE = /^\+[1-9][0-9]{9,14}$/;
const MAX_HOURS = 80;

/** A start-up configuration error (not an API error): a support setting is malformed. */
class SupportSettingError extends Error {}

function checked(name: string, rule: string, ok: (v: string) => boolean) {
	return (input: string | undefined): string => {
		const value = (input ?? '').trim();
		if (value === '' || ok(value)) return value;
		throw new SupportSettingError(`${name} must be ${rule}`);
	};
}

export const checkedSupportWhatsapp = checked(
	'PUBLIC_SUPPORT_WHATSAPP',
	'10 to 15 digits, country code first, no + (e.g. 919876543210)',
	(v) => WHATSAPP.test(v)
);
export const checkedSupportPhone = checked(
	'PUBLIC_SUPPORT_PHONE',
	'+ and 10 to 15 digits (e.g. +919876543210)',
	(v) => PHONE.test(v)
);
export const checkedSupportHours = checked(
	'PUBLIC_SUPPORT_HOURS',
	`at most ${MAX_HOURS} characters on one line`,
	(v) => v.length <= MAX_HOURS && !/[\r\n]/.test(v)
);
