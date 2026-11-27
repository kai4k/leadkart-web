import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The Go contract requests the people and admin apps waited on (C-2, C3-1..3, C4-1, C4-2) are served by the pinned
 * Go (W6 re-pin, RW3-M12): a `TODO(go-contract: …)` left in these features names a gap that no longer exists. A new
 * wait is filed in contract-requests.md first, and this list shrinks only by deliberate review.
 */
const AREAS = ['users', 'operator', 'roles', 'audit', 'tasks', 'search'];

describe('no stale Go contract TODO in the people and admin features', () => {
	it.each(AREAS)('features/%s holds no TODO(go-contract: ...)', (area) => {
		const left = globSync(`src/lib/features/${area}/**/*.{ts,svelte}`).filter((f) =>
			/TODO\(go-contract/.test(readFileSync(f, 'utf8'))
		);
		expect(left).toEqual([]);
	});
});
