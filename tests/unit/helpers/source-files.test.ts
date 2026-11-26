import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sourceFiles } from './source-files.ts';

describe('sourceFiles', () => {
	let root = '';
	const touch = (rel: string) => {
		const path = join(root, rel);
		mkdirSync(join(path, '..'), { recursive: true });
		writeFileSync(path, '');
	};
	const rel = (files: string[]) =>
		files.map((f) => f.slice(root.length + 1).replaceAll('\\', '/')).sort();

	beforeAll(() => {
		root = mkdtempSync(join(tmpdir(), 'source-files-'));
		touch('a.ts');
		touch('b.svelte');
		touch('c.css');
		touch('deep/er/d.ts');
		touch('deep/er/e.stories.svelte');
		touch('generated/g.ts');
		touch('deep/generated/h.ts');
	});
	afterAll(() => rmSync(root, { recursive: true, force: true }));

	it('walks every directory below the root', () => {
		expect(rel(sourceFiles(root))).toEqual([
			'a.ts',
			'b.svelte',
			'c.css',
			'deep/er/d.ts',
			'deep/er/e.stories.svelte',
			'deep/generated/h.ts',
			'generated/g.ts'
		]);
	});

	it('keeps the files whose name matches `match`', () => {
		expect(rel(sourceFiles(root, { match: /\.(ts|svelte)$/ }))).not.toContain('c.css');
		expect(rel(sourceFiles(root, { match: /\.css$/ }))).toEqual(['c.css']);
	});

	it('drops the files whose name matches `skipFile`', () => {
		expect(rel(sourceFiles(root, { match: /\.svelte$/, skipFile: /\.stories\.svelte$/ }))).toEqual([
			'b.svelte'
		]);
	});

	it('does not descend into a directory named in `skipDir`', () => {
		expect(rel(sourceFiles(root, { match: /\.ts$/, skipDir: ['generated'] }))).toEqual([
			'a.ts',
			'deep/er/d.ts'
		]);
	});
});
