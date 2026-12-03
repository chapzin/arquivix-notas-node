import type { Command } from "commander";
import type { ExternalInvoice } from "../../types/receivables";
import { buildClient } from "../config";
import { type CliOptions, commonOptions } from "../options";
import { fail, failFatal, printJson, printPage } from "../output";

function toRow(note: ExternalInvoice): Record<string, unknown> {
	return {
		id: note.id,
		direction: note.direction,
		number: note.nfseNumber,
		competence: note.competenceDate,
		amount: note.amount.toFixed(2),
		status: note.status,
		counterpart: note.direction === "issued" ? (note.takerName ?? "") : (note.providerName ?? ""),
	};
}

export function registerExternalInvoices(program: Command): void {
	const external = program
		.command("external-invoices")
		.description(
			"NFS-e imported read only from the national portal (issued elsewhere or received)",
		);

	commonOptions(external.command("list").description("List external NFS-e, newest first"))
		.option("--company <id>", "Only the notes of this company")
		.option("--direction <direction>", "issued or received")
		.option("--year <year>", "Competence year")
		.option("--limit <n>", "Page size")
		.option("--cursor <cursor>", "Next page cursor")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions & {
				company?: string;
				direction?: string;
				year?: string;
				limit?: string;
				cursor?: string;
			};
			if (
				opts.direction !== undefined &&
				opts.direction !== "issued" &&
				opts.direction !== "received"
			)
				failFatal("--direction must be issued or received");
			const result = await buildClient(opts).externalInvoices.list({
				companyId: opts.company,
				direction: opts.direction as "issued" | "received" | undefined,
				year: opts.year ? Number(opts.year) : undefined,
				limit: opts.limit ? Number(opts.limit) : undefined,
				cursor: opts.cursor,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			printPage(result.data, toRow);
		});

	commonOptions(external.command("get").description("Show one external NFS-e"))
		.argument("<id>", "External invoice id")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const result = await buildClient(opts).externalInvoices.get(id);
			if (result.error) fail(result.error, Boolean(opts.json));
			printJson(result.data);
		});
}
