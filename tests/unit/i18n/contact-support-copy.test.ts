/**
 * "Contact support" is a link, never an instruction in a sentence (production lane Task 9, review prodweb-A-rest M7):
 * a sentence says what is true, and where a person can act the page offers ContactSupportLink beside it.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import en from '../../../src/lib/i18n/locales/en.json';

function strings(node: unknown, path: string[] = []): Array<[string, string]> {
	if (typeof node === 'string') return [[path.join('.'), node]];
	if (typeof node !== 'object' || node === null) return [];
	return Object.entries(node).flatMap(([k, v]) => strings(v, [...path, k]));
}

describe('contact support copy', () => {
	it('no sentence tells a person to contact support, LeadKart or an administrator', () => {
		const told = strings(en)
			// the link's own words and the sheet's title
			.filter(([key]) => !key.startsWith('support.'))
			.filter(([, text]) => /\bcontact (your administrator|leadkart|support)\b/i.test(text));
		expect(told).toEqual([]);
	});

	it('the read-only roles line is followed by the Contact support link', () => {
		const detail = readFileSync('src/lib/features/roles/components/RoleDetail.svelte', 'utf8');
		expect(detail).toMatch(/\$_\('pages\.roles\.readOnly'\)[^]{0,200}<ContactSupportLink/);
	});
});
