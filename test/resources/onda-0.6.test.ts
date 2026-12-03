import { describe, expect, it } from "vitest";
import { Arquivix } from "../../src/client";
import type { ExternalInvoice, PaymentReminder } from "../../src/types/receivables";
import { API_KEY, BASE_URL, jsonResponse } from "../helpers";

interface Seen {
	url: URL;
	method: string;
	body: unknown;
}

function setup(body: unknown, status = 200): { arquivix: Arquivix; seen: Seen[] } {
	const seen: Seen[] = [];
	const arquivix = new Arquivix({
		apiKey: API_KEY,
		baseUrl: BASE_URL,
		fetch: async (url, init) => {
			seen.push({
				url: new URL(url),
				method: init?.method ?? "GET",
				body: init?.body ? JSON.parse(String(init.body)) : undefined,
			});
			return jsonResponse(body, { status });
		},
	});
	return { arquivix, seen };
}

const ID = "00000000-0000-4000-8000-000000000001";

const reminder: PaymentReminder = {
	enabled: true,
	daysAfterIssue: 5,
	maxReminders: 2,
	replyTo: null,
	enabledAt: "2026-12-03T10:00:00.000Z",
	updatedAt: "2026-12-03T10:00:00.000Z",
};

const external: ExternalInvoice = {
	id: ID,
	type: "nfse",
	source: "external",
	readOnly: true,
	notice: null,
	companyId: ID,
	environment: "live",
	direction: "issued",
	status: "authorized",
	accessKey: "23050812345678000199000000000000123456789012",
	nfseNumber: "123",
	issuedAt: "2026-11-24T13:00:00.000Z",
	competenceDate: "2026-11-24",
	amount: 150,
	providerTaxId: "12345678000199",
	providerName: "Barbearia da Ana",
	takerTaxId: null,
	takerName: null,
	serviceCode: "060101",
	serviceDescription: "Corte de cabelo",
	cancelledAt: null,
	importedAt: "2026-11-25T03:00:00.000Z",
};

describe("payment reminder", () => {
	it("reads and saves the reminder of a company", async () => {
		const { arquivix, seen } = setup({ data: reminder });
		const got = await arquivix.companies.getPaymentReminder(ID);
		expect(got.data).toEqual(reminder);
		await arquivix.companies.setPaymentReminder(ID, {
			enabled: true,
			daysAfterIssue: 5,
			replyTo: null,
		});
		expect(seen.map((s) => [s.method, s.url.pathname])).toEqual([
			["GET", `/v1/companies/${ID}/payment-reminder`],
			["PUT", `/v1/companies/${ID}/payment-reminder`],
		]);
		expect(seen[1]?.body).toEqual({ enabled: true, daysAfterIssue: 5, replyTo: null });
	});

	it("brings the validation error code", async () => {
		const { arquivix } = setup(
			{ code: "ERROR_PAYMENT_REMINDER_DAYS_INVALID", message: "1 a 30 dias." },
			422,
		);
		const got = await arquivix.companies.setPaymentReminder(ID, { daysAfterIssue: 40 });
		expect(got.error?.code).toBe("ERROR_PAYMENT_REMINDER_DAYS_INVALID");
	});
});

describe("devices and notification preferences", () => {
	it("registers and removes a device", async () => {
		const device = {
			id: ID,
			platform: "android",
			createdAt: "2026-12-03T10:00:00.000Z",
			updatedAt: "2026-12-03T10:00:00.000Z",
		};
		const { arquivix, seen } = setup({ data: device }, 201);
		const got = await arquivix.devices.register({ token: "fcm-token", platform: "android" });
		expect(got.data).toEqual(device);
		await arquivix.devices.remove(ID);
		expect(seen.map((s) => [s.method, s.url.pathname])).toEqual([
			["POST", "/v1/devices"],
			["DELETE", `/v1/devices/${ID}`],
		]);
		expect(seen[0]?.body).toEqual({ token: "fcm-token", platform: "android" });
	});

	it("an API key gets ERROR_USER_REQUIRED", async () => {
		const { arquivix } = setup(
			{ code: "ERROR_USER_REQUIRED", message: "Only a signed-in person." },
			403,
		);
		const got = await arquivix.notificationPreferences.get();
		expect(got.error?.code).toBe("ERROR_USER_REQUIRED");
	});

	it("updates only the push notices sent", async () => {
		const prefs = {
			push: {
				invoiceAuthorized: true,
				invoiceRejected: true,
				invoiceViewed: false,
				invoicePaid: true,
				dasMeiReminder: true,
			},
		};
		const { arquivix, seen } = setup({ data: prefs });
		const got = await arquivix.notificationPreferences.update({ push: { invoiceViewed: false } });
		expect(got.data).toEqual(prefs);
		expect(seen[0]?.method).toBe("PUT");
		expect(seen[0]?.url.pathname).toBe("/v1/notification-preferences");
		expect(seen[0]?.body).toEqual({ push: { invoiceViewed: false } });
	});
});

describe("external invoices", () => {
	it("lists with the snake_case filters and gets one", async () => {
		const { arquivix, seen } = setup({
			data: [external],
			pagination: { limit: 10, hasMore: false, nextCursor: null },
		});
		const page = await arquivix.externalInvoices.list({
			companyId: ID,
			direction: "issued",
			year: 2026,
			limit: 10,
		});
		expect(page.data?.data[0]?.readOnly).toBe(true);
		const q = seen[0]?.url.searchParams;
		expect(seen[0]?.url.pathname).toBe("/v1/external-invoices");
		expect(q?.get("company_id")).toBe(ID);
		expect(q?.get("direction")).toBe("issued");
		expect(q?.get("year")).toBe("2026");
		expect(q?.get("limit")).toBe("10");

		const one = setup({ data: external });
		const got = await one.arquivix.externalInvoices.get(ID);
		expect(got.data?.nfseNumber).toBe("123");
		expect(one.seen[0]?.url.pathname).toBe(`/v1/external-invoices/${ID}`);
	});

	it("cancelling an external note answers ERROR_EXTERNAL_INVOICE_READ_ONLY", async () => {
		const { arquivix } = setup(
			{ code: "ERROR_EXTERNAL_INVOICE_READ_ONLY", message: "Imported read only." },
			409,
		);
		const got = await arquivix.invoices.cancel(ID, {
			reason: "OTHER",
			description: "Cancelamento de teste da nota",
		} as never);
		expect(got.error?.code).toBe("ERROR_EXTERNAL_INVOICE_READ_ONLY");
	});

	it("overview takes source and revenue summary takes origem", async () => {
		const { arquivix, seen } = setup({ data: {} });
		await arquivix.invoices.overview({ period: "30d", source: "all" });
		await arquivix.companies.revenueSummary(ID, { year: 2026, origem: "externa" });
		expect(seen[0]?.url.searchParams.get("source")).toBe("all");
		expect(seen[1]?.url.searchParams.get("origem")).toBe("externa");
	});
});
