import type { Command } from "commander";
import type { Company } from "../../types/company";
import type { PaymentReminder, PixKey, PixKeySetParams } from "../../types/receivables";
import { buildClient } from "../config";
import { type CliOptions, commonOptions } from "../options";
import { fail, failFatal, printJson, printPage } from "../output";
import { readPayload } from "../payload";

const PIX_KEY_TYPES = ["cpf", "cnpj", "email", "phone", "random"] as const;

function printPixKey(key: PixKey | null): void {
	if (!key) {
		process.stdout.write("No Pix key.\n");
		return;
	}
	process.stdout.write(`${key.type}: ${key.key}\n`);
	if (key.warning) process.stdout.write(`${key.warning}\n`);
}

function printPaymentReminder(reminder: PaymentReminder): void {
	if (!reminder.enabled) {
		process.stdout.write("Payment reminder: off\n");
		return;
	}
	process.stdout.write(
		`Payment reminder: on, ${reminder.daysAfterIssue} days after the issue (at most ${reminder.maxReminders})\n`,
	);
	process.stdout.write(`replyTo: ${reminder.replyTo ?? "account owner"}\n`);
}

function toRow(company: Company): Record<string, unknown> {
	return {
		id: company.id,
		legalName: company.legalName,
		taxId: company.taxId,
		status: company.status,
		environment: company.environment,
	};
}

export function registerCompanies(program: Command): void {
	const companies = program.command("companies").description("Manage companies");

	commonOptions(companies.command("list").description("List companies"))
		.option("--limit <n>", "Page size (1-1000)")
		.option("--cursor <cursor>", "Cursor from a previous page")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.companies.list({
				limit: opts.limit ? Number(opts.limit) : undefined,
				cursor: opts.cursor,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			printPage(result.data, toRow);
		});

	commonOptions(companies.command("get").description("Get a company by id"))
		.argument("<id>")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.companies.get(id);
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(companies.command("create").description("Create a company"))
		.option("--file <path>", "JSON file with the company payload (or - for stdin)")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions;
			const payload = await readPayload(opts.file);
			const client = buildClient(opts);
			const result = await client.companies.create(payload as never);
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(companies.command("update").description("Update a company"))
		.argument("<id>")
		.option("--file <path>", "JSON file with the patch (or - for stdin)")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const payload = await readPayload(opts.file);
			const client = buildClient(opts);
			const result = await client.companies.update(id, payload);
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(
		companies
			.command("revenue-summary")
			.description("Revenue of the year against the limit of the regime (MEI, Simples Nacional)"),
	)
		.argument("<id>")
		.option("--year <year>", "Calendar year (default: the current year)")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions & { year?: string };
			const client = buildClient(opts);
			const result = await client.companies.revenueSummary(id, {
				year: opts.year ? Number(opts.year) : undefined,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			const s = result.data;
			const limit = s.limite_vigente === null ? "-" : s.limite_vigente.toFixed(2);
			const used = s.percentual_usado === null ? "-" : `${s.percentual_usado}%`;
			process.stdout.write(
				`${s.year} · ${s.regime ?? "regime unknown"}\nfaturado: ${s.faturado_ano.toFixed(2)} · limite: ${limit} · usado: ${used} · faixa: ${s.faixa ?? "-"}\n${s.limite_regra}\n`,
			);
			for (const line of [s.excesso_efeito, s.aviso_ano_anterior])
				if (line) process.stdout.write(`${line}\n`);
			const das = s.proximo_das;
			if (das)
				process.stdout.write(
					`próximo DAS: ${das.vencimento} · competência ${das.competencia}${das.adiado_por ? ` · adiado por ${das.adiado_por}` : ""}\n`,
				);
		});

	const pixKey = companies
		.command("pix-key")
		.description("Pix key the customer pays to (static Pix, no automatic reconciliation)");

	commonOptions(pixKey.command("get").description("Show the Pix key of a company"))
		.argument("<id>", "Company id")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.companies.getPixKey(id);
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			printPixKey(result.data);
		});

	commonOptions(pixKey.command("set").description("Save or replace the Pix key of a company"))
		.argument("<id>", "Company id")
		.requiredOption("--type <type>", `Key type: ${PIX_KEY_TYPES.join(", ")}`)
		.requiredOption("--key <key>", "The Pix key")
		.option(
			"--declared-by-owner",
			"The key belongs to the owner even though it is not the company CPF/CNPJ",
		)
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions & {
				type: string;
				key: string;
				declaredByOwner?: boolean;
			};
			if (!(PIX_KEY_TYPES as readonly string[]).includes(opts.type))
				failFatal(`--type must be one of: ${PIX_KEY_TYPES.join(", ")}`);
			const client = buildClient(opts);
			const result = await client.companies.setPixKey(id, {
				type: opts.type as PixKeySetParams["type"],
				key: opts.key,
				...(opts.declaredByOwner ? { declaredByOwner: true } : {}),
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			printPixKey(result.data);
		});

	commonOptions(pixKey.command("remove").description("Remove the Pix key of a company"))
		.argument("<id>", "Company id")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.companies.deletePixKey(id);
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write("Pix key removed.\n");
		});

	const reminder = companies
		.command("payment-reminder")
		.description("E-mail with the Pix of the note to customers who have not paid (off by default)");

	commonOptions(reminder.command("get").description("Show the payment reminder of a company"))
		.argument("<id>", "Company id")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const result = await buildClient(opts).companies.getPaymentReminder(id);
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			printPaymentReminder(result.data);
		});

	commonOptions(reminder.command("set").description("Turn the payment reminder on or off"))
		.argument("<id>", "Company id")
		.option("--enabled <on|off>", "Turn it on or off")
		.option("--days <n>", "Days after the issue for the first reminder (1 to 30)")
		.option("--reply-to <email>", "Where the customer's reply goes; 'owner' for the account owner")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions & {
				enabled?: string;
				days?: string;
				replyTo?: string;
			};
			const params: { enabled?: boolean; daysAfterIssue?: number; replyTo?: string | null } = {};
			if (opts.enabled !== undefined) {
				if (opts.enabled !== "on" && opts.enabled !== "off")
					failFatal("--enabled must be on or off");
				params.enabled = opts.enabled === "on";
			}
			if (opts.days !== undefined) {
				const days = Number(opts.days);
				if (!Number.isInteger(days) || days < 1 || days > 30)
					failFatal("--days must be a whole number from 1 to 30");
				params.daysAfterIssue = days;
			}
			if (opts.replyTo !== undefined)
				params.replyTo = opts.replyTo === "owner" ? null : opts.replyTo;
			if (Object.keys(params).length === 0) failFatal("Pass --enabled, --days or --reply-to");
			const result = await buildClient(opts).companies.setPaymentReminder(id, params);
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			printPaymentReminder(result.data);
		});

	commonOptions(companies.command("remove").description("Delete a company"))
		.argument("<id>")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.companies.remove(id);
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(`Company ${id} deleted.\n`);
		});
}
