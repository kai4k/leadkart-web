import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isUuid } from '#lib/utils/uuid.ts';

function sources(dir: string): string[] {
	return readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) return sources(path);
		return /\.(svelte|ts)$/.test(name) ? [path] : [];
	});
}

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
		const writers = sources('src').filter((file) =>
			readFileSync(file, 'utf8').includes('[0-9a-f]{8}-[0-9a-f]{4}')
		);
		expect(writers.map((f) => f.replaceAll('\\', '/'))).toEqual(['src/lib/utils/uuid.ts']);
	});
});
