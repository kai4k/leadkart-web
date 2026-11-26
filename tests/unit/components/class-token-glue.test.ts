/**
 * A Tailwind class list where one utility runs straight into the next variant (`focus-outline-focusdisabled:...`) is one
 * token Tailwind cannot parse, so BOTH utilities are silently dropped. Substring assertions on the source cannot see
 * it, so this scans every source file for a utility glued to a variant start with no space between them.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const GLUE =
	/[a-z0-9\])%](?:data-\[|disabled:|focus-visible:|focus-within:|hover:|aria-[a-z]+:|group-(?:data|has|hover|focus)|peer-(?:data|has)|dark:|rtl:|has-\[|@[a-z0-9]+\/?[a-z]*:)/;

function sources(dir: string): string[] {
	const out: string[] = [];
	for (const name of readdirSync(dir)) {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) out.push(...sources(path));
		else if (/\.(svelte|ts)$/.test(name)) out.push(path);
	}
	return out;
}

describe('no glued Tailwind class tokens', () => {
	it('the scan itself catches a glued token', () => {
		expect(GLUE.test('focus-visible:outline-focusdisabled:pointer-events-none')).toBe(true);
		expect(GLUE.test("w-1.5data-[orientation='vertical']:flex-col")).toBe(true);
		expect(GLUE.test('focus-visible:outline-focus disabled:pointer-events-none')).toBe(false);
	});

	it('no source file has a utility glued to a variant', () => {
		const hits: string[] = [];
		for (const file of sources('src')) {
			const lines = readFileSync(file, 'utf8').split('\n');
			lines.forEach((line, i) => {
				for (const token of line.split(/[\s"'`]+/)) {
					if (GLUE.test(token)) hits.push(`${file}:${i + 1}: ${token}`);
				}
			});
		}
		expect(hits).toEqual([]);
	});
});
