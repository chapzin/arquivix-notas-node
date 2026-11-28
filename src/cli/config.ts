import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { Arquivix, type ArquivixOptions } from "../client";

export interface ArquivixConfigFile {
	apiKey?: string;
	baseUrl?: string;
}

export function configPath(): string {
	return process.env.ARQUIVIX_CONFIG_PATH ?? join(homedir(), ".config", "arquivix", "config.json");
}

export function readConfig(): ArquivixConfigFile {
	try {
		return JSON.parse(readFileSync(configPath(), "utf8")) as ArquivixConfigFile;
	} catch {
		return {};
	}
}

export function writeConfig(patch: ArquivixConfigFile): ArquivixConfigFile {
	const next: ArquivixConfigFile = { ...readConfig(), ...patch };
	const path = configPath();
	mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
	writeFileSync(path, `${JSON.stringify(next, null, 2)}\n`, { mode: 0o600 });
	return next;
}

export interface ClientFlags {
	apiKey?: string;
	baseUrl?: string;
}

export function buildClient(flags: ClientFlags): Arquivix {
	const config = readConfig();
	const options: ArquivixOptions = {
		apiKey: flags.apiKey || process.env.ARQUIVIX_API_KEY || config.apiKey,
		baseUrl: flags.baseUrl || process.env.ARQUIVIX_BASE_URL || config.baseUrl,
	};
	return new Arquivix(options);
}
