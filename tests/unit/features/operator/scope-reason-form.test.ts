/**
 * ADR 0076 P3: entering a company asks for "a short pick-list plus optional text". The pick-list's audit
 * text is fixed English (the audit row must not change with the operator's locale, and the BFF accepts
 * printable ASCII only); the screen shows the locale's label for it. The reason sent is the audit text,
 * plus ": <details>" when details were typed.
 */
import { describe, expect, it } from 'vitest';
import en from '#lib/i18n/locales/en.json';
import { checkScopeReason } from '#lib/api/scope-reason.ts';
import {
	composeScopeReason,
	SCOPE_REASON_NOTE_MAX,
	SCOPE_REASON_PURPOSES
} from '#lib/features/operator/scope/view-models.ts';
import { enterScopeFormSchema } from '#lib/features/operator/scope/schemas.ts';

const dig = (key: string): unknown =>
	key.split('.').reduce<unknown>((n, p) => (n as Record<string, unknown> | undefined)?.[p], en);

describe('the reason pick-list', () => {
	it('has a few purposes, each with an English label and an audit text the BFF accepts', () => {
		expect(SCOPE_REASON_PURPOSES.length).toBeGreaterThanOrEqual(3);
		expect(new Set(SCOPE_REASON_PURPOSES.map((p) => p.id)).size).toBe(SCOPE_REASON_PURPOSES.length);
		for (const p of SCOPE_REASON_PURPOSES) {
			expect(typeof dig(p.labelKey), p.labelKey).toBe('string');
			expect(checkScopeReason(p.audit), p.id).toEqual({ ok: true, reason: p.audit });
		}
		expect(SCOPE_REASON_PURPOSES.at(-1)!.id).toBe('other');
	});

	it("the longest audit text plus the longest details still fits Go's 500 characters", () => {
		const longest = Math.max(...SCOPE_REASON_PURPOSES.map((p) => p.audit.length));
		expect(longest + 2 + SCOPE_REASON_NOTE_MAX).toBeLessThanOrEqual(500);
	});
});

describe('composeScopeReason', () => {
	it('is the audit text alone without details', () => {
		expect(composeScopeReason('support', '')).toBe('Customer support request');
		expect(composeScopeReason('support', '   ')).toBe('Customer support request');
	});

	it('adds trimmed details after a colon', () => {
		expect(composeScopeReason('support', '  ticket 4412 ')).toBe(
			'Customer support request: ticket 4412'
		);
		expect(composeScopeReason('other', 'Checking an invoice total')).toBe(
			'Other: Checking an invoice total'
		);
	});
});

describe('enterScopeFormSchema', () => {
	const issues = (values: { purpose: string; note: string }) => {
		const r = enterScopeFormSchema.safeParse(values);
		return r.success ? {} : (r.error.flatten().fieldErrors as Record<string, string[]>);
	};

	it('a purpose without details is enough', () => {
		expect(enterScopeFormSchema.safeParse({ purpose: 'support', note: '' }).success).toBe(true);
	});

	it('a purpose is required', () => {
		expect(issues({ purpose: '', note: 'ticket' }).purpose).toEqual(['form.required']);
	});

	it('an unknown purpose is refused', () => {
		expect(issues({ purpose: 'curiosity', note: '' }).purpose).toEqual(['form.required']);
	});

	it('"Other" needs details', () => {
		expect(issues({ purpose: 'other', note: '  ' }).note).toEqual([
			'enterScope.errors.noteRequired'
		]);
	});

	it('details are capped', () => {
		expect(
			issues({ purpose: 'support', note: 'x'.repeat(SCOPE_REASON_NOTE_MAX + 1) }).note
		).toEqual(['form.tooLong']);
	});

	it.each(['line\nbreak', 'Prüfung', 'customer’s ticket', 'tab\there'])(
		'details the BFF would refuse (%j) are refused here first',
		(note) => {
			expect(issues({ purpose: 'support', note }).note).toEqual(['enterScope.errors.characters']);
		}
	);

	it('every message it can produce is English copy', () => {
		for (const key of ['enterScope.errors.noteRequired', 'enterScope.errors.characters']) {
			expect(typeof dig(key), key).toBe('string');
		}
	});
});
