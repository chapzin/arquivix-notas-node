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
const reminder = {
	enabled: true,
	daysAfterIssue: 5,
	maxReminders: 2,
	replyTo: null,
	enabledAt: "2026-12-03T10:00:00.000Z",
	updatedAt: "2026-12-03T10:00:00.000Z",
};

describe("cli companies payment-reminder", () => {
	it("shows the reminder", async () => {
		const fetchMock = stubFetch({ data: reminder });
		await run("companies", "payment-reminder", "get", companyId);
		expect(call(fetchMock)).toMatchObject({
			path: `/v1/companies/${companyId}/payment-reminder`,
			method: "GET",
		});
		expect(stdout.join("")).toBe(
			"Payment reminder: on, 5 days after the issue (at most 2)\nreplyTo: account owner\n",
		);
	});

	it("says when it is off", async () => {
		stubFetch({ data: { ...reminder, enabled: false, enabledAt: null } });
		await run("companies", "payment-reminder", "get", companyId);
		expect(stdout.join("")).toBe("Payment reminder: off\n");
	});

	it("turns it on with PUT, the days and the owner as reply-to", async () => {
		const fetchMock = stubFetch({ data: reminder });
		await run(
			"companies",
			"payment-reminder",
			"set",
			companyId,
			"--enabled",
			"on",
			"--days",
			"5",
			"--reply-to",
			"owner",
		);
		expect(call(fetchMock)).toMatchObject({
			path: `/v1/companies/${companyId}/payment-reminder`,
			method: "PUT",
			body: { enabled: true, daysAfterIssue: 5, replyTo: null },
		});
	});

	it("refuses days out of 1 to 30 before calling the API", async () => {
		const fetchMock = stubFetch({ data: reminder });
		await expect(
			run("companies", "payment-reminder", "set", companyId, "--days", "31"),
		).rejects.toThrow("exit:1");
		expect(fetchMock).not.toHaveBeenCalled();
		expect(stderr.join("")).toContain("--days must be");
	});
});

describe("cli external-invoices", () => {
	const note = {
		id: "4b0d3c2e-8f1a-4c7e-9a55-1f2e3d4c5b6a",
		type: "nfse",
		source: "external",
		readOnly: true,
		notice: null,
		companyId,
		environment: "live",
		direction: "issued",
		status: "authorized",
		accessKey: "2305081234567800019900000000000012345678901",
		nfseNumber: "123",
		issuedAt: "2026-11-24T13:00:00.000Z",
		competenceDate: "2026-11-24",
		amount: 150,
		providerTaxId: null,
		providerName: null,
		takerTaxId: null,
		takerName: "Ana Doces",
		serviceCode: null,
		serviceDescription: null,
		cancelledAt: null,
		importedAt: "2026-11-25T03:00:00.000Z",
	};

	it("lists with the filters as snake_case query", async () => {
		const fetchMock = stubFetch({
			data: [note],
			pagination: { limit: 50, hasMore: false, nextCursor: null },
		});
		await run(
			"external-invoices",
			"list",
			"--company",
			companyId,
			"--direction",
			"issued",
			"--year",
			"2026",
		);
		expect(call(fetchMock)).toMatchObject({
			path: "/v1/external-invoices",
			query: { company_id: companyId, direction: "issued", year: "2026" },
		});
		expect(stdout.join("")).toContain("Ana Doces");
		expect(stdout.join("")).toContain("150.00");
	});

	it("refuses an unknown direction", async () => {
		const fetchMock = stubFetch({ data: [] });
		await expect(run("external-invoices", "list", "--direction", "both")).rejects.toThrow("exit:1");
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("gets one as JSON", async () => {
		const fetchMock = stubFetch({ data: note });
		await run("external-invoices", "get", note.id);
		expect(call(fetchMock).path).toBe(`/v1/external-invoices/${note.id}`);
		expect(JSON.parse(stdout.join("")).readOnly).toBe(true);
	});
});
