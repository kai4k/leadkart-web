import { parseDate } from '@internationalized/date';
import type { TableCell } from '#lib/components/data/LinesTable.svelte';
import { formatDate, formatMoney } from '#lib/utils/format.ts';
import { fyOf } from '#lib/utils/period-presets.ts';
import type { CustomerStatement } from './schemas';

/** "Dr" is owed by the customer, "Cr" is owed to them: the words the printed statement uses. */
export function drCr(paise: number): string {
	if (paise === 0) return formatMoney(0);
	return `${formatMoney(Math.abs(paise))} ${paise > 0 ? 'Dr' : 'Cr'}`;
}

/** 1 April of the financial year to `today`. */
export function financialYearToDate(today: string): { start: string; end: string } {
	return { start: fyOf(parseDate(today)).start.toString(), end: today };
}

/** Why Go would refuse this range, said before it is asked. It prints a year at most (366 days). */
export function periodError(from: string, to: string): string | null {
	const days = parseDate(to).compare(parseDate(from));
	if (days < 0) return 'The end date is before the start date.';
	return days >= 366 ? 'Choose a range of one year or less.' : null;
}

export function statementRows(statement: CustomerStatement): TableCell[][] {
	return [
		[formatDate(statement.from), 'Opening balance', '', '', drCr(statement.opening_balance_paise)],
		...statement.entries.map((e) => [
			formatDate(e.date),
			{
				text: e.number || e.narration,
				sub: [e.number ? e.narration : '', e.applied_paise ? formatMoney(e.applied_paise) : '']
					.filter(Boolean)
					.join(' · ')
			},
			e.debit_paise ? formatMoney(e.debit_paise) : '',
			e.credit_paise ? formatMoney(e.credit_paise) : '',
			drCr(e.balance_paise)
		])
	];
}

export function openBillRows(statement: CustomerStatement): TableCell[][] {
	return statement.open_bills.map((b) => [
		{ text: b.number || 'Opening bill', sub: formatDate(b.date) },
		formatDate(b.due_on),
		b.days_overdue ? `${b.days_overdue} days` : '',
		formatMoney(b.outstanding_paise)
	]);
}
