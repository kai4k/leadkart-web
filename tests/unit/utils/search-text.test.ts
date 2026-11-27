import { describe, expect, it } from 'vitest';
import { searchReady, serverSearchText } from '#lib/utils/search-text.ts';

describe('serverSearchText: the text a Go list search takes (2 to 100 characters, trimmed)', () => {
	it('is the trimmed text from two characters, and nothing under that', () => {
		expect(serverSearchText('  meera ')).toBe('meera');
		expect(serverSearchText('me')).toBe('me');
		expect(serverSearchText('m')).toBeUndefined();
		expect(serverSearchText('   ')).toBeUndefined();
	});

	it('takes the shortest a route asks for: a customer search starts at three', () => {
		expect(serverSearchText('gu', 3)).toBeUndefined();
		expect(serverSearchText(' gup ', 3)).toBe('gup');
	});

	it('cuts at the longest Go takes, counting characters not bytes', () => {
		expect(serverSearchText('a'.repeat(150))).toBe('a'.repeat(100));
		expect([...serverSearchText('😀'.repeat(150))!]).toHaveLength(100);
	});
});

describe('searchReady: the one "may this be asked" rule of every search box (RW4-I3)', () => {
	it('is 2 to 100 characters, trimmed, counted as Go counts them (one emoji is one)', () => {
		expect(searchReady('a')).toBe(false);
		expect(searchReady(' a ')).toBe(false);
		expect(searchReady('😀')).toBe(false);
		expect(searchReady('😀😀')).toBe(true);
		expect(searchReady('as')).toBe(true);
		expect(searchReady('x'.repeat(100))).toBe(true);
		expect(searchReady('x'.repeat(101))).toBe(false);
		expect(searchReady('😀'.repeat(100))).toBe(true);
	});

	it('takes a route minimum where Go asks for more', () => {
		expect(searchReady('gu', 3)).toBe(false);
		expect(searchReady('gup', 3)).toBe(true);
	});

	it('no feature keeps a search minimum or maximum of its own', async () => {
		const { readdirSync, readFileSync, statSync } = await import('node:fs');
		const { join } = await import('node:path');
		const walk = (dir: string): string[] =>
			readdirSync(dir).flatMap((n) => {
				const p = join(dir, n);
				return statSync(p).isDirectory() ? walk(p) : /\.(ts|svelte)$/.test(p) ? [p] : [];
			});
		const copies = walk('src/lib/features').filter((f) =>
			/(MEMBER|PERSON|TEAM|COMPANY|ROLE)_SEARCH_(MIN|MAX)|memberSearchReady|MIN_CHARS|\.trim\(\)\.length\s*(>=|<)\s*2\b|\.length >= PERSON/.test(
				readFileSync(f, 'utf8')
			)
		);
		expect(copies).toEqual([]);
		// a route whose Go minimum differs names it beside its gateway param (orders/schemas.ts), never in a component
		const inComponents = walk('src/lib/features').filter(
			(f) => f.endsWith('.svelte') && /const \w*SEARCH_(MIN|MAX)\b/.test(readFileSync(f, 'utf8'))
		);
		expect(inComponents).toEqual([]);
	});
});
