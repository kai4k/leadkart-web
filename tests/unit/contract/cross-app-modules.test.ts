import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * A bundler places a whole module in one chunk, and a module two apps reach lands in the chunks every app shares
 * (`.size-limit.mjs`, `shared`). So when one app's page reads a piece of another app's feature, it reads it from a
 * module that holds only that piece: the rest of the feature's module stays in its own app. Each entry: the files that
 * render or read the piece in the other app, the imports they must not make, and why. An entry that no longer names a
 * file fails (the list only shrinks or is re-reviewed).
 */
const CROSS_APP: ReadonlyArray<{
	readers: string;
	forbidden: RegExp;
	why: string;
}> = [
	{
		readers: 'src/lib/features/home/**/*.{ts,svelte}',
		forbidden: /^#lib\/features\/purchase\//,
		why: 'Home reads the purchase summary with the generated contract (home/schemas.ts): purchase/schemas.ts is the Purchase app'
	},
	{
		readers:
			'src/lib/features/payments/components/{CustomerAccountTray,CustomerAccountSheet}.svelte',
		forbidden: /^\.\.\/schemas(\.ts)?$/,
		why: 'the Leads page renders the credit tray and opens its sheet: payments/schemas.ts carries every cheque and receivable schema'
	}
];

const norm = (f: string) => f.replaceAll('\\', '/');

/** The module specifiers a source imports or re-exports. */
export function importsOf(source: string): string[] {
	return [...source.matchAll(/(?:import|export)\s+[^'";]*?from\s+'([^']+)'/g)].map((m) => m[1]!);
}

describe('a page of one app reads another app’s piece from a module of its own', () => {
	it('reads the specifiers of imports and re-exports, over several lines', () => {
		expect(
			importsOf(
				"import {\n\ta,\n\tb\n} from '../schemas';\nimport type { C } from './c.ts';\nexport { d } from './d';"
			)
		).toEqual(['../schemas', './c.ts', './d']);
	});

	it.each(CROSS_APP)('$readers ($why)', ({ readers, forbidden }) => {
		const files = globSync(readers).map(norm);
		expect(files.length).toBeGreaterThan(0);
		const found = files.flatMap((f) =>
			importsOf(readFileSync(f, 'utf8'))
				.filter((spec) => forbidden.test(spec))
				.map((spec) => `${f}: ${spec}`)
		);
		expect(found).toEqual([]);
	});
});
