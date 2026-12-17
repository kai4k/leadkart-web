import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isMintedUuid, isUuid } from '#lib/utils/uuid.ts';
import { sourceFiles } from '../helpers/source-files.ts';

describe('isUuid', () => {
	it.each(['0b2f6c1e-5d3a-4f7b-9c1d-2e8a7b6c5d4f', '0B2F6C1E-5D3A-4F7B-9C1D-2E8A7B6C5D4F'])(
		'accepts %s',
		(id) => expect(isUuid(id)).toBe(true)
	);
	it.each([
		'',
		'quotations',
		'0b2f6c1e5d3a4f7b9c1d2e8a7b6c5d4f',
		'0b2f6c1e-5d3a-4f7b-9c1d-2e8a7b6c5dzz'
	])('refuses %j', (id) => expect(isUuid(id)).toBe(false));
	it('is the only place a UUID pattern is written', () => {
		const files = sourceFiles('src', { match: /\.(svelte|ts)$/, skipDir: ['generated'] });
		const writers = files.filter((file) =>
			readFileSync(file, 'utf8').includes('[0-9a-f]{8}-[0-9a-f]{4}')
		);
		expect(writers.map((f) => f.replaceAll('\\', '/'))).toEqual(['src/lib/utils/uuid.ts']);
	});
});

describe('isMintedUuid (the shape crypto.randomUUID() and the edge mint: a lower-case v4)', () => {
	it('accepts a minted id', () => expect(isMintedUuid(crypto.randomUUID())).toBe(true));
	it.each([
		'0B2F6C1E-5D3A-4F7B-9C1D-2E8A7B6C5D4F',
		'0b2f6c1e-5d3a-1f7b-9c1d-2e8a7b6c5d4f',
		'0b2f6c1e-5d3a-4f7b-7c1d-2e8a7b6c5d4f',
		'0b2f6c1e-5d3a-4f7b-9c1d-2e8a7b6c5d4f\n',
		'not-an-id'
	])('refuses %j (upper case, another version or variant, trailing bytes)', (id) =>
		expect(isMintedUuid(id)).toBe(false)
	);
});
