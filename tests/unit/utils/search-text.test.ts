import { describe, expect, it } from 'vitest';
import { serverSearchText } from '#lib/utils/search-text.ts';

describe('serverSearchText: the text a Go list search takes (2 to 100 characters, trimmed)', () => {
	it('is the trimmed text from two characters, and nothing under that', () => {
		expect(serverSearchText('  meera ')).toBe('meera');
		expect(serverSearchText('me')).toBe('me');
		expect(serverSearchText('m')).toBeUndefined();
		expect(serverSearchText('   ')).toBeUndefined();
	});

	it('cuts at the longest Go takes, counting characters not bytes', () => {
		expect(serverSearchText('a'.repeat(150))).toBe('a'.repeat(100));
		expect([...serverSearchText('😀'.repeat(150))!]).toHaveLength(100);
	});
});
