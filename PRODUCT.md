# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Primary: a pharma company's sales staff** (sales managers and sales executives). When screens compete for space or
simplicity, their daily work wins: working assigned leads, logging calls, following up, quoting and taking orders.

Also served:

- Company owner and office staff: users, settings, billing, reports.
- Purchase, stock, dispatch and HR staff, each for their own work.
- LeadKart's own team, who source and verify leads, sell them, onboard companies, and can work inside a company's
  account with a stated reason.

## Product Purpose

LeadKart is a multi-tenant SaaS for Indian PCD (propaganda-cum-distribution) pharma companies. A company buys verified
leads or enters its own, works them in a CRM, then quotes, takes orders, invoices under GST, dispatches, collects
money, buys from manufacturers and suppliers, and keeps batch and expiry stock.

A lead is a potential buyer (medical store, chemist, distributor), not a franchise partner.

## Positioning

Leads and the business in one place: a company buys verified buyer leads and runs CRM, orders, stock, dispatch and
money in the same app.

## Operating Context

- Desktop first. Data entry is designed for desktop; phones must work for viewing.
- Companies subscribe, and buy lead credits to purchase leads.
- Visibility follows permissions, never role names. People can always see their own records.
- Pre-launch. The first customer is moving from MARG ERP.

## Capabilities and Constraints

- Go is the source of truth for data and rules; the SvelteKit app is a server-rendered BFF over it.
- Purchased leads are permanent: no refunds and no expiry.
- Invoicing follows Indian GST.
- Compliance records keep a separate append-only history.
- Business records are never deleted, only made inactive.
- English only; Hindi is deferred.

## Brand Commitments

- Name: LeadKart.
- Visual system: "Pebble World", approved by the owner on 2026-11-25
  ([reference](docs/design/pebble-world/reference.html)).

## Evidence on Hand

- No customers live yet, so there are no testimonials, usage numbers or case studies to quote.
- Legal pages still lack the company and grievance details.

## Product Principles

1. Sales work comes first.
2. One record, one app: a lead carries through to order, dispatch and payment without being typed again.
3. Show people only what their permissions allow.
4. Money, tax and compliance entries are exact and traceable.
5. Never leave someone unsure whether their entry was saved.

## Accessibility & Inclusion

WCAG 2.2 AA.
