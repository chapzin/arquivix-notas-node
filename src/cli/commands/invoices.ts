import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Command } from "commander";
import {
	INVOICE_CANCELLATION_REASONS,
	INVOICE_PAYMENT_FILTERS,
	type Invoice,
	type InvoiceCancellationReason,
	type InvoiceListParams,
	type InvoicePaymentFilter,
	type InvoiceStatus,
} from "../../types/invoice";
import { buildClient } from "../config";
import { type CliOptions, commonOptions } from "../options";
import { fail, failFatal, printJson, printPage } from "../output";
import { readPayload } from "../payload";

function toRow(invoice: Invoice): Record<string, unknown> {
	return {
		id: invoice.id,
		status: invoice.status,
		stage: invoice.stage,
		nfseNumber: invoice.nfseNumber ?? "-",
		amount: invoice.amount,
		customer: invoice.customerSnapshot?.name ?? "-",
		createdAt: invoice.createdAt,
	};
}

const REMINDER_MODES: Record<string, boolean | null> = { on: true, off: false, company: null };

export function registerInvoices(program: Command): void {
	const invoices = program.command("invoices").description("Issue and inspect NFS-e invoices");

	commonOptions(invoices.command("list").description("List invoices"))
		.option("--company-id <id>", "Filter by company")
		.option("--status <status>", "Filter by status")
		.option("--from <date>", "Competence start date (ISO)")
		.option("--to <date>", "Competence end date (ISO)")
		.option("--external-id <id>", "Filter by externalId")
		.option("--customer-tax-id <id>", "Filter by customer CPF/CNPJ (digits)")
		.option("--payment <state>", "NFS-e to receive: receivable, viewed or paid")
		.option("--limit <n>", "Page size (1-1000)")
		.option("--cursor <cursor>", "Cursor from a previous page")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions;
			if (
				opts.payment !== undefined &&
				!(INVOICE_PAYMENT_FILTERS as readonly string[]).includes(String(opts.payment))
			)
				failFatal("--payment must be receivable, viewed or paid");
			const client = buildClient(opts);
			const params: InvoiceListParams = {
				companyId: opts.companyId,
				status: opts.status as InvoiceStatus | undefined,
				from: opts.from,
				to: opts.to,
				externalId: opts.externalId,
				customerTaxId: opts.customerTaxId,
				payment: opts.payment as InvoicePaymentFilter | undefined,
				limit: opts.limit ? Number(opts.limit) : undefined,
				cursor: opts.cursor,
			};
			const result = await client.invoices.list(params);
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			printPage(result.data, toRow);
		});

	commonOptions(invoices.command("get").description("Get an invoice by id"))
		.argument("<id>")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.invoices.get(id);
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(invoices.command("create").description("Issue an invoice from a JSON payload"))
		.option("--file <path>", "JSON file with the invoice payload (- for stdin)")
		.option("--idempotency-key <key>", "Idempotency-Key header value")
		.option("--email", "Also email the customer (options.email.send)")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions;
			const payload = await readPayload(opts.file);
			if (opts.email) {
				const options = (payload.options as Record<string, unknown> | undefined) ?? {};
				payload.options = { ...options, email: { send: true } };
			}
			const client = buildClient(opts);
			const result = await client.invoices.create(payload as never, {
				idempotencyKey: opts.idempotencyKey,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(
		invoices
			.command("batch")
			.description("Issue up to 50 invoices from a JSON file with an invoices array"),
	)
		.option("--file <path>", "JSON file with the invoices (- for stdin)")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions;
			const payload = await readPayload(opts.file);
			const items = payload.invoices;
			if (!Array.isArray(items)) failFatal('The payload must be { "invoices": [...] }');
			const client = buildClient(opts);
			const result = await client.invoices.createBatch(items as never);
			if (result.error) fail(result.error, Boolean(opts.json));
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(
		invoices.command("calculate").description("Estimate the taxes of an invoice without issuing"),
	)
		.option("--file <path>", "JSON file with the invoice payload (- for stdin)")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions;
			const payload = await readPayload(opts.file);
			const client = buildClient(opts);
			const result = await client.invoices.calculate(payload as never);
			if (result.error) fail(result.error, Boolean(opts.json));
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(invoices.command("events").description("List invoice lifecycle events"))
		.argument("<id>")
		.option("--limit <n>", "Page size (1-1000)")
		.option("--cursor <cursor>", "Cursor from a previous page")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.invoices.events(id, {
				limit: opts.limit ? Number(opts.limit) : undefined,
				cursor: opts.cursor,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			printPage(result.data, (event) => ({
				toStatus: event.toStatus,
				fromStatus: event.fromStatus ?? "-",
				reason: event.reason ?? "-",
				createdAt: event.createdAt,
			}));
		});

	for (const format of ["pdf", "xml"] as const) {
		commonOptions(
			invoices.command(format).description(`Download the invoice ${format.toUpperCase()}`),
		)
			.argument("<id>")
			.option("-o, --output <path>", `Target file (default nfse-<id>.${format})`)
			.action(async function (this: Command, id: string) {
				const opts = this.opts() as CliOptions;
				const client = buildClient(opts);
				const result =
					format === "pdf" ? await client.invoices.pdf(id) : await client.invoices.xml(id);
				if (result.error) fail(result.error, Boolean(opts.json));
				const target = resolve(opts.output ?? `nfse-${id}.${format}`);
				writeFileSync(target, result.data.buffer);
				process.stdout.write(`Saved ${target} (${result.data.buffer.length} bytes)\n`);
			});
	}

	commonOptions(invoices.command("download-url").description("Get a signed download URL"))
		.argument("<id>")
		.option("--format <format>", "pdf or xml", "pdf")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			if (opts.format !== "pdf" && opts.format !== "xml") failFatal("--format must be pdf or xml");
			const client = buildClient(opts);
			const result = await client.invoices.downloadUrl(id, opts.format);
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(invoices.command("email").description("Send the invoice to the customer"))
		.argument("<id>")
		.option("--idempotency-key <key>", "Idempotency-Key header value")
		.option("--to <email>", "Send to this address instead of the customer's")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.invoices.sendEmail(id, {
				idempotencyKey: opts.idempotencyKey,
				email: opts.to,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(invoices.command("cancel").description("Cancel an invoice"))
		.argument("<id>")
		.requiredOption("--reason <reason>", INVOICE_CANCELLATION_REASONS.join(", "))
		.option("--description <text>", "Justification (15-255 chars for authorized invoices)")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const reason = opts.reason as InvoiceCancellationReason;
			if (!INVOICE_CANCELLATION_REASONS.includes(reason)) {
				failFatal(`--reason must be one of: ${INVOICE_CANCELLATION_REASONS.join(", ")}`);
			}
			const client = buildClient(opts);
			const result = await client.invoices.cancel(id, {
				reason,
				description: opts.description,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(
		invoices.command("substitute").description("Replace an authorized invoice (JSON payload)"),
	)
		.argument("<id>")
		.option("--file <path>", "JSON file: { description, service?, purchaseOrder?, notes? }")
		.option("--idempotency-key <key>", "Idempotency-Key header value")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const payload = await readPayload(opts.file);
			const client = buildClient(opts);
			const result = await client.invoices.substitute(id, payload as never, {
				idempotencyKey: opts.idempotencyKey,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(
		invoices
			.command("pix")
			.description("Static Pix (copia e cola) of what the customer pays on an authorized invoice"),
	)
		.argument("<id>")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.invoices.pix(id);
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			const pix = result.data;
			if (pix.unavailable) {
				process.stdout.write(`No Pix for this invoice: ${pix.unavailable.message}\n`);
				return;
			}
			if (!pix.copiaECola) {
				process.stdout.write("Nothing to pay on this invoice.\n");
				return;
			}
			process.stdout.write(`${pix.amount?.toFixed(2) ?? "-"}\n${pix.copiaECola}\n`);
		});

	for (const [name, description, paid] of [
		["mark-paid", "Mark an invoice as paid (you confirmed the payment yourself)", true],
		["unmark-paid", "Undo mark-paid", false],
	] as const) {
		commonOptions(invoices.command(name).description(description))
			.argument("<id>")
			.action(async function (this: Command, id: string) {
				const opts = this.opts() as CliOptions;
				const client = buildClient(opts);
				const result = paid
					? await client.invoices.markPaid(id)
					: await client.invoices.unmarkPaid(id);
				if (result.error) fail(result.error, Boolean(opts.json));
				if (opts.json) return printJson(result.data);
				process.stdout.write(
					result.data.paidAt
						? `Invoice ${id} marked paid at ${result.data.paidAt}.\n`
						: `Invoice ${id} is no longer marked paid.\n`,
				);
			});
	}

	commonOptions(
		invoices
			.command("payment-terms")
			.description("Set the due date and the payment reminder of an authorized NFS-e"),
	)
		.argument("<id>")
		.requiredOption("--due-date <date>", "YYYY-MM-DD, or none to clear it")
		.requiredOption("--reminder <mode>", "on, off or company (follow the company setting)")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const reminder = REMINDER_MODES[String(opts.reminder)];
			if (reminder === undefined) failFatal("--reminder must be on, off or company");
			const dueDate = opts.dueDate === "none" ? null : String(opts.dueDate);
			const client = buildClient(opts);
			const result = await client.invoices.setPaymentTerms(id, { dueDate, reminder });
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			const due = result.data.paymentDueDate ?? "none";
			const mode = result.data.paymentReminder ?? null;
			process.stdout.write(
				`Invoice ${id}: due date ${due}, reminder ${mode === null ? "company" : mode ? "on" : "off"}.\n`,
			);
		});

	commonOptions(invoices.command("overview").description("Counts and daily activity"))
		.option("--period <period>", "7d or 30d", "7d")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions;
			if (opts.period !== "7d" && opts.period !== "30d") failFatal("--period must be 7d or 30d");
			const client = buildClient(opts);
			const result = await client.invoices.overview({ period: opts.period });
			if (result.error) fail(result.error, Boolean(opts.json));
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(
		invoices.command("review").description("Resolve invoices in manual review: retry or discard"),
	)
		.argument("<action>", "retry or discard")
		.argument("<ids...>", "Invoice ids (up to 100)")
		.action(async function (this: Command, action: string, ids: string[]) {
			const opts = this.opts() as CliOptions;
			if (action !== "retry" && action !== "discard") failFatal("action must be retry or discard");
			const client = buildClient(opts);
			const result = await client.invoices.review({ action, invoiceIds: ids });
			if (result.error) fail(result.error, Boolean(opts.json));
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});
}
