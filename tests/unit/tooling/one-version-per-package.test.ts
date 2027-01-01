import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

type Entry = { name?: string; version: string; inBundle?: boolean };
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));

it('installs one version of every package', () => {
	const versions = new Map<string, Set<string>>();
	for (const [path, entry] of Object.entries<Entry>(lock.packages)) {
		// a copy bundled inside another package's tarball cannot be overridden
		if (!path || entry.inBundle) continue;
		const name = entry.name ?? path.split('node_modules/').pop()!;
		versions.set(name, (versions.get(name) ?? new Set()).add(entry.version));
	}
	const duplicated = [...versions]
		.filter(([, found]) => found.size > 1)
		.map(([name, found]) => `${name}: ${[...found].join(', ')}`);
	expect(duplicated).toEqual([]);
});
