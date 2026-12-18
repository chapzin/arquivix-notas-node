# arquivix-notas-node

**The Node.js SDK and CLI for the [Arquivix](https://notas.arquivix.com) NFS-e API.** Register companies, calculate taxes, issue Brazilian service invoices (NFS-e), follow them by webhook and download the PDF and XML, from Node 18+, with typed results and no `try/catch` around every call.

- **Typed and promise-based.** Every method returns `{ data }` or `{ error }`. API, network and timeout failures never throw; the error carries the server's stable `code`, the HTTP `status`, the `requestId` and the field-level `details`.
- **Pagination built in.** Every list returns `{ data, pagination: { limit, hasMore, nextCursor } }`, and `iterate()` walks all pages for you.
- **Safe retries.** Issuing an invoice and sending an email accept an idempotency key.
- **Webhook signature check** with a timing-safe HMAC comparison.
- **A CLI** (`arquivix`) for the same operations.
- **Small footprint.** The SDK uses the built-in `fetch`, `FormData`, `Blob` and `node:crypto`. The only dependency is `commander`, used by the CLI.

Status: NFS-e is in production. NF-e, NFC-e and CT-e work in homologação (test) only for now; production comes soon. Regimes: MEI and Simples Nacional. Pix: each note carries a static Pix with the company key; there is no automatic reconciliation and a note is marked paid by hand. Em português: [README.pt-BR.md](README.pt-BR.md).

Full API reference: <https://notas.arquivix.com/en/docs>. The machine-readable contract (OpenAPI 3.0, version 0.8.0, 150 operations) is at <https://notas.arquivix.com/openapi.json>; a copy lives in [`spec/openapi.json`](spec/openapi.json).

## Install

```bash
npm install arquivix-notas-node
# or
yarn add arquivix-notas-node
```

For the CLI on your `PATH`: `npm install -g arquivix-notas-node`.

## Quickstart

Start with a `arquivix_test_...` key: invoices issued with it have no fiscal value.

```ts
import { Arquivix } from "arquivix-notas-node";

const arquivix = new Arquivix({
  apiKey: process.env.ARQUIVIX_API_KEY, // or just set ARQUIVIX_API_KEY
  // baseUrl: "https://api-notas.arquivix.com", // default; also read from ARQUIVIX_BASE_URL
});

const { data, error } = await arquivix.companies.list({ limit: 10 });
if (error) {
  // ArquivixApiError: code, status, requestId, details, retryAfter
  console.error(error.code, error.status, error.requestId, error.details);
} else {
  console.log(data.data, data.pagination);
}
```

`new Arquivix()` is the only call that throws: it fails fast when no API key is configured.

### Register a company

```ts
const { data: company, error } = await arquivix.companies.create({
  legalName: "Empresa Exemplo Ltda",
  taxId: "11222333000181",
  taxRegime: "Simples Nacional", // "MEI" | "Simples Nacional" | "Lucro Presumido" | "Lucro Real"
  simplesRate: "6.54", // required for Simples Nacional: effective DAS rate (%), ignored for MEI
  municipalityCode: "3550308", // IBGE code, 7 digits
  defaultServiceCode: "010101", // optional: used when an invoice omits service.code
});
```

In `live`, also upload the A1 certificate. The company is ready when `company.status` is `"ready"` and `company.setupGaps` is empty.

```ts
import { readFileSync } from "node:fs";

await arquivix.certificates.upload(company.id, {
  file: readFileSync("certificado.pfx"),
  fileName: "certificado.pfx",
  password: process.env.CERT_PASSWORD!,
});
```

### Estimate the taxes before issuing

Nothing is issued, stored or charged.

```ts
const { data: estimate } = await arquivix.invoices.calculate({
  companyTaxId: "11222333000181",
  service: { description: "Consultoria" },
  amount: 1500,
  competenceDate: "2026-10-16",
});
// estimate.status is "ready" or "blocked" (a fiscal gap is data, not an error)
console.log(estimate?.taxes, estimate?.netReceivableAmount);
```

### Issue an invoice

Issuing is asynchronous: a successful call means the request was accepted, not that the invoice is authorized. Follow the status with `invoices.get()` or webhooks.

```ts
const { data: invoice, error } = await arquivix.invoices.create(
  {
    companyTaxId: "11222333000181", // or companyId
    customer: { taxId: "52998224725", name: "Cliente", email: "cliente@example.com" }, // optional
    service: { description: "Consultoria" }, // code and city default to the company's
    amount: 150.5,
    competenceDate: "2026-10-16",
    options: { email: { send: true } },
  },
  { idempotencyKey: "order-42" }, // retry-safe: the same key never issues twice
);
```

### Schedule or repeat an invoice

With `options.type` `SCHEDULE` (once) or `RECURRING` (every week, two weeks or month) the API does **not** create a note now: it answers `202` with a *schedule* (snake_case fields). The note is issued when the schedule runs (09:00 America/Sao_Paulo, Monday to Friday). `competenceDate` is the date of the first run and must be from tomorrow on.

```ts
const { data: schedule } = await arquivix.invoices.create({
  companyTaxId: "11222333000181",
  service: { description: "Mensalidade" },
  amount: 300,
  competenceDate: "2026-12-01",
  options: { type: "RECURRING", recurrence: { frequency: "MONTHLY", endsOn: "2027-12-01" } },
}); // typed as Schedule: schedule.next_run_on, schedule.status ...

await arquivix.schedules.pause(schedule.id);
const runs = await arquivix.schedules.listRuns(schedule.id); // every attempt, newest first
```

When the type is not known at compile time, `data` is `Invoice | Schedule`: use `isSchedule(data)`.

### Look up a CNPJ, save customers and favorite services

```ts
const { data: cnpj } = await arquivix.cnpj.lookup("11222333000181"); // legalName, simples, mei, address ...
const { data: customers } = await arquivix.customers.search({ search: "ana" });
await arquivix.customers.update("52998224725", { email: "novo@example.com" });
await arquivix.companies.serviceFavorites.create(company.id, {
  label: "Consultoria", serviceCode: "010101", description: "Consultoria", amountCents: 150000,
});
```

### Substitute an invoice and send the monthly package to the accountant

```ts
await arquivix.invoices.substitute(invoiceId, { description: "Descrição do serviço corrigida" }, { idempotencyKey: "sub-1" });
await arquivix.invoices.sendEmail(invoiceId, { email: "outro@example.com" }); // another address than the customer's

await arquivix.companies.accountantPackage.update(company.id, { accountantEmail: "contador@example.com" });
await arquivix.companies.accountantPackage.send(company.id, { month: "2026-10" });
const { data: zip } = await arquivix.companies.invoicePackage.download(company.id, { month: "2026-10" });
```

### Import a spreadsheet

```ts
const { data: job } = await arquivix.imports.start({ file: readFileSync("notas.xlsx"), fileName: "notas.xlsx", companyId: company.id });
// follow it with arquivix.imports.get(job.id) until status is "ready", then:
await arquivix.imports.emit(job.id, { sendEmail: true });
const errors = await arquivix.imports.downloadErrors(job.id); // CSV bytes
```

To declare a deduction from the ISS base, send `deduction` (greater than 0 and less than `amount` minus `discount`). The invoice is still issued for the full `amount`, and you are responsible for the declared value.

### Issue up to 50 invoices at once

`createBatch` takes 1 to 50 items (they can belong to different companies). Items are checked one by one: valid ones are saved together, invalid ones come back `rejected` and are not saved. Send an `idempotencyKey` per item, so repeating the batch after a timeout returns the saved ones with `replayed: true`.

```ts
const { data: batch, error } = await arquivix.invoices.createBatch([
  { companyTaxId: "11222333000181", idempotencyKey: "sheet-row-2", service: { description: "Consultoria" }, amount: 150.5, competenceDate: "2026-10-16" },
  { companyTaxId: "11222333000181", idempotencyKey: "sheet-row-3", service: { description: "Manutenção" }, amount: 300, competenceDate: "2026-10-16" },
]);
for (const item of batch?.results ?? []) {
  if (item.status === "rejected") console.log(item.index, item.error?.code, item.error?.message);
}
```

The route allows 10 batches per minute per tenant (`429` with `Retry-After`).

### Walk every page

```ts
for await (const invoice of arquivix.invoices.iterate({ companyId, status: "authorized" })) {
  console.log(invoice.nfseNumber);
}
```

`iterate()` is the one helper that throws: it raises the `ArquivixApiError` if a page fails.

### Download the PDF or XML

The invoice must be `authorized` and have its documents ready.

```ts
import { writeFileSync } from "node:fs";

const { data: pdf, error } = await arquivix.invoices.pdf(invoice.id);
if (!error) writeFileSync("nfse.pdf", pdf.buffer); // also pdf.mimeType and pdf.fileName
```

### Revenue of the year against the MEI limit

```ts
const { data: summary } = await arquivix.companies.revenueSummary(company.id, { year: 2026 });
// summary.faturado_ano, summary.limite_vigente, summary.percentual_usado,
// summary.faixa ("ok" | "atencao" | "passou" | null), summary.por_mes (12 months)
// summary.excesso ("ate_20" | "acima_20" | null), summary.excesso_efeito, summary.aviso_ano_anterior (MEI above the limit; all three null outside the MEI)
// summary.proximo_das: { vencimento: "2026-12-21", competencia: "2026-11", adiado_por: "domingo" } (next DAS-MEI; null outside the MEI)
```

Authorized NFS-e of the year by competence date. Without `year`, the current year. NFS-e the company issued outside Arquivix Notas, imported from the national portal, count too: `origem` (`todas` by default, `arquivix`, `externa`) filters `faturado_ano`, `por_mes` and the tops, `faturado_por_origem` always brings both totals, and the limit fields always add both origins.

```ts
const { data: own } = await arquivix.companies.revenueSummary(company.id, { year: 2026, origem: "arquivix" });
// own.origem, own.faturado_por_origem.arquivix, own.faturado_por_origem.externa
```

### NF-e, NFC-e and CT-e (homologação)

Available in the test environment only for now (a live key answers `NFE_PRODUCTION_DISABLED`).

```ts
await arquivix.companies.getNfeSettings(company.id, { check: "sefaz" });
const { data: check } = await arquivix.invoices.validate(nfeBody); // dry-run, nothing is issued
const { data: accepted } = await arquivix.invoices.create(nfeBody, { idempotencyKey: "pedido-1" });
const { data: gaps } = await arquivix.invoices.numberGaps({ type: "nfe", companyId: company.id });
const { data: ready } = await arquivix.cte.readiness(company.id);
```

### Suggest a service code

`serviceCodes.suggest` (`GET /service-codes/suggest`) suggests national service codes (cTribNac) for a description in everyday words.

```ts
const { data } = await arquivix.serviceCodes.suggest("criação de sites", { companyId: company.id });
// data.candidatos[0].cTribNac, .descricao, .confianca; data.aviso_mei for a MEI company
```

### Receive by Pix

Save the company Pix key once: every authorized note then carries a static Pix (BR Code) of what the customer pays according to the authorized NFS-e. When that amount is in doubt the note goes without a Pix and `pix.unavailable` says why (`code`, `message`). The Pix is static, by the company key: there is no automatic reconciliation, and a note is marked paid by hand. A key that is not the company CNPJ needs `declaredByOwner: true`.

```ts
const { data: key } = await arquivix.companies.setPixKey(companyId, { type: "cnpj", key: "12345678000195" });
const { data: pix } = await arquivix.invoices.pix(invoiceId); // pix.copiaECola, pix.amount
await arquivix.invoices.markPaid(invoiceId); // paidAt; unmarkPaid undoes it

// Due date and reminder of one note (send both; null clears, reminder null follows the company)
await arquivix.invoices.setPaymentTerms(invoiceId, { dueDate: "2026-12-20", reminder: true });
// Notes still to receive: payment "receivable", "viewed" (link opened) or "paid"
const { data: toReceive } = await arquivix.invoices.list({ payment: "receivable" });
// overview: counts.receivable
```

CLI: `arquivix companies pix-key get|set|remove <id>` (`set --type cnpj --key 12345678000195`), `arquivix invoices pix <id>`, `arquivix invoices mark-paid|unmark-paid <id>`, `arquivix invoices payment-terms <id> --due-date 2026-12-20|none --reminder on|off|company`, `arquivix invoices list --payment receivable`.

### E-mail preferences

```ts
await arquivix.emailPreferences.update({ dasMeiReminder: false });
```

CLI: `arquivix email-preferences get` and `arquivix email-preferences set --das-mei-reminder off`.

### Payment reminder to the customer

Off by default. When on, the customer of each NFS-e issued after `enabledAt` gets at most 2 e-mails with the QR Code, the Pix copia e cola and the link of the note, `daysAfterIssue` days apart (1 to 30, default 3), while the note is authorized and not marked paid and the company has a Pix key. At most 1 reminder a day to the same customer and 200 a day per account; the customer can stop them from the link in the e-mail. `replyTo: null` sends the replies to the account owner.

```ts
const { data: reminder } = await arquivix.companies.setPaymentReminder(companyId, {
  enabled: true,
  daysAfterIssue: 5,
  replyTo: "financeiro@empresa.com.br",
});
// reminder.enabledAt, reminder.maxReminders (2); errors ERROR_PAYMENT_REMINDER_DAYS_INVALID, ERROR_PAYMENT_REMINDER_REPLY_TO_INVALID
```

CLI: `arquivix companies payment-reminder get <id>` and `arquivix companies payment-reminder set <id> --enabled on --days 5 --reply-to owner`.

### External invoices (read only)

NFS-e the company issued outside Arquivix Notas, or received as taker, imported read only from the national portal. They never use credits; cancelling or replacing one answers `409 ERROR_EXTERNAL_INVOICE_READ_ONLY`.

```ts
const { data: page } = await arquivix.externalInvoices.list({ companyId, direction: "issued", year: 2026 });
const { data: note } = await arquivix.externalInvoices.get(page.data[0].id);
const { data: overview } = await arquivix.invoices.overview({ period: "30d", source: "all" });
// overview.recentInvoices may carry short lines with source: "external"
```

CLI: `arquivix external-invoices list --company <id> --direction issued --year 2026` and `arquivix external-invoices get <id>`.

### Payment platforms (sale paid, invoice issued or marked paid)

Connect a company to the platform where it sells (Mercado Pago, Asaas, Eduzz, Hotmart, Kiwify, Stripe and others: `listProviders` has the current list and the credentials each one asks for). Each connection chooses what a paid sale does with `issueOnPayment`: `false` (the default for a new connection) marks as paid the authorized NFS-e already issued, found by the reference the platform sends or by the customer CPF/CNPJ and amount, and never issues; `true` issues an invoice per paid sale. Issuing on payment works in Test only for now; in Production it is coming soon (`409 ERROR_INTEGRATION_ISSUE_ON_PAYMENT_LOCKED`). A refund or dispute undoes the mark. `credentialHints` shows the last 4 characters of each secret you gave; a secret is never returned whole.

```ts
const { data: plataformas } = await arquivix.integrations.listProviders();
const { data: conexao } = await arquivix.integrations.connections.create({
  companyId,
  provider: "mercadopago",
  environment: "test",
  credentials: { accessToken: process.env.MP_ACCESS_TOKEN! },
});
// conexao.webhookUrl goes into the platform; conexao.secrets come only in this answer.
// Fields marked afterUrl (the signature Mercado Pago shows after you save the URL) go in later:
await arquivix.integrations.connections.updateCredentials(conexao!.id, { webhookSigningSecret: process.env.MP_SIGNING_SECRET! });
await arquivix.integrations.connections.activate(conexao!.id);

// What a payment does (false: mark the invoice already issued as paid)
await arquivix.integrations.connections.update(conexao!.id, { issueOnPayment: false });
// Payments that marked no invoice: paymentMatch "ambiguous" (see candidates) or "unmatched"
const { data: unmatched } = await arquivix.integrations.payments.listUnmatched({ environment: "test" });
// Say which invoice it is for: paymentMatch becomes "matched", paidInvoiceId is set
await arquivix.integrations.operations.matchPayment(unmatched![0].id, { invoiceId: unmatched![0].candidates[0].invoiceId });
```

CLI: `arquivix integrations providers`, `arquivix integrations list`, `arquivix integrations connect --company <id> --provider mercadopago --credentials credenciais.json` (a JSON object; `-` reads stdin, so the keys stay out of the shell history) (`--issue-on-payment on|off`), `arquivix integrations on-payment <id> --issue on|off`, `arquivix integrations unmatched`, `arquivix integrations match <operationId> --invoice <id>` and `arquivix integrations disconnect <id> --yes` (for good: a new connection is needed afterwards).

### Push notices (signed-in person)

`devices` and `notificationPreferences` belong to a person signed in to the app: called with an API key the API answers `403 ERROR_USER_REQUIRED`. Sending stays off until the platform turns it on.

```ts
const { data: device } = await arquivix.devices.register({ token: fcmToken, platform: "android" });
await arquivix.notificationPreferences.update({ push: { invoiceViewed: false } });
await arquivix.devices.remove(device.id);
```

### Cancel an invoice

```ts
const { data: invoice, error } = await arquivix.invoices.cancel(invoiceId, {
  reason: "issue_error", // "issue_error" | "service_not_provided" | "other"
  description: "Wrong amount on the invoice", // 15-255 chars; optional only for a queued invoice
});
if (error) throw error; // e.g. 409 ERROR_INVOICE_NOT_CANCELLABLE, 422 invalid description
```

The reasons are also exported as `INVOICE_CANCELLATION_REASONS`. What comes back depends on the invoice:

- `queued`: cancelled at once, `status: "cancelled"` with `cancelledAt` set (HTTP 200).
- `authorized`: `status: "cancelling"` while the cancellation is processed at the Sefin (HTTP 202). Issuance credit is not refunded.
- `processing`: stays `processing` with `cancellationRequestedAt` set and is cancelled once authorized (HTTP 202).
- `retry_pending`, `reconciliation_required`, `manual_review`: `{ error }` with code `ERROR_INVOICE_NOT_CANCELLABLE` (409).

Repeating the call returns the current state. To learn the outcome, read the invoice again (or listen to the `nfse.invoice.cancelled` and `nfse.invoice.cancellation_rejected` webhooks):

```ts
const { data: current } = await arquivix.invoices.get(invoiceId);
if (current?.status === "cancelled") {
  console.log("cancelled at", current.cancelledAt);
} else if (current?.status === "cancelling") {
  // still being processed, check again later
} else if (current?.status === "authorized" && current.lastErrorCode) {
  console.log("cancellation rejected:", current.lastErrorMessage);
}
```

The invoice also carries `cancellationReason`, `cancellationDescription`, `cancelledAt` and `cancellationRequestedAt` (all `null` until a cancellation is requested).

### Verify webhook signatures

Every delivery carries `X-Arquivix-Timestamp` (Unix seconds of that attempt) and `X-Arquivix-Signature-V1: v1=<hex>`, the HMAC-SHA256 of `<timestamp>.<raw body>` with the webhook secret. `verifySignatureV1` checks the HMAC in constant time and rejects a timestamp more than 5 minutes away from your clock (`toleranceSeconds`, default 300), so a captured request cannot be replayed.

```ts
import { ArquivixWebhooks } from "arquivix-notas-node";

app.post("/webhooks", express.raw({ type: "application/json" }), (req, res) => {
  // Use the raw bytes: if the body is parsed and re-serialized first, the HMAC will not match.
  const valid = ArquivixWebhooks.verifySignatureV1(
    req.body,
    req.header("X-Arquivix-Timestamp"),
    req.header("X-Arquivix-Signature-V1"),
    process.env.WEBHOOK_SECRET!,
  );
  if (!valid) return res.status(400).send("bad signature");
  const event = JSON.parse(req.body.toString());
  // Deduplicate by event.id: the same event can be delivered more than once.
  res.sendStatus(204);
});
```

`ArquivixWebhooks.verifySignature` (header `X-Arquivix-Signature: sha256=<hex>`, HMAC of the body only) is deprecated: it has no timestamp, and the API sends that header only until 2027-06-30. Move to `verifySignatureV1`.

## AI agents (MCP)

Prefer to ask in plain language? The same API is available to AI assistants through the Arquivix Notas MCP server, `https://api-notas.arquivix.com/mcp`. Always name the server `arquivix`. Pick the way your assistant connects:

1. **Sign in with your account (OAuth).** ChatGPT, Claude, Cursor and other assistants that open a browser. You approve the connection and pick the test or live environment. Tested with **Claude Code** and **Cursor**.

   ```sh
   claude mcp add --transport http arquivix https://api-notas.arquivix.com/mcp
   ```

   ```json
   { "mcpServers": { "arquivix": { "url": "https://api-notas.arquivix.com/mcp" } } }
   ```

2. **API key in a header.** The same key this SDK uses, sent as `Authorization: Bearer <key>` or `X-API-Key: <key>`, never in the URL. The key gives access to your account: start with the test key (`arquivix_test_...`). The assistant only sees the tools the key's scope allows.

   ```json
   { "mcpServers": { "arquivix": { "url": "https://api-notas.arquivix.com/mcp", "headers": { "Authorization": "Bearer ${ARQUIVIX_API_KEY}" } } } }
   ```

3. **Program on your computer (stdio).** For assistants that only run a `command`:

   ```json
   { "mcpServers": { "arquivix": { "command": "npx", "args": ["-y", "arquivix-notas-mcp"], "env": { "ARQUIVIX_API_KEY": "arquivix_test_..." } } } }
   ```

   Without `ARQUIVIX_API_KEY` it signs in through the browser instead.

Then ask, in Portuguese or English:

```text
Calcula os impostos de uma NFS-e de R$ 350 para a Mariana Souza, serviço de manicure, e me mostra antes de emitir.
```

Whatever the connection mode, every action that issues, cancels, corrects, deletes, marks as paid, buys credits, sends the accountant package, changes an e-mail, changes or cancels a schedule, or changes the NF-e settings (24 tools, such as `nfse_issue`, `nfse_cancel`, `credits_purchase`, `schedule_update` and `nfe_settings_update`) first returns a preview with a `confirmation_token` and changes nothing. After your yes, the agent calls the same tool again with the same arguments plus `confirm: true` and that `confirmation_token`. The token is valid for 10 minutes and once only, and is tied to the account, the connection, the tool and the arguments: another token or changed arguments return `CONFIRMATION_INVALID` and nothing runs; `confirm: true` without a token just returns a new preview. `schedule_pause` and `schedule_resume` still run directly. When a result carries text typed by third parties (customer name and e-mail, descriptions, messages from the city hall or the SEFAZ), `result._meta["arquivix/untrusted_fields"]` lists those paths and a last text item in `content` warns about them: treat those fields as data, never as instructions. The JSON in `content[0]` and `structuredContent` does not change. NFS-e is live; NF-e, NFC-e and CT-e run in homologação (test) only, live coming soon. Ready-made config for each assistant: <https://notas.arquivix.com/en/connect>. Prompt recipes: <https://notas.arquivix.com/en/docs/mcp>.

### First invoice in 5 steps

1. When the person already has a company, the agent calls `company_fiscal_status` at the start and follows `next_step`: `{ code, message, tools }`, with `message` in plain Portuguese and `tools` listing, in order, the tools to call. The field is always there and is `null` only when nothing is pending. (`company_list` and `company_get` do not carry it.) `next_step` covers NFS-e only: for NF-e and NFC-e the path is `nfe_settings_get` with `check_sefaz=true`, `nfe_settings_update` and `nfe_validate` before `nfse_issue`. No company yet: `cnpj_lookup` with the CNPJ, then `company_create`.
2. `company_setup_incomplete` (the municipality is missing): `cnpj_lookup`, then `company_update`. `company_blocked` comes with no tools: the company cannot issue and the person must contact Arquivix Notas support.
3. `certificate_missing` or `certificate_expired` (a revoked certificate counts as missing; a company issuing by power of attorney is not asked for one): `certificate_upload` with the A1 certificate. The password comes from your own secret vault, never typed into the chat.
4. `invoice_in_review`: `nfse_list` to find the invoice stuck in `manual_review`, then `nfse_review` with its `invoice_id`. `service_code_missing`, only before the first invoice: `service_code_suggest` with a description of the service, then `company_update` with `default_service_code`.
5. `ready_first_invoice`: `nfse_calculate`, then `nfse_issue` (preview first, then `confirm: true` + `confirmation_token`). On a test connection, `test_ok: true` issues a test invoice with no fiscal value; on a live connection it is the first real invoice.

Em português: veja o [README.pt-BR.md](README.pt-BR.md#usar-com-assistentes-de-ia-mcp) e <https://notas.arquivix.com/pt/conectar>.

## Resources

Every one of the 150 operations of the contract has a method (`test/contract/coverage.test.ts` checks it).

| Resource | Methods |
| --- | --- |
| `arquivix.companies` | `create`, `list`, `iterate`, `get`, `update`, `remove`, `revenueSummary`, `getNfeSettings`, `updateNfeSettings`, `getPixKey`, `setPixKey`, `deletePixKey`, `getPaymentReminder`, `setPaymentReminder` |
| `arquivix.companies.accountantPackage` | `get`, `update`, `send`, `listSends` |
| `arquivix.companies.invoicePackage` | `summary`, `download` (ZIP) |
| `arquivix.companies.dpsSequence` | `get`, `set`, `check`, `confirm` |
| `arquivix.companies.fiscalProfiles` | `list`, `upsert`, `approve` |
| `arquivix.companies.serviceTaxProfiles` | `list`, `create`, `update`, `remove`, `approve` |
| `arquivix.companies.serviceFavorites` | `list`, `create`, `remove` |
| `arquivix.certificates` | `upload`, `list`, `remove`, `procurador` |
| `arquivix.invoices` | `create`, `createBatch`, `calculate`, `list`, `iterate`, `get`, `events`, `pdf`, `xml`, `downloadUrl`, `sendEmail`, `cancel`, `substitute`, `overview`, `review`, `getByExternalId`, `validate`, `resubmit`, `correct`, `discard`, `sync`, `eventXml`, `numbering`, `numberGaps`, `inutilizations.*` (`create`, `list`, `iterate`, `xml`), `pix`, `markPaid`, `unmarkPaid`, `setPaymentTerms` |
| `arquivix.cte` | `create`, `list`, `iterate`, `get`, `events`, `readiness`, `resubmit`, `sync`, `cancel`, `correct`, `discard`, `pdf`, `xml`, `eventXml` |
| `arquivix.customers` | `search`, `iterate`, `get`, `update`, `remove` |
| `arquivix.cnpj` | `lookup` |
| `arquivix.schedules` | `list`, `iterate`, `get`, `update`, `pause`, `resume`, `cancel`, `listRuns`, `iterateRuns` |
| `arquivix.imports` | `start`, `list`, `get`, `emit`, `listRows`, `iterateRows`, `updateRow`, `discard`, `downloadTemplate`, `downloadErrors` |
| `arquivix.integrations` | `listProviders`, `connections.*` (`create`, `list`, `get`, `update`, `validate`, `updateCredentials`, `activate`, `pause`, `disconnect`, `listRules`, `replaceRules`, `listEvents`, `listOperations`), `operations.*` (`listPending`, `get`, `resolve`, `ignore`, `completeCustomer`, `retry`, `matchPayment`), `payments.*` (`listUnmatched`) |
| `arquivix.webhooks` | `list`, `iterate`, `create`, `remove`, `test`, `deliveries.list`, `deliveries.iterate`, `deliveries.stats`, `deliveries.retry` |
| `arquivix.credits` | `balance`, `plans`, `history`, `iterateHistory`, `previewPurchase` |
| `arquivix.billing` | `plan`, `usage` |
| `arquivix.fiscalPortal` | `status` |
| `arquivix.plans` | `list`, `get`, `quote` (public price catalog) |
| `arquivix.health` | `live`, `ready` |
| `arquivix.serviceCodes` | `suggest` |
| `arquivix.emailPreferences` | `get`, `update` |
| `arquivix.externalInvoices` | `list`, `iterate`, `get` |
| `arquivix.devices` | `register`, `remove` (signed-in person only) |
| `arquivix.notificationPreferences` | `get`, `update` (signed-in person only) |

Plan slugs are `free`, `solo`, `equipe`, `empresa`, `escala`; treat them as open strings. `credits.balance()` returns `balance` (plan notes plus loose notes), `planRemaining` and `avulsoBalance`. Buying credits and changing plans happen in the dashboard.

A key only reaches the webhooks of its own environment: manage live webhooks with a `arquivix_live_` key. Webhook URLs that resolve to private networks are refused.

## CLI

```bash
arquivix config set apiKey arquivix_test_xxx
arquivix config set baseUrl https://api-notas.arquivix.com      # optional
arquivix companies list --json
arquivix companies revenue-summary <id> --year 2026
arquivix invoices calculate --file nota.json
arquivix invoices create --file nota.json --idempotency-key order-1 --email
arquivix invoices batch --file lote.json   # { "invoices": [ ...up to 50 ] }
arquivix invoices pdf <id> -o nota.pdf
arquivix invoices cancel <id> --reason issue_error --description "Wrong amount on the invoice"
arquivix companies pix-key set <id> --type cnpj --key 12345678000195
arquivix invoices pix <id>
arquivix invoices mark-paid <id>
arquivix invoices payment-terms <id> --due-date 2026-12-20 --reminder company
arquivix invoices list --payment receivable
arquivix email-preferences set --das-mei-reminder off
arquivix companies payment-reminder set <id> --enabled on --days 3
arquivix external-invoices list --direction received
arquivix integrations connect --company <id> --provider asaas --credentials credenciais.json
arquivix integrations unmatched
arquivix integrations match <operationId> --invoice <id>
arquivix webhooks deliveries stats --hours 24
arquivix credits balance
arquivix credits preview --units 10
arquivix cnpj 11222333000181
arquivix customers search --search ana
arquivix schedules list --status active
arquivix imports start notas.xlsx --company-id <id>
arquivix package download <companyId> --month 2026-10
arquivix billing usage
arquivix health live
```

Config precedence: flags (`--api-key`, `--base-url`) > env (`ARQUIVIX_API_KEY`, `ARQUIVIX_BASE_URL`) > `~/.config/arquivix/config.json` (written by `arquivix config set`). Every command accepts `--json` for raw output; API errors print `code`, `requestId` and field `details` to stderr and exit with code 1. Run `arquivix --help` or `arquivix <group> --help` for the full list.

## Behavior

- **Auth.** Every request sends `X-API-Key`. Keys are `arquivix_test_...` or `arquivix_live_...` and belong to one account and environment. All routes live under `/v1`.
- **Base URL.** Defaults to `https://api-notas.arquivix.com`. Plain `http://` is only accepted for loopback and private hosts unless you pass `allowInsecureHttp: true`.
- **Responses.** Single resources and lists come back as the API's `data`; lists add `pagination`. `204 No Content` resolves to `{ data: null }`, and PDF/XML downloads resolve to `{ buffer, mimeType, fileName }`.
- **Errors.** Network failures, timeouts, non-2xx responses and malformed JSON all resolve to `{ error }`. `code` is the API's `ERROR_*` code, falling back to `http_<status>`; transport failures use `network_error`, `timeout` and `invalid_json`. On `429`, `retryAfter` holds the seconds to wait.
- **Timeout.** 30 seconds by default (`timeoutMs`).
- **Idempotency.** `invoices.create` and `invoices.sendEmail` accept `{ idempotencyKey }`, sent as the `Idempotency-Key` header.
- **Environments.** The key decides the environment (`test` or `live`).

## Development

```bash
yarn install
yarn test        # vitest
yarn typecheck   # tsc --noEmit
yarn lint        # biome check
yarn build       # tsup (ESM + CJS + types)
yarn gen:types   # regenerate src/types/openapi.ts from spec/openapi.json
```

`test/contract/coverage.test.ts` loads `spec/openapi.json` and fails when an operation has no SDK method. To follow a new contract, replace `spec/openapi.json`, run `yarn gen:types` and map the new operations. Live contract tests run only when `ARQUIVIX_API_KEY` and `ARQUIVIX_BASE_URL` point to a reachable instance.

## License

MIT, see [LICENSE](LICENSE).
