import { beforeEach, describe, expect, it } from 'vitest';
import {
	clearSessionReads,
	readSessionRead,
	removeSessionRead,
	writeSessionRead
} from '#lib/utils/session-reads.ts';

beforeEach(() => window.sessionStorage.clear());

describe('session reads', () => {
	it('keeps what a name was given for this tab', () => {
		expect(readSessionRead('a')).toBeNull();
		writeSessionRead('a', 'x');
		expect(readSessionRead('a')).toBe('x');
	});
	it('clears only its own entries', () => {
		writeSessionRead('a', 'x');
		window.sessionStorage.setItem('other', 'keep');
		clearSessionReads();
		expect(readSessionRead('a')).toBeNull();
		expect(window.sessionStorage.getItem('other')).toBe('keep');
	});
	it('removes one read and leaves the others', () => {
		writeSessionRead('a', 'x');
		writeSessionRead('b', 'y');
		removeSessionRead('a');
		expect(readSessionRead('a')).toBeNull();
		expect(readSessionRead('b')).toBe('y');
	});
});
