/**
 * The record pages draw a record's gaps (`MissingFieldsTray`) through one loader, so the tray's code stays out of their
 * first chunk and no page writes its own `import()` of it.
 */
import { describe, expect, it } from 'vitest';
import MissingFieldsTray from '#lib/components/feedback/MissingFieldsTray.svelte';
import { loadMissingFieldsTray } from '#lib/components/feedback/lazy.ts';

describe('loadMissingFieldsTray', () => {
	it('loads the tray', async () => {
		expect((await loadMissingFieldsTray()).default).toBe(MissingFieldsTray);
	});
});
