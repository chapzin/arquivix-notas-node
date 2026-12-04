import { describe, expect, it } from "vitest";
import { Arquivix } from "../../src/client";
import { INVOICE_PAYMENT_FILTERS } from "../../src/types/invoice";
import type { InvoicePix } from "../../src/types/receivables";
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

describe("due date and reminder of a note", () => {
	it("sends both fields to PUT /invoices/{id}/payment-terms", async () => {
		const { arquivix, seen } = setup({
			data: { id: ID, paymentDueDate: "2026-12-20", paymentReminder: true },
		});
		const { data } = await arquivix.invoices.setPaymentTerms(ID, {
			dueDate: "2026-12-20",
			reminder: true,
		});
		expect(data?.paymentDueDate).toBe("2026-12-20");
		expect(seen[0].method).toBe("PUT");
		expect(seen[0].url.pathname).toBe(`/v1/invoices/${ID}/payment-terms`);
		expect(seen[0].body).toEqual({ dueDate: "2026-12-20", reminder: true });
	});

	it("null clears them", async () => {
		const { arquivix, seen } = setup({ data: { id: ID } });
		await arquivix.invoices.setPaymentTerms(ID, { dueDate: null, reminder: null });
		expect(seen[0].body).toEqual({ dueDate: null, reminder: null });
	});

	it("a due date out of range is 422 ERROR_PAYMENT_DUE_DATE_INVALID", async () => {
		const { arquivix } = setup(
			{ code: "ERROR_PAYMENT_DUE_DATE_INVALID", message: "Vencimento inválido." },
			422,
		);
		const { error } = await arquivix.invoices.setPaymentTerms(ID, {
			dueDate: "2020-01-01",
			reminder: null,
		});
		expect(error?.status).toBe(422);
		expect(error?.code).toBe("ERROR_PAYMENT_DUE_DATE_INVALID");
	});
});

describe("notes to receive", () => {
	it("lists by payment state", async () => {
		expect(INVOICE_PAYMENT_FILTERS).toEqual(["receivable", "viewed", "paid"]);
		const { arquivix, seen } = setup({ data: [], pagination: { nextCursor: null } });
		await arquivix.invoices.list({ payment: "receivable" });
		expect(seen[0].url.searchParams.get("payment")).toBe("receivable");
	});

	it("a Pix in doubt comes with unavailable and no code", async () => {
		const pix: InvoicePix = {
			invoiceId: ID,
			copiaECola: null,
			amount: null,
			unavailable: { code: "NET_DIFFERS_FROM_NFSE", message: "O líquido não bate." },
		};
		const { arquivix } = setup({ data: pix });
		const { data } = await arquivix.invoices.pix(ID);
		expect(data?.unavailable?.code).toBe("NET_DIFFERS_FROM_NFSE");
		expect(data?.copiaECola).toBeNull();
	});
});
