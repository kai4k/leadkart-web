/** Self-test of the three gates that hold what oxlint cannot: fixtures, not the repository. */
import { describe, expect, it } from 'vitest';
import { navigationViolations } from '../../../scripts/arch/check-navigation-resolve.mjs';
import { restrictedSyntaxViolations } from '../../../scripts/arch/check-restricted-syntax.mjs';
import { templateViolations } from '../../../scripts/arch/check-svelte-template-rules.mjs';

const svelte = (markup: string, script = '') =>
	`<script lang="ts">\n${script}\n</script>\n${markup}`;
const rules = (found: { rule: string }[]) => found.map((v) => v.rule);

describe('check-svelte-template-rules', () => {
	const found = (markup: string, script?: string) =>
		rules(templateViolations(svelte(markup, script), 'src/lib/X.svelte'));

	it.each([
		['no-at-html-tags', '<p>{@html x}</p>'],
		['no-target-blank', '<a href="https://x.test" target="_blank">x</a>'],
		['no-target-blank', '<a href={u} target="_blank" rel="noopener">x</a>'],
		['button-has-type', '<button>x</button>'],
		['button-has-type', '<button type="menu">x</button>'],
		['require-each-key', '{#each list as item}<p>{item}</p>{/each}'],
		['valid-each-key', '{#each list as item (1)}<p>{item}</p>{/each}']
	])('%s refuses %s', (rule, markup) => {
		expect(found(markup)).toEqual([rule]);
	});

	it.each([
		'<a href="https://x.test" target="_blank" rel="noopener noreferrer">x</a>',
		'<a href="/local" target="_blank">x</a>',
		'<button type="button">x</button>',
		'<button {type}>x</button>',
		'<button {...rest}>x</button>',
		'{#each list as item (item.id)}<p>{item}</p>{/each}',
		'{#each list as { id }, i (`${id}-${i}`)}<p>{id}</p>{/each}',
		'{#each { length: 3 }}<p>x</p>{/each}'
	])('accepts %s', (markup) => {
		expect(found(markup)).toEqual([]);
	});

	it('refuses DOM manipulation of a bound element', () => {
		const script =
			"let el: HTMLElement;\nfunction f() { el.remove(); el.textContent = 'x'; el.focus(); }";
		expect(found('<div bind:this={el}></div>', script)).toEqual([
			'no-dom-manipulating',
			'no-dom-manipulating'
		]);
	});

	it('honours an allow comment with a reason, and refuses one that allows nothing', () => {
		expect(
			found('<!-- lint-allow button-has-type -- the caller sets it -->\n<button>x</button>')
		).toEqual([]);
		expect(found('<!-- lint-allow button-has-type -- stale -->\n<p>x</p>')).toEqual([
			'unused-lint-allow'
		]);
	});
});

describe('check-navigation-resolve', () => {
	const imports =
		"import { resolve } from '$app/paths';\nimport { goto } from '$app/navigation';\n";
	const link = (markup: string, script = '') =>
		rules(navigationViolations(svelte(markup, imports + script), 'src/lib/X.svelte'));

	it.each([
		'<a href="/x">x</a>',
		'<a href={path}>x</a>',
		'<a href={`/x/${id}`}>x</a>',
		'<a href={ok ? resolve("/x") : "/y"}>x</a>'
	])('refuses %s', (markup) => {
		expect(link(markup)).toEqual(['navigation-without-resolve']);
	});

	it.each([
		'<a href={resolve("/x")}>x</a>',
		'<a href={`${resolve("/x")}?a=1`}>x</a>',
		'<a href={resolve("/x") + "#a"}>x</a>',
		'<a href="#top">x</a>',
		'<a href="?tab=1">x</a>',
		'<a href="https://x.test">x</a>',
		'<a href="tel:1">x</a>',
		'<a href={url} rel="external">x</a>',
		'<a href={null}>x</a>'
	])('accepts %s', (markup) => {
		expect(link(markup)).toEqual([]);
	});

	it('follows a constant built by resolve', () => {
		expect(link('<a href={to}>x</a>', "const to = resolve('/x');")).toEqual([]);
	});

	it('refuses goto to a raw path in a module', () => {
		const code = "import { goto } from '$app/navigation';\nexport const f = () => goto('/x');\n";
		expect(rules(navigationViolations(code, 'src/lib/x.ts'))).toEqual([
			'navigation-without-resolve'
		]);
	});
});

describe('check-restricted-syntax', () => {
	const found = (code: string, rel = 'src/lib/x.ts') =>
		rules(restrictedSyntaxViolations(code, rel));

	it.each([
		['process-env', 'export const a = process.env.X;'],
		['instanceof-error', 'export const a = (e: unknown) => e instanceof Error;'],
		['throw-new-error', "export function f() { throw new Error('x'); }"]
	])('refuses %s', (rule, code) => {
		expect(found(code)).toEqual([rule]);
		expect(found(svelte('', code.replaceAll('export ', '')), 'src/lib/X.svelte')).toEqual([rule]);
	});

	it.each([
		'tests/unit/x.ts',
		'scripts/x.mjs',
		'vite.config.ts',
		'server.ts',
		'src/lib/server/a.ts',
		'src/hooks.server.ts',
		'src/routes/a/+server.ts',
		'src/routes/a/+page.server.ts',
		'src/routes/a/+layout.server.ts'
	])('exempts %s', (rel) => {
		expect(found("export function f() { throw new Error('x'); }", rel)).toEqual([]);
	});

	it('accepts a typed error subclass', () => {
		expect(found('export function f() { throw new ApiError(); }')).toEqual([]);
	});
});
