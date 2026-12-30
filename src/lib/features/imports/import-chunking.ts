/**
 * Cuts an import's rows into the requests that send them: at most `maxRows` rows (Go's 500) and `maxBytes` of
 * UTF-8 body (under Go's 1 MiB limit) each, and at most `maxValues` of what `valuesOf` counts (the values a row may
 * send back, `import-taken-values.ts`). Rows of one group (`groupOf`: a reporting cycle that must be created in one
 * request) travel together: a group's rows join its first row's place.
 */
const MAX_CHUNK_ROWS = 500;
export const MAX_CHUNK_BYTES = 960_000;

/** One row, or one group, is too big for any request by itself. */
export class ChunkTooLargeError extends Error {
	readonly rows: number;
	readonly bytes: number;
	/** The place of the unit's first row in the rows cut. */
	readonly index: number;
	constructor(rows: number, bytes: number, index: number) {
		super(`${rows} row(s) of ${bytes} bytes do not fit one request`);
		this.name = 'ChunkTooLargeError';
		this.rows = rows;
		this.bytes = bytes;
		this.index = index;
	}
}

const utf8 = new TextEncoder();

/** The rows as units that are never split: a row alone, or every row of its group in its first row's place. */
function unitsOf<T>(
	rows: readonly T[],
	groupOf?: (row: T) => string | undefined
): { units: T[][]; firsts: number[] } {
	const units: T[][] = [];
	const firsts: number[] = [];
	const groups = new Map<string, T[]>();
	rows.forEach((row, index) => {
		const key = groupOf?.(row);
		const group = key === undefined ? undefined : groups.get(key);
		if (group) {
			group.push(row);
			return;
		}
		const unit = [row];
		units.push(unit);
		firsts.push(index);
		if (key !== undefined) groups.set(key, unit);
	});
	return { units, firsts };
}

/**
 * `encode` is the request body for a set of rows. Each chunk takes as many whole units, in order, as fit: by row count
 * first, then the largest prefix whose body fits (a binary search: a few encodes per chunk, not one per row).
 */
export function chunkRows<T>(
	rows: readonly T[],
	encode: (rows: T[]) => string,
	opts: {
		maxRows?: number;
		maxBytes?: number;
		groupOf?: (row: T) => string | undefined;
		valuesOf?: (row: T) => number;
		maxValues?: number;
	} = {}
): T[][] {
	const {
		maxRows = MAX_CHUNK_ROWS,
		maxBytes = MAX_CHUNK_BYTES,
		groupOf,
		valuesOf = () => 0,
		maxValues = Infinity
	} = opts;
	const valuesIn = (unit: readonly T[]) => unit.reduce((n, row) => n + valuesOf(row), 0);
	const size = (part: T[]) => utf8.encode(encode(part)).length;
	const { units, firsts } = unitsOf(rows, groupOf);
	units.forEach((unit, i) => {
		const bytes = size(unit);
		if (unit.length > maxRows || bytes > maxBytes)
			throw new ChunkTooLargeError(unit.length, bytes, firsts[i] ?? 0);
	});
	const chunks: T[][] = [];
	for (let start = 0; start < units.length;) {
		let end = start + 1; // one unit always fits (checked above)
		for (
			let count = units[start].length, values = valuesIn(units[start]);
			end < units.length;
			end++
		) {
			count += units[end].length;
			values += valuesIn(units[end]);
			if (count > maxRows || values > maxValues) break;
		}
		let fits = start + 1;
		while (fits < end) {
			const mid = Math.ceil((fits + end) / 2);
			if (size(units.slice(start, mid).flat()) <= maxBytes) fits = mid;
			else end = mid - 1;
		}
		chunks.push(units.slice(start, fits).flat());
		start = fits;
	}
	return chunks;
}
