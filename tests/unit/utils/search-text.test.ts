import { describe, expect, it } from 'vitest';
import { serverSearchText } from '#lib/utils/search-text.ts';

describe('serverSearchText: the text a Go list search takes (2 to 100 characters, trimmed)', () => {
	it('is the trimmed text from two characters, and nothing under that', () => {
		expect(serverSearchText('  meera ')).toBe('meera');
		expect(serverSearchText('me')).toBe('me');
		expect(serverSearchText('m')).toBeUndefined();
		expect(serverSearchText('   ')).toBeUndefined();
	});

	it('takes the shortest a route asks for: a customer search starts at three', () => {
		expect(serverSearchText('gu', 3)).toBeUndefined();
		expect(serverSearchText(' gup ', 3)).toBe('gup');
	});

	it('cuts at the longest Go takes, counting characters not bytes', () => {
		expect(serverSearchText('a'.repeat(150))).toBe('a'.repeat(100));
		expect([...serverSearchText('😀'.repeat(150))!]).toHaveLength(100);
	});
});
