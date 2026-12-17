/**
 * One list-key namespace (W3 lists plan 2 Task 5, Go plan 1 Task 6): every web `ListConfig.key` is a key of Go's list
 * registry, read from the generated contract: an operation's `x-list-key`, or the document's `x-web-only-lists`. A key
 * Go does not know would save views and exports under a list nobody reads.
 */
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

type Doc = {
	'x-web-only-lists'?: unknown;
	paths?: Record<string, Record<string, { 'x-list-key'?: unknown }>>;
};

/** Every list key the OpenAPI document declares. */
export function registryKeys(doc: Doc): Set<string> {
	const keys = new Set<string>();
	for (const k of Array.isArray(doc['x-web-only-lists']) ? doc['x-web-only-lists'] : []) {
		if (typeof k === 'string') keys.add(k);
	}
	for (const item of Object.values(doc.paths ?? {})) {
		for (const op of Object.values(item ?? {})) {
			const k = op?.['x-list-key'];
			if (typeof k === 'string') keys.add(k);
		}
	}
	return keys;
}

/** The `key:` of each `ListConfig` a feature's `list-config.ts` declares. */
export function configKeys(source: string): string[] {
	return [...source.matchAll(/^\s*key:\s*'([^']+)'/gm)].map((m) => m[1]!);
}

describe('every ListConfig key is a key of the generated list registry', () => {
	const doc = parse(readFileSync('src/lib/api/generated/openapi.yaml', 'utf8')) as Doc;
	const known = registryKeys(doc);
	const configs = globSync('src/lib/features/**/list-config.ts');

	it.each(configs.length > 0 ? configs : ['(no list config yet)'])('%s', (file) => {
		if (!file.endsWith('.ts')) return;
		for (const key of configKeys(readFileSync(file, 'utf8'))) {
			expect(known, `${file}: ${key} is not in Go's list registry`).toContain(key);
		}
	});

	it('reads the registry from operations and the web-only list (self-test)', () => {
		const fixture: Doc = {
			'x-web-only-lists': ['targets.targets', 'notifications.inbox'],
			paths: {
				'/crm/leads': { get: { 'x-list-key': 'crm.leads' } },
				'/crm/leads/{id}': { get: {} }
			}
		};
		expect([...registryKeys(fixture)].sort()).toEqual([
			'crm.leads',
			'notifications.inbox',
			'targets.targets'
		]);
		expect(configKeys("export const L = {\n\tkey: 'crm.leads',\n\tfields: []\n};")).toEqual([
			'crm.leads'
		]);
	});
});
