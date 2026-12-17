import { formatMoney } from './format.ts';

/**
 * What a customer or a supplier owes, said both ways. A balance below nothing is credit the company holds for them:
 * "In credit ₹X", never "Owes -₹X".
 */
export function balanceText(paise: number): string {
	if (paise > 0) return `Owes ${formatMoney(paise)}`;
	if (paise < 0) return `In credit ${formatMoney(-paise)}`;
	return 'Owes nothing';
}
