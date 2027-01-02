/**
 * The list framework's 400s (Go `docs/BFF_API_CHANGES.md` 5ag, `ListQueryRefused`): each code has its own line, and the
 * field-named families (`invalid_<f>_min`, `_max`, `_range`, `_from`, `_to`) one line per kind of bound, whatever the
 * field. Switch on the code, never on `detail`.
 */
import { describe, expect, it } from 'vitest';
import { codeCopy, goCodeKey } from '#lib/api/code-copy.ts';

describe('list query refusals', () => {
	it.each([
		'too_many_values',
		'invalid_sort',
		'sort_not_offered',
		'invalid_filter',
		'phone_query_too_short',
		'search_query_too_short',
		'search_query_too_long',
		'invalid_cursor',
		'invalid_page_size'
	])('%s has its own line', (code) => {
		expect(goCodeKey(code)).toBe(`errors.code.${code}`);
		expect(codeCopy(code)?.trim()).toBeTruthy();
	});

	it.each([
		['invalid_amount_min', 'min'],
		['invalid_amount_max', 'max'],
		['invalid_outstanding_range', 'range'],
		['invalid_placed_from', 'from'],
		['invalid_placed_to', 'to'],
		['invalid_due_on_range', 'range']
	])('%s reads as the %s bound of a filter', (code, bound) => {
		expect(goCodeKey(code)).toBe(`errors.filterBound.${bound}`);
		expect(codeCopy(code)?.trim()).toBeTruthy();
	});

	it('a code the table lists by name wins over the family (invalid_date is not a bound)', () => {
		expect(goCodeKey('invalid_date')).toBe('errors.code.invalid_date');
		expect(goCodeKey('invalid_x_between')).toBeUndefined();
	});
});

describe('saved view and bulk approve refusals', () => {
	it.each([
		'unknown_list',
		'invalid_name',
		'invalid_visibility',
		'invalid_payload',
		'payload_too_large',
		'too_many_views',
		'view_name_taken',
		'view_not_found',
		'invalid_view_id',
		'not_decider',
		'too_many_approvals',
		'invalid_approval_id',
		'approval_not_found'
	])('%s has its own line', (code) => {
		expect(codeCopy(code)?.trim()).toBeTruthy();
	});
});

describe('invoice refusals', () => {
	it('a GST state changed since the quotation has its own line', () => {
		expect(codeCopy('tax_basis_changed')?.trim()).toBeTruthy();
	});
});
