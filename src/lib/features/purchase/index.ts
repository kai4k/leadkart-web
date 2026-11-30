/**
 * Purchase feature barrel: the supplier side of the company (suppliers, purchase orders, goods in, bills, payments,
 * returns, packing material and job work), one app. The routes import the app; everything else is reached through the
 * gateway files. (Home's Purchase card reads the summary through Home's own gateway with `schemas.ts`, so the Home
 * page never loads this app.)
 */
export { default as PurchaseApp } from './components/PurchaseApp.svelte';
