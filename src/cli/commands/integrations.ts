import type { Command } from "commander";
import type { IntegrationConnection } from "../../types/integration";
import { buildClient } from "../config";
import { type CliOptions, commonOptions } from "../options";
import { fail, failFatal, formatTable, printJson } from "../output";
import { readPayload } from "../payload";

function onOff(value: string | undefined, flag: string): boolean | undefined {
	if (value === undefined) return undefined;
	if (value !== "on" && value !== "off") failFatal(`${flag} must be on or off`);
	return value === "on";
}

function toRow(connection: IntegrationConnection): Record<string, unknown> {
	return {
		id: connection.id,
		provider: connection.provider,
		company: connection.companyId,
		environment: connection.environment,
		state: connection.state,
		onPayment: connection.issueOnPayment ? "issue" : "mark_paid",
		webhookUrl: connection.webhookUrl,
	};
}

async function readCredentials(file: string | undefined): Promise<Record<string, string>> {
	if (!file) failFatal("Missing --credentials <path> (use - to read JSON from stdin)");
	const payload = await readPayload(file);
	for (const [key, value] of Object.entries(payload)) {
		if (typeof value !== "string") failFatal(`Credential "${key}" must be a string`);
	}
	return payload as Record<string, string>;
}

export function registerIntegrations(program: Command): void {
	const integrations = program
		.command("integrations")
		.description("Payment platforms that issue the invoice by themselves when a sale is paid");

	commonOptions(
		integrations.command("providers").description("List the platforms you can connect"),
	).action(async function (this: Command) {
		const opts = this.opts() as CliOptions;
		const result = await buildClient(opts).integrations.listProviders();
		if (result.error) fail(result.error, Boolean(opts.json));
		if (opts.json) return printJson(result.data);
		const rows = result.data.map((provider) => ({
			id: provider.id,
			name: provider.name,
			credentials: provider.credentialFields
				.filter((field) => !field.generate)
				.map(
					(field) =>
						`${field.key}${field.optional ? "?" : ""}${field.afterUrl ? " (after the URL)" : ""}`,
				)
				.join(", "),
		}));
		process.stdout.write(`${formatTable(rows)}\n`);
	});

	commonOptions(integrations.command("list").description("List the connections")).action(
		async function (this: Command) {
			const opts = this.opts() as CliOptions;
			const result = await buildClient(opts).integrations.connections.list();
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(`${formatTable(result.data.map(toRow))}\n`);
		},
	);

	commonOptions(
		integrations
			.command("connect")
			.description("Connect a company to a platform (the credentials come from a JSON file)"),
	)
		.requiredOption("--company <id>", "Company that issues the invoices")
		.requiredOption("--provider <id>", "Platform id (see `integrations providers`)")
		.option("--credentials <path>", "JSON object with the credentials (- reads stdin)")
		.option("--environment <env>", "test or live")
		.option("--active-from <date>", "Only sales from this moment on (ISO 8601)")
		.option(
			"--issue-on-payment <on|off>",
			"on: each paid sale issues an invoice (test only for now); off: a payment marks the invoice already issued as paid",
		)
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions & {
				company: string;
				provider: string;
				credentials?: string;
				environment?: string;
				activeFrom?: string;
				issueOnPayment?: string;
			};
			if (
				opts.environment !== undefined &&
				opts.environment !== "test" &&
				opts.environment !== "live"
			)
				failFatal("--environment must be test or live");
			const issueOnPayment = onOff(opts.issueOnPayment, "--issue-on-payment");
			const credentials = await readCredentials(opts.credentials);
			const result = await buildClient(opts).integrations.connections.create({
				companyId: opts.company,
				provider: opts.provider,
				credentials,
				environment: opts.environment as "test" | "live" | undefined,
				activeFrom: opts.activeFrom,
				...(issueOnPayment === undefined ? {} : { issueOnPayment }),
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			const created = result.data;
			const lines = [
				`Connection ${created.id} created (${created.state}).`,
				`Paste this webhook URL into ${created.provider}: ${created.webhookUrl}`,
			];
			const secrets = Object.entries(created.secrets ?? {});
			if (secrets.length > 0) {
				lines.push("Shown only now, keep them where the platform asks:");
				for (const [key, value] of secrets) lines.push(`  ${key}: ${value}`);
			}
			process.stdout.write(`${lines.join("\n")}\n`);
		});

	commonOptions(
		integrations
			.command("disconnect")
			.description("Disconnect for good: no more invoices from this connection"),
	)
		.argument("<id>", "Connection id")
		.option("--yes", "Confirm: a disconnected connection cannot be turned on again")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions & { yes?: boolean };
			if (!opts.yes) failFatal("Disconnecting is for good; run again with --yes to confirm");
			const result = await buildClient(opts).integrations.connections.disconnect(id);
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(`Connection ${id} disconnected.\n`);
		});

	commonOptions(
		integrations
			.command("on-payment")
			.description(
				"Choose what a paid sale does: issue the invoice or mark the one already issued as paid",
			),
	)
		.argument("<id>", "Connection id")
		.requiredOption(
			"--issue <on|off>",
			"on: issue an invoice per paid sale (test only for now); off: mark the invoice already issued as paid",
		)
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions & { issue: string };
			const issueOnPayment = onOff(opts.issue, "--issue") as boolean;
			const result = await buildClient(opts).integrations.connections.update(id, {
				issueOnPayment,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(
				`Connection ${id}: a payment ${result.data.issueOnPayment ? "issues the invoice" : "marks the invoice already issued as paid"}.\n`,
			);
		});

	commonOptions(
		integrations
			.command("unmatched")
			.description("Payments that marked no invoice as paid, with the invoices they could be for"),
	)
		.option("--environment <env>", "test or live")
		.option("--limit <n>", "How many payments (1 to 100)")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions & { environment?: string; limit?: string };
			if (
				opts.environment !== undefined &&
				opts.environment !== "test" &&
				opts.environment !== "live"
			)
				failFatal("--environment must be test or live");
			const result = await buildClient(opts).integrations.payments.listUnmatched({
				environment: opts.environment as "test" | "live" | undefined,
				limit: opts.limit === undefined ? undefined : Number(opts.limit),
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			const rows = result.data.map((payment) => ({
				id: payment.id,
				provider: payment.provider,
				reason: payment.paymentMatch,
				candidates: payment.candidates
					.map((c) => `${c.invoiceId}${c.nfseNumber ? ` (NFS-e ${c.nfseNumber})` : ""}`)
					.join(", "),
			}));
			process.stdout.write(`${formatTable(rows)}\n`);
		});

	commonOptions(
		integrations
			.command("match")
			.description("Say which invoice a payment is for and mark it as paid"),
	)
		.argument("<operationId>", "Operation id of the payment (see `integrations unmatched`)")
		.requiredOption("--invoice <id>", "Invoice the payment is for")
		.action(async function (this: Command, operationId: string) {
			const opts = this.opts() as CliOptions & { invoice: string };
			const result = await buildClient(opts).integrations.operations.matchPayment(operationId, {
				invoiceId: opts.invoice,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(`Invoice ${opts.invoice} marked as paid by payment ${operationId}.\n`);
		});
}
