import { describe, expect, it } from 'vitest';
import { suggestColumns } from '#lib/features/imports/columns.ts';
import type { ImportField } from '#lib/features/imports/types.ts';

const field = (key: string, label: string, aliases: string[] = []): ImportField => ({
	key,
	label,
	required: false,
	aliases,
	editor: 'text'
});

const FIELDS = [
	field('first_name', 'First name', ['first', 'given name']),
	field('last_name', 'Last name', ['surname', 'family name']),
	field('email', 'Email', ['e-mail', 'mail'])
];

describe('suggestColumns', () => {
	it('matches labels and aliases, one header per field', () => {
		expect(suggestColumns(FIELDS, ['E-mail', 'Name (first)', 'Surname'])).toEqual({
			email: 0,
			first_name: 1,
			last_name: 2
		});
	});

	it('an exact match beats a contained one, whatever the field order', () => {
		// "First name (preferred)" contains "first"; "First name" is the label itself
		expect(suggestColumns(FIELDS, ['First name (preferred)', 'First name'])).toMatchObject({
			first_name: 1
		});
	});

	it('a header that starts with the name beats one that only contains it', () => {
		expect(suggestColumns(FIELDS, ['Manager email', 'Email address'])).toMatchObject({ email: 1 });
	});

	it('takes the first header that matches, and a header serves one field', () => {
		expect(suggestColumns(FIELDS, ['Email', 'E-mail'])).toMatchObject({ email: 0 });
		// "Surname of family" holds both names and starts with b's: b takes it, and a header serves one field
		expect(
			suggestColumns([field('a', 'Family'), field('b', 'Surname')], ['Surname of family'])
		).toEqual({ a: null, b: 0 });
	});

	it('leaves a field without a header null, and never matches a header of punctuation', () => {
		expect(suggestColumns(FIELDS, ['—', '', 'Email'])).toEqual({
			first_name: null,
			last_name: null,
			email: 2
		});
	});
});
