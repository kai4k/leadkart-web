import { rupeesToPaise } from '#lib/utils/money.ts';

/** Go's limit of rates in one write. */
export const RATE_LINES_MAX = 1000;

/** One "SKU, rate" (or tab, as pasted from a sheet) per line; rate 0 takes the product off the list. */
export function parseRateLines(text: string) {
	const items: { sku: string; rate_paise: number }[] = [];
	const badLines: number[] = [];
	text.split('\n').forEach((raw, i) => {
		const line = raw.trim();
		if (!line) return;
		const m = /^(.*\S)\s*[,\t]\s*(\d+(?:\.\d{1,2})?)$/.exec(line);
		if (m) items.push({ sku: m[1].trim(), rate_paise: rupeesToPaise(Number(m[2])) });
		else badLines.push(i + 1);
	});
	return { items, badLines };
}
