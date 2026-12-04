import { mkdtempSync } from "node:fs";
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

function stubFetch(body: unknown, init: ResponseInit = {}) {
	const fetchMock = vi.fn(async () => jsonResponse(body, init));
	vi.stubGlobal("fetch", fetchMock);
	return fetchMock;
}

function call(fetchMock: { mock: { calls: unknown[][] } }, index = 0) {
	const [url, init] = fetchMock.mock.calls[index] as unknown as [string, RequestInit];
	return {
		path: new URL(String(url)).pathname,
		method: init?.method ?? "GET",
		body: init?.body ? JSON.parse(String(init.body)) : undefined,
	};
}

const companyId = "09947127-2702-4f6d-9da8-cb463608d812";
const invoiceId = "4b0d3c2e-8f1a-4c7e-9a55-1f2e3d4c5b6a";
const pixKey = {
	type: "cnpj",
	key: "41834687000148",
	declaredByOwner: false,
	matchesCompanyTaxId: true,
	warning: null,
	updatedAt: "2026-12-03T10:00:00.000Z",
};

describe("cli companies pix-key", () => {
	it("shows the key", async () => {
		const fetchMock = stubFetch({ data: pixKey });
		await run("companies", "pix-key", "get", companyId);
		expect(call(fetchMock)).toMatchObject({
			path: `/v1/companies/${companyId}/pix-key`,
			method: "GET",
		});
		expect(stdout.join("")).toBe("cnpj: 41834687000148\n");
	});

	it("says when there is no key", async () => {
		stubFetch({ data: null });
		await run("companies", "pix-key", "get", companyId);
		expect(stdout.join("")).toBe("No Pix key.\n");
	});

	it("saves a key with PUT and prints the warning", async () => {
		const fetchMock = stubFetch({
			data: {
				...pixKey,
				type: "email",
				key: "dono@exemplo.com.br",
				declaredByOwner: true,
				matchesCompanyTaxId: false,
				warning: "A chave não é o CNPJ da empresa.",
			},
		});
		await run(
			"companies",
			"pix-key",
			"set",
			companyId,
			"--type",
			"email",
			"--key",
			"dono@exemplo.com.br",
			"--declared-by-owner",
		);
		expect(call(fetchMock)).toEqual({
			path: `/v1/companies/${companyId}/pix-key`,
			method: "PUT",
			body: { type: "email", key: "dono@exemplo.com.br", declaredByOwner: true },
		});
		expect(stdout.join("")).toContain("A chave não é o CNPJ da empresa.");
	});

	it("refuses an unknown key type before calling the API", async () => {
		const fetchMock = stubFetch({ data: pixKey });
		await expect(
			run("companies", "pix-key", "set", companyId, "--type", "iban", "--key", "x"),
		).rejects.toThrow("exit:1");
		expect(fetchMock).not.toHaveBeenCalled();
		expect(stderr.join("")).toContain("--type must be one of");
	});

	it("removes the key with DELETE", async () => {
		const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
		vi.stubGlobal("fetch", fetchMock);
		await run("companies", "pix-key", "remove", companyId);
		expect(call(fetchMock)).toMatchObject({
			path: `/v1/companies/${companyId}/pix-key`,
			method: "DELETE",
		});
		expect(stdout.join("")).toBe("Pix key removed.\n");
	});
});

describe("cli invoices pix and paid", () => {
	it("prints the amount and the copia e cola", async () => {
		const fetchMock = stubFetch({
			data: { invoiceId, amount: 950, copiaECola: "00020126580014br.gov.bcb.pix" },
		});
		await run("invoices", "pix", invoiceId);
		expect(call(fetchMock).path).toBe(`/v1/invoices/${invoiceId}/pix`);
		expect(stdout.join("")).toBe("950.00\n00020126580014br.gov.bcb.pix\n");
	});

	it("says when there is nothing to pay", async () => {
		stubFetch({ data: { invoiceId, amount: 0, copiaECola: null } });
		await run("invoices", "pix", invoiceId);
		expect(stdout.join("")).toBe("Nothing to pay on this invoice.\n");
	});

	it("marks paid with POST and undoes it with DELETE", async () => {
		const paid = stubFetch({ data: { id: invoiceId, paidAt: "2026-12-03T10:48:00.000Z" } });
		await run("invoices", "mark-paid", invoiceId);
		expect(call(paid)).toMatchObject({
			path: `/v1/invoices/${invoiceId}/paid`,
			method: "POST",
		});
		expect(stdout.join("")).toContain("marked paid at 2026-12-03T10:48:00.000Z");

		stdout.length = 0;
		const unpaid = stubFetch({ data: { id: invoiceId, paidAt: null } });
		await run("invoices", "unmark-paid", invoiceId);
		expect(call(unpaid)).toMatchObject({
			path: `/v1/invoices/${invoiceId}/paid`,
			method: "DELETE",
		});
		expect(stdout.join("")).toContain("no longer marked paid");
	});
});

describe("cli email-preferences", () => {
	it("shows the preferences", async () => {
		const fetchMock = stubFetch({ data: { dasMeiReminder: true } });
		await run("email-preferences", "get");
		expect(call(fetchMock)).toMatchObject({ path: "/v1/email-preferences", method: "GET" });
		expect(stdout.join("")).toBe("dasMeiReminder: on\n");
	});

	it("turns the DAS-MEI reminder off with PUT", async () => {
		const fetchMock = stubFetch({ data: { dasMeiReminder: false } });
		await run("email-preferences", "set", "--das-mei-reminder", "off");
		expect(call(fetchMock)).toEqual({
			path: "/v1/email-preferences",
			method: "PUT",
			body: { dasMeiReminder: false },
		});
		expect(stdout.join("")).toBe("dasMeiReminder: off\n");
	});

	it("refuses a value other than on/off", async () => {
		const fetchMock = stubFetch({ data: { dasMeiReminder: true } });
		await expect(run("email-preferences", "set", "--das-mei-reminder", "talvez")).rejects.toThrow(
			"exit:1",
		);
		expect(fetchMock).not.toHaveBeenCalled();
	});
});

describe("cli invoices payment terms and to receive", () => {
	it("payment-terms sends the due date and the reminder mode", async () => {
		const fetchMock = stubFetch({
			data: { id: invoiceId, paymentDueDate: "2026-12-20", paymentReminder: null },
		});
		await run(
			"invoices",
			"payment-terms",
			invoiceId,
			"--due-date",
			"2026-12-20",
			"--reminder",
			"company",
		);
		expect(call(fetchMock)).toMatchObject({
			path: `/v1/invoices/${invoiceId}/payment-terms`,
			method: "PUT",
			body: { dueDate: "2026-12-20", reminder: null },
		});
		expect(stdout.join("")).toBe(`Invoice ${invoiceId}: due date 2026-12-20, reminder company.\n`);
	});

	it("payment-terms with none clears the due date and rejects an unknown mode", async () => {
		const fetchMock = stubFetch({
			data: { id: invoiceId, paymentDueDate: null, paymentReminder: false },
		});
		await run("invoices", "payment-terms", invoiceId, "--due-date", "none", "--reminder", "off");
		expect(call(fetchMock).body).toEqual({ dueDate: null, reminder: false });
		await expect(
			run("invoices", "payment-terms", invoiceId, "--due-date", "none", "--reminder", "talvez"),
		).rejects.toThrow("exit:");
	});

	it("list --payment receivable filters the notes to receive", async () => {
		const fetchMock = stubFetch({ data: [], pagination: { nextCursor: null } });
		await run("invoices", "list", "--payment", "receivable", "--json");
		const [url] = fetchMock.mock.calls[0] as unknown as [string];
		expect(new URL(url).searchParams.get("payment")).toBe("receivable");
		await expect(run("invoices", "list", "--payment", "vencida")).rejects.toThrow("exit:");
	});

	it("pix tells why a note goes without a Pix", async () => {
		stubFetch({
			data: {
				invoiceId,
				copiaECola: null,
				amount: null,
				unavailable: { code: "ISS_WITHHELD_WITHOUT_AMOUNT", message: "Sem o ISS retido." },
			},
		});
		await run("invoices", "pix", invoiceId);
		expect(stdout.join("")).toBe("No Pix for this invoice: Sem o ISS retido.\n");
	});
});
