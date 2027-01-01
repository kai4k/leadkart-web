// @vitest-environment node
import stylelint from 'stylelint';
import { describe, expect, it } from 'vitest';
import syntax from '../../../scripts/arch/lib/stylelint-svelte-syntax.mjs';

const component = `<script lang="ts">
	const note = '<style>.fake { width: 0px; }</style>';
</script>

<p class="a">{note}</p>

<style>
	.a {
		width: 0px;
	}
</style>
`;

const lint = (code: string, fix = false) =>
	stylelint.lint({
		code,
		fix,
		config: { customSyntax: syntax, rules: { 'length-zero-no-unit': true } }
	});

describe('stylelint syntax for <style> blocks in Svelte components', () => {
	it('reports a style rule at its line and column in the component', async () => {
		const { results } = await lint(component);
		expect(results[0]?.warnings.map((w) => [w.rule, w.line, w.column])).toEqual([
			['length-zero-no-unit', 9, 11]
		]);
	});

	it('fixes the style block and writes every other byte back', async () => {
		const { code } = await lint(component, true);
		expect(code).toBe(component.replace('\t\twidth: 0px;', '\t\twidth: 0;'));
	});

	it('finds nothing in a component without a style block', async () => {
		const { results, code } = await lint('<p>hello</p>\n', true);
		expect(results[0]?.warnings).toEqual([]);
		expect(code).toBe('<p>hello</p>\n');
	});
});
