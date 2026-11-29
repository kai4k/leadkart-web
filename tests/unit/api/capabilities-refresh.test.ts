import { beforeEach, describe, expect, it, vi } from 'vitest';

const nav = vi.hoisted(() => ({ invalidate: vi.fn(() => Promise.resolve()) }));
vi.mock('$app/navigation', () => nav);

import { CAPABILITIES_DEPENDENCY, refreshCapabilities } from '#lib/api/capabilities-refresh.ts';

describe('refreshCapabilities', () => {
	beforeEach(() => nav.invalidate.mockClear());

	it('re-runs the capabilities load and keeps page.state, so an open member or sheet stays open', async () => {
		await refreshCapabilities();
		// SvelteKit resets `page.state` (the open pane) unless the second argument is true
		expect(nav.invalidate).toHaveBeenCalledWith(CAPABILITIES_DEPENDENCY, true);
	});
});
