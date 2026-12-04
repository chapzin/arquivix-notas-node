import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createProgram } from "../../src/cli/program";
import { API_KEY, BASE_URL, jsonResponse } from "../helpers";

let stdout: string[];
let stderr: string[];

beforeEach(() => {
	stdout = [];
	stderr = [];
	vi.spyOn(process.stdout, "write").mockImplementation(((chunk: string | Uint8Array) => {
		stdout.push(String(chunk));
		return true;
	}) as typeof process.stdout.write);
	vi.spyOn(process.stderr, "write").mockImplementation(((chunk: string | Uint8Array) => {
		stderr.push(String(chunk));
		return true;
	}) as typeof process.stderr.write);
	vi.spyOn(process, "exit").mockImplementation(((code?: number) => {
		throw new Error(`exit:${code}`);
	}) as never);
	vi.stubEnv("ARQUIVIX_API_KEY", API_KEY);
	vi.stubEnv("ARQUIVIX_BASE_URL", BASE_URL);
	vi.stubEnv(
		"ARQUIVIX_CONFIG_PATH",
		join(mkdtempSync(join(tmpdir(), "arquivix-cli-")), "config.json"),
	);
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllEnvs();
	vi.unstubAllGlobals();
});

async function run(...args: string[]): Promise<void> {
	await createProgram().parseAsync(args, { from: "user" });
}

function stubFetch(body: unknown) {
	const fetchMock = vi.fn(async () => jsonResponse(body));
	vi.stubGlobal("fetch", fetchMock);
	return fetchMock;
}

function call(fetchMock: { mock: { calls: unknown[][] } }, index = 0) {
	const [url, init] = fetchMock.mock.calls[index] as unknown as [string, RequestInit];
	const parsed = new URL(String(url));
	return {
		path: parsed.pathname,
		query: Object.fromEntries(parsed.searchParams),
		method: init?.method ?? "GET",
		body: init?.body ? JSON.parse(String(init.body)) : undefined,
	};
}

const companyId = "09947127-2702-4f6d-9da8-cb463608d812";
const connection = {
	id: "7f3c2a10-5b6d-4e8f-9a01-23456789abcd",
	companyId,
	provider: "mercadopago",
	environment: "test",
	state: "draft",
	externalAccountId: null,
	activeFrom: null,
	createdAt: "2026-12-03T10:00:00.000Z",
	webhookUrl: "https://api-notas.arquivix.com/v1/integrations/webhooks/mercadopago/pub_fake",
};

function credentialsFile(content: unknown): string {
	const path = join(mkdtempSync(join(tmpdir(), "arquivix-cred-")), "credentials.json");
	writeFileSync(path, JSON.stringify(content));
	return path;
}

describe("cli integrations", () => {
	it("lists the connections as a table", async () => {
		const fetchMock = stubFetch({ data: [connection] });
		await run("integrations", "list");
		expect(call(fetchMock)).toMatchObject({ path: "/v1/integrations/connections", method: "GET" });
		const out = stdout.join("");
		expect(out).toContain("mercadopago");
		expect(out).toContain(connection.webhookUrl);
	});

	it("lists the providers with the credentials each one asks for", async () => {
		const fetchMock = stubFetch({
			data: [
				{
					id: "asaas",
					name: "Asaas",
					version: "1",
					supportedFlows: ["sale_paid"],
					credentialFields: [
						{ key: "apiKey", label: "API key", secret: true },
						{ key: "webhookToken", label: "Token", secret: true, generate: true },
						{ key: "signingSecret", label: "Signature", secret: true, afterUrl: true },
					],
					webhookInstructions: { pt: "Cole a URL", en: "Paste the URL" },
				},
			],
		});
		await run("integrations", "providers");
		expect(call(fetchMock).path).toBe("/v1/integrations/providers");
		expect(stdout.join("")).toContain("apiKey");
		expect(stdout.join("")).not.toContain("webhookToken");
		expect(stdout.join("")).toContain("signingSecret (after the URL)");
	});

	it("connects with the credentials from a file and shows the webhook URL and the secrets once", async () => {
		const fetchMock = stubFetch({
			data: { ...connection, secrets: { webhookSecret: "fake-generated" } },
		});
		await run(
			"integrations",
			"connect",
			"--company",
			companyId,
			"--provider",
			"mercadopago",
			"--environment",
			"test",
			"--credentials",
			credentialsFile({ accessToken: "TEST-fake" }),
		);
		expect(call(fetchMock)).toMatchObject({
			path: "/v1/integrations/connections",
			method: "POST",
			body: {
				companyId,
				provider: "mercadopago",
				environment: "test",
				credentials: { accessToken: "TEST-fake" },
			},
		});
		const out = stdout.join("");
		expect(out).toContain(`Connection ${connection.id} created (draft).`);
		expect(out).toContain(connection.webhookUrl);
		expect(out).toContain("webhookSecret: fake-generated");
	});

	it("refuses credentials that are not strings before calling the API", async () => {
		const fetchMock = stubFetch({ data: connection });
		await expect(
			run(
				"integrations",
				"connect",
				"--company",
				companyId,
				"--provider",
				"asaas",
				"--credentials",
				credentialsFile({ apiKey: 123 }),
			),
		).rejects.toThrow("exit:1");
		expect(fetchMock).not.toHaveBeenCalled();
		expect(stderr.join("")).toContain('Credential "apiKey" must be a string');
	});

	it("asks for --yes before disconnecting for good", async () => {
		const fetchMock = stubFetch({ data: { ...connection, state: "disconnected" } });
		await expect(run("integrations", "disconnect", connection.id)).rejects.toThrow("exit:1");
		expect(fetchMock).not.toHaveBeenCalled();
		expect(stderr.join("")).toContain("--yes");
	});

	it("disconnects with --yes", async () => {
		const fetchMock = stubFetch({ data: { ...connection, state: "disconnected" } });
		await run("integrations", "disconnect", connection.id, "--yes");
		expect(call(fetchMock)).toMatchObject({
			path: `/v1/integrations/connections/${connection.id}/disconnect`,
			method: "POST",
		});
		expect(stdout.join("")).toBe(`Connection ${connection.id} disconnected.\n`);
	});

	it("on-payment off sends issueOnPayment false", async () => {
		const fetchMock = stubFetch({ data: { ...connection, issueOnPayment: false } });
		await run("integrations", "on-payment", connection.id, "--issue", "off");
		expect(call(fetchMock)).toMatchObject({
			path: `/v1/integrations/connections/${connection.id}`,
			method: "PATCH",
			body: { issueOnPayment: false },
		});
		expect(stdout.join("")).toContain("marks the invoice already issued as paid");
	});

	it("on-payment refuses a value that is not on or off", async () => {
		const fetchMock = stubFetch({ data: connection });
		await expect(
			run("integrations", "on-payment", connection.id, "--issue", "yes"),
		).rejects.toThrow("exit:1");
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("connect passes --issue-on-payment", async () => {
		const fetchMock = stubFetch({ data: { ...connection, issueOnPayment: false } });
		await run(
			"integrations",
			"connect",
			"--company",
			companyId,
			"--provider",
			"asaas",
			"--issue-on-payment",
			"off",
			"--credentials",
			credentialsFile({ access_token: "fake" }),
		);
		expect(call(fetchMock).body).toMatchObject({ issueOnPayment: false });
	});

	it("unmatched lists the payments with their candidates", async () => {
		const fetchMock = stubFetch({
			data: [
				{
					id: "op-1",
					provider: "asaas",
					paymentMatch: "ambiguous",
					candidates: [
						{
							invoiceId: "inv-a",
							nfseNumber: "7",
							amountCents: 1000,
							issuedAt: "2026-12-01T00:00:00.000Z",
							paidAt: null,
						},
					],
				},
			],
		});
		await run("integrations", "unmatched", "--environment", "test", "--limit", "5");
		expect(call(fetchMock)).toMatchObject({
			path: "/v1/integrations/payments/unmatched",
			query: { environment: "test", limit: "5" },
		});
		expect(stdout.join("")).toContain("inv-a (NFS-e 7)");
	});

	it("match marks the chosen invoice as paid", async () => {
		const fetchMock = stubFetch({
			data: { id: "op-1", paymentMatch: "matched", paidInvoiceId: "inv-a" },
		});
		await run("integrations", "match", "op-1", "--invoice", "inv-a");
		expect(call(fetchMock)).toMatchObject({
			path: "/v1/integrations/operations/op-1/match",
			method: "POST",
			body: { invoiceId: "inv-a" },
		});
		expect(stdout.join("")).toBe("Invoice inv-a marked as paid by payment op-1.\n");
	});
});
