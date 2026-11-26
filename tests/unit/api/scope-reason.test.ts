/**
 * ADR 0076 P3: the reason a LeadKart operator gives for entering a company. Go accepts
 * `X-Tenant-Scope-Reason` when it is 1 to 500 characters after trimming (authn/tenant_scope.go). The
 * BFF holds the reason to a stricter rule than Go: printable ASCII only, because the reason travels as
 * an HTTP header value (a ByteString: a character above U+00FF throws in fetch, CR / LF would split
 * the header) and Go stores the header bytes as they come, with no decoding.
 */
import { describe, expect, it } from 'vitest';
import {
	checkScopeReason,
	SCOPE_REASON_MAX,
	SCOPE_REASON_REQUIRED_CODE
} from '#lib/api/scope-reason.ts';

describe('checkScopeReason', () => {
	it("follows Go's limits: 1 to 500 characters after trimming, and Go's error code", () => {
		expect(SCOPE_REASON_MAX).toBe(500);
		expect(SCOPE_REASON_REQUIRED_CODE).toBe('tenant_scope_reason_required');
		expect(checkScopeReason('x'.repeat(500))).toEqual({ ok: true, reason: 'x'.repeat(500) });
		expect(checkScopeReason('x'.repeat(501))).toEqual({ ok: false, problem: 'too_long' });
	});

	it('trims, and measures the trimmed text', () => {
		expect(checkScopeReason('  Support ticket 4412  ')).toEqual({
			ok: true,
			reason: 'Support ticket 4412'
		});
		expect(checkScopeReason(` ${'x'.repeat(500)}\n`)).toEqual({
			ok: true,
			reason: 'x'.repeat(500)
		});
	});

	it.each([undefined, null, 42, {}, [], '', '   ', '\t\n'])('%j is required', (raw) => {
		expect(checkScopeReason(raw)).toEqual({ ok: false, problem: 'required' });
	});

	it.each([
		['a line break inside', 'line one\nline two'],
		[
			'a carriage return (header splitting)',
			'ok\r\nX-Tenant-Id: 00000000-0000-4000-8000-000000000001'
		],
		['a tab', 'ticket\t4412'],
		['a NUL', 'ticket\u00004412'],
		['DEL', 'ticket\u007f'],
		['a C1 control', 'ticket\u0085'],
		['a non-ASCII letter (not a header byte Go would read as typed)', 'Kundenanfrage für Acme'],
		['a curly quote', 'customer’s ticket'],
		['an emoji', 'ticket 🎫'],
		['a zero-width space', 'ticket​4412'],
		['a bidi override', 'ticket ‮2144']
	])('refuses %s', (_name, raw) => {
		expect(checkScopeReason(raw)).toEqual({ ok: false, problem: 'invalid_characters' });
	});

	it('accepts every printable ASCII character', () => {
		let all = '';
		for (let c = 0x20; c <= 0x7e; c++) all += String.fromCharCode(c);
		expect(checkScopeReason(`a${all}z`)).toEqual({ ok: true, reason: `a${all}z` });
	});
});
