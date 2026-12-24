/**
 * What the company settings sections read first on the server (`#lib/api/first-screen.ts`): the business rules for
 * their form, the bank accounts, the GST rates and
 * the drug schedule classes for their lists.
 */
import { seedQuery, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import {
	bankAccountsRead,
	companySettingsRead,
	documentSettingsRead,
	gstRatesRead,
	scheduleClassesRead
} from './queries';

type Context = FirstScreenContext<unknown, Record<string, string | undefined>>;

export const companySettingsFirstScreen = ({ via }: Context): Seed[] => [
	seedQuery(companySettingsRead(via))
];

export const bankAccountsFirstScreen = ({ via }: Context): Seed[] => [
	seedQuery(bankAccountsRead(via))
];

export const gstRatesFirstScreen = ({ via }: Context): Seed[] => [seedQuery(gstRatesRead(via))];

export const scheduleClassesFirstScreen = ({ via }: Context): Seed[] => [
	seedQuery(scheduleClassesRead(via))
];

export const documentSettingsFirstScreen = ({ via }: Context): Seed[] => [
	seedQuery(documentSettingsRead(via))
];
