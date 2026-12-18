/**
 * The leads search box: one box finds a lead by name or by phone (W3 lists 4, Task 2). What is typed is a phone when
 * it holds only a phone's characters (digits, spaces, dashes, a leading `+`) and at least four digits after the `+91`
 * and a leading `0`; a few digits search nothing (and `searchHint` says why); anything else is a name (Go: a prefix of
 * the contact's name). Go parses a number in any typed form, so the phone goes as typed, trimmed. Pure: the text is
 * page state (`createListSearch`), never the URL or `sessionStorage` (CLAUDE.md rule 10), so a typed number stays out of
 * the address bar.
 */

/** The fewest digits of a number Go searches by (a shorter one is no search). */
const MIN_DIGITS = 4;
const PHONE_CHARACTERS = /^\+?[\d\s-]+$/;

export const PHONE_HINT = `Type at least ${MIN_DIGITS} digits`;

/** The digits of a typed number, without the `+91` and a leading `0` that are not the number's own. */
function numberDigits(text: string): string {
	const digits = text.replace(/[^\d]/g, '');
	if (text.startsWith('+91')) return digits.slice(2);
	return digits.startsWith('0') ? digits.slice(1) : digits;
}

const isPhoneText = (text: string): boolean => PHONE_CHARACTERS.test(text);

/** What the typed text asks Go: its `phone`, or its `name`, or nothing (empty, or too few digits). */
export function leadSearchParams(typed: string): { phone?: string; name?: string } {
	const text = typed.trim();
	if (text === '') return {};
	if (!isPhoneText(text)) return { name: text };
	return numberDigits(text).length >= MIN_DIGITS ? { phone: text } : {};
}

/** The line under the box while the typed digits are too few to search by. */
export function searchHint(typed: string): string | undefined {
	const text = typed.trim();
	return text !== '' && isPhoneText(text) && numberDigits(text).length < MIN_DIGITS
		? PHONE_HINT
		: undefined;
}
