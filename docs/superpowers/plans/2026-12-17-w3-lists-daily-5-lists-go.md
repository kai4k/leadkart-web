# W3 lists 5: Every other list, Go Implementation Plan (five lanes)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every list outside CRM takes its complete filter, sort and search set from design §6 (rows L3–L22, L28, T1; L23 Team is the people slice's), the company batch register and a movement register, saved views in Identity, and bulk actions for Dispatch, Approvals and Stock.

**Architecture:** Each list follows plan 1's recipe in its own module: `listquery` parses, the module's `ListSpecs()` declares (key, sorts, view sorts, filters, page keys), one statement per offered sort (company and, where the list is scoped, the scoped twin: `…OfSuppliers` in Purchase, the lead-id restriction in Orders and Dispatch, Tasks' own assignee scope), its index, and a `pgtest.SortGate` table. A nullable sort key walks two segments (plan 1). Sort values a module lacks are stored by in-module projections (Inventory `product_stock_facts`, Purchase `supplier_balances`). Cross-module text filters (a customer's name, phone or GSTIN on Orders) resolve through the owning module's directory port to at most 500 ids (ADR 0085 bridges, the existing `customerNames.leadFilter` canon), never a join.

**Tech Stack:** Go 1.26, sqlc v1.31.1, pgx/v5, goose, Watermill cqrs + outbox, testify, testcontainers.

**Spec:** design §4 (the ADR draft), §6 rows L3–L22, L28, T1; §7.9 (Dispatch, Approvals, Stock); §10 calls 6–9.

**Repo:** `leadkart-go`. **Five lanes, one branch and one `D:/tmp` clone each:** A `feat/w3-lists-5a-orders`, B `feat/w3-lists-5b-inventory`, C `feat/w3-lists-5c-dispatch`, D `feat/w3-lists-5d-purchase`, E `feat/w3-lists-5e-identity-tasks`. Lanes touch disjoint modules; each lane's last task edits `api/openapi.yaml` and `docs/BFF_API_CHANGES.md` (the owner merges lanes in order A, B, C, D, E; a later lane rebases its two doc files).

**Depends on:** plan 1 merged. Lane A Task A3 needs roadmap 0.3 (apply credit Go orders) merged (the receivables columns it sorts by land there). Task A4 needs plan 3 Task 4 (phone and GSTIN lead directory searches). Lane E Task E4's `type` enum follows plan 3 Task 8 (work-item types removed). Lane E Task E3 unblocks plan 2 Task 6; Task E2 unblocks plan 9 Task 1. Lane B Task B4 replaces w1-registers-exports' Task 9 (controller: this plan owns `GET /inventory/batches`; w1's Batches export attaches to it).

## Global Constraints

- Plan 1's and plan 3's Global Constraints on statements, indexes, cursors, gates, events, audit and commits hold. ADR numbers and migration versions are assigned at merge time, monotonic on `main` (no reservations); each task names its migration `<next>_<name>.sql`.
- Sort codes: a value not in the list's spec is `400 invalid_sort`; an offered sort that the requested view or filter excludes is `400 sort_not_offered` (plan 1 `ParseSortFor`). Money sorts use the stored paise column.
- Nulls: every nullable sort key walks two segments (plan 1); each task states where its nulls sit for each direction and gates both segment statements. No `coalesce` placeholder in a sort key.
- Views: each task lists **view → offered sorts**; a view served by the list's own statement (a filter arm) offers every sort; a view served by its own statement offers only what the task adds for it. Declared in `ListSpec.ViewSorts`, emitted as `x-view-sorts`, checked by `TestListSpecs_MatchOpenAPISortEnums`, and exercised by each lane's e2e `TestE2E_<Lane>_ViewSorts` (every view × every sort: `200` when declared, `sort_not_offered` otherwise).
- Gate modes (plan 1): the receivables and customer-accounts readers run custom plans → `Custom`; every other list reader in this plan → `Custom` and `Generic`. Each task restates its mode.
- Owner/team filters are page state on the web; in Go they narrow the caller's scope (`leadscope.Scope.Narrow`) and the existing lead-id restriction carries them (Orders, Dispatch); Tasks narrows its own read / read_team / read_all scope. A filter outside the scope is an empty page, never a 403.
- Search is prefix-only over stored `COLLATE "C"` keys (generated `…_key` columns named per task, with their migration); a number search reads the stored sequence (`number_seq = $n`) when the text is digits or a generic document-number shape, else a prefix of the number key. A customer name search reuses Orders' `customerNames.leadFilter` (lead directory `SearchByName` / `SearchByNameAssignedTo`, capped at `maxCustomerMatches`, `400 customer_query_too_broad`).
- Exports (pre-flight B S7): once roadmap 1.15 has merged, each list task here also updates its `/export` OpenAPI operation (filters and `sort`), the export's `AuditParams` allow-list (a search text is recorded as "set", never its value), and extends `TestE2E_<List>Export_SameFiltersAsTheList` with a sort and one new filter, in the same commit. Whichever of this plan and 1.15 lands second moves the shared parse into the list's `ListSpec` (spec §4.10).
- Bulk caps: A8 approves at most 50, B6 changes at most 200, C3 dispatches at most 100 (plan 6 caps selection to match).
- Index names follow `idx_<schema>_<table>_tenant_<key>`.
- No cross-schema SQL. Each list answers `sort` in its page envelope (design §4.8).

| List                  | Sorts (exact; first is the default)                                                                                  | New filters (wire names)                                                                                                                                      |
| --------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| L3 Quotations         | `placed:desc`, `placed:asc`, `amount:desc`, `amount:asc`                                                             | `status` (multi), `owner`, `team`, `amount_min/_max`, `needs_approval`, `customer` (name), `number`                                                           |
| L4 Orders             | `placed:desc`, `placed:asc`, `amount:desc`, `amount:asc`                                                             | `status` (now multi), `owner`, `team`, `amount_min/_max`, `invoiced`, `dispatched`, `customer`, `number`                                                      |
| L5 Due                | `due:asc`, `outstanding:desc`, `outstanding:asc`, `issued:desc`                                                      | `owner`, `team`, `issued_from/_to`, `outstanding_min/_max`, `cheque_in_hand`, `customer`, `number` (invoice)                                                  |
| L6 Customers          | `oldest_due:asc` (as today; no new sorts: outstanding and overdue are computed per page, controller pre-flight B B2) | `hold`, `over_limit`, `has_overdue`, `owner`, `team`, `customer` (name), `phone`, `gstin`                                                                     |
| L7 Cheques            | `cheque_date:asc`, `cheque_date:desc`, `amount:desc`                                                                 | `cheque_from/_to`, `amount_min/_max`, `bank` (prefix), `number` (cheque)                                                                                      |
| L8 Deposit slips      | `date:desc`                                                                                                          | `bank_account` (multi), `date_from/_to`, `state` (multi), `number` (slip)                                                                                     |
| L22 Approvals         | `created:asc`, `created:desc`                                                                                        | `requester`, `created_from/_to`                                                                                                                               |
| L9 Medicines          | `created:desc`, `name:asc`, `on_hand:desc`, `on_hand:asc`, `nearest_expiry:asc`, `stock_value:desc`                  | `category`, `dosage_form`, `manufacturer`, `schedule`, `gst_rate` (multi), `hsn` (prefix), `out_of_stock`, `quarantined`, `expiring_within_days`, `own_brand` |
| L10a Batches          | `expiry:asc`, `quantity:desc`, `received:desc`                                                                       | `product_id`, `status` (`sellable`, `quarantined`, `expired`, `all`), `expiring_within_days`, `has_stock`, `expiry_from/_to`, `maker`, `q` (batch number)     |
| L10b Movements        | `occurred:desc`, `occurred:asc`                                                                                      | `occurred_from/_to`, `type` (multi), `product_id`, `batch_id`                                                                                                 |
| L11 Dispatch          | `created:desc`, `dispatched:desc`, `expected_delivery:asc`                                                           | `status` (multi), `carrier` (multi), `created_from/_to`, `dispatched_from/_to`, `failure_reason` (multi), `owner`, `team`, `docket` (prefix), `customer`      |
| L12 Purchase orders   | `date:desc`, `date:asc`, `expected:asc`, `amount:desc`                                                               | `date_from/_to`, `expected_overdue`, `amount_min/_max`                                                                                                        |
| L13 Goods in          | `date:desc`, `date:asc`                                                                                              | `date_from/_to`, `status` (multi)                                                                                                                             |
| L14 Bills             | `bill_date:desc`, `bill_date:asc`, `due:asc`, `amount:desc`                                                          | `bill_from/_to`, `due_from/_to`, `status` (multi), `paid_state` (multi), `review` (multi), `amount_min/_max`, `number` (bill or supplier invoice number)      |
| L15 Payables          | `due:asc`, `outstanding:desc`                                                                                        | `due_from/_to`, `amount_min/_max`                                                                                                                             |
| L16 Supplier payments | `date:desc`, `date:asc`, `amount:desc`                                                                               | `date_from/_to`, `mode` (multi), `bank_account` (multi), `amount_min/_max`, `unapplied`, `reference` (prefix)                                                 |
| L17 Debit notes       | `date:desc`                                                                                                          | `supplier` (multi), `date_from/_to`, `status` (multi), `reason` (multi), `supplier_credit_note_received`, `unapplied`                                         |
| L18 Suppliers         | `name:asc`, `created:desc`, `payable:desc`                                                                           | `state` (multi), `has_payable`, `q` (name prefix), `gstin`                                                                                                    |
| L19 Materials         | `name:asc`, `stock:asc`                                                                                              | `below_reorder`, `q`                                                                                                                                          |
| L20 Reorder           | `shortfall:desc`                                                                                                     | `supplier`, `category`                                                                                                                                        |
| L21 Job work          | `date:desc`, `return_due:asc`                                                                                        | `date_from/_to`, `return_due[]` (soon, overdue)                                                                                                               |
| L28 Activity          | `created:desc`                                                                                                       | `module` (multi), `record_id` (repeated, ≤ 20)                                                                                                                |
| T1 Tasks              | `due:asc`, `created:desc`, `priority:desc`                                                                           | `state`, `type`, `priority` (multi), `assignee`, `team`, `lead` (the customer a cheque follow-up is about), `due_from/_to`                                    |

## Review Focus

1. **Medicines sorted by on hand in a 20,000-product company.** The sort reads `product_stock_facts`' index, never aggregates batches per request. Test: B3 `TestProductSorts_ReadTheFactsIndex`.
2. **A movement logged, then replayed.** `product_stock_facts` is recomputed from the product's batches, so a replay does not double count. Test: B1 `TestStockFacts_RecomputeIsIdempotent`.
3. **Orders filtered by an owner outside a manager's team.** Empty page, no 403, no leak of the owner's existence. Test: A2 `TestListOrders_OwnerOutsideScopeIsEmpty` (e2e).
4. **A saved view shared to a team, then its creator leaves.** Team members still see it (archived only by its creator or an admin); the creator's leaving archives nothing. Test: E3 `TestSavedViews_TeamViewOutlivesTheCreator`.
5. **A saved view whose page payload carries a phone.** Refused `422 invalid_payload`; only the list's declared member keys with UUID values are stored. Test: E3 `TestSavedViews_PageHoldsOnlyDeclaredMemberKeys`.
6. **Bulk approve discounts, two already decided.** Those two are skipped `not_pending`, the rest approve, each its own approval aggregate and transaction. Test: A8 `TestBulkApprove_SkipsDecided`.
7. **Batches with no expiry date.** They sit last on `expiry:asc` and page across the boundary without loss. Test: B4 `TestBatchRegister_PagesAcrossUndatedBatches`.
8. **Every statement shipped has its SortGate row**, null segments included. Test: each lane's `*_sorts_explain_integration_test.go`.

---

## File Structure (per lane)

| Lane | Paths                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A    | `internal/orders/adapters/sql/{quotations,orders,receivables_list,customer_accounts,cheques,deposit_slips,approval_requests}.sql`, new `orders_sorts.sql`, `quotations_sorts.sql`, `receivables_sorts.sql`, `cheques_sorts.sql`; readers in `internal/orders/adapters/`; `internal/orders/app/query/*`; `internal/orders/ports/{list_http,receivables_http,customer_accounts_http,cheques_http,deposit_slips_http,approvals_http,listspecs}.go`, new `bulk_approvals_http.go`; migrations; `*_sorts_explain_integration_test.go`                   |
| B    | migrations (`product_stock_facts`, products `name_key`, batches `batch_number_key` and indexes, movement indexes); `internal/inventory/adapters/sql/{products,batches,stock_movements,stock_facts}.sql`; `adapters/stock_facts_pg.go`; `ports/subscribers/stock_facts.go`; `app/query/{product.go,product_facts.go,batch_register.go,movement_register.go}`; `ports/{http,listspecs}.go`, new `bulk_products_http.go`                                                                                                                              |
| C    | migration (`docket_number_key`, sort indexes); `internal/dispatch/adapters/sql/consignment_notes.sql` (+ `_sorts.sql`); `ports/{list_http,listspecs}.go`, new `bulk_http.go`; `app/command/bulk_dispatch.go`                                                                                                                                                                                                                                                                                                                                       |
| D    | migrations (keys (bills reuse `invoice_key`), supplier `gstin_key`, `reference_key`, `purchase.supplier_balances`, sort indexes); `internal/purchase/adapters/sql/{purchase_orders,goods_receipts,bills,payments,suppliers,materials,jobwork,supplier_balances}.sql` (+ `_sorts.sql` each where sorts are added); `app/query/{reorder.go,…}`; `ports/{http,listspecs}.go`                                                                                                                                                                          |
| E    | migrations (audit `module`, `record_ids`; `saved_views`, `saved_view_defaults`; tasks `priority_rank` and sort indexes); `internal/identity/adapters/sql/{audit,saved_views,memberships}.sql`; `internal/identity/domain/savedview/*`; `internal/identity/app/{command,query}/saved_views*.go`; `internal/identity/ports/{audit_http,saved_views_http,listspecs}.go`; `internal/tasks/adapters/sql/work_items.sql` (+ `_sorts.sql`), `internal/tasks/ports/{http,listspecs}.go`; `cmd/api` wiring (the list registry's page keys into saved views) |

---

## Lane A: Orders

### Task A1: Quotations (L3)

**Files:** migration (`idx_orders_quotations_tenant_amount (tenant_id, grand_total_paise, id)` and its lead-scoped twin); `quotations.sql` (`ListQuotationsPage` takes `statuses[]`, `amount_min/_max`, `needs_approval` (= `EXISTS` an open `orders.approval_requests` row for the quotation; gated), the lead ids from `customerNames.leadFilter`, `number_seq`; sort twins `ListQuotationsByPlacedAsc`, `…ByAmountDesc`, `…ByAmountAsc`); `app/query/quotations.go`; `ports/list_http.go` (`parseQuotationListQuery` through `listquery`); `listspecs.go` (`orders.quotations`, `PageKeys` `owner`, `team`). Views: none. Mode: `Custom` and `Generic`.

- [ ] **Step 1:** Tests: port table `TestParseQuotationList_W3`; integration `TestQuotationSorts_OrderAndPagesAgree`; explain `TestQuotationSorts_ReadTheirIndex` (SortGate: each sort × (none, a status, a customer, a scope, `needs_approval`)); e2e `cmd/api/orders_quotations_list_e2e_test.go` `TestE2E_Quotations_FiltersAndSorts`. **Step 2:** fail. **Step 3:** migrate, write statements, `go tool sqlc generate`, implement. **Step 4:** `go test ./internal/orders/...`, `go test -tags integration ./internal/orders/adapters/ -run Quotation`, the e2e. **Step 5:** Commit `feat(orders): quotations filter by status, owner, amount and sort by date or amount`.

### Task A2: Orders (L4)

**Files:** migration (`idx_orders_orders_tenant_amount (tenant_id, grand_total_paise, id)` and `(tenant_id, customer_lead_id, grand_total_paise, id)`); `orders.sql` (`ListOrdersPage`: `status` stays the wire name, now `statuses[]`; `amount_min/_max`, `invoiced` (`invoice_id IS NOT NULL`), `dispatched` (`dispatched_at IS NOT NULL`), `number_seq`; twins `ListOrdersByPlacedAsc`, `…ByAmountDesc`, `…ByAmountAsc`); owner/team through `Scope.Narrow` and the existing `restrict_leads`; `list_http.go`. Views: none. Mode: `Custom` and `Generic`.

- [ ] **Step 1:** Tests: `TestParseOrderList_W3` (`status` repeated), `TestOrderSorts_OrderAndPagesAgree`, `TestOrderSorts_ReadTheirIndex`, e2e `TestE2E_Orders_FiltersSortsAndOwner`, `TestListOrders_OwnerOutsideScopeIsEmpty`. **Step 2–4.** **Step 5:** Commit `feat(orders): orders filter by status, owner, amount, invoiced, dispatched and sort`.

### Task A3: Due (L5) — after roadmap 0.3

**Files:** migration (partial indexes `WHERE outstanding_paise >= 1`: `idx_orders_receivables_tenant_outstanding (tenant_id, outstanding_paise, document_id)`, `idx_orders_receivables_tenant_issued (tenant_id, issued_at, document_id)`, and their lead-scoped twins `(tenant_id, customer_lead_id, …, document_id)`); `receivables_list.sql` (`ListReceivablesPage` gains `issued_from/_to`, `outstanding_min/_max`, `cheque_in_hand` (= `in_cheques_paise > 0`), invoice `number`; twins `…ByOutstandingDesc`, `…ByOutstandingAsc`, `…ByIssuedDesc`, keyset on `document_id`); `app/query/receivables.go`; `ports/receivables_http.go`. Views: the Due list's buckets are filter arms (every sort). Mode: `Custom`. A gate row proves the default `due:asc` statement still reads `idx_orders_receivables_tenant_open_due` (an issued-at index was dropped on purpose in `20261130040007` because it let the planner choose wrongly: the new issued index is partial and only the `issued:desc` statement may read it; the gate proves both).

- [ ] **Step 1:** Tests: `TestParseReceivableList_W3`, `TestReceivableSorts_OrderAndPagesAgree` (an opening receivable and an invoice in one list sort by stored outstanding), `TestReceivableSorts_ReadTheirIndex` (including the default statement's index set unchanged), e2e `TestE2E_Due_FiltersAndSorts`. **Step 2–4.** **Step 5:** Commit `feat(orders): the Due list filters by issue date, outstanding and cheque in hand, sorts by outstanding`.

### Task A4: Customers (L6)

**Files:** `customer_accounts.sql` (`ListCustomerAccountsPage` gains `hold`, `over_limit`, `has_overdue`, `lead_ids[]` (name through `customerNames.leadFilter`; phone and GSTIN through plan 3 Task 4's `SearchByPhone` / `SearchByGSTIN` on the lead directory bridge, ≤ 500)); its order is unchanged (`oldest_due:asc`, the existing aggregate-then-sort shape); `over_limit` and `has_overdue` are evaluated on the per-page aggregate (computed as of the company's day), not stored; `customer_accounts_http.go`. No new sort (controller, pre-flight B B2): outstanding and overdue are shown per page; money sorts live on the Due list. Views: none. Mode: `Custom`; the SortGate rows set `WantSorts` to the statement's existing count with `SortBound` "the open receivables of one page of accounts (GOR-M12)".

- [ ] **Step 1:** Tests: `TestParseCustomerAccountList_W3`, `TestCustomerAccounts_FiltersReturnExactlyTheirRows`, gate rows per filter, e2e `TestE2E_Customers_Filters` (a phone prefix and a GSTIN find the customer through its lead). **Step 2–4.** **Step 5:** Commit `feat(orders): customers filter by hold, limit and overdue, find by name, phone or GSTIN`.

### Task A5: Cheques (L7)

**Files:** migration (`idx_orders_cheques_tenant_drawee_key (tenant_id, drawee_key COLLATE "C", id)`: the existing `drawee_key`, `lower(btrim(drawee_bank))`; `cheque_number_key` generated + index; `idx_orders_cheques_tenant_amount`); `cheques.sql` (`ListChequesPage` gains `cheque_from/_to`, `amount_min/_max`, `bank` prefix over `drawee_key`, cheque `number` prefix; `ListChequesPageNewest` becomes `ListChequesByDateDesc`, plus `…ByAmountDesc`); `ports/cheques_http.go`. Views (`view=`): each cheque view is a filter arm (every sort); record any view the code serves by its own statement in `ViewSorts` with only its order. Mode: `Custom` and `Generic`.

- [ ] **Step 1–4** as A1 (`TestCheque*`, `TestE2E_Orders_ViewSorts` covers the cheque views). **Step 5:** Commit `feat(orders): cheques filter by date, amount and bank, sort by date or amount`.

### Task A6: Deposit slips (L8)

**Files:** migration (`slip_number_key`, indexes); `deposit_slips.sql` (`bank_account_ids[]`, `date_from/_to`, `states[]`, slip `number`); `ports/deposit_slips_http.go`. Mode: `Custom` and `Generic`.

- [ ] **Step 1–4** (`TestDepositSlip*`). **Step 5:** Commit `feat(orders): deposit slips filter by account, date and state`.

### Task A7: Approvals (L22, orders side)

**Files:** `approval_requests.sql` (`ListDecidableApprovalRequests` and `ListMyApprovalRequests` gain `requester_ids[]`, `created_from/_to`, and `…Asc` twins; default `created:asc` (oldest first)); `approvals_http.go`; `listspecs.go` (`orders.approvals`, `PageKeys` `requester`). Mode: `Custom` and `Generic`.

- [ ] **Step 1–4** (`TestApprovalList_*`, SortGate rows). **Step 5:** Commit `feat(orders): approvals filter by requester and date, oldest first`.

### Task A8: Bulk approve (3.14)

**Files:** `ports/bulk_approvals_http.go` (`POST /api/v1/orders/approvals/bulk-approve {approval_ids (≤ 50), note?}`); `app/command/bulk_approve.go` (a loop of `ApproveHandler` calls, each its own transaction and audit row; skips `not_pending`, `approval_not_found`, `not_decider`); answer `200 {approved, skipped: [{approval_id, code}]}`.

- [ ] **Step 1:** Tests `TestBulkApprove_SkipsDecided`, e2e with `X-Command-Id` replay. **Step 2–4.** **Step 5:** Commit `feat(orders): approve selected requests`.

### Task A9: Lane A contract

- [ ] `ListSpecs()` complete; `api/openapi.yaml` (sort enums, `x-view-sorts`, `x-list-key`), `docs/BFF_API_CHANGES.md`; `task test:arch`; commit `docs(api): orders lists in the contract`.

## Lane B: Inventory

### Task B1: `product_stock_facts`

**Files:** migration `inventory.product_stock_facts (tenant_id, product_id, on_hand bigint, nearest_expiry date NULL, stock_value_paise bigint, quarantined_qty bigint, updated_at, PRIMARY KEY (tenant_id, product_id))` with RLS and indexes `(tenant_id, on_hand, product_id)`, `(tenant_id, nearest_expiry, product_id) WHERE nearest_expiry IS NOT NULL`, `(tenant_id, product_id) WHERE nearest_expiry IS NULL`, `(tenant_id, stock_value_paise, product_id)`; `adapters/sql/stock_facts.sql` (`RecomputeProductStockFacts :exec` = upsert from the product's live batches: `on_hand` = sum on hand; `nearest_expiry` = the earliest expiry among batches with sellable stock (on hand − quarantined > 0); `stock_value_paise` = Σ sellable quantity × the batch's purchase rate (purchase price, not MRP; stated in the ADR and the DTO description)); `adapters/stock_facts_pg.go`; `ports/subscribers/stock_facts.go` on the real topics (read from `internal/inventory/integrationevents`): `inventory.products_registered.v1`, `inventory.products_imported.v1` (every product, imported ones included, gets its facts row before any sort drives from the facts index), `inventory.batches_registered.v1`, `inventory.batches_imported.v1`, `inventory.batch_filled.v1` (fills expiry), `inventory.stock_movement_logged.v1`, `inventory.product_deactivated.v1`, `inventory.product_reactivated.v1`, and w1-purchase-stock's `inventory.batch_corrected.v1` (Go T5) and `inventory.batch_rebatched.v1` (Go T6) (consolidation item 5: a corrected expiry or a re-batch moves `nearest_expiry` and `stock_value_paise`; whichever of this task and those purchase-stock tasks lands second adds the subscription and its `TestStockFacts_FollowEveryTopic` row); a quarantine change reaches the facts through the movement it logs; if the quarantine command logs no movement, this task adds `inventory.batch_quarantine_changed.v1` (ADR 0082/0083) raised by that command and subscribes to it.

- [ ] **Step 1:** Tests `TestStockFacts_RecomputeIsIdempotent`, `TestStockFacts_FollowEveryTopic`, `TestStockFacts_ImportedProductsGetARow`, `TestStockFacts_QuarantineChangesTheFacts`; subscriber unit tests. **Step 2–4.** **Step 5:** Commit `feat(inventory): each product keeps its stock facts`.

### Task B2: Medicines filters (L9)

**Files:** `products.sql` (`ListProductStockPage` and `ListProductsByTenantPage` take `category_ids[]`, `dosage_forms[]`, `manufacturers[]`, `schedules[]`, `gst_rates[]`, `hsn_prefix`, `out_of_stock`, `quarantined`, `expiring_before` (from `expiring_within_days` on the company's day), `own_brand`; facts joined from `product_stock_facts` (same schema)); `ports/http.go`; `app/query/product.go`, `product_facts.go`. Mode: `Custom` and `Generic`.

- [ ] **Step 1–4** (`TestParseProductList_W3`, `TestListProducts_FiltersReturnExactlyTheirRows`, SortGate rows). **Step 5:** Commit `feat(inventory): medicines filter by schedule, GST, HSN, stock and expiry in Go`.

### Task B3: Medicines sorts (L9)

**Files:** migration (products `name_key` generated `lower(btrim(name)) COLLATE "C"` + `idx_inventory_products_tenant_name_key (tenant_id, name_key, id)`); `products_sorts.sql` (`ListProductsByNameAsc`, `…ByOnHandDesc/Asc`, `…ByNearestExpiryAsc` with its null segment (products with no sellable dated stock sit last), `…ByStockValueDesc` driving from `product_stock_facts`' indexes); `listspecs.go` (`inventory.products`). Views (`stockview`): `medicines` all sorts; `low`, `expiring`, `held`, `inactive`: each is a filter arm of the same statements unless the code serves it by its own statement, in which case `ViewSorts` lists only that statement's order (recorded in Step 1 from `ports/http.go`). Mode: `Custom` and `Generic`.

- [ ] **Step 1–4** (`TestProductSorts_OrderAndPagesAgree`, `TestProductSorts_ReadTheFactsIndex`, `TestProductSorts_PagesAcrossTheNullBoundary`, `TestE2E_Inventory_ViewSorts`). **Step 5:** Commit `feat(inventory): sort medicines by name, stock, expiry and value`.

### Task B4: Batch register (L10a) — this plan owns the route

**Files:** migration (replace the redundant `idx_batches_tenant_expiry (tenant_id, expiry_date)` with `idx_inventory_batches_tenant_expiry (tenant_id, expiry_date, id) WHERE expiry_date IS NOT NULL` and `idx_inventory_batches_tenant_undated (tenant_id, id) WHERE expiry_date IS NULL`; keep `idx_batches_tenant_expiry_stocked`; add `(tenant_id, quantity_on_hand, id)`, `(tenant_id, created_at, id)`; `batch_number_key` generated + `(tenant_id, batch_number_key, id)`; no `is_deleted` predicate: the column was dropped in `20261125000007`); `batches.sql` (`ListCompanyBatchesPage` (`expiry:asc`, undated last through the null-segment statement), `…ByQuantityDesc`, `…ByReceivedDesc`); `app/query/batch_register.go`; route `GET /api/v1/inventory/batches` (gate `inventory.stock.read`); wire names `product_id`, `status`, `expiring_within_days`, `has_stock`, `expiry_from/_to`, `maker`, `q`, and `replaced=true|false` (`replaced_by_batch_id IS NOT NULL` / `IS NULL`: a batch re-batched away by w1-purchase-stock Go T6; consolidation item 5; whichever of this task and purchase-stock T6 lands second adds the filter and its SortGate rows) (the names w1-registers-exports' Batches export already uses, so its export attaches to this list); `listspecs.go` (`inventory.batches`). Mode: `Custom` and `Generic`.

- [ ] **Step 1–4** (`TestBatchRegister_FiltersAndSorts`, `TestBatchRegister_PagesAcrossUndatedBatches`, SortGate rows incl. the null segment, e2e `TestE2E_BatchRegister`). **Step 5:** Commit `feat(inventory): a batch register across the company`.

### Task B5: Movement register (L10b)

**Files:** migration (`idx_inventory_stock_movements_tenant_occurred (tenant_id, occurred_at, id)`, `(tenant_id, type, occurred_at, id)`); `stock_movements.sql` (`ListMovementsPage`, `…Asc`; `occurred_from/_to`, `types[]` (the existing movement types plus w1-purchase-stock's `purchase_reversal`, `customer_return`, `customer_return_quarantine`, `rebatch_out`, `rebatch_in`: the parser's closed set is the stock-movement type list of `main` at merge, and whichever of this task and purchase-stock Go T2/T6/T10 lands second widens it, consolidation item 5), `product_id`, `batch_id`; columns `type` and `occurred_at`); route `GET /api/v1/inventory/movements` (gate `inventory.stock.read`); `listspecs.go` (`inventory.movements`). Mode: `Custom` and `Generic`.

- [ ] **Step 1–4** (`TestMovementRegister_*`). **Step 5:** Commit `feat(inventory): a movement register across the company`.

### Task B6: Bulk deactivate and reactivate (3.14)

**Files:** `ports/bulk_products_http.go` (`POST /api/v1/inventory/products/bulk-deactivate`, `/bulk-reactivate` `{product_ids (≤ 200)}`), `app/command/bulk_product_state.go` (a loop of the single commands, each its own transaction); answer `200 {changed, skipped: [{product_id, code}]}`.

- [ ] **Step 1–4** (`TestBulkDeactivate_SkipsAlreadyInactive`, e2e replay). **Step 5:** Commit `feat(inventory): deactivate or reactivate selected medicines`.

**Recorded as later (consolidation item 5):** w1-purchase-stock's stock counts list (Go T14) and stock changes list (Go T13, the second-person requests) ship with their created-order keyset only; their `ListSpec`, `sort=` options and SortGate rows are a follow-up of this plan (one task per list, after both purchase-stock tasks merge), not built in Lane B. Until then their keys are registered key-only in the list-key registry (controller ruling B3).

### Task B7: Lane B contract

- [ ] As A9; commit `docs(api): inventory lists in the contract`.

## Lane C: Dispatch

### Task C1: Dispatch filters and search (L11)

**Files:** migration (`docket_number_key` generated + `(tenant_id, docket_number_key, id)`); `consignment_notes.sql` (`ListConsignmentNotesPage` and `…OfLeads` take `statuses[]`, `carriers[]`, `created_from/_to`, `dispatched_from/_to`, `failure_reasons[]`, `docket` prefix, customer through lead ids); owner/team narrow the existing lead scope; `ports/list_http.go`. Mode: `Custom` and `Generic`.

- [ ] **Step 1–4** (`TestParseConsignmentList_W3`, integration, SortGate). **Step 5:** Commit `feat(dispatch): dispatch filters by carrier, dates, failure, owner and docket`.

### Task C2: Dispatch sorts

**Files:** migration (indexes for `dispatched_at` (non-null segment, and `(tenant_id, id) WHERE dispatched_at IS NULL`) and `expected_delivery_at`, company and `…OfLeads` twins); `consignment_notes_sorts.sql` (`…ByDispatchedDesc` (not yet dispatched last), `…ByExpectedDeliveryAsc` (no expected date last), each with its null segment); `listspecs.go` (`dispatch.consignments`). Views (`dispatchview`): each status view is a filter arm (every sort). Mode: `Custom` and `Generic`; scoped LATERAL rows set `WantSorts` with their bound.

- [ ] **Step 1–4** (`TestConsignmentSorts_*`, `TestConsignmentSorts_PagesAcrossTheNullBoundary`, `TestE2E_Dispatch_ViewSorts`). **Step 5:** Commit `feat(dispatch): sort dispatch by dispatched or expected delivery`.

### Task C3: Bulk mark dispatched (3.14)

**Files:** `ports/bulk_http.go` (`POST /api/v1/dispatch/consignment-notes/bulk-dispatch {consignment_note_ids (≤ 100), carrier?, dispatched_at?}`), `app/command/bulk_dispatch.go` (a loop of the single dispatch command, each its own transaction and saga step); answer `200 {dispatched, skipped: [{consignment_note_id, code}]}`. Printing challans in bulk waits for roadmap 1.10 (the document engine).

- [ ] **Step 1–4** (`TestBulkDispatch_SkipsNotPacked`, e2e replay). **Step 5:** Commit `feat(dispatch): mark selected consignments dispatched`. Lane contract step folded: openapi, BFF_API_CHANGES, `task test:arch`.

## Lane D: Purchase

Every task: the company statement and its `…OfSuppliers` (or `…OfSupplier`) twin change together; the task names its migration (keys, indexes); tests `TestParse<List>_W3`, `Test<List>Sorts_OrderAndPagesAgree`, `Test<List>Sorts_ReadTheirIndex` (SortGate, `Custom` and `Generic`: each sort × (none, a supplier set, the new filters)); nullable keys walk two segments; commit `feat(purchase): <list> filters and sorts`.

### Task D1: Purchase orders (L12) — `purchase_orders.sql`: `date_from/_to`, `expected_overdue` (expected date before the company's today and not fully received), `amount_min/_max`; sorts `date:asc`, `expected:asc` (no expected date last), `amount:desc`; migration with their indexes. Views (`view=`): filter arms.

- [ ] Steps 1–5.

### Task D2: Goods in (L13) — `goods_receipts.sql` (`ListGoodsReceiptsPage`, `…ToBillPage` and twins): `date_from/_to`; `date:asc`; `status[]` (repeated, values exactly `pending, received, failed, cancelling, cancelled`; widens w1-purchase-stock Go T16's single `status` across every sort twin and keeps T16's `idx_purchase_grn_tenant_status_created` / `…_supplier_status_created` indexes, adding none for status; `to_bill=true` with any status set not exactly `received` answers an empty page without a read; consolidation item 5); migration. Views: the to-bill view is its own statement: `ViewSorts` `to_bill` → `date:desc`, `date:asc` (both twins added).

- [ ] Steps 1–5.

### Task D3: Bills (L14) — migration (sort indexes only: no new key column; the supplier invoice prefix search reads the existing `bills.invoice_key` (`20261130060001`), consolidation item 5); `bills.sql`: `bill_from/_to`, `due_from/_to`, `paid_states[]`, `reviews[]`, `amount_min/_max`, `number` (bill number or supplier invoice prefix over `invoice_key`), `status[]` (repeated, `live, cancelled`; widens purchase-stock Go T16's single `status`, keeps its `idx_purchase_bills_tenant_status_created` indexes); a cancelled bill counts in no amount-range total or payable figure (amount filters and totals read `status = 'live'` rows only unless `status` asks for `cancelled`); sorts `bill_date:desc/asc` (company read on `idx_purchase_bills_tenant_bill_date (tenant_id, bill_date, id)`: one index with w1-registers-exports Go Task 17, created by whichever lands first under that exact name, never a second one; consolidation sweep), `due:asc`, `amount:desc`.

- [ ] Steps 1–5.

### Task D4: Payables (L15) — `bills.sql` (`ListPayablesPage`, `ListPayablesPageOfSupplier`): `due_from/_to`, `amount_min/_max`; `outstanding:desc`; migration. Views (the payables buckets): filter arms.

- [ ] Steps 1–5.

### Task D5: Supplier payments (L16) — migration (`reference_key` + index); `payments.sql`: `date_from/_to`, `modes[]`, `bank_account_ids[]`, `amount_min/_max`, `unapplied`, `reference` prefix; sorts `date:desc/asc`, `amount:desc`.

- [ ] Steps 1–5.

### Task D6: Debit notes (L17) — `payments.sql` (`ListDebitNotesPage`, `…OfSuppliers`): `supplier_ids[]`, `date_from/_to`, `statuses[]`, `unapplied`, `reason[]` (repeated, `expired, damaged, short, rate_difference`: the reason codes of w1-purchase-stock's debit notes) and `supplier_credit_note_received` (bool: the supplier's credit note is recorded against it) (consolidation item 5).

- [ ] Steps 1–5.

### Task D7: Suppliers (L18) — migration (`purchase.supplier_balances (tenant_id, supplier_id, payable_paise, updated_at, PRIMARY KEY (tenant_id, supplier_id))` + RLS + `idx_purchase_supplier_balances_tenant_payable (tenant_id, payable_paise, supplier_id)`; supplier `gstin_key` generated + index); `supplier_balances.sql` (written by every money writer of a supplier (bills, openings, payments, debit notes, credit applications) inside the transaction that already holds that supplier's money lock: the supplier money is one aggregate, so this is its own row, not a second aggregate); `suppliers.sql`: `states[]`, `has_payable`, `gstin`; sorts `name:asc` (default), `created:desc`, `payable:desc` (from `supplier_balances`).

- [ ] Steps 1–5, plus `TestSupplierBalance_FollowsEveryMoneyWriter`.

### Task D8: Materials (L19), reorder (L20), job work (L21) — `materials.sql` (`below_reorder`, name prefix (`name_key` migration), `stock:asc`), reorder: `app/query/reorder.go` over `ReorderReader` and the inventory bridge (a bounded composed answer: `supplier_id` filter on the purchase side, `category_id` on the inventory side, `shortfall:desc` as an in-memory sort over the bounded set: no statement, no SortGate, the bound stated in the query's doc comment and tested), `jobwork.sql` (`date_from/_to`, `return_due[]` (repeated, `soon, overdue`: widens w1-purchase-stock Go T16's single `return_due` and replaces this plan's former `return_overdue`, which is dropped; consolidation item 5), sort `return_due:asc` (open challans by `return_due_on`, closed last).

- [ ] Steps 1–5 (one commit per list).

### Task D9: Lane D contract

- [ ] As A9.

## Lane E: Identity and Tasks

### Task E1: (removed)

L23 Team belongs to the people slice (people-go Task 3, controller pre-flight B B4).

### Task E2: Activity (L28)

**Files:** migration (`common.audit_log_entry` gains generated `module text` (from the route for `api.write` rows, from the action prefix for event rows) and `record_ids uuid[]` (from the payload's path ids through an `IMMUTABLE` function), a GIN index on `(record_ids)` and `(tenant_id, module, created_at, id)`); `audit.sql` (`ListAuditEventsByTenantPage` gains `modules[]` and `record_ids[]` (repeated, ≤ 20: plan 9's history of a lead and its merged losers)); `audit_http.go`; `listspecs.go` (`identity.activity`). Mode: `Custom` and `Generic`; the record filter's rows set `WantSorts` 1 with `SortBound` "the audit rows of at most 20 records".

- [ ] Steps 1–5 (`TestAuditList_ModuleAndRecords`, SortGate). Commit `feat(identity): activity filters by module and record`.

### Task E3: Saved views (3.13)

**Files:** migration `identity.saved_views (id, tenant_id, membership_id, list_key text, name text, name_key text GENERATED (lower(btrim(name)) COLLATE "C"), visibility text CHECK IN ('private','team'), payload jsonb, archived_at, created_at, updated_at)` + RLS, index `(tenant_id, membership_id, list_key, name_key, id)`, and `identity.saved_view_defaults (tenant_id, membership_id, list_key, view_id, updated_at, PRIMARY KEY (tenant_id, membership_id, list_key))` (a person's default per list is its own one-row aggregate, so choosing a default writes one row and never touches two views); `internal/identity/domain/savedview/{view.go,default.go,errors.go}` (aggregate `View`: `New`, `Rename`, `ChangePayload`, `Share`, `Unshare`, `Archive` (archiving the default view leaves the default row pointing at an archived view, which the query ignores); aggregate `Default`: `Choose(viewID)`, `Clear()`; at most 50 live per person per list: `ErrTooManyViews`; payload ≤ 8 KB: `ErrPayloadTooLarge`; list keys and page keys from the injected registry map (`cmd/internal/listregistry.PageKeys()`, plan 1 Task 6: every module's `ListSpecs()` plus the web-only keys `targets.targets`, `notifications.inbox`; a list's page keys are snake_case and each is one of its spec's own `Filters`, no closed key set (plan 1 review I-2); web-only keys exempt), so Identity imports no module: an unknown key is `ErrUnknownList`, a `page` key not declared for the list or a value that is not a canonical UUID is `ErrInvalidPayload` (typed names and phones are never stored)); `adapters/sql/saved_views.sql`; `app/command/saved_views.go`, `app/query/saved_views.go` (mine + team: views with `visibility = 'team'` whose creator is above the caller in the reporting chain (team views flow down the creator's subtree), read through the hierarchy's ancestor chain of the caller: an existing ancestor read if Identity has one, else a new `ListManagerChainOf` recursive statement over the reports-to column, depth-bounded at 16 and gated); routes `GET /api/v1/saved-views?list=`, `POST /api/v1/saved-views` (201 `{id}`), `PATCH /api/v1/saved-views/{viewId}` (200), `POST /api/v1/saved-views/{viewId}/archive` (200), `PUT /api/v1/saved-views/defaults/{listKey}` `{view_id | null}` (200 the list's views as `GET`; upserts the one `saved_view_defaults` row; a view the caller cannot read → `404 view_not_found`); the `GET` marks the default with `is_default`; events none (settings, not business facts; audited at the edge). Mode: `Custom` and `Generic`.

**Payload (exact JSON, validated):** `{ "v": 1, "url": { "<key>": "<value>" | ["<v>"] }, "page": { "<declared member key>": "<membership id>" | ["<membership id>"] }, "sort": "<key:dir>", "layout": "list" | "register", "columns": ["<column id>"] }`.

- [ ] **Step 1:** Tests: domain `TestSavedView_LimitsAndDefault`; `TestSavedViews_PageHoldsOnlyDeclaredMemberKeys`, `TestSavedViews_WebOnlyListKeysAreAccepted`; integration `TestSavedViews_MineAndTeam`, `TestSavedViews_TeamViewOutlivesTheCreator`, `TestSavedViews_OneDefaultPerList`; SortGate for the list read and the chain read; e2e `cmd/api/saved_views_e2e_test.go` (create, share, default, archive, replay). **Step 2–4.** **Step 5:** Commit `feat(identity): saved list views, private or shared with my team`.

### Task E4: Tasks (T1) — after plan 3 Task 8

**Files:** migration (generated `priority_rank` (urgent 4, high 3, medium 2, low 1); indexes `(tenant_id, due_at, id)`, `(tenant_id, created_at, id)`, `(tenant_id, priority_rank, due_at, id)` and their assignee-scoped twins); `internal/tasks/adapters/sql/work_items.sql` (`ListWorkItemsPage` gains `states[]`, `types[]` (the enum without the two removed lead types), `priorities[]`, `assignee_ids[]`, `lead_id` (the customer a cheque follow-up is about: Tasks keeps cheque follow-ups, D3), `due_from/_to`; statements `ListWorkItemsByDueAsc` (default; `due_at` is NOT NULL, so no null segment), `…ByCreatedDesc`, `…ByPriorityDesc`, each with its scoped LATERAL twin over the `self_assignees OR assigned_by` arm); scope is Tasks' own read / read_team / read_all (not `leadscope`); `ports/http.go`; `listspecs.go` (`tasks.work_items`, `PageKeys` `assignee`, `team`). Mode: `Custom` and `Generic`.

- [ ] Steps 1–5 (`TestWorkItemSorts_*`, scoped SortGate rows with `WantSorts`, e2e `TestE2E_Tasks_FiltersAndSorts`). Commit `feat(tasks): tasks filter by state, type, priority, assignee and due, sort by due, created or priority`.

### Task E5: Permission requests (L22, identity side)

**Files:** `permission_requests.sql` (`ListPendingPermissionRequestsInTenantPage` gains `requester_ids[]`, `created_from/_to`, and the `…Asc` twin; default `created:asc`); its port; `listspecs.go` (`identity.permission_requests`, `PageKeys` `requester`). Mode: `Custom` and `Generic`.

- [ ] Steps 1–5. Commit `feat(identity): permission requests filter by requester and date, oldest first`.

### Task E6: Lane E contract

- [ ] As A9.

---

## Self-review

- Coverage: every §6 row with plan 5 (L3–L22, L28, T1); L23 is the people slice's; 3.13 Go (E3); 3.14 Dispatch, Approvals, Stock (C3, A8, B6).
- Statements: each sort is a named statement with an index and a SortGate row (null segments included); no dynamic `ORDER BY`; reorder's in-memory sort over a bounded set is the one stated exception.
- Order and parallelism: lanes A–E in parallel. Inside a lane: A1, A2, A5–A7 independent, A3 after roadmap 0.3, A4 after plan 3 Task 4, A8 after A7, A9 last; B1 → B2 → B3, B4, B5, B6 independent; C1 → C2, C3 independent; D1–D8 independent; E2, E3, E5 independent, E4 after plan 3 Task 8; each lane's contract task last.

### Pre-flight amendments (2026-12-17)

Applied (`preflight-w3-lists-b.md`, controller pins):

- B-B1 (pinned): this plan owns `GET /inventory/batches`, its statement and indexes (no `is_deleted`, `inventory.stock.read`, w1's wire names kept); w1-registers drops its Task 9.
- B-B2 (pinned): Customers gets no outstanding / overdue sort; values per page; money sorts on Due.
- B-B3 (pinned): one list-key namespace from plan 1's registry, web-only keys accepted, page payload limited to each list's declared member keys; `name_key` added to the saved views table; the team read names the ancestor chain.
- B-B4 (pinned): E1 removed; L23 is the people slice's.
- B-S1 codes; B-S2 view sorts per task and `TestE2E_<Lane>_ViewSorts`; B-S3 `status` kept; B-S4 `customerNames.leadFilter` and `customer_query_too_broad`; B-S5 phone/GSTIN through plan 3 Task 4; B-S6 port files; B-S7 / S8 (pinned) exports kept in step; B-S9 real inventory topics and the quarantine event; B-S10 keys and migrations named, `drawee_key` reused; B-S11 `type` / `occurred_at`, `occurred:*`, gate; B-S12 `document_id`, partial indexes, `in_cheques_paise`, default index proven; B-S13 `supplier_balances`; B-S14 statement files and reorder's in-memory sort; B-S15 audit `module` and `record_ids`; B-S16 Tasks statements, rank, scope; B-S24 modes per list.
- Pinned A-X4: migrations and ADRs numbered at merge (B-S23's ranges are superseded).
- Pinned A-B1: nulls as cursor segments (B-B1's `coalesce(expiry_date,'9999-12-31')` superseded: undated batches are a null segment).
- Notes: B-N9 (stock value at purchase price; nearest expiry of sellable stock), B-N10 (caps), B-N11 (E4 after plan 3 Task 8), B-N12 (bulk print waits for 1.10), B-N13 (index names), B-N14 (`needs_approval` predicate).

Countered: none.

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place (purchase-stock hand-over):

- B1 subscribes `inventory.batch_corrected.v1` / `inventory.batch_rebatched.v1`; B4 `replaced` filter; B5 `types[]` admits `purchase_reversal`, `customer_return`, `customer_return_quarantine`, `rebatch_out`, `rebatch_in`.
- D2 `status[]` (pending, received, failed, cancelling, cancelled); D3 reuses `bills.invoice_key` (no `supplier_invoice_key`), `status[]` live / cancelled, cancelled bills out of totals, `idx_purchase_bills_tenant_bill_date` shared with w1-registers Task 17; D6 `reason[]` + `supplier_credit_note_received`; D8 `return_due[]` and sort `return_due:asc`.
- Stock counts / stock changes sort keys registered key-only (follow-up recorded before B7).
- w3 plan 1 code review (I-2, I-4, M-3), 2026-12-17: E3: a list's page keys are snake_case and each is one of its spec's own `Filters` (no closed key set); web-only keys exempt.
