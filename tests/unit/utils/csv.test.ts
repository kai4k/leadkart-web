/**
 * The one CSV writer of the web app: RFC 4180 quoting, CRLF lines, a BOM so Excel reads UTF-8, and a cell that
 * would start a formula neutralised (OWASP CSV injection).
 */
import { describe, expect, it } from 'vitest';
import { toCsv } from '#lib/utils/csv.ts';

const BOM = '﻿';
/** the cells of the first data row, BOM and header dropped */
const firstRow = (csv: string) => csv.slice(BOM.length).split('\r\n')[1];

describe('toCsv', () => {
	it('quotes commas, quotes and newlines', () => {
		expect(firstRow(toCsv(['a'], [['a,b']]))).toBe('"a,b"');
		expect(firstRow(toCsv(['a'], [['say "hi"']]))).toBe('"say ""hi"""');
		expect(toCsv(['a'], [['line\nbreak']])).toBe(`${BOM}a\r\n"line\nbreak"\r\n`);
		expect(toCsv(['a'], [['cr\rhere']])).toBe(`${BOM}a\r\n"cr\rhere"\r\n`);
		expect(firstRow(toCsv(['a', 'b'], [['plain', 'x']]))).toBe('plain,x');
	});

	it('neutralises formula cells', () => {
		expect(firstRow(toCsv(['a'], [['=1+1']]))).toBe("'=1+1");
		expect(firstRow(toCsv(['a'], [['@x']]))).toBe("'@x");
		expect(firstRow(toCsv(['a'], [['+91 98']]))).toBe("'+91 98");
		expect(firstRow(toCsv(['a'], [['-2']]))).toBe("'-2");
		expect(firstRow(toCsv(['a'], [['\tx']]))).toBe("'\tx");
		// a guarded cell that also needs quoting is quoted around the guard
		expect(firstRow(toCsv(['a'], [['=SUM(A1,A2)']]))).toBe(`"'=SUM(A1,A2)"`);
		expect(toCsv(['a'], [['\rx']])).toBe(`${BOM}a\r\n"'\rx"\r\n`);
		// the header is a row like any other
		expect(toCsv(['=h'], [])).toBe(`${BOM}'=h\r\n`);
	});

	it('starts with a BOM and ends lines with CRLF', () => {
		const csv = toCsv(
			['Name', 'Email'],
			[
				['Asha', 'asha@example.in'],
				['Ravi', 'ravi@example.in']
			]
		);
		expect(csv).toBe(`${BOM}Name,Email\r\nAsha,asha@example.in\r\nRavi,ravi@example.in\r\n`);
	});

	it('a temporary password Go can issue is written byte for byte, never guarded', () => {
		// Go's (credentials.go newTemporaryPassword): at least 16 characters of one alphabet (no 0 O o 1 l I), the first a
		// letter or a digit; its symbols (!@#$%&?=+-) come later, where nothing is a formula (review T14 minor 1)
		const goIssued = /^[A-HJ-NP-Za-km-np-z2-9][A-HJ-NP-Za-km-np-z2-9!@#$%&?=+-]{15,}$/;
		for (const password of ['Kq7=+-@mZ4!xWe9N', '8hTn@x=+-#Wa3kPd', 'Zp2?%$&vB-+=uR5j']) {
			expect(password).toMatch(goIssued);
			expect(firstRow(toCsv(['Password'], [[password]]))).toBe(password);
		}
		const row = ['Asha Rao', 'asha@example.in', 'Kq7=+-@mZ4!xWe9N'];
		expect(toCsv(['Name', 'Email', 'Password'], [row])).toBe(
			`${BOM}Name,Email,Password\r\nAsha Rao,asha@example.in,Kq7=+-@mZ4!xWe9N\r\n`
		);
	});
});
