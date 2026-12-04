import { describe, expect, it } from "vitest";
import { Arquivix } from "../../src/client";
import type { InvoicePix, PixKey } from "../../src/types/receivables";
import { WEBHOOK_EVENTS } from "../../src/types/webhook";
import { API_KEY, BASE_URL, jsonResponse } from "../helpers";

interface Seen {
	url: URL;
	method: string;
	body: unknown;
}

function setup(body: unknown): { arquivix: Arquivix; seen: Seen[] } {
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
			return jsonResponse(body);
		},
	});
	return { arquivix, seen };
}

const ID = "00000000-0000-4000-8000-000000000001";

const pixKey: PixKey = {
	type: "cnpj",
	key: "12345678000195",
	declaredByOwner: false,
	matchesCompanyTaxId: true,
	warning: null,
	updatedAt: "2026-12-01T12:00:00.000Z",
};

describe("Pix key of the company", () => {
	it("sets the key with the declaration", async () => {
		const { arquivix, seen } = setup({ data: pixKey });
		const { data } = await arquivix.companies.setPixKey(ID, {
			type: "email",
			key: "financeiro@example.com",
			declaredByOwner: true,
		});
		expect(data?.matchesCompanyTaxId).toBe(true);
		expect(seen[0].method).toBe("PUT");
		expect(seen[0].url.pathname).toBe(`/v1/companies/${ID}/pix-key`);
		expect(seen[0].body).toEqual({
			type: "email",
			key: "financeiro@example.com",
			declaredByOwner: true,
		});
	});

	it("returns null when the company has no key", async () => {
		const { arquivix } = setup({ data: null });
		const { data, error } = await arquivix.companies.getPixKey(ID);
		expect(error).toBeUndefined();
		expect(data).toBeNull();
	});
});

describe("Pix and payment of a note", () => {
	it("reads the static Pix code", async () => {
		const pix: InvoicePix = {
			invoiceId: ID,
			copiaECola: "00020126...6304ABCD",
			amount: 950.5,
			unavailable: null,
		};
		const { arquivix, seen } = setup({ data: pix });
		const { data } = await arquivix.invoices.pix(ID);
		expect(data?.amount).toBe(950.5);
		expect(seen[0].url.pathname).toBe(`/v1/invoices/${ID}/pix`);
	});

	it("marks and unmarks the note paid by hand", async () => {
		const { arquivix, seen } = setup({ data: { id: ID, paidAt: "2026-12-02T10:00:00.000Z" } });
		const paid = await arquivix.invoices.markPaid(ID);
		expect(paid.data?.paidAt).toBe("2026-12-02T10:00:00.000Z");
		await arquivix.invoices.unmarkPaid(ID);
		expect(seen.map((s) => s.method)).toEqual(["POST", "DELETE"]);
		expect(seen[1].url.pathname).toBe(`/v1/invoices/${ID}/paid`);
	});
});

describe("emailPreferences", () => {
	it("turns the DAS-MEI reminder off", async () => {
		const { arquivix, seen } = setup({ data: { dasMeiReminder: false } });
		const { data } = await arquivix.emailPreferences.update({ dasMeiReminder: false });
		expect(data?.dasMeiReminder).toBe(false);
		expect(seen[0].method).toBe("PUT");
		expect(seen[0].url.pathname).toBe("/v1/email-preferences");
		expect(seen[0].body).toEqual({ dasMeiReminder: false });
	});
});

describe("webhook events", () => {
	it("include nfse.invoice.viewed", () => {
		expect(WEBHOOK_EVENTS).toContain("nfse.invoice.viewed");
	});
});
