import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';
import en from '#lib/i18n/locales/en.json';
import { fieldMessageText } from '#lib/utils/field-error-copy.ts';

const t = (key: string) => get(_)(key);
const text = (m: string) => fieldMessageText(m, t);
const GENERIC = en.form.invalid;

describe('the mapper returns copy or the generic line, never an object or a template', () => {
	it('a namespace key (an object) reads the generic line', () => {
		expect(text('form.errors')).toBe(GENERIC);
		expect(text('form.passwordRule')).toBe(GENERIC);
	});
	it('a sentence with a placeholder reads the generic line', () => {
		expect(text('form.passwordPolicy.length')).toBe(GENERIC);
		expect(text('form.typeToConfirm')).toBe(GENERIC);
	});
	it('a key outside the error namespaces reads the generic line', () => {
		expect(text('auth.signin.title')).toBe(GENERIC);
		expect(text('app.name')).toBe(GENERIC);
	});
	it('a catalogue key in an error namespace is its sentence', () => {
		expect(text('form.errors.slugLength')).toBe(en.form.errors.slugLength);
		expect(text('auth.errors.emailRequired')).toBe(en.auth.errors.emailRequired);
	});
});

describe('Go field codes', () => {
	it.each([
		['invalid_gstin', en.form.errors.gstinInvalid],
		['invalid_pan', en.form.errors.panInvalid],
		['invalid_drug_licence', en.form.errors.drugLicenceInvalid],
		['invalid_phone', 'Enter the number with + and country code, for example +919876543210.'],
		['invalid_pincode', en.form.errors.pinInvalid],
		['invalid_city', en.form.errors.cityPincodeMismatch],
		['invalid_address', en.form.errors.addressInvalid],
		['also_granted', 'A permission cannot be both granted and revoked.'],
		['password_breached', en.account.security.changePassword.errors.breached],
		['invalid_email', 'Enter a valid email address.'],
		['invalid_slug', en.form.errors.slugLength],
		['too_small', en.form.tooSmall],
		['too_large', en.form.tooLarge],
		['invalid_characters', 'Remove line breaks, tabs and invisible characters.'],
		// a fill-only field another write filled first, and the numbers a party or a medicine already uses (lanes OA, LN)
		['field_already_set', 'This is already filled in. Reload to see it.'],
		['bill_number_taken', 'Their bill of the same date already has this number.'],
		['not_a_bill', 'Only a bill takes a number.'],
		// neutral: the batch fill sheet says it in batch words (review M-1)
		['already_exists', 'Another record already has this value.'],
		// the batch gateway's own code for it on a batch number
		['batch_number_taken', 'Another batch of this medicine already has this number.']
	])('%s', (code, sentence) => {
		expect(text(code)).toBe(sentence);
	});
});

describe('the zod defaults that name a length or a floor', () => {
	it.each([
		['Too big: expected string to have <=500 characters', en.form.tooLong],
		['Too big: expected array to have <=10 items', en.form.tooLong],
		['Too big: expected number to be <=240', en.form.tooLarge],
		['Too small: expected string to have >=1 characters', en.form.required],
		['Too small: expected string to have >=10 characters', en.form.tooShort],
		['Too small: expected number to be >=0', en.form.errors.notNegative],
		['Too small: expected number to be >=1', en.form.errors.atLeastOne],
		['Too small: expected number to be >0', en.form.errors.greaterThanZero],
		['Too small: expected number to be >=5', en.form.tooSmall]
	])('%s', (m, sentence) => {
		expect(text(m)).toBe(sentence);
	});
	it('every other default still reads the generic line', () => {
		for (const m of [
			'Invalid input: expected string, received number',
			'Invalid option: expected one of "a"|"b"',
			'Invalid string: must match pattern /x/',
			'Invalid input'
		])
			expect(text(m), m).toBe(GENERIC);
	});
});

describe('M-7: a one-character company name is valid (Go accepts it); only none is "required"', () => {
	it('reads "required" for none and no message for 1 character', async () => {
		const { registerTenantRequestSchema } =
			await import('#lib/features/operator/tenants/schemas.ts');
		const first = (legal_name: string) =>
			registerTenantRequestSchema
				.safeParse({ legal_name })
				.error?.issues.find((i) => i.path.includes('legal_name'))?.message;
		expect(first('a')).toBeUndefined();
		expect(text(first('')!)).toBe(en.form.required);
	});
});

/**
 * Every code Go puts on a field of a 409 (`errors{email: [email_taken]}`) reads its own copy: the form puts a 409's
 * `fields` on the field, so a code this table lacks would show "Check this value." (lane W9 review I-1). The codes
 * come from the pinned contract's 409 descriptions in the three shapes Go writes them.
 */
describe('every field code of a 409 in the contract has its copy', () => {
	const contract = readFileSync('src/lib/api/generated/openapi.yaml', 'utf8');
	const conflicts = [...contract.matchAll(/'409':/g)].map((m) => {
		const rest = contract.slice(m.index + 6);
		const end = rest.search(/\n\s*'\d{3}':|\n {2}\/|\n {4}(?:get|post|put|patch|delete):/);
		return end < 0 ? rest : rest.slice(0, end);
	});
	const SHAPES = [
		/errors[{.]\s*\w+:\s*\[\\?"?(\w+)/g, // errors{mobile: [\"mobile_taken\"]}, errors.bill_number: [bill_number_taken]
		/`(\w+_\w+)` \(with `errors[.{]/g // `email_taken` (with `errors.email`)
	];
	const codes = [
		...new Set(conflicts.flatMap((b) => SHAPES.flatMap((r) => [...b.matchAll(r)].map((m) => m[1]))))
	].sort();

	it('finds the codes Go writes today', () => {
		expect(codes).toEqual(
			expect.arrayContaining(['already_exists', 'bill_number_taken', 'email_taken', 'mobile_taken'])
		);
	});
	it.each(codes)('%s', (code) => {
		expect(text(code)).not.toBe(GENERIC);
	});
});

describe('the credit and receipt refusals Go puts on a field', () => {
	it.each([
		['order_settling', en.form.errors.orderSettling],
		['receivable_opening', en.form.errors.receivableOpening],
		['credit_target_not_found', en.form.errors.creditTargetNotFound]
	])('%s says its own line, never the generic one', (code, line) => {
		expect(line).toBeTruthy();
		expect(text(code)).toBe(line);
		expect(text(code)).not.toBe(GENERIC);
	});
});
