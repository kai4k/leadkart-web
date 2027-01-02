/**
 * A Tailwind class list where one utility runs straight into the next variant (`focus-outline-focusdisabled:...`) is one
 * token Tailwind cannot parse, so BOTH utilities are silently dropped. Substring assertions on the source cannot see
 * it, so this asks the Tailwind compiler about every token of every source file: one it does not know, made of two it
 * does, is glued.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { __unstable__loadDesignSystem } from 'tailwindcss';
import { sourceFiles } from '../helpers/source-files.ts';

const require = createRequire(import.meta.url);
const PACKAGES: Record<string, string> = {
	tailwindcss: require.resolve('tailwindcss/index.css'),
	'tw-animate-css': resolve('node_modules/tw-animate-css/dist/tw-animate.css')
};

let known: (token: string) => boolean;

beforeAll(async () => {
	const design = await __unstable__loadDesignSystem(readFileSync('src/app.css', 'utf8'), {
		base: resolve('src'),
		loadStylesheet: (id, base) => {
			const path = PACKAGES[id] ?? resolve(base, id);
			return Promise.resolve({ path, base: dirname(path), content: readFileSync(path, 'utf8') });
		}
	});
	const cache = new Map<string, boolean>();
	known = (token) => {
		let answer = cache.get(token);
		if (answer === undefined) {
			answer = design.candidatesToCss([token])[0] !== null;
			cache.set(token, answer);
		}
		return answer;
	};
}, 60_000);

/** Variant starts that are glue wherever they follow a class, also a plain CSS class the compiler cannot vouch for. */
const VARIANT_START =
	/[a-z0-9\])%](?:data-\[|disabled:|focus-visible:|focus-within:|hover:|aria-[a-z]+:|group-(?:data|has|hover|focus)|peer-(?:data|has)|dark:|rtl:|has-\[|@[a-z0-9]+\/?[a-z]*:)/;
/** `group` and `peer` mark an element and compile to nothing. */
const MARKER = /^(?:group|peer)(?:\/[\w-]+)?$/;

/** Whether the token is no utility itself but is a utility run into a following `variant:utility`. */
function glued(token: string): boolean {
	if (!token.includes(':') || known(token)) return false;
	if (VARIANT_START.test(token)) return true;
	for (let i = 1; i < token.length; i++) {
		const next = token.slice(i);
		if (
			next.includes(':') &&
			(MARKER.test(token.slice(0, i)) || known(token.slice(0, i))) &&
			known(next)
		)
			return true;
	}
	return false;
}

describe('no glued Tailwind class tokens', () => {
	it.each([
		'focus-visible:outline-focusdisabled:pointer-events-none',
		"w-1.5data-[orientation='vertical']:flex-col",
		'text-smsm:flex',
		'scale-95motion-safe:transition',
		'p-2max-sm:hidden',
		'flexbefore:absolute',
		'gap-2[&_svg]:size-4',
		'peersm:flex',
		'group/rowsm:underline',
		'material-surfacehover:underline'
	])('the scan catches %s', (token) => {
		expect(glued(token)).toBe(true);
	});

	it('the scan passes whole utilities', () => {
		for (const token of ['focus-visible:outline-focus', 'disabled:pointer-events-none', 'sm:flex'])
			expect(glued(token)).toBe(false);
	});

	it('no source file has a utility glued to a variant', () => {
		const hits: string[] = [];
		// the generated API types are machine-written and 12k lines long: no class list in them
		for (const file of sourceFiles('src', { match: /\.(svelte|ts)$/, skipDir: ['generated'] })) {
			const lines = readFileSync(file, 'utf8').split('\n');
			lines.forEach((line, i) => {
				for (const token of line.split(/[\s"'`]+/)) {
					if (glued(token)) hits.push(`${file}:${i + 1}: ${token}`);
				}
			});
		}
		expect(hits).toEqual([]);
	}, 60_000);
});
