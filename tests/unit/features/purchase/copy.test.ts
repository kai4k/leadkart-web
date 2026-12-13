/**
 * The words of the saga screens never name a module ("once Inventory confirms it", "once Stock confirms it"): the person
 * sees the receipt or the return being confirmed, not which part of the system does it.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const FILES = [
	'src/lib/features/purchase/components/ReceiptDetail.svelte',
	'src/lib/features/purchase/components/ReceiptFormSheet.svelte',
	'src/lib/features/purchase/components/DebitNoteDetail.svelte',
	'src/lib/features/purchase/components/DebitNoteFormSheet.svelte',
	'src/routes/(dev)/styleguide/Patterns.svelte'
];

describe('the copy of the saga screens', () => {
	it.each(FILES)('%s names no module as the one that confirms', (file) => {
		expect(readFileSync(file, 'utf8')).not.toMatch(/(Inventory|Stock) confirms/);
	});
});
