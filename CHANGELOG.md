# Changelog

## Unreleased

### Docs

- README (en/pt-BR), AI agents (MCP) section: 24 tools now return a preview with `confirmation_token` first; `schedule_update`, `schedule_cancel`, `nfe_correct` and `nfe_settings_update` joined the list. Another token or changed arguments return `CONFIRMATION_INVALID`. Third-party text in MCP results is listed in `_meta["arquivix/untrusted_fields"]`; treat it as data. MCP-only change: REST contract and SDK code unchanged.
- README (en/pt-BR): "First invoice in 5 steps" block for MCP agents. Call `company_fiscal_status` first and follow its new `next_step` (`{ code, message, tools }`, `null` only when nothing is pending; codes `company_blocked`, `company_setup_incomplete`, `certificate_missing`, `certificate_expired`, `invoice_in_review`, `service_code_missing`, `ready_first_invoice`; not in `company_list`/`company_get`; NFS-e only). Also fixes a missing comma in the confirmation paragraph.

## 0.9.0 (2026-12-17)

REST contract unchanged (0.8.0, 150 operations).

### Added

- Webhook signature with timestamp, `ArquivixWebhooks.verifySignatureV1(rawBody, timestamp, signature, secret, { toleranceSeconds, now })`. The verifier checks `X-Arquivix-Timestamp` and `X-Arquivix-Signature-V1: v1=<hex>`, the HMAC-SHA256 of `<timestamp>.<raw body>`. It rejects a timestamp more than 5 minutes (300 s, adjustable) away from the clock in either direction, a header outside `v1=` + 64 lowercase hex, and compares in constant time. Tested with the shared vector (`whsec_test_123`, timestamp `1797528000`).

### Deprecated

- `ArquivixWebhooks.verifySignature` (`@deprecated`): `X-Arquivix-Signature: sha256=<hex>` signs the body only, with no timestamp, so it does not stop replays. The API keeps sending it until 2027-06-30; move to the v1 verifier.

### Docs

- README (en and pt-BR): the AI agents (MCP) section now covers the three ways to connect: sign in with the account (OAuth), the API key in the `Authorization: Bearer` or `X-API-Key` header (never in the URL; start with the test key) and the local program `npx -y arquivix-notas-mcp`. Server name `arquivix`; config for each assistant at <https://notas.arquivix.com/en/connect>.
- README (en and pt-BR): the AI agents (MCP) section now says the agent confirms an action with `confirm: true` plus the `confirmation_token` from the preview, after the person's yes (MCP server change of 2026-12-17; REST contract 0.8.0 and types unchanged).
- README (en and pt-BR): the webhook verification example uses the v1 verifier; the pt-BR README gains that section.

## 0.8.0 (2026-12-04)

Follows the public API contract of `spec/openapi.json` (150 operations; `info.version` 0.8.0).

### Added

- `integrations.connections.update(id, { issueOnPayment })` (`PATCH /integrations/connections/{id}`): what a paid sale does. `false` (the default for a new connection) marks as paid the authorized NFS-e already issued and never issues; `true` issues an invoice per paid sale. Turning it on in live answers `409 ERROR_INTEGRATION_ISSUE_ON_PAYMENT_LOCKED` (Test only for now, Production coming soon). Type `IntegrationConnectionUpdateParams`; `connections.create` takes `issueOnPayment` too.
- `IntegrationConnection.issueOnPayment` and `IntegrationConnection.credentialHints` (last 4 characters of each secret you gave, null when shorter than 12; a secret is never returned whole).
- `IntegrationOperation.paymentMatch` and `IntegrationOperationDetail.paymentMatch` (`matched`, `already_paid`, `ambiguous`, `unmatched`, `undone` or null; type `IntegrationPaymentMatch`, an open string) and `paidInvoiceId`.
- `integrations.payments.listUnmatched({ environment, limit })` (`GET /integrations/payments/unmatched`): payments that marked no invoice, with `candidates` (types `IntegrationUnmatchedPayment`, `IntegrationPaymentCandidate`).
- `integrations.operations.matchPayment(id, { invoiceId })` (`POST /integrations/operations/{id}/match`): say which invoice a payment is for. Errors `409 ERROR_PAYMENT_NOT_PENDING`, `ERROR_PAYMENT_INVOICE_INVALID`, `ERROR_PAYMENT_INVOICE_ALREADY_PAID`; `resolve` and `completeCustomer` of a payment answer `409 ERROR_OPERATION_IS_PAYMENT`. Type `IntegrationMatchPaymentParams`.
- CLI: `integrations on-payment <id> --issue on|off`, `integrations unmatched`, `integrations match <operationId> --invoice <id>`, `integrations connect --issue-on-payment on|off`; `integrations list` shows what a payment does.

### Changed

- `spec/openapi.json` follows the API contract 0.8.0.

## 0.7.0 (2026-12-04)

Follows the public API contract of `spec/openapi.json` (147 operations; `info.version` 0.7.0).

### Added

- `invoices.setPaymentTerms(id, { dueDate, reminder })` (`PUT /invoices/{id}/payment-terms`): due date (YYYY-MM-DD) and payment reminder of one authorized NFS-e; send both, null clears (`reminder` null follows the company). Type `PaymentTermsParams`. Errors `409 ERROR_INVOICE_NOT_PAYABLE` and `422 ERROR_PAYMENT_DUE_DATE_INVALID`.
- `Invoice.paymentDueDate` and `Invoice.paymentReminder`.
- `invoices.list|iterate` take `payment` (`receivable`, `viewed`, `paid`; `INVOICE_PAYMENT_FILTERS`, type `InvoicePaymentFilter`); the overview carries `counts.receivable`.
- `InvoicePix.unavailable` (`{ code, message }` or null, type `InvoicePixUnavailable`): why the note goes without a Pix. The Pix amount is now what the customer pays by the authorized NFS-e.
- `ServiceTaxProfile.inssWithholding`, `inssWithholdingService` and `inssWithholdingWaiver` (11% INSS withheld in Simples Nacional Anexo IV), also accepted when creating or updating a profile; `Applicability.inssWithholding`.
- CLI: `invoices payment-terms <id> --due-date YYYY-MM-DD|none --reminder on|off|company`, `invoices list --payment receivable|viewed|paid`; `invoices pix` tells why a note has no Pix.
- `RevenueSummary.proximo_das`: the next DAS-MEI of a MEI (`vencimento` YYYY-MM-DD, `competencia` YYYY-MM, `adiado_por` `sábado` | `domingo` | `feriado nacional` | null). Always present; null outside the MEI.
- CLI: `companies revenue-summary` prints the next DAS-MEI (due date, competência and why it moved from the 20th).

### Changed

- `spec/openapi.json` follows the API contract 0.7.0; before it, the 0.6.0 regeneration: `MunicipalityAgreement.status` may be `no_national_issuer` (the municipality is not set up for the national issuers, E0039), and the descriptions of `InvoiceCalculation.pendencias` and `MunicipalityAgreement.status` were updated. The SDK passes any status it does not know through unchanged.

## 0.6.0 (2026-12-03)

Follows the public API contract of `spec/openapi.json` (146 operations; `info.version` 0.6.0).

### Added

- Payment reminder to the customer: `companies.getPaymentReminder|setPaymentReminder` (`GET`/`PUT /companies/{id}/payment-reminder`), type `PaymentReminder`. Errors `ERROR_PAYMENT_REMINDER_DAYS_INVALID` and `ERROR_PAYMENT_REMINDER_REPLY_TO_INVALID`.
- External invoices, read only: `externalInvoices.list|iterate|get` (`/external-invoices`, filters `companyId`, `direction`, `year`), type `ExternalInvoice`. Cancelling or replacing one answers `409 ERROR_EXTERNAL_INVOICE_READ_ONLY`.
- `invoices.overview` takes `source` (`arquivix`, `all`, `external`); the answer carries `source` and may list `OverviewExternalItem` lines.
- `companies.revenueSummary` takes `origem` (`todas`, `arquivix`, `externa`); the answer carries `origem` and `faturado_por_origem`.
- Push notices of a signed-in person: `devices.register|remove` (`POST /devices`, `DELETE /devices/{id}`) and `notificationPreferences.get|update` (`/notification-preferences`). An API key gets `403 ERROR_USER_REQUIRED`.
- CLI: `companies payment-reminder get|set`, `external-invoices list|get`, `companies pix-key get|set|remove`, `invoices pix`, `invoices mark-paid|unmark-paid` and `email-preferences get|set --das-mei-reminder on|off`.
- `ExplainedError` (invoice `explainedError`): `tela` (the panel screen where the field is fixed: `nota.cliente`, `nota.servico`, `nota.data`, `empresa`, `empresa.numeracao`, `empresa.certificado` or null) and `onde_corrigir` (where to fix it, in plain Portuguese); `acao` may be `falar_com_suporte`.
- `RevenueSummary.limite_base` (`producao`): the limit fields count only production (`live`) notes.
- CLI: `integrations providers|list|connect|disconnect`. `connect` reads the credentials from a JSON file (`--credentials`, `-` for stdin) and shows the webhook URL and the secrets that come only once; `disconnect` asks for `--yes`.

### Docs

- Every error code is documented as the API answers it, with the `ERROR_` prefix, in `details[].code` too (for example `ERROR_DPS_NUMBER_BELOW_CURRENT`, `ERROR_PACKAGE_TOO_LARGE`, `ERROR_NO_PLAN_ASSIGNED`).
- README: "AI agents (MCP)" section with the one-line connection for Claude Code and Cursor, a sample prompt and the link to the prompt recipes.

## 0.5.0 (2026-12-03)

Follows the public API contract of `spec/openapi.json` (138 operations, 51 webhook events; `info.version` 0.5.0).

### Added

- Revenue summary: `excesso` (`ate_20`, `acima_20` or null), `excesso_efeito` and `aviso_ano_anterior` (Portuguese text or null) for a MEI above the limit (LC 123/2006, art. 18-A, §7º); all three are null outside the MEI.
- Pix, static by the company key, with no automatic reconciliation (a note is marked paid by hand): `companies.getPixKey|setPixKey|deletePixKey` (`/companies/{id}/pix-key`), `invoices.pix|markPaid|unmarkPaid` (`GET /invoices/{id}/pix`, `POST` and `DELETE /invoices/{id}/paid`).
- E-mail preferences (`GET`/`PUT /email-preferences`, `dasMeiReminder`): `emailPreferences.get|update`.
- Invoice fields: `ExplainedError`, `Pendency`, `viewedAt`, `paidAt`, `OverviewCounts.viewed|paid` in the generated types.
- Webhook event `nfse.invoice.viewed`.

### Changed

- `serviceCodes.suggest` is part of the contract now; it is no longer a preview.

## 0.4.0 (2026-12-03)

Updates the SDK to the public API contract 0.4.0 (`spec/openapi.json`, 129 operations, 50 webhook events).

### Added

- `companies.revenueSummary(id, { year })` (`GET /companies/{id}/revenue-summary`): revenue of the year against the limit of the regime, month by month, with top customers and services. CLI: `arquivix companies revenue-summary <id> --year 2026`.
- NF-e and NFC-e (homologação only for now): `invoices.create` and `invoices.calculate` accept `type: "nfe" | "nfce"`; `invoices.validate`, `resubmit`, `correct`, `discard`, `sync`, `eventXml`, `numbering`, `numberGaps`, `getByExternalId`; `invoices.inutilizations.create|list|iterate|xml`; `companies.getNfeSettings` / `updateNfeSettings`.
- CT-e (homologação only for now): new `cte` resource with `create`, `list`, `iterate`, `get`, `events`, `readiness`, `resubmit`, `sync`, `cancel`, `correct`, `discard`, `pdf`, `xml`, `eventXml`.
- `companies.dpsSequence.check` / `confirm`, `certificates.procurador`, `integrations.operations.listPending|get|resolve|ignore`.
- New optional filters: `invoices.list({ type, origin })`, `invoices.pdf(id, { layout })`, `schedules.list|listRuns({ type })`, `companies.serviceFavorites.list(id, { kind })`, `webhooks.deliveries.list({ invoice_id, document_id, event_type, status })`.
- `WEBHOOK_EVENTS` has the 50 events of the contract (`nfe.*`, `nfce.*`, `cte.*`).
- Preview, outside the contract: `serviceCodes.suggest(q, { companyId })` for `GET /service-codes/suggest`. The route is not published yet and may answer `404` until it is.
- `README.pt-BR.md`.

### Changed

- `invoices.cancel` also takes the NF-e/NFC-e body and then returns `Nfe`.
- Generated types follow the contract: `CustomerAddress` lost `country` and `municipalityCode` and gained `cityCode`, `complement`, `district`, `number`; every field but `complement` is now required.

## 0.3.0 (2026-11-24)

Updates the SDK to the public API contract 0.3.0 (`spec/openapi.json`, 94 operations).

### Breaking

- Plan slugs: `developer`, `growth`, `scale` and `volume` are gone; they are now `free`, `solo`, `equipe`, `empresa`, `escala`.
- `invoices.create` with `options.type` `SCHEDULE` (and the new `RECURRING`) returns a `Schedule` (snake_case), not an `Invoice`. The method is overloaded by `options.type`; use `isSchedule()` when it is not known.
- `credits.balance()`: removed `overageUnits` and `overageAmountCents`; added `planRemaining` and `avulsoBalance` (`balance` includes the loose notes). `tenantId` is no longer returned.
- `billing.plan()`: removed `usage.overage_units` and `usage.overage_amount_cents`; added `usage.avulso_balance` and `subscription.stripe_portal_available`, `stripe_subscription`, `pix_subscription`. A workspace without plan answers `404` `ERROR_NO_PLAN_ASSIGNED`.
- Credit purchase preview is `credits.previewPurchase(units)` (`GET /credits/purchase/preview`).
- Types follow the contract exactly (see `src/types/openapi.ts`): the `Invoice` fields `documentsReadyAt`, `documentsStatus`, `emailStatus`, `lastEmailStatus`, `stage`; 12 webhook events (`nfse.invoice.taker_rejected` added); `Webhook.environment`; `webhooks.test()` returns `{ sent: false, error, statusCode }` on a failed delivery.
- A test key can no longer manage live webhooks, and webhook URLs on private networks are refused (API behavior).

- `companies.invoicePackage.summary()`: `total` is now a decimal string such as `"1234.50"` (was a number).
- `companies.update()`: `taxId` was removed from the params (the CNPJ cannot be changed).
- `nfseNumber`, `dpsNumber` and `DpsSequence.lastNumber` are integers (int64, at least 1).
- `invoices.sendEmail` and `imports.emit` send no body when there are no params; `invoices.batch` error `details` can be an array of issues or an object.

### Added

- Resources: `customers`, `cnpj`, `schedules`, `imports`, `integrations` (providers, connections, operations), `fiscalPortal`.
- Under `companies`: `accountantPackage`, `invoicePackage` (summary and ZIP), `dpsSequence`, `fiscalProfiles`, `serviceTaxProfiles`, `serviceFavorites`.
- `invoices.substitute`, `invoices.overview`, `invoices.review`; `invoices.list({ customerTaxId })`; `invoices.sendEmail(id, { email })`.
- Request fields: `RECURRING` with `recurrence`, `purchaseOrder`, `notes`, `customer.foreign`, `service.fiscal`.
- CLI: `cnpj`, `customers`, `schedules`, `imports`, `package`, `credits preview`, `invoices substitute|overview|review`, `invoices list --customer-tax-id`, `invoices email --to`.
- `User-Agent: arquivix-notas-node/<version>` on every request; `PUT` in the transport.
- Public plan endpoints `plans.list({ cycle })` and `plans.get(slug, { cycle })` (`GET /plans`, `GET /plans/{slug}`, no API key); they return `PlanPrice` (`monthlyEquivalentCents`, `chargeTotalCents`, ...). `PlanQuote` is now an alias of it.
- Nullable fields in the contract: `Company` (`tradeName`, `address*`, `municipalReg`, `defaultServiceCode`, tax rates), `Invoice` (`emailStatus`, `lastEmailStatus`, `cancellationReason`, `portalFlag`, `customerSnapshot`) and `invoices.calculate` (`classification`, `applicability`, `calculation`).
- `spec/openapi.json` (vendored contract), `scripts/gen-types.mjs` (`yarn gen:types`) and `test/contract/coverage.test.ts` (every operationId must be implemented and hit the contract's method and path).
- GitHub Actions: `ci.yml` (lint, typecheck, test, build on Node 18, 20, 22) and `publish.yml` (tag `v*`, npm with provenance).

### Changed

- `companies.remove` and `customers.remove` resolve to the response `data` (`null` or an object).
- `TaxRegime` accepts `Lucro Presumido` and `Lucro Real` as in the contract.

## 0.2.0

First contract the SDK was written for.
