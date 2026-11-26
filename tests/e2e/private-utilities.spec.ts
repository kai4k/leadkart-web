import { expect, test } from './helpers/test';

/**
 * `material-surface-tokens` is PRIVATE: bar, glass and milk `@apply` it, and a component never writes it. The shipped
 * stylesheet must therefore carry no `.material-surface-tokens` rule of its own (a public class would be a second way
 * to ask for the shared tokens without a material).
 */
test('the private material-surface-tokens utility is not emitted as a public class', async ({
	page
}) => {
	await page.goto('/signin');
	await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
	const offenders = await page.evaluate(() => {
		const found: string[] = [];
		const walk = (rules: CSSRuleList) => {
			for (const rule of rules) {
				if (rule instanceof CSSStyleRule && rule.selectorText.includes('material-surface-tokens'))
					found.push(rule.selectorText);
				else if ('cssRules' in rule) walk((rule as CSSGroupingRule).cssRules);
			}
		};
		for (const sheet of document.styleSheets) walk(sheet.cssRules);
		return found;
	});
	expect(offenders).toEqual([]);
});
