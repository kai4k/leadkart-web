/**
 * `<html data-transparency>` is the Transparency preference. It is written once (the schema's
 * attribute table, emitted by the shell transform) and read only by the material layer's token
 * files: no component and no other stylesheet branches on it, so there is one place that decides
 * what each level means and the contrast gate proves exactly that place.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sourceFiles } from '../helpers/source-files.ts';

describe('data-transparency has one writer and one reader', () => {
	const files = sourceFiles('src', {
		match: /\.(svelte|ts|css|html|js)$/,
		skipDir: ['generated']
	}).map((f) => f.replaceAll('\\', '/'));
	const mentions = files.filter((f) => /data-transparency/.test(readFileSync(f, 'utf8')));

	it('appears only in the schema and the material token files', () => {
		expect(mentions.sort()).toEqual([
			'src/lib/features/preferences/schema.ts',
			'src/styles/theme/materials-fallbacks.css',
			'src/styles/theme/materials.css'
		]);
	});

	it('is selected on in a stylesheet only by materials.css and its fallbacks', () => {
		for (const f of files.filter((f) => f.endsWith('.css') || f.endsWith('.svelte'))) {
			if (f.startsWith('src/styles/theme/materials')) continue;
			const css = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
			expect(css, f).not.toMatch(/\[data-transparency/);
		}
	});
});
