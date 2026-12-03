import type { Command } from "commander";
import type { EmailPreferences } from "../../types/receivables";
import { buildClient } from "../config";
import { type CliOptions, commonOptions } from "../options";
import { fail, failFatal, printJson } from "../output";

function printPreferences(prefs: EmailPreferences): void {
	process.stdout.write(`dasMeiReminder: ${prefs.dasMeiReminder ? "on" : "off"}\n`);
}

function onOff(value: string, flag: string): boolean {
	if (value === "on") return true;
	if (value === "off") return false;
	return failFatal(`${flag} must be on or off`);
}

export function registerEmailPreferences(program: Command): void {
	const prefs = program
		.command("email-preferences")
		.description("Automatic e-mails of the account (monthly DAS-MEI reminder)");

	commonOptions(prefs.command("get").description("Show the e-mail preferences")).action(
		async function (this: Command) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.emailPreferences.get();
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			printPreferences(result.data);
		},
	);

	commonOptions(prefs.command("set").description("Change the e-mail preferences"))
		.requiredOption("--das-mei-reminder <on|off>", "Monthly DAS-MEI reminder")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions & { dasMeiReminder: string };
			const dasMeiReminder = onOff(opts.dasMeiReminder, "--das-mei-reminder");
			const client = buildClient(opts);
			const result = await client.emailPreferences.update({ dasMeiReminder });
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			printPreferences(result.data);
		});
}
