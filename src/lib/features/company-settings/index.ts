/**
 * Company settings feature barrel: what other features use (a payment slip's bank account). The sections themselves
 * (the commerce policy, ADR 0070, and the bank accounts) are `app.ts` (the settings pages).
 */
export { bankAccountsQuery } from './queries';
export type { BankAccount } from './schemas';
