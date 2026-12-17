# W3 lists 7: Global record search, Go Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `GET /api/v1/search/records?q=&limit=` finds leads, customers, orders, quotations, invoices, products, batches, suppliers and cheques of the caller's company, each group within the caller's permission and scope, in one answer.

**Architecture:** A new composing module `internal/search` (no schema, no events; the `internal/home` pattern): an app query `RecordSearchHandler` fans out to one port per group, each port implemented in `cmd/internal/bridges/record_search.go` over the owning module's **existing list query handler** with its own search filter (plans 3 and 5, w1-documents 1.12) and a page size of `limit`. No new statement: a group is a first page of its list. The input is classified once (`Classify`), so each group asks only the shapes it can answer.

**Tech Stack:** Go 1.26, `golang.org/x/sync/errgroup`, testify.

**Spec:** design §7.8; §10 call 15.

**Repo:** `leadkart-go`, branch `feat/w3-lists-7-record-search` in a `D:/tmp` clone. Read `CLAUDE.md`, `.claude/skills/tdl-discipline/SKILL.md`, `.claude/skills/verify-green/SKILL.md`; read `internal/home/app/query/{ports.go,summary.go,compose.go}`, `cmd/api/wire_home.go` and `internal/home/ports/http.go` first: this module copies their shape.

**Depends on:** plan 3 merged (lead name search; Task 4: phone and GSTIN searches and the lead directory's `SearchByPhone` / `SearchByGSTIN`), plan 5 merged (the searches of orders, quotations, customers, cheques, suppliers, batches; the inventory SKU/name search exists), and w1-documents 1.12 merged (the invoice list's `number` search).

## Global Constraints

- The search module owns no table, no migration, no event, no subscriber. It imports no other module's packages (bridges do, ADR 0085); `internal/architecture` gains `search` wherever `home` is listed as a composing module (`url_api_arch_test.go` namespace table, `authz_arch_test.go` inline-authority table, `session_policy_arch_test.go` route list, `bridges_arch_test.go` if it lists consumers).
- Reads are not audited (product rule: reads are not, except exports).
- Each group runs with its own 200 ms deadline (`context.WithTimeout`); a group that errors or times out is left out and sets `has_partial: true`; the answer is `200` unless the input itself is refused.
- A group whose permission the caller lacks is absent (not empty), as Home widgets (`authn.Satisfies`). Scope: each list handler already applies the caller's lead scope.
- Operator callers outside a company scope get `403 company_scope_required`; the operator `GET /api/v1/search` stays as it is.
- Errors: `q` under 2 characters after trimming → `400 search_query_too_short`, over 100 → `400 search_query_too_long` (plan 1 `PrefixQuery`); `limit` outside 1–10 → `400 invalid_page_size` (default 5; a local check).
- Commits as plan 1.

## Review Focus

1. **A rep searches a phone number of a lead owned by a colleague outside their team.** The leads group is empty for the rep (the CRM list applies the scope); the customers group too. Test: Task 4 `TestE2E_RecordSearch_RespectsLeadScope`.
2. **Inventory slow (one group past 200 ms).** The answer arrives with the other groups and `has_partial: true`, in under 300 ms. Test: Task 2 `TestRecordSearch_SlowGroupIsLeftOut`.
3. **A person without orders read searches an order number.** No orders, quotations, invoices or cheques group in the answer. Test: Task 2 `TestRecordSearch_GroupsNeedTheirPermission`.
4. **A GSTIN typed.** Only leads, customers and suppliers are asked (classification), not orders. Test: Task 1 `TestClassify_*`, Task 2 `TestRecordSearch_AsksOnlyMatchingGroups`.

---

## File Structure

| Path                                                                                                   | Responsibility                                                           |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| `internal/search/app/query/{classify.go,ports.go,records.go}` (create)                                 | Classification, ports, fan-out handler                                   |
| `internal/search/ports/{http.go,dto.go,caller.go}` (create)                                            | Route, DTO, caller from the request (as `internal/home/ports/caller.go`) |
| `cmd/internal/bridges/record_search.go` (create)                                                       | One adapter per group over the owning module's list query handler        |
| `cmd/api/wire_search.go` (create), the server's route mount (modify)                                   | Wiring                                                                   |
| `internal/architecture/{url_api_arch_test.go,authz_arch_test.go,session_policy_arch_test.go}` (modify) | Composing module registered                                              |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md` (modify)                                                 | Contract                                                                 |
| tests beside each; `cmd/api/record_search_e2e_test.go`                                                 |                                                                          |

---

### Task 1: Classification

**Files:** `internal/search/app/query/classify.go`, test beside.

**Interface:**

```go
type Shape uint8
const (
	ShapePhone Shape = 1 << iota // 4-10 digits after stripping +91, a leading 0, spaces and dashes
	ShapeNumber                  // a generic document-number shape (letters, separators, digits ending in digits) or digits; the bridges decide what their list accepts
	ShapeGSTIN                   // ^[0-9]{2}[A-Z0-9]{13}$ after upper-casing
	ShapeText                    // anything else: a name, SKU or batch prefix
)
func Classify(q string) (Shape, string /* normalised */)
```

Digits-only input is `ShapePhone|ShapeNumber`; a GSTIN is `ShapeGSTIN|ShapeText`; text with digits (a batch number, an SKU) is `ShapeText|ShapeNumber`.

- [ ] **Step 1:** Tests `TestClassify_Phone`, `TestClassify_GSTIN`, `TestClassify_DocumentNumber`, `TestClassify_Text`. **Step 2:** fail. **Step 3:** implement. **Step 4:** `go test ./internal/search/...`. **Step 5:** Commit `feat(search): classify a record search`.

### Task 2: The fan-out handler

**Files:** `ports.go` (one port per group: `type GroupSearcher interface { Search(ctx context.Context, c Caller, shape Shape, q string, limit int) ([]Hit, error) }`, keyed by `Group` (`leads`, `customers`, `orders`, `quotations`, `invoices`, `products`, `batches`, `suppliers`, `cheques`), each with the `Shape` mask it answers and the permission it needs); `records.go` (`RecordSearchHandler.Handle(ctx, RecordSearchQuery{Caller, Q, Limit}) (RecordSearchResult, error)`; groups whose mask meets the input's shape and whose permission the caller holds, run in an `errgroup` with a 200 ms child deadline each; order of groups fixed as listed); `Hit{ID, Title, Subtitle, Kind, ParentID (a customer's lead, an invoice's order, a batch's product)}`.

- [ ] **Step 1:** Tests (fakes): `TestRecordSearch_AsksOnlyMatchingGroups`, `TestRecordSearch_GroupsNeedTheirPermission`, `TestRecordSearch_SlowGroupIsLeftOut`, `TestRecordSearch_ErrorGroupIsLeftOut`, `TestRecordSearch_KeepsGroupOrder`. **Step 2–4.** **Step 5:** Commit `feat(search): search every record group at once`.

### Task 3: Bridges

**Files:** `cmd/internal/bridges/record_search.go` (adapters, each sending its list's own wire filter (plan 3, plan 5, w1-documents 1.12): leads → CRM `ListLeadsHandler` with `PhonePrefix` / `PhoneExact` (phone), `GSTIN` (GSTIN) or the name search (text); customers → Orders customer accounts list with `phone`, `gstin` or `customer` (name), which resolve through plan 3 Task 4's lead directory `SearchByPhone` / `SearchByGSTIN` / `SearchByName`; orders, quotations → Orders lists with `number` (number) or `customer` (text); invoices → w1-documents' invoice list with `number` (number only; no Orders statement changes in this plan); products → Inventory products list with its SKU/name search; batches → Inventory batch register `q`; suppliers → Purchase suppliers `q` (text) or `gstin`; cheques → Orders cheques `number`); a `customer_query_too_broad` from a group leaves that group out and sets `has_partial`; each maps its DTO to `Hit` (title and subtitle exact: lead "name · city", customer "name · outstanding", order "SO number · customer", invoice "invoice number · customer", product "name · SKU", batch "batch number · product · expiry", supplier "name · GSTIN", cheque "number · bank · amount"); `internal/architecture/bridges_arch_test.go` lists the new bridge.

- [ ] **Step 1:** Tests `cmd/internal/bridges/record_search_test.go` per adapter with fakes of the module handler (`TestLeadSearchBridge_PhoneGoesToPhoneFilter`, `TestInvoiceSearchBridge_SendsNumber`, `TestCustomerSearchBridge_GSTINGoesToGSTIN`, …). **Step 2–4.** **Step 5:** Commit `feat(search): each module answers record search through its own list`.

### Task 4: Route, wiring, contract

**Files:** `internal/search/ports/{http.go,dto.go,caller.go}` (`GET /api/v1/search/records`, handler-inline authority per group (registered in `authz_arch_test.go` with that reason); `q` through `listquery.PrefixQuery(raw, 2, 100)`; `limit` by a local bounds check (1–10, default 5, else `400 invalid_page_size`; `httpanswer.PageSize` is not used: its maximum is 200)); `cmd/api/wire_search.go`; the three arch tables; `api/openapi.yaml` (`RecordSearchResponse { groups: [{ kind, hits: [{ id, title, subtitle, parent_id? }] }], has_partial }`); `docs/BFF_API_CHANGES.md`.

- [ ] **Step 1:** Tests: `internal/search/ports/http_test.go` (`search_query_too_short`, `limit` 0 and 11 → `invalid_page_size`, operator without scope 403); e2e `cmd/api/record_search_e2e_test.go` `TestE2E_RecordSearch_FindsEachKind`, `TestE2E_RecordSearch_RespectsLeadScope`; `task test:arch`. **Step 2–4.** **Step 5:** Commit `feat(search): GET /search/records`.

---

## Self-review

- No new statement or index: every group is its module's list first page; the plan gates of plans 3, 5 and w1-documents cover them.
- Order: 1 → 2 → 3 → 4, one lane.

### Pre-flight amendments (2026-12-17)

Applied (`preflight-w3-lists-b.md`): B-S20 (invoices through w1-documents' `number`; no Orders statement change; depends on 1.12), B-S21 (`search_query_too_short`; local `limit` check answering `invalid_page_size`), B-S5 (phone and GSTIN through plan 3 Task 4), B-N8 (`ShapeNumber` is a generic number shape; bridges decide the rest), B-N2 (spec plan table amended). Each bridge sends its list's real wire name (follows B-S3 / S4).

Countered: none.
