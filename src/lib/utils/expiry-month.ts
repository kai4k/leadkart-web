/**
 * A batch's expiry is printed as a month (`09/2027`). Go's batch takes it as `YYYY-MM`; Go's goods receipt takes the
 * LAST day of that month as a date. Pure leaf: Stock and Purchase read it.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `MM/YYYY`, `M/YYYY`, `MM-YYYY` or `YYYY-MM` (spaces allowed) to Go's `YYYY-MM`; anything else is `undefined`. */
export function parseExpiryMonth(text: string): string | undefined {
	const t = text.trim();
	const printed = /^(\d{1,2})\s*[/-]\s*(\d{4})$/.exec(t);
	const iso = /^(\d{4})-(\d{2})$/.exec(t);
	const [year, month] = printed ? [printed[2], printed[1]] : iso ? [iso[1], iso[2]] : [];
	if (year === undefined || month === undefined) return undefined;
	const y = Number(year);
	const mo = Number(month);
	if (mo < 1 || mo > 12 || y < 2000 || y > 2099) return undefined;
	return `${year}-${String(mo).padStart(2, '0')}`;
}

/**
 * The printed month as the date Go's goods receipt takes: the LAST day of that month (`03/2028` is `2028-03-31`, and
 * `02/2028` is `2028-02-29`; Go refuses any other day of the month). `undefined` for text that is not a month.
 */
export function expiryMonthEnd(text: string): string | undefined {
	const month = parseExpiryMonth(text);
	if (month === undefined) return undefined;
	const [year, mo] = month.split('-').map(Number);
	const last = new Date(Date.UTC(year ?? 0, mo ?? 0, 0)).getUTCDate();
	return `${month}-${String(last).padStart(2, '0')}`;
}

/** Go's `2027-03` as "Mar 2027". */
export function formatExpiryMonth(month: string): string {
	const [year, mo] = month.split('-');
	return `${MONTHS[Number(mo) - 1] ?? mo} ${year}`;
}
