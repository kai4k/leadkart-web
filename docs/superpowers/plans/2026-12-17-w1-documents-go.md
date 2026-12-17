# Wave 1 documents: Go Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every P0 document prints from Go: a new `documents` module renders Go's data through `html/template` and a Gotenberg sidecar into A4 PDFs archived write-once in S3-compatible storage, with Print, Download and expiring share links; the data behind them lands (company letterhead and document settings, drug licences as a list, the customer master write path, an invoice that snapshots its parties, payment details, terms and batches); Orders gains the credit-note event, an invoices list and a customer statement over a party ledger.

**Architecture:** Track A (Tasks 1–9 and 11; Task 10 was removed by the pre-flight, numbers kept so other slices' references stay valid) touches `common`, `documents` (new), `identity`, `companysettings`, `crm`, read-only bridges to `purchase`, `dispatch` and the orders deposit slip, and can start now. Track B (Tasks 12–16) changes `internal/orders` and starts only after apply credit plan 2 (`feat/apply-credit-orders`) and the 1.1 numbering fix (`fix/invoice-numbering`) are on `main`. The documents module reads each document through the owner's query handler bound in `cmd/internal/bridges` (ADR 0085), never another schema; it pre-renders on the owners' issue events.

**Tech Stack:** Go 1.26, stdlib ServeMux, sqlc v1.31.1 (`go tool sqlc generate`) + pgx/v5, goose, Watermill outbox + typed cqrs handlers, `html/template` + `embed`, `github.com/minio/minio-go/v7` (new), `rsc.io/qr` (new), Gotenberg 8 (sidecar, digest-pinned), testify + go-cmp, testcontainers (`//go:build integration`, pgtest; `modules/minio`, a generic Gotenberg container).

**Spec:** `D:/Development/leadkart-web/docs/superpowers/specs/2026-12-17-w1-documents-design.md` (all sections; "Calls made in writing this" are settled). Roadmap `2026-12-17-product-roadmap.md` §2 D11, D16, §3 wave 1 rows 1.5–1.12, 1.16, P.9.

**Repo:** `leadkart-go`; one branch per lane in a `D:/tmp` clone (never `D:/tmp/lkgo-x`, `lkgo-b3`, `lk-b5`): Track A `feat/w1-documents-a`, Track B `feat/w1-documents-b` (branched from `main` after plan 2 merged). Paths are relative to the repo. Read `CLAUDE.md`, `.claude/skills/tdl-discipline/SKILL.md`, `.claude/skills/verify-green/SKILL.md` first; invoke tdl-discipline before touching `domain/ app/ ports/ adapters/`.

**Order and lanes:**

- Lane A1 (sequential): 1 → 2 → 3 → 4 → 5 → 6 → 11.
- Lane A2 (parallel to A1): 7 → 8 (8's file check needs Task 3 merged and its `documents_company.go` binding needs Task 5's `LabelReader`; until both are on `main`, 8 lands its companysettings steps and adds the two bridges in a follow-up commit).
- Lane A3 (parallel): 9.
- Track B (after plan 2 + 1.1 merged, w1-sales-rules Go Tasks 8–10 merged (the reservation answer event, `StockAnswersHandler`, `order_stock_not_held`), and Tasks 5, 7, 8, 9 merged): 12 → 13 → {14, 15} → 16 → 17. Task 13 also goes before w1-purchase-stock Go Task 11 (it extends Task 13's credit-note read).
- Task count: 16 (1–9, 11–17).

## Global Constraints

- Modules never import each other's `domain/app/ports/adapters`; reads go through query handlers bound in `cmd/internal/bridges` (convert types, nothing else, ADR 0085); no cross-schema SQL; work another module can refuse is a saga (ADR 0086). The documents module never writes another schema and no module reads `documents.*` except through `documents/app/query`.
- Never delete: `documents.files` and `documents.renditions` are SELECT + INSERT; `documents.share_links` SELECT + INSERT + UPDATE (revocation only); `orders.customer_ledger_entries` SELECT + INSERT; `orders.customer_ledger_months` SELECT + INSERT + UPDATE; each pinned in `pg.TablePrivilegeExceptions` (`internal/common/pg/privileges.go`) and both maps of `internal/common/pg/migrations_test.go`. A licence or the document settings are deactivated or edited, never removed. Every Down refuses while rows exist (ADR 0071).
- Writes answer per ADR 0074 (`httpanswer`): `201 {id}` for creates (a share link adds `token`, `path`, `expires_at`), `200` the resource as its GET, `204` when not readable. `X-Command-Id` replays (ADR 0031) get one e2e test per write route. Audit is the edge middleware's (ADR 0087): every new write route is in `api/openapi.yaml` (`TestArch_RouteHasSpecOperation`, `TestWriteAudit_EveryWriteRouteIsAudited`). Renders are GETs and are not audited.
- RFC 9457 errors with these exact codes: `document_not_found` 404, `document_not_ready` 409, `renderer_unavailable` 503 (+ `Retry-After: 5`), `shared_document_not_found` 404, `share_link_not_found` 404, `already_revoked` 409, `file_not_found` 404, `file_too_large` 413, `validation_failed` 422 (`errors.file`: `unsupported_type` | `too_many_pixels` | `required`; per-field codes below), `document_settings_version_conflict` 409, `drug_licence_not_found` 404, `drug_licence_duplicate` 409, `drug_licence_version_conflict` 409, `drug_licence_limit` 422, `invoice_not_found` 404, `credit_note_not_found` 404, `customer_not_found` 404 (statement out of scope), `statement_too_long` 422, `invalid_sort` 400, `invalid_filter` 400. Reused, not new: `order_stock_not_held` 409 (w1-sales-rules' invoice gate; this plan adds no stock code). Scope probes (ADR 0075/0076) run before any 409/422: out of scope is the kind's 404.
- `Content-Disposition` is written only by `internal/common/tablehttp` (the exporter) and `internal/documents/ports` (renders and the public shared read): w1-registers-exports' `TestArch_OnlyTheExporterWritesFiles` allow-lists exactly those two packages. No other package of this plan sets it.
- Document kinds (path slugs, exact): `invoice`, `credit-note`, `receipt`, `deposit-slip`, `packing-slip`, `customer-statement`, `purchase-order`, `debit-note`, `job-work-challan`. Variants `print`, `share`. Copy labels: 0–3 per kind, each 1–40 characters; defaults as the spec's "Data model › companysettings".
- Rendition key `(tenant_id, kind, source_id, source_version, variant, params_key)`: first rendition wins forever; `template_version` recorded, not keyed. Object keys: `t/<tenant>/renditions/<rendition id>.pdf`, `t/<tenant>/files/<file id>.png`; never reused, never overwritten.
- Files: PNG or JPEG in, PNG stored (decode + re-encode with `image/png`), ≤ 1,048,576 bytes in, ≤ 4096 px each side; purposes `letterhead_logo`, `signature`.
- Share links: 32 random bytes, base64url without padding, stored as SHA-256; `expires_in_days` 1–30, default 7; public path `/d/<token>`.
- Storage config refuses to start when `env = production` and the bucket's Object Lock is not compliance mode with ≥ 8 years default retention or the endpoint is not TLS.
- Gotenberg: image pinned by digest; flags `--chromium-disable-javascript=true --chromium-allow-list=^file:///tmp/.* --api-timeout=30s`; no published port in `compose.prod.yml`; a conversion's client timeout is `documents.render_timeout` (default 20 s).
- Migration versions and ADR numbers are assigned at merge time, monotonic on `main` (program rule): a file is written as `migrations/<version>_<name>.sql` with a version after the newest on the branch's `main`, and a lane that rebases renumbers every unmerged one (and the tests that name it). File names below use `<v>` for the version. The ADR is written as `docs/adr/<next>-documents-module.md` and called "ADR-DOCUMENTS" in text until merge; the bounded-context count line in `CLAUDE.md` is edited by count at merge. `go tool sqlc generate`; `task sqlc:check` clean.
- Plan-gate canon (1214e847) for every new read: `pgtest.SeedTail` realistic tails (5 companies; per company 20,000 invoices over 800 customers, 3,000 renditions, 600 share links, 30,000 ledger entries), `sharedPG.GiveBack`, `pgtest.ShippedStatement(...).Plan` AND `.GenericPlan`, `pgtest.UniqueKeysWith(...).RequireProbes` for key reads, exact index sets, no Seq Scan or Sort over multi-page sets, no whole-history read per page; no hints, `enable_*` or statistics-only fixes; fixtures build only reachable states.
- Events: one per fact (ADR 0083); a new topic or optional field is recorded with `LK_RECORD_EVENTS=1 go test -run '^TestArch_ReleasedEventSchemasAreStable$' ./internal/architecture` (ADR 0082); a breaking change is a `vN+1` topic with the old deleted in the same commit and a line in ADR 0082. Every subscriber is a typed cqrs handler with a CI-stable `Handler*` name and an `arch-test:idempotency-*` marker (`TestArch_SubscribersAreIdempotent`); a domain refusal returns nil, only infrastructure faults return an error.
- Commits: Conventional Commits, `git add <paths>` only, message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; verify-green before every commit (gofmt, `go build ./...`, `go vet ./...`, `task test:arch`, `task test:int:compile`, `task lint`, `task sqlc:check`, the task's targeted tests); never `--no-verify`, amend or push.

## Review Focus

1. **Two people press Print on a never-rendered document at once.** Both get the same PDF; one rendition row; the loser's uploaded object is never referenced. Test: Task 5 `TestRender_TwoRacersShareOneRendition` (integration).
2. **Gotenberg is down.** A document already archived still opens; one never rendered answers `503 renderer_unavailable` with `Retry-After: 5` and archives nothing; the issue-event pre-render returns an error (retried by the router), never a half row. Test: Task 5 `TestRender_RendererDownServesTheArchive`, `TestRender_RendererDownArchivesNothing`.
3. **The company edits its letterhead, a licence, or the customer's GSTIN after the invoice was issued.** The invoice read and every reprint still show what was billed. Test: Task 12 `TestInvoice_SnapshotSurvivesLaterEdits`; Task 15 `TestInvoiceDocument_ReprintAfterEditsIsTheArchivedBytes`.
4. **A shared link that is unknown, expired or revoked.** All three answer the same 404 body and timing class, name no company, and a burst over the limit gets 429. Test: Task 6 `TestSharedDocument_UnknownExpiredRevokedLookAlike`, `TestSharedDocument_RateLimitedPerClient`.
5. **A member outside the lead scope asks for a customer's invoice, receipt, statement or share link.** `404 document_not_found` before any render, storage read or share row. Test: Task 5 `TestDocuments_OutOfScopeIs404AndRendersNothing`; Task 15 `TestE2E_SalesDocuments_LeadScope`.

---

## File Structure

| Path                                                                                                                                                                                                                                                                                                                                                                                                                                       | Responsibility                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| `internal/common/amountwords/{amountwords.go,amountwords_test.go}` (create); `internal/architecture/kernel_arch_test.go`, `docs/adr/0051-*.md` (modify)                                                                                                                                                                                                                                                                                    | Rupees in Indian words; kernel leaf                    |
| `docs/adr/<next>-documents-module.md` ("ADR-DOCUMENTS", numbered at merge) (create); `CLAUDE.md`, `docs/MODULES.md` (modify: context count at merge)                                                                                                                                                                                                                                                                                       | The decision record                                    |
| `internal/common/config/{config.go,validate.go}` (+ tests) (modify)                                                                                                                                                                                                                                                                                                                                                                        | `ObjectStore`, `Documents`, `RateLimit.SharedDocument` |
| `migrations/<v>_documents_init.sql`, `<v>_documents_grants.sql` (create)                                                                                                                                                                                                                                                                                                                                                                   | Schema, tables, RLS, grants                            |
| `internal/documents/{doc.go}`, `domain/{file,rendition,sharelink,kind}/`, `app/{app.go,command/,query/}`, `ports/{http.go,files_http.go,documents_http.go,share_links_http.go,shared_http.go,dto.go,errcodes.go,subscribers/}`, `adapters/{file_repository_pg.go,rendition_repository_pg.go,share_link_repository_pg.go,objectstore_s3.go,gotenberg.go,outbox_writer.go,sql/,db/}`, `templates/{*.gohtml,a4.css}` + `render/` (create)     | The documents bounded context                          |
| `cmd/api/{server.go,wire_documents.go}`, `cmd/worker/{main.go,wire_documents.go}`, `cmd/internal/bridges/documents_*.go` (create/modify)                                                                                                                                                                                                                                                                                                   | Composition                                            |
| `sqlc.yaml`, `internal/architecture/{multi_tenancy_arch_test.go,event_schema_arch_test.go}` (modify)                                                                                                                                                                                                                                                                                                                                       | Module registration                                    |
| `docker/compose.yml`, `docker/compose.prod.yml`, `docs/deploy/production-checklist.md` (modify)                                                                                                                                                                                                                                                                                                                                            | MinIO (dev), Gotenberg, bucket requirements            |
| `migrations/<v>_identity_company_drug_licences.sql`; `internal/identity/domain/companylicence/`, `app/{command,query}/drug_licences*.go`, `ports/drug_licences_http.go`, `adapters/company_licence_repository_pg.go`, `adapters/sql/company_drug_licences.sql` (create); `domain/tenant/{statutory.go,missing_fields.go}`, `integrationevents/tenant.go`, `ports/{dto.go,tenant_http.go}` (modify)                                         | Licences as a list                                     |
| `migrations/<v>_companysettings_document_settings.sql`; `internal/companysettings/domain/documentsettings/`, `app/{command,query}/document_settings*.go`, `ports/document_settings_http.go`, `adapters/document_settings_repository_pg.go`, `adapters/sql/document_settings.sql` (create)                                                                                                                                                  | Letterhead and document settings                       |
| `internal/crm/domain/crmlead/{profile_edit.go,crmlead.go}`, `ports/dto.go`, `app/command/*lead*`, `app/query/lead_party.go` (modify)                                                                                                                                                                                                                                                                                                       | Customer master write path; billing party read         |
| Track B: `migrations/<v>_orders_invoice_snapshot.sql`, `<v>_orders_customer_ledger.sql`; `internal/orders/domain/{invoice,creditnote,ledger}/`, `app/command/invoice_commands.go`, `app/query/{invoices.go,invoice.go,credit_note.go,statement.go}`, `ports/{invoices_http.go,statement_http.go}`, `adapters/{ledger_projector.go,allocation_reader_pg.go,invoice_list_reader_pg.go,sql/*.sql}`, `integrationevents/credit_note_issued.go` | Snapshot, event, list, ledger                          |
| `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`, `internal/architecture/testdata/released_events.txt` (modify)                                                                                                                                                                                                                                                                                                                               | Contract, BFF notes, event pins                        |

---

### Task 1: Rupees in words (`internal/common/amountwords`)

**Files:**

- Create: `internal/common/amountwords/amountwords.go`, `amountwords_test.go`
- Modify: `internal/architecture/kernel_arch_test.go` (`kernelLeaves["amountwords"] = "rupees in Indian words for printed documents and the invoice read; Documents and Orders"`), ADR 0051 (one amendment line, same text)

**Interfaces:**

- Produces: `var ErrNegative = errors.New("amountwords: negative amount")`; `func Rupees(paise int64) (string, error)` — Indian grouping (crore, lakh, thousand, hundred), title case, `"Rupees <words> Only"` or `"Rupees <words> and <words> Paise Only"`; amounts of 100 crore and more repeat the crore group (`One Hundred Crore`).

- [ ] **Step 1: Write the failing test**

```go
func TestRupees_IndianWords(t *testing.T) // table, exact strings:
// 0 → "Rupees Zero Only"; 100 → "Rupees One Only"; 1 → "Rupees Zero and One Paise Only";
// 1_000_00 → "Rupees One Thousand Only"; 12_345_678 → "Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Six and Seventy Eight Paise Only";
// 10_000_000_00 → "Rupees One Crore Only"; 100_000_000_00 → "Rupees Ten Crore Only";
// 1_000_000_000_00 → "Rupees One Hundred Crore Only"; 1_001_00 → "Rupees One Thousand One Only"; 11_90 → "Rupees Eleven and Ninety Paise Only"
func TestRupees_NegativeIsRefused(t *testing.T) // Rupees(-1) → ErrNegative
func TestRupees_MaxInt64DoesNotPanic(t *testing.T)
```

- [ ] **Step 2: Run** `go test ./internal/common/amountwords/...` → FAIL (package missing).
- [ ] **Step 3: Implement** `Rupees` (two-digit and three-digit words tables; split rupees by `%10000000` recursively for crores).
- [ ] **Step 4: Run** the tests and `go test -run TestArch_Kernel ./internal/architecture/...` → PASS.
- [ ] **Step 5: Commit** `feat(common): rupees in Indian words for printed documents`.

---

### Task 2: The documents module, its storage and its sidecar (P.9 foundation)

**Files:**

- Create: `docs/adr/<next>-documents-module.md` (ADR-DOCUMENTS); `internal/documents/doc.go`; `internal/documents/app/{app.go,ports.go}`; `internal/documents/adapters/objectstore_s3.go` (+ `objectstore_s3_integration_test.go`); `migrations/<v>_documents_init.sql`, `<v>_documents_grants.sql`; `internal/common/pg/documents_migration_integration_test.go`; `cmd/api/wire_documents.go`, `cmd/worker/wire_documents.go`
- Modify: `go.mod` (`github.com/minio/minio-go/v7`, `github.com/testcontainers/testcontainers-go/modules/minio`), `internal/common/config/{config.go,validate.go}` (+ tests), `sqlc.yaml` (documents block: queries `internal/documents/adapters/sql`, out `internal/documents/adapters/db`), `internal/architecture/multi_tenancy_arch_test.go` (`"documents": true`), `internal/common/pg/{privileges.go,migrations_test.go}` (exceptions; the grants file in the grants list), `docker/compose.yml` (services `minio` with a `minio-init` that creates bucket `leadkart-dev` with Object Lock, and `gotenberg`), `docker/compose.prod.yml` (`gotenberg`, internal network only; `api` and `worker` gain `LK_OBJECT_STORE_*`, `LK_DOCUMENTS_GOTENBERG_URL`), `docs/deploy/production-checklist.md` (bucket in `ap-south-1` or another Indian region, Object Lock compliance 8 years, versioning on, IAM `s3:PutObject s3:GetObject s3:GetObjectLockConfiguration s3:GetBucketObjectLockConfiguration` only, SSE on), `CLAUDE.md` and `docs/MODULES.md` (Documents joins the bounded-context list; the count is set at merge, as people and analytics add contexts too)

**Interfaces:**

- Produces:
  - `config.ObjectStoreConfig{ Endpoint string; Region string; Bucket string; AccessKeyID string; SecretAccessKey string \`secret:"strong"\`; UseTLS bool; RetentionYears int }`at`AppConfig.ObjectStore` (`koanf:"object_store"`); `config.DocumentsConfig{ GotenbergURL string; RenderTimeout time.Duration; ShareLinkDefaultDays int }`at`AppConfig.Documents` (`koanf:"documents"`, defaults 20 s and 7); `RateLimitConfig.SharedDocument RouteLimit \`koanf:"shared_document"\``(per client address; default 30/min, burst 10).`validate.go`: in production `UseTLS`true,`RetentionYears >= 8`, every field set.
  - `app.ObjectStore` (consumer-side port in `internal/documents/app/ports.go`): `Put(ctx context.Context, key string, body []byte, contentType string) error` (refuses an existing key: `ErrObjectExists`), `Get(ctx context.Context, key string) (io.ReadCloser, int64, error)` (`ErrObjectNotFound`), `CheckRetention(ctx context.Context, minYears int) error` (`ErrRetentionNotConfigured`).
  - `adapters.NewS3ObjectStore(cfg config.ObjectStoreConfig) (*S3ObjectStore, error)` implementing it with minio-go: `Put` sets `PutObjectOptions{ContentType, SendContentMd5: true}` and a create-only precondition (`If-None-Match: *`; MinIO and S3 both honour it), maps `PreconditionFailed` to `ErrObjectExists`.
  - Startup: `cmd/api` and `cmd/worker` call `CheckRetention(ctx, cfg.ObjectStore.RetentionYears)` when `env = production` and exit non-zero on error.
  - Migration `<v>_documents_init`: `CREATE SCHEMA documents`; the three tables of the spec's "Data model › documents" with every CHECK named `documents_<table>_<rule>_check`, ENABLE + FORCE RLS, SELECT/INSERT policies (`tenant_id = app.current_tenant() OR app.is_platform()`), the UPDATE policy on `share_links` only; indexes `uq_documents_renditions_key (tenant_id, kind, source_id, source_version, variant, params_key)`, `uq_documents_share_links_token (token_sha256)`, `idx_documents_share_links_source (tenant_id, kind, source_id, created_at DESC, id DESC)`. The Down refuses while any row exists. `<v>_documents_grants`: grants to `leadkart_app` (files, renditions: SELECT, INSERT; share_links: SELECT, INSERT, UPDATE), REVOKE DELETE (and UPDATE where not granted); listed in `privilegeRevokingMigrations`.
  - ADR-DOCUMENTS records: the module and what it owns; D11 pipeline; storage and retention; first rendition wins; two variants; share links (D16); what is archived when (pre-render vs first request); Gotenberg lockdown; images only until P-1.

- [ ] **Step 1: Write the failing tests**

```go
func TestConfig_ObjectStoreRequiredInProduction(t *testing.T) // production without bucket → error naming object_store.bucket; UseTLS false → error; RetentionYears 7 → error
func TestConfig_DocumentsDefaults(t *testing.T) // RenderTimeout 20s, ShareLinkDefaultDays 7, SharedDocument limit 30/10
func TestDocumentsMigration_AppendOnly(t *testing.T) // as leadkart_app: UPDATE/DELETE files, renditions → 42501; DELETE share_links → 42501; UPDATE share_links ok
func TestDocumentsMigration_Checks(t *testing.T) // variant 'other' → 23514; source_version -1 → 23514; a file with both author columns → 23514; second rendition of one key → 23505; second share link with one token hash → 23505
func TestDocumentsMigration_RLS(t *testing.T) // tenant A cannot read tenant B's rows; platform scope can
func TestS3ObjectStore_PutGetAndNoOverwrite(t *testing.T) // integration (minio container): put, get bytes back; second put of the key → ErrObjectExists
func TestS3ObjectStore_CheckRetention(t *testing.T) // bucket without lock → ErrRetentionNotConfigured; compliance 8y → nil; governance mode → ErrRetentionNotConfigured
```

- [ ] **Step 2: Run** `go test ./internal/common/config/...` and `go test -tags=integration -run "DocumentsMigration|S3ObjectStore" ./internal/common/pg/... ./internal/documents/...` → FAIL.
- [ ] **Step 3: Implement** the config, migrations, adapter, wiring stubs (`documents/app.Application{}` built in both hosts, no routes yet), compose and docs; write ADR-DOCUMENTS.
- [ ] **Step 4: Run** the tests above, `task test:arch`, `task sqlc:check` → PASS; `docker compose -f docker/compose.yml config` validates.
- [ ] **Step 5: Commit** `feat(documents): the documents module, S3 object storage with Object Lock, Gotenberg sidecar (ADR-DOCUMENTS)`.

---

### Task 3: Files: upload, read, content (P.9)

**Files:**

- Create: `internal/documents/domain/file/{file.go,purpose.go,repository.go}` + `filetest/fake_repository.go` + tests; `internal/documents/app/command/upload_file.go`, `app/query/{file.go,file_content.go}` (+ tests); `internal/documents/adapters/{file_repository_pg.go,sql/files.sql}`; `internal/documents/ports/{http.go,files_http.go,dto.go,errcodes.go,author.go}`; `cmd/api/documents_files_e2e_test.go`
- Modify: `cmd/api/server.go` (`documentsports.AddRoutes`), `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`

**Interfaces:**

- Produces:
  - `file.Purpose` (`PurposeLetterheadLogo = "letterhead_logo"`, `PurposeSignature = "signature"`); `file.Purposes` keyed config `map[Purpose]PurposeRule{ ReadPermission, WritePermission string; MaxBytes int64; MaxSide int }` (both: `company_settings.read`, `company_settings.manage`, 1,048,576, 4096).
  - `file.Normalise(raw []byte) (png []byte, width, height int, err error)`: sniff with `http.DetectContentType` (only `image/png`, `image/jpeg`), `image.DecodeConfig` before `Decode` (refuse > 4096 a side without decoding pixels), re-encode PNG. Errors `file.ErrUnsupportedType`, `file.ErrTooManyPixels`.
  - `file.New(id ID, tenantID tenant.ID, purpose Purpose, png []byte, w, h int, originalName string, author Author, now time.Time) (*File, error)`; `Author{ MembershipID membership.ID; OperatorPersonID string }` (exactly one); `File.ObjectKey() string` = `t/<tenant>/files/<id>.png`.
  - `file.Repository`: `Add(ctx, *File) error`, `GetByID(ctx, tenant.ID, ID) (*File, error)` (`ErrNotFound`).
  - `command.UploadFileHandler.Handle(ctx, UploadFileCommand{TenantID, Purpose, Raw []byte, OriginalName string, Author}) (file.ID, error)`: normalise, `ObjectStore.Put` first, then `Add` (a put without a row is an unreferenced object; never the reverse).
  - `query.GetFileHandler` → `FileView{ID, Purpose, ContentType, SizeBytes, Width, Height, SHA256 string, CreatedAt}`; `query.FileContentHandler` → `(io.ReadCloser, FileView, error)`. `query.FileInfoHandler.Handle(ctx, FileInfoQuery{TenantID, ID}) (FileInfo{Purpose string; Found bool}, error)` (the bridge companysettings uses in Task 8).
  - `ports/author.go`: `func authorOf(ctx context.Context) (file.Author, bool)` from `authn.AuthorityFrom(ctx)` (member → membership id; operator in scope → operator person id).
  - Routes: `POST /api/v1/files` (multipart, `http.MaxBytesReader` at 1,048,576 + 64 KiB form overhead → `413 file_too_large`; the purpose's write permission is checked in the handler after parsing `purpose`, with `authn.Satisfies(ctx, rule.WritePermission)`; the cap stays 1,048,576 + 64 KiB; the BFF's shared per-path body cap (program task X1) registers the same number for this path and answers the same typed `413 file_too_large` before buffering), `GET /api/v1/files/{fileId}`, `GET /api/v1/files/{fileId}/content` (`content-type: image/png`, `cache-control: private, max-age=0`). Unknown purpose → `422 validation_failed` `errors.purpose = ["invalid"]`.

- [ ] **Step 1: Write the failing tests**

```go
func TestNormalise_PNGAndJPEGBecomePNG(t *testing.T) // a 2×2 JPEG → PNG bytes, w=2 h=2; the output starts with the PNG signature
func TestNormalise_RefusesOthers(t *testing.T) // GIF, SVG text, a PDF, a PNG header followed by a ZIP (polyglot: decode fails) → ErrUnsupportedType
func TestNormalise_RefusesHugeSidesWithoutDecoding(t *testing.T) // a PNG header claiming 5000×10 → ErrTooManyPixels
func TestFile_NewNeedsExactlyOneAuthor(t *testing.T)
func TestUploadFile_PutsBeforeItRecords(t *testing.T) // fake store fails → no row; fake repo fails → the object exists, the error returns
func TestFilesHTTP_PurposePermissions(t *testing.T) // company_settings.read only → POST 403; GET 200
func TestE2E_Files_UploadReadContent(t *testing.T) // integration: upload a JPEG logo → 201 {id}; GET → width/height; content → PNG bytes; X-Command-Id replay → same id, one row
func TestE2E_Files_TooLargeAndWrongType(t *testing.T) // 1.5 MiB → 413 file_too_large; a GIF → 422 errors.file unsupported_type
func TestE2E_Files_OtherCompanyIs404(t *testing.T)
```

- [ ] **Step 2: Run** `go test ./internal/documents/...` and `go test -tags=integration -run "E2E_Files" ./cmd/api/...` → FAIL.
- [ ] **Step 3: Implement**; `go tool sqlc generate`; openapi (`multipart/form-data` request, `image/png` response); BFF note: "upload through the proxy as `FormData` (`api.postForm`); show the PNG through the BFF route `/open/files/{id}/content` (an `<img>` cannot send the proxy's context header)".
- [ ] **Step 4: Run** the tests, `task test:arch` (route/spec, write audit) → PASS.
- [ ] **Step 5: Commit** `feat(documents): image uploads for the letterhead, re-encoded and archived`.

---

### Task 4: The PDF pipeline: Gotenberg adapter and the template kit

**Files:**

- Create: `internal/documents/adapters/gotenberg.go` (+ `gotenberg_test.go` with `httptest`, `gotenberg_integration_test.go`); `internal/documents/render/{render.go,funcs.go,kit_test.go,testdata/golden/*.html}`; `internal/documents/templates/{base.gohtml,header.gohtml,footer.gohtml,partials.gohtml,a4.css,a4-landscape.css}`; `internal/documents/domain/printdoc/{printdoc.go,printdoc_test.go}`
- Modify: `go.mod` (`rsc.io/qr`)

**Interfaces:**

- Produces:
  - `printdoc` (pure render shapes, no I/O): `Letterhead{ LegalName, DisplayName, AddressLines []string, StateCode, StateName, GSTIN, PAN, Phone, Email, Website string; Licences []Licence; Logo, Signature *Image; SignatoryName, SignatoryTitle string }`, `Licence{ Forms []string; Number string; ValidTo string }`, `Image{ PNG []byte }`, `Party{ Title, Name, ContactPerson string; AddressLines []string; StateCode, StateName, GSTIN, PAN, DrugLicences, Phone, Email string }`, `Line{ No int; Description, HSN string; Unit string /* the UQC the invoice's tax line already carries, e.g. PAC; Rule 46 prints quantity with unit */; Batches []Batch; Quantity int64; UnitMRPPaise, RatePaise int64; DiscountBps int32; GSTRateBps int32; TaxablePaise, CGSTPaise, SGSTPaise, IGSTPaise, AmountPaise int64 }`, `Batch{ Number, ExpiryMonth, ManufacturedOn string; MRPPaise, Quantity int64 }`, `TaxRow{ HSN string; RateBps int32; TaxablePaise, CGSTPaise, SGSTPaise, IGSTPaise, TaxPaise int64 }`, `Totals{ SubtotalPaise, CGSTPaise, SGSTPaise, IGSTPaise, RoundOffPaise, GrandTotalPaise int64 }`, `Payment{ BankLines []string; UPIID string; UPIQR []byte }`, `Meta{ Kind kind.Slug; Number, Title string; Date string; SourceVersion int64; ParamsKey string; CopyLabels []string }`.
  - `render.Kit` built once: `render.New() (*Kit, error)` parses every template from `templates.FS` (`//go:embed *.gohtml *.css`); `(*Kit).Page(name string, data any, copyLabel string) (render.Page, error)` → `Page{ Index, Header, Footer []byte; Images map[string][]byte; Orientation Orientation }` (`OrientationPortrait` default, `OrientationLandscape`; a template declares its orientation in the kit's template table, and the kit links `a4.css` or `a4-landscape.css` by it; consolidation item 6, consumer w4 go-1 Task 4) where images are referenced as `logo.png`, `signature.png`, `upi-qr.png` (local files only).
  - `render.Funcs`: `money(paise int64) string` (`₹1,23,456.78`, Indian grouping), `words(paise int64) string` (amountwords; negative → `""`), `bps(int32) string` (`18%`), `month(string) string` (`03/27` from `2027-03`), `date(string) string` (`17 Dec 2026`), `stateName(code string) string` (`common/gststate`).
  - `render.UPIQR(upiID, payee string, paise int64, note string) ([]byte, error)`: PNG of `upi://pay?pa=<upiID>&pn=<payee>&am=<rupees.paise>&cu=INR&tn=<note>` (query-escaped) via `rsc.io/qr` level M.
  - Adapter: `adapters.NewGotenberg(baseURL string, timeout time.Duration, client *http.Client) *Gotenberg` implementing `app.PDFRenderer`: `Convert(ctx context.Context, p render.Page) ([]byte, error)` (POST `/forms/chromium/convert/html`: `index.html`, `header.html`, `footer.html`, images; `paperWidth=8.27`, `paperHeight=11.69` for portrait and swapped (`11.69` × `8.27`) for `OrientationLandscape`, margins `0.6` in top/bottom, `0.4` sides, `printBackground=true`, `preferCssPageSize=false`) and `Merge(ctx context.Context, pdfs [][]byte) ([]byte, error)` (POST `/forms/pdfengines/merge`, files `001.pdf`…). Errors: `app.ErrRendererUnavailable` (connection refused, timeout, 5xx), anything else wrapped.
  - Base layout rules (`a4.css`): A4, system font stack `"Noto Sans", "DejaVu Sans", sans-serif` (both carry ₹), 9.5 pt body, line table `thead` repeats on every page (`display: table-header-group`), `tr { break-inside: avoid }`, totals and signature `break-inside: avoid`; header (Gotenberg `header.html`): company display name, document title, number, copy label; footer: "Page <span class=pageNumber></span> of <span class=totalPages></span>" and "This is a computer-generated document." `a4-landscape.css`: the same rules on A4 landscape (`@page { size: A4 landscape }`), for wide tables (w4 report PDFs); no other difference.
  - Partials (named templates): `letterhead`, `party`, `lines`, `taxSummary`, `totals` (with words), `payment`, `terms`, `signature`, `slot` (an empty named block each later feature fills: `einvoice` for 1.22, `eway` for 1.21).

- [ ] **Step 1: Write the failing tests**

```go
func TestFuncs_MoneyIndianGrouping(t *testing.T) // 12345678 → "₹1,23,456.78"; 5 → "₹0.05"; -150 → "-₹1.50"
func TestKit_EscapesEverySourceString(t *testing.T) // a party name "<script>x</script>" renders escaped in Index; no "<script" in output
func TestKit_PartialsGolden(t *testing.T) // a sample letterhead + two parties + 3 lines (one with two batches) + tax rows + totals through a test template "kit-sample" → testdata/golden/kit-sample.html (-update flag rewrites)
func TestKit_ImagesAreLocalFiles(t *testing.T) // logo set → Index contains src="logo.png", Images["logo.png"] is the PNG; no "http" in any src
func TestUPIQR_EncodesThePayURI(t *testing.T) // rsc.io/qr has no decoder: test the unexported URI builder ("Acme & Co" → pn=Acme%20%26%20Co, 12345 paise → am=123.45) and that the PNG starts with the PNG signature
func TestGotenberg_SendsA4AndMapsFailures(t *testing.T) // httptest: asserts form fields paperWidth=8.27, paperHeight=11.69 and the file names; 503 → ErrRendererUnavailable; client timeout → ErrRendererUnavailable; 400 → wrapped error not ErrRendererUnavailable
func TestGotenberg_LandscapeSwapsThePaper(t *testing.T) // httptest: a Page with OrientationLandscape sends paperWidth=11.69, paperHeight=8.27
func TestKit_LandscapeTemplateLinksTheLandscapeCSS(t *testing.T) // a test template declared landscape links a4-landscape.css, a portrait one a4.css
func TestGotenberg_ConvertAndMerge(t *testing.T) // integration (gotenberg container): kit-sample converts to a PDF starting "%PDF-" with "/MediaBox [0 0 595.2" ; two pages merged → page count 2 (count "/Type /Page" not "/Pages")
```

- [ ] **Step 2: Run** `go test ./internal/documents/render/... ./internal/documents/adapters/...` and the integration test → FAIL.
- [ ] **Step 3: Implement**; one test template `kit-sample.gohtml` lives in `render/testdata` (not shipped).
- [ ] **Step 4: Run** → PASS (inspect the PDF the integration test writes to `t.TempDir()` once by eye; attach a screenshot to the PR).
- [ ] **Step 5: Commit** `feat(documents): A4 template kit and the Gotenberg renderer`.

---

### Task 5: Renditions, the kind registry and get-or-render

**Files:**

- Create: `internal/documents/domain/{rendition/{rendition.go,repository.go},kind/{kind.go,kinds.go}}` + fakes and tests; `internal/documents/app/command/render_document.go` (+ test); `internal/documents/adapters/{rendition_repository_pg.go,sql/renditions.sql,renditions_explain_integration_test.go}`; `internal/documents/ports/{documents_http.go,scope.go}` (+ `scope_test.go`); `cmd/api/documents_render_e2e_test.go`
- Modify: `internal/documents/app/app.go`, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`. If w1-registers-exports' `TestArch_OnlyTheExporterWritesFiles` is already on `main`, confirm its allow-list names exactly `internal/common/tablehttp` and `internal/documents/ports`; if it is not, nothing to do here (registers adds both when it lands).

**Interfaces:**

- Produces:
  - `kind.Slug` and the nine constants (`kind.Invoice = "invoice"` … `kind.JobWorkChallan = "job-work-challan"`); `kind.Entry{ Slug; Title string; ReadPermission string; LeadScope leadscope.Perms /* zero = none */; LabelsConfigurable bool; Template string; TemplateVersion int }`; `kind.Registry map[Slug]Entry` (keyed config, filled per kind by Tasks 11 and 15; this task registers none in production and a `test-sample` entry in tests); `kind.Parse(s string) (Slug, bool)`.
  - `rendition.Key{ Kind kind.Slug; SourceID string; SourceVersion int64; Variant Variant; ParamsKey string }`; `Variant` `VariantPrint = "print"`, `VariantShare = "share"`; `rendition.New(id ID, tenantID tenant.ID, key Key, number string, templateVersion int, pdf []byte, pages int, trigger Trigger, by Author, now time.Time) (*Rendition, error)` (computes SHA-256, size, object key `t/<tenant>/renditions/<id>.pdf`); `rendition.Repository`: `Add(ctx, *Rendition) error` (`ErrKeyTaken` on the unique key), `GetByKey(ctx, tenant.ID, Key) (*Rendition, error)` (`ErrNotFound`), `GetByID`.
  - The source contract (app ports): `app.Source interface { Load(ctx context.Context, q LoadQuery) (Document, error) }` with `LoadQuery{ TenantID tenant.ID; SourceID string; Scope leadscope.Scope; Params Params }`, `Params{ From, To string }` (only the statement uses them; `ParamsKey()` = `"<from>..<to>"` or `""`), `Document interface { Meta() printdoc.Meta; Data() any }`; `app.ErrSourceNotFound` (→ 404) and `app.ErrSourceNotReady` (→ 409 `document_not_ready`). `app.Sources map[kind.Slug]Source` injected by the composition root (bridges).
  - `app.LabelReader` port: `CopyLabels(ctx context.Context, tenantID tenant.ID, k kind.Slug) ([]string, error)` (bound in Task 8 to companysettings; until then a fixed fake in tests).
  - `command.RenderDocumentHandler.Handle(ctx, RenderDocumentCommand{TenantID, Kind, SourceID, Variant, Params, Scope, By Author, Trigger}) (RenderResult{Rendition *rendition.Rendition; Body io.ReadCloser}, error)`: (1) `Sources[kind].Load` (scope check; not found → `ErrDocumentNotFound`); (2) the key from `Meta()` (a kind whose labels are ≤ 1 maps `print` to `share`); (3) `GetByKey` → found: open its object; (4) else labels via `LabelReader` (or none), `Kit.Page` per label, `Convert` each, the first is the share PDF, `Merge` all for print (one label: one PDF); put each under a fresh rendition id; `Add` both rows; on `ErrKeyTaken` read the winner by key and serve it. No DB transaction is open while the renderer or the store is called.
  - `ports/scope.go`: `func resolveScope(ctx context.Context, team leadTeam, e kind.Entry) (leadscope.Scope, error)` (`authn.ResolveLeadScope` with the entry's perms; an entry without lead scope answers the all scope `leadscope.Resolve(leadscope.Input{All: true}, nil)`). The scope is resolved in `ports` (where `authn` is allowed) and passed into the command as a `leadscope.Scope`; `app/` never imports `identity/ports/authn` (R-S11).
  - Route: `GET /api/v1/documents/{kind}/{sourceId}?variant=print|share&disposition=inline|attachment&from=&to=` behind `authn.RequireAuth` — unknown kind → `404 document_not_found`; the entry's read permission checked in the handler with `authn.Satisfies(ctx, e.ReadPermission)` (else `403`); streams `application/pdf` with `content-disposition: <disposition>; filename="<number with / replaced by ->.pdf"`, `cache-control: private, no-store`.
  - Metrics: OTel histogram `documents.render.duration_ms{kind,outcome}` and counter `documents.render.failures{kind,reason}`.

- [ ] **Step 1: Write the failing tests**

```go
func TestRendition_NewDerivesHashSizeAndKey(t *testing.T)
func TestKindRegistry_EveryEntryIsComplete(t *testing.T) // non-empty title, permission and template; TemplateVersion > 0; templates exist in the kit (runs again after Tasks 11 and 15 fill it)
func TestRender_ArchivedServesWithoutRendering(t *testing.T) // fake renderer counts calls: second call 0 conversions
func TestRender_ThreeLabelsConvertThreeMergeOnce(t *testing.T) // print → 3 Convert + 1 Merge; share served from the same pass; both rows added
func TestRender_OneLabelIsOneFileForBoth(t *testing.T) // print request on a one-label kind → variant share key; 1 Convert, 0 Merge
func TestRender_RendererDownServesTheArchive(t *testing.T)
func TestRender_RendererDownArchivesNothing(t *testing.T) // ErrRendererUnavailable → no Put, no Add
func TestRender_TwoRacersShareOneRendition(t *testing.T) // integration: two goroutines, a slow fake renderer; one row per variant; both bodies equal the row's object
func TestDocuments_OutOfScopeIs404AndRendersNothing(t *testing.T) // fake source answers ErrSourceNotFound for a restricted scope → 404, renderer 0 calls
func TestResolveScope_KindWithoutLeadScopeIsAll(t *testing.T) // ports/scope_test.go: purchase-order entry → all scope; invoice entry with read_team only → the team scope
func TestRenditions_KeyReadUsesItsIndex(t *testing.T) // explain: GetByKey under custom and generic plans, uq_documents_renditions_key probes (RequireProbes)
func TestE2E_Documents_RenderTestKind(t *testing.T) // integration with minio + gotenberg containers and the test kind: 200 application/pdf, content-disposition filename; unknown kind → 404 document_not_found; Gotenberg stopped → archived one still 200, a new one 503 renderer_unavailable Retry-After 5
```

- [ ] **Step 2: Run** `go test ./internal/documents/...`, `go test -tags=integration -run "Render|Renditions|E2E_Documents" ./internal/documents/... ./cmd/api/...` → FAIL.
- [ ] **Step 3: Implement**; openapi documents the PDF response (`application/pdf`, binary) and every refusal; BFF note: "Print and Download are links to the BFF's session-guarded `/open/documents/{kind}/{id}?variant=…&ctx=…` route, which calls this route with `goFetch` (the proxy refuses a link: it has no context header); Download = `variant=share&disposition=attachment`; on 503 the BFF shows 'The document service is busy. Try again in a moment.'".
- [ ] **Step 4: Run** → PASS; `task test:arch`.
- [ ] **Step 5: Commit** `feat(documents): renditions archived once and served for every print, with lead-scoped access`.

---

### Task 6: Share links and the public read (D16)

**Files:**

- Create: `internal/documents/domain/sharelink/{sharelink.go,repository.go}` + fake and tests; `internal/documents/app/command/{create_share_link.go,revoke_share_link.go}`, `app/query/{share_links.go,shared_document.go}`; `internal/documents/adapters/{share_link_repository_pg.go,sql/share_links.sql,share_links_explain_integration_test.go}`; `internal/documents/ports/{share_links_http.go,shared_http.go}`; `cmd/api/documents_share_e2e_test.go`
- Modify: `internal/common/httpmw` (or the host's limiter wiring in `cmd/api/server.go`) for the `SharedDocument` per-client bucket; `api/openapi.yaml`; `docs/BFF_API_CHANGES.md`

**Interfaces:**

- Produces:
  - `sharelink.New(id ID, tenantID tenant.ID, r *rendition.Rendition, ttlDays int, by Author, now time.Time, random io.Reader) (*ShareLink, token string, err error)` (ttl 1..30 else `ErrInvalid`; token = base64url(32 bytes)); `(*ShareLink).Revoke(reason string, by Author, now time.Time) error` (`ErrAlreadyRevoked`; reason 1–500); `Usable(now time.Time) bool`.
  - `sharelink.Repository`: `Add`, `GetByID`, `GetByTokenHash(ctx, [32]byte) (*ShareLink, error)` (runs `pg.TxScopePlatform`: the only cross-tenant read, one row by a unique key), `ListBySource(ctx, tenant.ID, kind.Slug, sourceID string, limit int) ([]*ShareLink, error)` (newest first, at most 50), `UpdateByID(ctx, tenant.ID, ID, fn func(*ShareLink) (bool, error)) error`.
  - `command.CreateShareLinkHandler.Handle(ctx, CreateShareLinkCommand{TenantID, Kind, SourceID, Variant /* default share */, Params, Scope, TTLDays, By}) (CreateShareLinkResult{ID, Token string; ExpiresAt time.Time}, error)`: get-or-render through `RenderDocumentHandler` first (scope check included), then `Add`.
  - `query.SharedDocumentHandler.Handle(ctx, SharedDocumentQuery{Token string, Now time.Time}) (io.ReadCloser, SharedDocumentView{Number, Kind string; Size int64}, error)`: malformed, unknown, expired and revoked all answer `ErrSharedDocumentNotFound` after the same hash-and-lookup work.
  - Routes: `POST /api/v1/documents/{kind}/{sourceId}/share-links` `{variant?, expires_in_days?, from?, to?}` → `201 {id, token, path: "/d/<token>", expires_at}`; `GET …/share-links` → `{items: [ShareLinkDto{id, variant, expires_at, created_at, created_by_name, revoked_at?, revoke_reason?, revoked_by_name?}]}` (names through the existing member-names bridge pattern, `cmd/internal/bridges/member_names.go`); `POST …/share-links/{linkId}/revocations` `{reason}` → `200 ShareLinkDto`; `GET /api/v1/shared-documents/{token}` (no authn; per-client limiter; `content-disposition: inline; filename=…`, `cache-control: private, no-store`, `x-robots-tag: noindex`, `referrer-policy: no-referrer`).

- [ ] **Step 1: Write the failing tests**

```go
func TestShareLink_NewTTLBounds(t *testing.T) // 0 and 31 → ErrInvalid; 7 → expires now+7d; token decodes to 32 bytes
func TestShareLink_RevokeOnce(t *testing.T) // second → ErrAlreadyRevoked; blank reason → ErrInvalid
func TestSharedDocument_UnknownExpiredRevokedLookAlike(t *testing.T) // integration: three cases → same error value, same HTTP body {"error":"shared_document_not_found"}
func TestSharedDocument_RateLimitedPerClient(t *testing.T) // e2e: 11 quick reads from one client address → 429 with Retry-After; another address unaffected
func TestShareLinks_TokenLookupIsOneProbe(t *testing.T) // explain under platform scope: uq_documents_share_links_token, RequireProbes
func TestShareLinks_ListBySourceUsesItsIndex(t *testing.T) // custom + generic plans, idx_documents_share_links_source, no Sort
func TestE2E_ShareLinks_CreateOpenRevoke(t *testing.T) // create → 201 token; public GET → the share rendition's bytes; revoke → public 404; list shows revoked_by_name and reason; replay of create with one X-Command-Id → one row
func TestE2E_ShareLinks_OutOfScopeIs404(t *testing.T) // create/list/revoke for a source outside the scope → 404 document_not_found, no row
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement**; openapi; BFF note (the public route lives in the BFF at `/d/[token]` and calls `GET /api/v1/shared-documents/{token}` with no Bearer, forwarding the client address). **Step 4: Run** → PASS; `task test:arch`.
- [ ] **Step 5: Commit** `feat(documents): expiring share links and the public shared-document read`.

---

### Task 7: Company drug licences as a list (1.6)

**Files:**

- Create: `migrations/<v>_identity_company_drug_licences.sql` (+ `internal/common/pg/identity_drug_licences_migration_integration_test.go`); `internal/identity/domain/companylicence/{companylicence.go,forms.go,repository.go}` + fake + tests; `internal/identity/app/command/drug_licences.go`, `app/query/drug_licences.go` (+ tests); `internal/identity/adapters/{company_licence_repository_pg.go,sql/company_drug_licences.sql}`; `internal/identity/ports/drug_licences_http.go`; `cmd/api/drug_licences_e2e_test.go`
- Modify: `internal/identity/domain/tenant/{statutory.go,missing_fields.go}` (licence leaves `Statutory`; `FieldDrugLicence` gap now "no active licence valid today", computed by `CompanyGapsHandler` from the licence read model), `internal/identity/integrationevents/{tenant.go,mapping.go}` (`TenantStatutoryUpdatedV2`, v1 deleted; ADR 0082 line), `internal/identity/ports/{dto.go,tenant_http.go,errcodes.go}` (`drug_licence_number` leaves `TenantDto` and `UpdateTenantStatutoryRequest`; the licence codes join `errcodes.go`), `internal/identity/ports/tenant_value_object_errors_test.go`, `internal/identity/app/command/tenant_updates.go` (the statutory update loses the licence, line ~130), `internal/identity/adapters/{tenant_repository_pg.go,sql/tenants.sql}` (regenerate `adapters/db`), `internal/identity/app/query/{tenant.go,tenant_test.go}`, `internal/identity/domain/tenant/missing_fields_test.go`, `internal/common/druglicence/{druglicence.go,druglicence_test.go}` (forms and validity, X3), `internal/common/completeness/{completeness.go,completeness_test.go}` (`KindCompany` gains `"drug_licence": {ActionInvoicing}`, R-S8), the `cmd/api` e2e tests that send or read the tenant's `drug_licence_number` (`tenant_version_e2e_test.go`, `mutation_dto_tenants_persons_e2e_test.go`, `identity_contract_gaps_e2e_test.go`, `full_replace_bodies_e2e_test.go`, `orders_sales_gst_e2e_test.go`; re-grep `drug_licence_number` under `cmd/api` and `internal/identity` before starting), `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`, `released_events.txt`

**Interfaces:**

- Produces:
  - The licence vocabulary lives in the shared kernel leaf `internal/common/druglicence` (it already holds the number rules), so w3-lists-daily plan 9's customer licences adopt the same words (X3): `type Form string`; `var Forms = []Form{"20B","21B","20C","21C","20D","21D","20G","21G","25","28"}`; `func ParseForm(s string) (Form, bool)`; `func ParseForms(ss []string) ([]Form, error)` (1..4, no duplicate; `ErrFormsRequired`, `ErrFormUnknown`, `ErrFormDuplicate`); `type Validity struct{ ValidFrom time.Time; ValidTo *time.Time /* nil = no end */ }`; `func NewValidity(from time.Time, to *time.Time) (Validity, error)` (`ErrValidToBeforeFrom`); `func (v Validity) Covers(day time.Time) bool`. Modify `internal/common/druglicence/{druglicence.go,druglicence_test.go}` (+ the ADR 0051 kernel-leaf line's description if it names only the number).
  - `companylicence.Fields{ Forms []druglicence.Form; Number string; IssuingStateCode string; Validity druglicence.Validity }`; `New(id, tenantID, Fields, by Author, now) (*Licence, error)`; `Edit(Fields, now) error`; `Deactivate(now)`, `Activate(now)`; `ValidOn(day time.Time) bool` (active and `Validity.Covers(day)`); refusals `ErrInvalid` wrapping `humantext.Error` per field: `forms` (`required`, `invalid`, `duplicate`), `number` (`common/druglicence` rules → `invalid`), `issuing_state_code` (`invalid`), `valid_to` (`before_valid_from`).
  - `companylicence.Repository`: `Add`, `GetByID`, `ListByTenant(ctx, tenant.ID) ([]*Licence, error)` (≤ 20), `CountByTenant`, `UpdateByID`. `MaxPerCompany = 20` (`ErrLimit` → `422 drug_licence_limit`); duplicate number → `ErrDuplicate` (`409 drug_licence_duplicate`).
  - `query.CompanyLicencesHandler.Handle(ctx, CompanyLicencesQuery{TenantID}) ([]LicenceView, error)` and `query.ValidLicencesHandler.Handle(ctx, ValidLicencesQuery{TenantID, Day time.Time}) ([]LicenceView, error)` (the bridge read for Orders and Documents); `LicenceView{ID, Forms []string, Number, IssuingStateCode string, ValidFrom string, ValidTo string /* "" = no end */, Active bool, Status string /* active|expired|inactive */, Version int64}`.
  - Routes (path tenant, as the other tenant sections: `RequireTenantPermission(..., "tenantId", ...)`): `GET /api/v1/tenants/{tenantId}/drug-licences` (`identity.tenants.view`) → `{items: [DrugLicenceDto]}`; `POST …` (`identity.tenants.update`) `{forms, number, issuing_state_code, valid_from, valid_to?}` → `201 {id}`; `PUT …/{licenceId}` `{…, expected_version}` → `200 DrugLicenceDto`; `POST …/{licenceId}/deactivations`, `…/activations` → `200 DrugLicenceDto`. `DrugLicenceDto{id, forms, number, issuing_state_code, valid_from, valid_to?, active, status, version}`.
  - `TenantStatutoryUpdatedV2{ TenantID; OldGST, OldPAN, NewGST, NewPAN string; OccurredAtUTC }`, topic `identity.tenant_statutory_updated.v2`.
  - Migration: the table per the spec, `CHECK (cardinality(forms) BETWEEN 1 AND 4 AND forms <@ ARRAY[…])`, `uq_identity_company_drug_licences_number (tenant_id, number)`, RLS, grants SELECT, INSERT, UPDATE (no DELETE); `ALTER TABLE identity.tenants DROP COLUMN drug_licence_number` (pre-launch, no backfill); the Down refuses while a licence row exists.
  - A stale `expected_version` on `PUT …/{licenceId}` → `409 drug_licence_version_conflict` (`companylicence.ErrVersionConflict`).

- [ ] **Step 1: Write the failing tests**

```go
func TestDrugLicence_FormsAndValidity(t *testing.T) // common/druglicence: ParseForms([]) → ErrFormsRequired; ["20X"] → ErrFormUnknown; ["20B","20B"] → ErrFormDuplicate; 5 forms → error; Validity.Covers on from, on to, after to, with no end
func TestLicence_FieldsAreChecked(t *testing.T) // forms [] → forms required; ["20X"] → forms invalid; ["20B","20B"] → duplicate; valid_to before valid_from → before_valid_from; number "ab" → number invalid
func TestLicence_ValidOn(t *testing.T) // no valid_to → valid any day after from; inactive → false; day after valid_to → false
func TestDrugLicences_LimitAndDuplicate(t *testing.T) // 21st → ErrLimit; same number twice → ErrDuplicate (the unique index answers a race)
func TestCompanyGaps_DrugLicenceGapFollowsValidLicences(t *testing.T) // none → gap; one expired → gap; one valid → no gap
func TestIdentityDrugLicencesMigration(t *testing.T) // forms CHECK, uniqueness, DELETE 42501, tenants.drug_licence_number gone
func TestGapOf_CompanyDrugLicenceBlocksInvoicing(t *testing.T) // completeness_test.go: GapOf(KindCompany, "drug_licence").Blocks == [ActionInvoicing]
func TestE2E_DrugLicences_Lifecycle(t *testing.T) // add, list, edit with expected_version (stale → 409 drug_licence_version_conflict), deactivate → status inactive, activate; replay each write once
func TestE2E_DrugLicences_OperatorInScope(t *testing.T) // a platform operator with tenants.manage edits a company's licences (as the statutory section)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement**; record the v2 event, delete v1 lines, ADR 0082 line ("2026-12-xx: identity.tenant_statutory_updated v1 → v2, the drug licence left the statutory section for the licence list (w1-documents)"). **Step 4: Run** → PASS, `task test:arch`, `task sqlc:check`.
- [ ] **Step 5: Commit** `feat(identity): company drug licences as a list with validity; the company gap reads them`.

---

### Task 8: Company document settings (1.5)

**Files:**

- Create: `migrations/<v>_companysettings_document_settings.sql` (+ migration test); `internal/companysettings/domain/documentsettings/{documentsettings.go,defaults.go,repository.go}` + fake + tests; `internal/companysettings/app/command/document_settings.go`, `app/query/document_settings.go` (+ tests); `internal/companysettings/adapters/{document_settings_repository_pg.go,sql/document_settings.sql}`; `internal/companysettings/ports/document_settings_http.go`; `cmd/internal/bridges/file_info.go`; `cmd/internal/bridges/documents_company.go` (this task creates it with the `LabelReader` binding; Task 11 adds the letterhead bindings to it); `cmd/api/document_settings_e2e_test.go`
- Modify: `internal/companysettings/app/app.go`, `ports/http.go`, `cmd/api/wire_companysettings.go`, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`

**Interfaces:**

- Consumes: Task 3 `query.FileInfoHandler` (through `bridges.FileInfo`, satisfying `companysettingscommand.FileInfoReader{ FileInfo(ctx, tenant.ID, id string) (purpose string, found bool, err error) }`).
- Produces:
  - `documentsettings.Settings` aggregate (one per tenant): `Fields{ LogoFileID, SignatureFileID string; Phone, Email, Website, SignatoryName, SignatoryTitle string; PrintBankAccountID string; UPIID string; ShowUPIQR bool; InvoiceTerms, Declaration, Jurisdiction string; CopyLabels map[string][]string }`; `Defaults() Fields` (the spec's defaults); `Replace(f Fields, expectedVersion int64, by Author, now) error` (`ErrVersionConflict`). Field refusals (`humantext.Error`): `phone` (`common/phone` Indian), `email` (≤ 254, one `@`), `website` (`https://` or `http://`, ≤ 200), `upi_id` (`^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$` → `invalid`), `show_upi_qr` without `upi_id` → `upi_id: required`, `copy_labels.<kind>` (unknown kind, a non-configurable kind, > 3 labels, a label 0 or > 40 characters → `invalid`), text limits (`too_long`).
  - The command checks before saving: each file id names a file of this company with the right purpose (`logo_file_id: not_found|wrong_purpose`), the bank account is this company's and active (`print_bank_account_id: not_found|inactive`, same module).
  - Routes: `GET /api/v1/company/document-settings` (`company_settings.read`) → `DocumentSettingsDto{…fields…, print_bank_account?: {id, label, bank, branch, ifsc, account_number_masked}, version}` (no row → defaults, version 0); `PUT /api/v1/company/document-settings` (`company_settings.manage`) `{…fields…, expected_version}` → `200 DocumentSettingsDto`; stale → `409 document_settings_version_conflict`.
  - Query for other modules: `query.PrintSettingsHandler.Handle(ctx, PrintSettingsQuery{TenantID}) (PrintSettingsView, error)` with `PrintSettingsView{ Fields; Bank *BankLines }`, `BankLines{ Name, Bank, Branch, IFSC, AccountNumber string }` (full account number: it prints) and `query.CopyLabelsHandler.Handle(ctx, CopyLabelsQuery{TenantID, Kind string}) ([]string, error)` (stored or default).

- [ ] **Step 1: Write the failing tests**

```go
func TestDocumentSettings_DefaultsWhenNeverSaved(t *testing.T) // version 0, invoice labels the three defaults, declaration default
func TestDocumentSettings_FieldRefusals(t *testing.T) // table over every refusal above
func TestDocumentSettings_VersionConflict(t *testing.T)
func TestSaveDocumentSettings_FilesAndBankChecked(t *testing.T) // a signature id given as logo → wrong_purpose; another company's file → not_found; inactive bank → inactive
func TestE2E_DocumentSettings_SaveReadReplay(t *testing.T) // PUT → 200 with masked account; X-Command-Id replay → one history-free row; company_settings.read cannot PUT (403)
func TestE2E_DocumentSettings_OperatorInScope(t *testing.T) // X-Tenant-Id read works; write needs impersonation (as commerce settings)
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** (migration: the spec's table, RLS, grants SELECT, INSERT, UPDATE, Down refuses while rows exist); bind `LabelReader` (Task 5) to `CopyLabelsHandler` in `cmd/internal/bridges/documents_company.go`. **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(companysettings): document settings: letterhead, signatory, print bank and UPI, terms, copy labels`.

---

### Task 9: Customer master write path and the billing party read (1.7)

**Files:**

- Modify: `internal/crm/domain/crmlead/{profile_edit.go,crmlead.go}` (+ tests), `internal/crm/ports/dto.go` (`CreateLeadRequest`, `UpdateLeadRequest`, the lead DTO), the create/update command files under `internal/crm/app/command/`, `internal/crm/app/query/lead_party.go` (+ test), `internal/crm/adapters/crm_lead_repository_pg.go` (+ the party SQL), `cmd/internal/bridges/supply_states.go` (fields only), `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`
- Test: `cmd/api/crm_customer_master_e2e_test.go`

**Interfaces:**

- Produces:
  - `crmlead.ProfilePatch` gains `Email, PanNumber *string` (into `Extra`); `sameProfile` compares them. No editable `notes` field: a customer's notes are w3-lists-daily plan 9's append-only lead notes (X6); `ExtraProfile.Notes` gets no write path here. Rules (one normalisation for create and edit, `trimmed()`): GSTIN valid (`common/gst`) → state code = GSTIN's first two digits when the patch leaves the state empty, else must equal it (`ErrGSTINStateMismatch` → `422` `errors.state_code = ["gstin_state_mismatch"]`); PAN = GSTIN's PAN when empty, else must equal it (`errors.pan_number = ["gstin_pan_mismatch"]`, the tenant code); PAN alone valid (`common/pan`); email ≤ 254 with one `@` (`errors.email = ["invalid"]`).
  - `CreateLeadRequest` gains `gstin, address_line1, address_line2, drug_licence_numbers, contact_person, email, pan_number` (all optional); `UpdateLeadRequest` gains `email, pan_number` (`*string`); the lead DTO gains `email`, `pan_number` (omitzero).
  - `query.LeadParty` gains `ContactPerson, PhoneE164, Email, AddressLine1, AddressLine2, City, District, Pincode, GSTIN, PAN, DrugLicenceNumbers string` (one read, same SQL; the bridge's `quotation.Buyer` mapping keeps reading `Name`, `StateCode` until Task 12 widens it).

- [ ] **Step 1: Write the failing tests**

```go
func TestProfile_GSTINFillsStateAndPAN(t *testing.T) // GSTIN 27AAPFU0939F1ZV, no state → state 27, PAN AAPFU0939F
func TestProfile_GSTINStateMismatch(t *testing.T) // GSTIN 27…, state 29 → ErrGSTINStateMismatch
func TestProfile_ExtraFieldsPatchAndCompare(t *testing.T) // email only → changed true; same again → false
func TestLeadParty_AnswersTheBillingBlock(t *testing.T) // every new field
func TestE2E_CRM_CreateAndEditCustomerMaster(t *testing.T) // create with GSTIN+address → state filled; PATCH email/pan → DTO; mismatch → 422 errors.state_code gstin_state_mismatch; X-Command-Id replay
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement**. **Step 4: Run** → PASS (`go test ./internal/crm/...`, the e2e). **Step 5: Commit** `feat(crm): customer master fields: GSTIN fixes state and PAN; email and PAN editable`.

---

### Task 10: Removed (pre-flight R-B1)

`inventory.order_stock_reserved.v1` is w1-sales-rules Go Task 8's: request-id keyed, re-answered on redelivery, and its `ReservedAllocation` carries `batch_number`, `expiry_month`, `manufactured_on` (omitempty) and `mrp_paise` beside `product_id`, `batch_id`, `quantity` from its first commit. This plan publishes no inventory event and adds no orders subscriber; Task 12 reads the allocations sales-rules' `StockAnswersHandler.HandleReserved` stores. The number is kept so other slices' references to Tasks 11–17 stay valid.

---

### Task 11: Letterhead sources and the purchase documents + deposit slip (1.11 part)

**Files:**; `internal/documents/app/query/render_unarchived.go` (+ test)

- Create: `internal/documents/app/sources/{letterhead.go,purchase_order.go,debit_note.go,job_work_challan.go,deposit_slip.go}` (+ tests with fakes); `internal/documents/templates/{purchase-order,debit-note,job-work-challan,deposit-slip}.gohtml` + golden files; `cmd/internal/bridges/{documents_purchase.go,documents_deposit_slip.go}`; `cmd/api/documents_purchase_e2e_test.go`
- Modify: `cmd/internal/bridges/documents_company.go` (Task 8 creates it; this task adds the `LetterheadReader` binding), `internal/documents/domain/kind/kinds.go` (four entries), `cmd/api/wire_documents.go`, `cmd/worker/wire_documents.go`, `api/openapi.yaml` (kinds enum), `docs/BFF_API_CHANGES.md`

**Interfaces:**

- Consumes: Task 7 `ValidLicencesHandler`, Identity's company profile read (`identityquery.CompanyGSTHandler` today answers name and state; add `identityquery.CompanyProfileHandler` → `CompanyProfileView{LegalName, DisplayName, Street, City, District, Pincode, StateCode string, GSTIN, PAN string}` in `internal/identity/app/query/company_profile.go` within this task), Task 8 `PrintSettingsHandler`, Task 3 file content (in-module), purchase queries (`GetOrder`, `GetDebitNote`, `GetChallan`, `GetSupplier`, the handlers behind `ports/orders_http.go`, `debit_notes_http.go:28`, `jobwork_http.go:31`, `suppliers_http.go`), orders `GetDepositSlip` (behind `ports/http.go:185`) and companysettings `GetBankAccountHandler`.
  - `query.RenderUnarchivedHandler.Handle(ctx, RenderUnarchivedQuery{TenantID tenant.ID; Template string; Data any; Day time.Time}) ([]byte, error)`: the one render path that stores nothing (consolidation item 6): builds the letterhead with `sources.Letterhead`, renders `Template` through `(*render.Kit).Page` (the template's own orientation), converts with `app.PDFRenderer.Convert` and returns the bytes; no rendition row, no object, no share link; `app.ErrRendererUnavailable` passes through unchanged (the caller maps it before any byte). It has no HTTP route of its own and no kind entry: its consumer is w4 go-1 Task 4's `RenderReportHandler` (report PDFs on demand, which are exports, not archived business documents).
- Produces:
  - `sources.LetterheadReader` (documents app port pair): `CompanyProfile(ctx, tenant.ID) (CompanyProfile, error)`, `ValidLicences(ctx, tenant.ID, day time.Time) ([]printdoc.Licence, error)`, `PrintSettings(ctx, tenant.ID) (PrintSettings, error)`; `sources.Letterhead(ctx, r LetterheadReader, files FileBytes, tid tenant.ID, day time.Time) (printdoc.Letterhead, error)` (merges; reads the logo/signature PNGs from storage).
  - Kinds (exact template versions 1): `purchase-order` ("Purchase order", `purchase.orders.read`, no lead scope, labels not configurable, version = the PO's `version`; refused `document_not_ready` while `draft`; a cancelled PO prints with a "Cancelled" band), `debit-note` ("Debit note", `purchase.bills.read`, labels configurable, version = note version; `document_not_ready` while `pending` or `failed`), `job-work-challan` ("Delivery challan for job work", `purchase.jobwork.read`, labels configurable, version 1: what was sent never changes), `deposit-slip` ("Bank deposit slip", `orders.cheques.reconcile`, version = slip version).
  - Content: PO — letterhead (buyer = the company), "To" supplier party (name, address, GSTIN, state, DL, MfgL), "Deliver to" the company address, number, date, wanted by, lines (item, HSN, qty, free, rate, GST %, amount), totals, notes, "Please quote <number> on your delivery challan and your invoice.", signatory. Debit note — supplier as recipient, original bill number and date when billed, reason, lines with batch, HSN, qty, rate, taxable, heads, totals and words, signatory. Job-work challan (Rule 55) — both GSTINs and states, challan number and date, place of supply, purpose "Job work", lines (description, HSN, UQC, qty, taxable value, GST rate), total value, "Goods sent for job work under section 143 of the CGST Act; to be returned by <return_due_on>.", signature. Deposit slip — bank account (name, bank, branch, IFSC, full number), slip number and date, cheques (number, date, drawee bank, drawer, amount), count and total in words, depositor signature line.

- [ ] **Step 1: Write the failing tests**

```go
func TestLetterhead_MergesProfileLicencesAndSettings(t *testing.T) // licences valid on the day only; logo bytes attached when set
func TestPurchaseOrderSource_DraftIsNotReady(t *testing.T)
func TestDebitNoteSource_PendingIsNotReady(t *testing.T)
func TestTemplates_PurchaseGolden(t *testing.T) // golden HTML for each of the four kinds from fixed fakes
func TestKindRegistry_EveryEntryIsComplete(t *testing.T) // re-run: four entries
func TestE2E_PurchaseDocuments(t *testing.T) // integration (minio+gotenberg): place a PO → GET /documents/purchase-order/{id} 200 PDF; cancel it → new version, a new rendition with the band, the old row stays; job-work challan with three labels → print has ≥ 3 pages, share 1; purchase.orders.read missing → 403
func TestE2E_DepositSlipDocument(t *testing.T) // a slip with two cheques → PDF; without orders.cheques.reconcile → 403
func TestRenderUnarchived_StoresNothing(t *testing.T) // fakes: the rendition repository and the object store see no call; the bytes are the fake renderer's; a landscape template reaches Convert with OrientationLandscape; ErrRendererUnavailable is returned as is
```

- [ ] **Step 2–4:** run FAIL, implement, run PASS (`go test ./internal/documents/... ./cmd/internal/bridges/...`, the e2e, `task test:arch` incl. `TestArch_BridgesImportOnlyQueriesAndPorts`).
- [ ] **Step 5: Commit** `feat(documents): purchase order, debit note, job-work challan (Rule 55) and deposit slip on the letterhead`.

---

### Task 12: The invoice snapshot (1.8) — Track B

**Starts when:** apply credit plan 2 and the 1.1 numbering fix are on `main`; w1-sales-rules Go Tasks 8–10 are on `main` (`inventory.order_stock_reserved.v1` with the printed batch fields, `StockAnswersHandler.HandleReserved`, `order.ErrStockNotHeld` first in `InvoiceOrderHandler.check`); Tasks 7, 8, 9, 11 merged. Re-read `internal/orders/app/command/invoice_commands.go` and `internal/orders/app/command/` for `StockAnswersHandler` as they stand on `main`.

**Allocation rows (R-B1, R-B2, R-S10):** the one orders handler of the reservation answer is sales-rules' `StockAnswersHandler.HandleReserved`; it records `stock_state = held` and the order's `orders.order_batch_allocations` rows in one transaction, for the order's current `reservation_request_id` only. Sales-rules Go Task 9 creates `orders.order_batch_allocations` and is its only writer (controller's ruling); this task only reads it, adds no migration for it, no subscriber and no event.

**Files:**

- Create: `migrations/<v>_orders_invoice_snapshot.sql` (+ `internal/common/pg/orders_invoice_snapshot_migration_integration_test.go`); `internal/orders/domain/invoice/parties.go` (+ test); `internal/orders/adapters/{allocation_reader_pg.go,sql/allocation_reads.sql}` (the read query only; sales-rules owns the table's writes and its `sql` file); `internal/orders/app/query/invoice.go` (by id); `cmd/internal/bridges/print_terms.go`; `cmd/api/orders_invoice_snapshot_e2e_test.go`
- Modify: `internal/orders/domain/invoice/invoice.go` (+ test), `internal/orders/domain/quotation/tax.go` (`LineItem.Batches`), `internal/orders/app/command/invoice_commands.go`, `internal/orders/adapters/{invoice_repository_pg.go,sql/invoices.sql}`, `internal/orders/ports/{http.go,helpers.go,dto.go,errcodes.go}`, `cmd/internal/bridges/supply_states.go`, `cmd/api/wire_orders.go`, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`

**Interfaces:**

- Consumes: Task 9 `LeadParty` fields; Task 7 `ValidLicencesHandler`; Task 11 `CompanyProfileHandler`; Task 8 `PrintSettingsHandler`; sales-rules' `order.ErrStockNotHeld` (409 `order_stock_not_held`) and the table sales-rules Go Task 9 creates and writes in `StockAnswersHandler.HandleReserved`, with exactly these columns this task reads:
  - `orders.order_batch_allocations`: `tenant_id uuid`, `order_id uuid`, `reservation_request_id uuid`, `product_id uuid`, `batch_id uuid`, `batch_number text NOT NULL`, `expiry_month text NOT NULL` (`YYYY-MM`), `manufactured_on date NULL`, `mrp_paise bigint NOT NULL`, `quantity bigint NOT NULL` (> 0), `recorded_at timestamptz NOT NULL`, `superseded_at timestamptz NULL` (the superseded marker: set when a newer reservation request's rows are written for the order; rows are never deleted).
  - PK `(tenant_id, order_id, reservation_request_id, batch_id)`; the read is `WHERE tenant_id = $1 AND order_id = $2 AND reservation_request_id = <the order's current reservation_request_id> AND superseded_at IS NULL`, served by the PK prefix (no other index needed).
  - RLS as every orders table; `leadkart_app` grants SELECT, INSERT, UPDATE (the marker only), no DELETE.
- Produces:
  - `invoice.SellerBlock{ LegalName, DisplayName, Street, City, District, Pincode, StateCode, GSTIN, PAN, Phone, Email, Website string; Licences []Licence{Forms []string; Number, ValidTo string}; LogoFileID, SignatureFileID, SignatoryName, SignatoryTitle string }`, `invoice.BuyerBlock{ Name, ContactPerson, PhoneE164, Email, AddressLine1, AddressLine2, City, District, Pincode, StateCode, GSTIN, PAN, DrugLicenceNumbers string }`, `invoice.PaymentDetails{ Bank *BankLines{Name, Bank, Branch, IFSC, AccountNumber string}; UPIID string; ShowUPIQR bool }`, `invoice.Terms{ InvoiceTerms, Declaration, Jurisdiction string }`. jsonb keys, exactly (other slices read them): `buyer` {`name`, `contact_person`, `phone_e164`, `email`, `address_line1`, `address_line2`, `city`, `district`, `pincode`, `state_code`, `gstin`, `pan`, `drug_licence_numbers`}; `seller` {`legal_name`, `display_name`, `street`, `city`, `district`, `pincode`, `state_code`, `gstin`, `pan`, `phone`, `email`, `website`, `licences` [{`forms`, `number`, `valid_to`}], `logo_file_id`, `signature_file_id`, `signatory_name`, `signatory_title`}; `payment_details` {`bank` {`name`, `bank`, `branch`, `ifsc`, `account_number`} | null, `upi_id`, `show_upi_qr`}; `terms` {`invoice_terms`, `declaration`, `jurisdiction`}.
  - `quotation.LineItem` gains `Batches []LineBatch{ BatchID, BatchNumber, ExpiryMonth, ManufacturedOn string; MRPPaise, Quantity int64 }` (jsonb only; on invoice lines the batch quantities of a product sum to that product's quantity across its lines).
  - `invoice.NewInput` gains `CustomerLeadID string; Buyer BuyerBlock; Seller SellerBlock; Payment PaymentDetails; Terms Terms`; `New` refuses an empty buyer name or seller GSTIN (`ErrInvalid`); getters `CustomerLeadID()`, `Buyer()`, `Seller()`, `Payment()`, `Terms()`.
  - `quotation.Seller` and `SupplyStatesReader` stay as they are (quoting needs only name and state); add port `command.InvoicePartiesReader{ SellerBlock(ctx, tenant.ID, day time.Time) (invoice.SellerBlock, error); BuyerBlock(ctx, tenant.ID, leadID string) (invoice.BuyerBlock, error); PrintTerms(ctx, tenant.ID) (invoice.PaymentDetails, invoice.Terms, error) }` bound in `cmd/internal/bridges/print_terms.go` (Identity profile + licences, CRM party, companysettings print settings). `SellerBlock` is read before the transaction (own connection) on the invoice's business day; `BuyerBlock` joins it, as `Buyer` does today.
  - `InvoiceOrderHandler.check` order: sales-rules' `ErrStockNotHeld` stays first; then `CheckInvoiceParties`; then no licence valid on the business day → `*completeness.MissingError{Kind: KindCompany, Field: "drug_licence", Action: ActionInvoicing}` (the gap table entry Task 7 adds); then `command.AllocationReader.CurrentAllocations(ctx, tid, orderID) ([]AllocationRow, error)` (rows of the order's current `reservation_request_id`). A held order with no rows is an invariant fault: a wrapped error (500, logged with the order id), never a 409; no number is taken. No `stock_not_allocated` code exists.
  - Migration: `orders.invoices` gains `customer_lead_id uuid NOT NULL`, `buyer_name text NOT NULL`, `buyer_gstin text NOT NULL DEFAULT ''`, `seller_gstin text NOT NULL`, `buyer jsonb NOT NULL`, `seller jsonb NOT NULL`, `payment_details jsonb NOT NULL`, `terms jsonb NOT NULL`, the three plain columns written from the blocks at issue (pre-launch: the migration refuses while any invoice exists, no backfill); indexes `idx_orders_invoices_customer_issued (tenant_id, customer_lead_id, issued_at DESC, id DESC)`, `idx_orders_invoices_number_seq (tenant_id, number_seq)`.
  - `InvoiceDto` gains `customer_lead_id`, `buyer`, `seller`, `payment_details` (account number in full: the invoice prints it), `terms`, `due_on`, `terms_days`, `amount_in_words`, `items[].batches`, `credit_notes: [{id, number, kind, total_paise, issued_at}]` (from the existing `ListCreditNotesByInvoice`, ≤ 50 by `creditnote.MaxCreditNotesPerInvoice`; N11); `GET /api/v1/orders/invoices/{invoiceId}` (`orders.invoices.read`, orders scope via the invoice's `customer_lead_id`; out of scope or unknown → `404 invoice_not_found`); the by-order read answers the same DTO.

- [ ] **Step 1: Write the failing tests**

```go
func TestInvoice_NewKeepsTheParties(t *testing.T) // every block round-trips through Snapshot/UnmarshalFromDB
func TestInvoiceOrder_RefusesWithoutAValidLicence(t *testing.T) // MissingError company drug_licence invoicing; no number allocated (fake allocator untouched)
func TestInvoiceOrder_HeldWithoutAllocationsIsAFault(t *testing.T) // held, zero rows → non-domain error, no number, not a 409
func TestInvoiceOrder_LinesCarryTheirBatches(t *testing.T) // two batches for one product → the line's Batches, quantities sum
func TestAllocationReader_ReadsTheCurrentRequestOnly(t *testing.T) // integration: rows of an earlier request id and superseded rows are ignored; the current request's rows come back with every printed field
func TestAllocationReads_UseThePKPrefix(t *testing.T) // explain, custom + generic plans: Index Scan on the PK, no Seq Scan
func TestInvoice_SnapshotSurvivesLaterEdits(t *testing.T) // e2e: issue; then change the lead's GSTIN and address, the company's phone and a licence → GET invoice shows the issue-time values
func TestE2E_InvoiceByID_ScopeAndShape(t *testing.T) // due_on, terms_days, amount_in_words "Rupees … Only", credit_notes; another rep's customer → 404 invoice_not_found
func TestOrdersInvoiceSnapshotMigration(t *testing.T) // NOT NULL columns incl. buyer_name, seller_gstin; indexes present
func TestInvoiceReads_ByIDProbesThePK(t *testing.T) // explain: one probe
```

- [ ] **Step 2: Run** `go test ./internal/orders/...` and the integration set → FAIL. **Step 3: Implement**; `go tool sqlc generate`; every orders test that seeds an invoice seeds a held order with its allocation rows through sales-rules' held-order fixture in `adapters/fixture_integration_test.go` (it writes the rows as `HandleReserved` does; extend that fixture with the printed fields if a test needs other values). **Step 4: Run** → PASS, `task test:arch`, `task sqlc:check`.
- [ ] **Step 5: Commit** `feat(orders): the invoice snapshots buyer, seller, payment details, terms and the batches it ships`.

---

### Task 13: The credit-note event and the one credit-note read (1.9)

**Ownership (controller's pin, B6):** this task owns `GET /api/v1/orders/credit-notes/{creditNoteId}` and `internal/orders/app/query/credit_note.go`. w1-purchase-stock Go Task 11 registers no route: it fills `goods` in this handler. Order: this task before purchase-stock Task 11. If purchase-stock's opening credit notes (its Task 12: `credit_notes.invoice_id` nullable, `opening_receivable_id`, exactly one) are already on `main`, handle them here; if not, the `omitzero` fields below stay empty and purchase-stock Task 12 sets them when it lands (whichever lands second adapts).

**Files:**

- Create: `internal/orders/integrationevents/credit_note_issued.go`; `internal/orders/app/query/credit_note.go` (+ test)
- Modify: `internal/orders/domain/creditnote/creditnote.go` (records `Issued`), `internal/orders/adapters/{credit_note_repository_pg.go,outbox_writer.go}` (map `Issued` → the event in the writer's transaction, both the credit-note route and the cancellation note inside plan 2's cancel settlement), `internal/orders/integrationevents/mapping.go`, `ports/{http.go,dto.go}`, `released_events.txt`, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`

**Interfaces:**

- Produces:
  - `CreditNoteIssuedV1` with the spec's fields: `invoice_id` and `opening_receivable_id` both `omitzero` (exactly one set), `order_id` `omitzero`; topic `orders.credit_note_issued.v1`; `kind` is `credit_note` or `cancellation_note`.
  - `GET /api/v1/orders/credit-notes/{creditNoteId}` (`orders.invoices.read`; scope through the note's customer: its invoice's `customer_lead_id`, or its opening receivable's customer) → `CreditNoteDto` + `against: {kind: "invoice" | "opening_bill", id, number, date}` + `goods: CreditNoteGoodsDto` (`omitempty`, nil here; shape as purchase-stock Task 11 defines it: `{status: pending|received|refused, stalled, lines: [{batch_id, qty, condition, bucket, rerouted}], refusal_code, refusal_batch_id}`; openapi marks it optional and "filled by sales returns"); w1-sales-rules Go Task 23 adds an optional `einvoice` member to the same DTO and handler: keep the DTO a plain struct of optional members built in one place (`ports/dto.go` `creditNoteDto(view)`), so each slice adds one field and one assignment without touching the others; `404 credit_note_not_found`.

- [ ] **Step 1: Write the failing tests**

```go
func TestMintCreditNote_PublishesCreditNoteIssued(t *testing.T) // one event, lines, heads, issuer pair, invoice_id set, opening_receivable_id empty
func TestCancellationNote_PublishesCreditNoteIssuedOnce(t *testing.T) // through the cancel settlement; a redelivered settlement event adds none
func TestCreditNoteIssued_OpeningBillNote(t *testing.T) // only when opening notes exist on main: opening_receivable_id set, invoice_id and order_id empty
func TestE2E_CreditNoteByID(t *testing.T) // shape incl. against{kind: invoice}, goods absent; scope 404
```

- [ ] **Step 2–4:** FAIL, implement, record the topic, PASS. **Step 5: Commit** `feat(orders): credit and cancellation notes publish orders.credit_note_issued.v1; read one by id`.

---

### Task 14: The invoices list (1.12)

**Files:**

- Create: `internal/orders/app/query/invoices.go` (+ test), `internal/orders/adapters/{invoice_list_reader_pg.go,sql/invoice_list.sql,invoice_list_explain_integration_test.go}`, `internal/orders/ports/invoices_http.go` (+ `invoice_list_params_test.go`), `cmd/api/orders_invoices_list_e2e_test.go`
- Modify: `internal/orders/ports/http.go`, `internal/orders/app/app.go`, wiring, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`

**Interfaces:**

- Produces:
  - `query.InvoiceListFilter{ Number string; NumberSeq int64; CustomerText string; CustomerLeadID string; IssuedFrom, IssuedTo time.Time /* business days → UTC bounds, as placedRange in app/query/list.go */; Status string /* "", open, overdue, paid, cancelled */; Sort string /* issued_at:desc | issued_at:asc */ }`; `ports.parseInvoiceListFilter(r *http.Request) (query.InvoiceListFilter, error)` (exported to 1.15's exporter as `ParseInvoiceListFilter`); `number` all digits → `NumberSeq`, else upper-cased `Number` exact; both `number` and `customer` given → `400 invalid_filter`; unknown status → `400 invalid_filter`; `sort` outside the two → `400 invalid_sort`.
  - `query.ListInvoicesPageHandler.Handle(ctx, ListInvoicesPageQuery{TenantID, Filter, Scope, Cursor, PageSize}) (pagination.Page[InvoiceRowView], error)`; `InvoiceRowView{ID, Number, IssuedAt, CustomerLeadID, CustomerName, BuyerGSTIN, PlaceOfSupply string /* state code */, TaxablePaise /* subtotal */, CGSTPaise, SGSTPaise, IGSTPaise, RoundOffPaise, GrandTotalPaise, OutstandingPaise int64, DueOn string, Status string /* open|overdue|paid|cancelled */, OrderID}` (the tax columns are plain `orders.invoices` columns already read by the same statement: w1-registers-exports' invoice export reuses this handler, R-S1; the web list shows only some of them); customer text resolves to lead ids through the existing `customerNames.leadFilter` (`app/query/list.go`), lead scope through `leadIDsInScope`.
  - Statement shapes (each gated): base (`idx_orders_invoices_tenant_issued`), customer (`idx_orders_invoices_customer_issued`), number seq (`idx_orders_invoices_number_seq`), number exact (`uq_orders_invoices_number` after parsing the FY and seq from the display; a display that does not parse → empty page), open/overdue (driven by `idx_orders_receivables_tenant_open_issued` joined to invoices by PK), cancelled (driven by the credit notes' cancellation-note unique index joined to invoices), paid (base + join filter), each with and without the `restrict_leads` arm; asc sorts walk the same indexes backward.
  - Route: `GET /api/v1/orders/invoices` (`orders.invoices.read`) → `{items: [InvoiceRowDto], next_cursor}`.
  - Sorts reserved for 3.1 (named in openapi's description): `number`, `grand_total`, `outstanding`, `due_on`, `customer_name`.

- [ ] **Step 1: Write the failing tests**

```go
func TestInvoiceListParams(t *testing.T) // table: number "47" → seq; "inv/26-27/00047" → upper exact; number+customer → invalid_filter; status "x" → invalid_filter; sort "grand_total:desc" → invalid_sort
func TestListInvoices_StatusFromTheReceivable(t *testing.T) // open, overdue (due_on before business day), paid (outstanding ≤ 0), cancelled (cancellation note) — a cancelled one is never open
func TestListInvoices_ScopeNarrows(t *testing.T)
func TestInvoiceList_EveryShapeUsesItsIndex(t *testing.T) // explain, custom + generic, every shape above, restrict_leads arm, both sort directions; no Seq Scan, no Sort over multi-page sets
func TestE2E_InvoicesList(t *testing.T) // filters, cursor paging both directions, customer text, scope
```

- [ ] **Step 2–4:** FAIL, implement, PASS. **Step 5: Commit** `feat(orders): invoices list with number, customer, date and status filters`.

---

### Task 15: Sales documents in the engine; pre-render on issue (1.11 rest)

**Files:**

- Create: `internal/documents/app/sources/{invoice.go,credit_note.go,receipt.go,packing_slip.go}` (+ tests); `internal/documents/templates/{invoice,credit-note,receipt,packing-slip}.gohtml` + goldens; `internal/documents/ports/subscribers/{prerender.go,registration.go}` (+ tests, `replay_safe_test.go`); `cmd/internal/bridges/{documents_orders.go,documents_dispatch.go,documents_customer.go}`; `cmd/api/documents_sales_e2e_test.go`
- Modify: `internal/documents/domain/kind/kinds.go` (four entries), `cmd/api/wire_documents.go`, `cmd/worker/wire_documents.go`, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`

**Interfaces:**

- Consumes: Task 12 invoice by id (snapshot), Task 13 credit note by id, apply credit 2's receipt read (`GET /orders/receipts/{receiptId}`'s query: `ReceiptDto` fields in plan 2 Task 13) and `orders.receipt_recorded.v1`, plan 2's `orders.invoice_issued.v1`, Task 13's event, dispatch's consignment note read (`GET /dispatch/consignment-notes/{id}`'s query), Task 9 `LeadParty` (receipt's customer block).
- Produces:
  - Kinds: `invoice` ("Tax invoice", `orders.invoices.read`, orders lead scope, labels configurable, version 1), `credit-note` ("Credit note" / "Cancellation note" by its kind, same permission and scope, configurable, version 1), `receipt` ("Receipt", `orders.payments.read`, orders scope, not configurable, version = the receipt's version: a cancelled receipt prints a "Cancelled" band in a new rendition), `packing-slip` ("Packing slip", `dispatch.consignment_notes.read`, orders scope, configurable, version = the note's version; `document_not_ready` while the order has no invoice).
  - Content: invoice — seller letterhead from the snapshot (logo/signature files by id), buyer "Bill to" and "Ship to" (the buyer's address), invoice number and date, due date and terms, place of supply (state and code), lines (product, HSN, batch, expiry, mfg, MRP, qty with unit (the tax line's UQC), rate, discount, taxable, GST %, heads), HSN summary from `tax_lines`, totals with round-off and words, bank and UPI (QR when `show_upi_qr`), terms, declaration, "Subject to <jurisdiction> jurisdiction", signatory, `slot "einvoice"` and `slot "eway"` empty. Credit note — against an invoice: parties from that invoice's snapshot and "Against invoice <number> dated <date>"; against an opening bill (`against.kind = opening_bill`, R-S6): seller from the live letterhead (Task 11's `Letterhead`) and buyer from `LeadParty` at the first render (then archived), "Against opening bill <number> dated <date>"; then reason, lines by line and head, totals and words. Receipt — letterhead, received from (customer block), number `RCT-…`, date, amount and words, method and reference, applied to (invoice numbers and amounts) or "Kept on account", signatory; GST note: none (goods, no tax on advances). Packing slip — letterhead, ship-to, invoice and order numbers, lines with batch/expiry/qty from the invoice snapshot, boxes, weight, carrier, docket, dispatch date.
  - Subscribers (typed cqrs, `arch-test:idempotency-via-dedup-ledger`: the rendition key is the ledger): `HandlerPrerenderInvoice` (`orders.invoice_issued.v1`), `HandlerPrerenderCreditNote` (`orders.credit_note_issued.v1`), `HandlerPrerenderReceipt` (`orders.receipt_recorded.v1`): `RenderDocumentHandler` with `Trigger = issued`, the all scope, variant `print` (which archives both files). `document_not_ready` / not found → logged at Warn, return nil; `ErrRendererUnavailable` → return the error (the router retries; the dead letter keeps it). Not replay-safe; pinned in `replay_safe_test.go`.

- [ ] **Step 1: Write the failing tests**

```go
func TestInvoiceSource_MapsTheSnapshot(t *testing.T) // every block, UPI QR only when enabled, words
func TestCreditNoteSource_OpeningBillUsesLiveParties(t *testing.T) // against.kind opening_bill → letterhead + LeadParty, "Against opening bill"; an invoice note never reads LeadParty
func TestTemplates_SalesGolden(t *testing.T) // golden HTML for the four kinds (B2B intra-state CGST+SGST, inter-state IGST, a credit note, a receipt on account, a packing slip of two boxes)
func TestPrerender_IssuedInvoiceArchivesBothFiles(t *testing.T)
func TestPrerender_RendererDownReturnsTheError(t *testing.T)
func TestInvoiceDocument_ReprintAfterEditsIsTheArchivedBytes(t *testing.T) // e2e: issue (pre-render), edit letterhead and the lead, GET → bytes equal the archived object's sha256
func TestE2E_SalesDocuments(t *testing.T) // invoice print 3 pages+ (3 labels), share 1 copy; credit note; receipt; packing slip not ready before invoice → 409 document_not_ready
func TestE2E_SalesDocuments_LeadScope(t *testing.T) // a rep's own customer 200, another's 404 for each kind and for share-link create
```

- [ ] **Step 2–4:** FAIL, implement, PASS. **Step 5: Commit** `feat(documents): tax invoice, credit and cancellation note, receipt and packing slip; archived at issue`.

---

### Task 16: Customer ledger and statement (1.16)

**Files:**

- Create: `migrations/<next>_orders_customer_ledger.sql` (+ migration test); `internal/orders/domain/ledger/{ledger.go,entry.go}` (+ tests); `internal/orders/adapters/{ledger_projector.go,ledger_projector_integration_test.go,sql/ledger.sql,ledger_explain_integration_test.go}`; `internal/orders/app/query/statement.go` (+ test); `internal/orders/ports/statement_http.go`; `internal/documents/app/sources/customer_statement.go`, `templates/customer-statement.gohtml` + golden; `cmd/api/orders_statement_e2e_test.go`
- Modify: `internal/orders/adapters/outbox_writer.go` (the drain calls the projector in the same transaction), the orders aggregates that lack a domain event for a money fact listed below (add an internal event only; no integration topic), `cmd/internal/bridges/documents_orders.go`, `internal/documents/domain/kind/kinds.go`, `api/openapi.yaml`, `docs/BFF_API_CHANGES.md`

**Interfaces:**

- Produces:
  - `ledger.Kind` values and sign (debit = the customer owes more): `invoice` D, `opening` D or C by the opening's sign, `receipt` C (not `order_transfer`), `receipt_cancelled` D, `credit_note` C (against an invoice or an opening bill alike; the narration names which), `cancellation_note` C, `write_off` C, `cheque_payment` C (a cleared cheque's `full` payment), `cheque_return` D, `bounce_charge` D, `refund` D (an order refund), `advance_refund` D, `advance_refund_reversed` C. `transfer_out` and applications post nothing.
  - `ledger.Entry{ ID; CustomerLeadID string; EntryDate time.Time /* the document's business day */; Kind Kind; DocumentKind, DocumentID, Number, Narration string; DebitPaise, CreditPaise int64 }`; `ledger.FromEvents(events []any) []Entry` (pure mapping from the orders domain events of one transaction).
  - Projector: inserts entries `ON CONFLICT (tenant_id, document_kind, document_id, kind) DO NOTHING` and adds each inserted entry's net to `customer_ledger_months` (`INSERT … ON CONFLICT DO UPDATE SET net_paise = net_paise + EXCLUDED.net_paise`), in the writer's transaction. Under plan 2's lock rules the month row is an M row of the customer's P group; the opening import (no P) only inserts and adds (R4: it waits for nothing).
  - `query.CustomerStatementHandler.Handle(ctx, CustomerStatementQuery{TenantID, CustomerLeadID, From, To time.Time, Scope}) (StatementView, error)`: range ≤ 366 days (`validation_failed` `errors.to = ["range_too_long"]`, `from` after `to` → `errors.from = ["after_to"]`); opening = Σ months before `From`'s month + Σ entries of that month before `From`; rows `[From, To]` by `(entry_date, created_at, id)`, at most 5,000 (`ErrStatementTooLong`); running balance; closing; `OpenBills` from the receivables projection (outstanding > 0 today, oldest due first, ≤ 500).
  - `GET /api/v1/orders/customers/{customerLeadId}/statement?from=&to=` (`orders.payments.read`, orders scope, out of scope → `404 customer_not_found`) → `CustomerStatementDto{customer_lead_id, customer_name, from, to, opening_balance_paise, total_debit_paise, total_credit_paise, closing_balance_paise, entries: [{date, kind, document_kind, document_id, number, narration, debit_paise, credit_paise, balance_paise}], open_bills: [{document_kind, document_id, number, date, due_on, amount_paise, outstanding_paise, days_overdue}], as_of}`.
  - Document kind `customer-statement` ("Statement of account", `orders.payments.read`, orders scope, not configurable, `params_key` `"<from>..<to>"`, version = the count of the customer's entries up to `To`, so a back-dated entry renders a new statement).

- [ ] **Step 1: Write the failing tests**

```go
func TestLedger_FromEventsSignsEveryKind(t *testing.T) // table over every kind above; transfer_out and an application → none
func TestLedgerProjector_EveryMoneyWriterPosts(t *testing.T) // integration: one customer through invoice, receipt with an application, a credit note, a cheque cleared then returned with a bounce charge, a write-off, a receipt cancelled, an advance refund and its reversal, an opening bill → Σ ledger = Σ receivables outstanding − customer_credit_to_apply_paise + pending/held receipts (the stored balance), and months sum to entries
func TestLedgerProjector_RedeliveryPostsOnce(t *testing.T)
func TestStatement_OpeningRunningClosing(t *testing.T) // fixed entries across three months: opening at a mid-month From, running balances, closing
func TestStatement_RangeAndRowLimits(t *testing.T) // 367 days → range_too_long; 5,001 rows → ErrStatementTooLong (422 statement_too_long)
func TestLedger_StatementReadsUseTheirIndexes(t *testing.T) // explain custom + generic: months by PK range, entries by idx (tenant, customer, entry_date…) bounded by the range; no Seq Scan
func TestE2E_CustomerStatement(t *testing.T) // shape, scope 404, the PDF renders and a later back-dated receipt makes a new rendition for the same range
```

- [ ] **Step 2–4:** FAIL, implement, PASS. **Step 5: Commit** `feat(orders): customer ledger kept with every money fact; statement and its document`.

---

### Task 17: Heavy verification

- [ ] gofmt, `go build ./...`, `go vet ./...`, `GOLANGCI_LINT_CACHE=$(mktemp -d) task lint`, `task sqlc:check`, `task test:arch`, `task test:int:compile`, then the full integration run (`go test -tags=integration ./...` to a log, `EXIT=0`), including the minio and gotenberg containers.
- [ ] `govulncheck` via `go tool govulncheck ./...` clean with the two new dependencies.
- [ ] Render every kind once from the dev stack (`docker compose up minio gotenberg`) and attach the PDFs' first pages as screenshots to the PR (light check of fonts, ₹, page breaks over 60 lines, three-copy set).
- [ ] The fix wave, then commit `chore(documents): wave 1 documents verified`, with the plan-gate numbers in the message if any changed.
- [ ] Final report names: the follow-ups (1.21 e-way and 1.22 e-invoice fill `slot`s; 1.23 adds the free column; People P-1 adds a PDF purpose and decides scanning; F24 split of the invoice guard reads), and that the web plan's Tasks may start.

---

## Self-review notes (pre-flight amendments, 2026-12-17)

Source: `D:/tmp/product-audit/preflight-w1-documents.md` (71 rows), the controller's pins, and the w3-lists-daily cross-slice rulings X3 and X6.

**Applied (blocking):**

- R-B1: Task 10 removed; sales-rules Go Task 8 owns `inventory.order_stock_reserved.v1` with the printed batch fields.
- R-B2: one orders handler (sales-rules' `HandleReserved`) records held and the allocations in one transaction. `stock_not_allocated` is dropped and the gate is `order_stock_not_held`. Task 12 only reads the rows; sales-rules Go Task 9 creates and writes the table (controller's ruling). The exact columns are in Task 12's Consumes block.
- R-B3: web only. R-B4: the `Content-Disposition` allow-list is in Global Constraints and Task 5.
- R-B5 as pinned: migration and ADR numbers are assigned at merge, and the fixed blocks are gone.
- R-B6: Task 13 owns the credit-note read, with optional `goods` (purchase-stock) and room for `einvoice` (sales-rules Task 23).
- R-B7: web route; the Go BFF notes point at it.

**Applied (should-fix):**

- R-S1: tax columns on `InvoiceRowView`.
- R-S3: plain `buyer_name`, `seller_gstin` and named jsonb keys.
- R-S4: ADR-DOCUMENTS; context count set at merge.
- R-S6: opening-bill credit notes in Tasks 13, 15 and 16.
- R-S7: `drug_licence_number`, the full modify list, and `drug_licence_version_conflict`.
- R-S8: gap table entry.
- R-S10: allocations keyed by `reservation_request_id`.
- R-S11: scope resolved in `ports`.
- R-S14 as corrected: Go cap unchanged; the BFF's X1 cap matches it.
- R-S15: `documents_company.go` is created by Task 8 and modified by Task 11. Lane A2 now waits on Task 5 for that binding.

**Applied (notes):**

- N2: unit column on `printdoc.Line`.
- N11: `InvoiceDto.credit_notes`.
- N12: `customer_not_found` in the code list.
- N15: IAM wording in the spec.

**Notes recorded, no change here:**

- N1: registers' choice. It may read `invoices.customer_lead_id` now that the column exists.
- N4 and N5: compatible as planned.
- N6: registers should read the issued `seller_gstin` column Task 12 adds.
- N8: when w3 plan 9's `crm.lead_licences` lands, `BuyerBlock.DrugLicenceNumbers` should read the valid customer licences. Owner: w3-lists-daily-9. It already shares `common/druglicence` (X3).
- N9: not this slice.
- N14: accepted as the controller's call (spec call 7).

**Cross-slice rulings applied:**

- X3: `internal/common/druglicence` owns `Form`, `Forms`, `ParseForm(s)` and `Validity`; Identity's licences use them (Task 7).
- X6: no editable profile `notes` in Task 9; email and PAN stay.

**Counter-rulings:** none.

**Settled by the controller:**

- `orders.order_batch_allocations` is created and written by sales-rules Go Task 9; Task 12 only reads it.
- N14 (D11: merged copies for Print, first copy for Download and WhatsApp) is accepted as the controller's call.

## Cross-slice hand-overs applied (consolidation)

Consolidation pass, 2026-12-17. Edits made in place:

- Task 4 (item 6): owns `a4-landscape.css` and `render.Page.Orientation` (portrait default, landscape swaps the Gotenberg paper); consumer w4 go-1 Task 4.
- Task 11 (item 6): `query.RenderUnarchivedHandler` renders a template to PDF bytes and stores nothing (no rendition, object or share link); consumer w4 go-1 Task 4.
- Task 13: `orders.credit_note_issued.v1` stays symmetric with w4 go-2 Task 2: whichever lands second carries `seller_membership_id` and `taxable_paise` (ADR 0082 additive, golden updated by that lander).
- Task 12 invoice snapshot columns (`buyer_name`, `buyer_gstin`, `seller_gstin`, `customer_lead_id`) are the ones w1-registers Task 12 reads; registers adds no generated columns.
- ADR number assigned at merge (item 7).
