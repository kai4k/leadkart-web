import { describe, expect, it } from 'vitest';
import { testFixedWaitViolations } from '../../../scripts/arch/check-test-fixed-waits.mjs';

const rules = (src: string): string[] =>
	testFixedWaitViolations(src, 'tests/e2e/x.spec.ts').map((v) => v.rule);

describe('check-test-fixed-waits', () => {
	it('fails on a fixed sleep and on every way of waiting for a quiet network', () => {
		expect(rules('await page.waitForTimeout(500);')).toEqual(['wait-for-timeout']);
		expect(rules("await page.waitForLoadState('networkidle');")).toEqual(['network-idle']);
		expect(rules("await page.goto('/x', { waitUntil: 'networkidle' });")).toEqual(['network-idle']);
		expect(rules('await page.reload({ waitUntil: `networkidle` });')).toEqual(['network-idle']);
	});

	it('passes a wait on a condition, and the words in comments', () => {
		expect(rules("// no networkidle here\nawait page.waitForURL('/x');")).toEqual([]);
	});
});
