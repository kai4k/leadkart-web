/**
 * Where a fake value's randomness comes from: always a seed, never `Math.random`.
 *
 *   - An explicit `{ seed }` makes `fake()` a pure function of (schema, overrides, seed).
 *   - Without one, the running test's title is the seed (the Playwright and Vitest adapters register how to read it),
 *     so a run is reproducible, a renamed test is the only thing that changes its data, and parallel workers share
 *     nothing (each is its own process with its own counters).
 *   - Inside one test, successive calls differ (a per-title call counter), except that a record named by its id
 *     (`fakeLead({ id })`) is the SAME record every time the test asks for that id: the list row and the detail of
 *     one lead agree.
 *   - Outside a test (module scope) there is no title: a record named by its id still has a stable seed (its id);
 *     anything else must pass `{ seed }`, or `fake()` throws rather than depend on import order.
 */

export type Seed = string | number;

/** Reads the running test's title parts, its retry and its `--repeat-each` index, or undefined when no test of that runner is running. */
export type TitleSource = () =>
	| { title: readonly string[]; attempt?: number; repeat?: number }
	| undefined;

const sources: TitleSource[] = [];
const counters = new Map<string, number>();

/** Registered once per runner adapter (`playwright.ts`, `vitest.ts`); the first source that answers wins. */
export function addTitleSource(source: TitleSource): void {
	if (!sources.includes(source)) sources.push(source);
}

/** FNV-1a, 32 bit: a stable number from a string, the same on every machine and runtime. */
export function hashSeed(seed: Seed): number {
	const text = String(seed);
	let h = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return h >>> 0;
}

/** A title path as one seed: the file part is normalised so Windows and Linux runs agree. */
export function titleSeed(titlePath: readonly string[] | string): string {
	const parts = typeof titlePath === 'string' ? [titlePath] : titlePath;
	return parts.map((p) => p.replaceAll('\\', '/')).join(' › ');
}

function ambientTitle(): { title: string; attempt: number; repeat: number } | undefined {
	for (const source of sources) {
		const found = source();
		if (found)
			return {
				title: titleSeed(found.title),
				attempt: found.attempt ?? 0,
				repeat: found.repeat ?? 0
			};
	}
	return undefined;
}

/**
 * The seed one `fake()` call uses. `identity` is the record's id when the caller named it (see the module note).
 */
export function resolveSeed(explicit: Seed | undefined, identity: string | undefined): string {
	if (explicit !== undefined) return String(explicit);
	const ambient = ambientTitle();
	if (ambient && identity !== undefined) return `${ambient.title}|id=${identity}`;
	if (ambient) {
		// the attempt and the repeat are in the counter's key, not in the seed: a retry, or one of `--repeat-each`'s copies,
		// replays the same values from call 0 (the copies of a flake hunt all see the data that failed)
		const key = `${ambient.title}|attempt=${ambient.attempt}|repeat=${ambient.repeat}`;
		const n = counters.get(key) ?? 0;
		counters.set(key, n + 1);
		return `${ambient.title}#${n}`;
	}
	if (identity !== undefined) return `id=${identity}`;
	throw new Error(
		'fake(): no test is running and the value names no id, so its seed would depend on import order. ' +
			'Pass { seed }, or build it inside a test (import the factories from tests/support/fake/playwright.ts or vitest.ts).'
	);
}
