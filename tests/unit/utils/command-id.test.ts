import { describe, expect, it } from 'vitest';
import { createCommandIds } from '#lib/utils/command-id.ts';

describe('command ids: one per submit, kept across a resend', () => {
	it('the same body keeps its id until the write is settled', () => {
		const ids = createCommandIds();
		const first = ids.idFor({ amount_paise: 100, lines: [{ id: 'a' }] });
		expect(first).toMatch(/^[0-9a-f-]{36}$/);
		// a resend after a lost answer or a refused submit: the very same id, Go answers the first result
		expect(ids.idFor({ amount_paise: 100, lines: [{ id: 'a' }] })).toBe(first);
		expect(ids.idFor({ amount_paise: 100, lines: [{ id: 'a' }] })).toBe(first);
	});

	it('a changed body is a new command', () => {
		const ids = createCommandIds();
		const first = ids.idFor({ amount_paise: 100 });
		const changed = ids.idFor({ amount_paise: 200 });
		expect(changed).not.toBe(first);
		// the id follows the latest body: going back is a new command again, never the old one
		expect(ids.idFor({ amount_paise: 100 })).not.toBe(first);
	});

	it('a success gives the next submit a new id, even for the same body', () => {
		const ids = createCommandIds();
		const first = ids.idFor({ amount_paise: 100 });
		ids.settled();
		expect(ids.idFor({ amount_paise: 100 })).not.toBe(first);
	});
});
