import { describe, expect, it } from "vitest";
import { Arquivix } from "../../src/client";
import type { IntegrationUnmatchedPayment } from "../../src/types/integration";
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
const INVOICE = "00000000-0000-4000-8000-000000000002";

describe("a payment marks the invoice as paid", () => {
	it("update sends issueOnPayment to PATCH /integrations/connections/{id}", async () => {
		const { arquivix, seen } = setup({
			data: {
				id: ID,
				issueOnPayment: false,
				credentialHints: { access_token: "9f3a", webhookToken: null },
			},
		});
		const { data } = await arquivix.integrations.connections.update(ID, { issueOnPayment: false });
		expect(data?.issueOnPayment).toBe(false);
		expect(data?.credentialHints).toEqual({ access_token: "9f3a", webhookToken: null });
		expect(seen[0].method).toBe("PATCH");
		expect(seen[0].url.pathname).toBe(`/v1/integrations/connections/${ID}`);
		expect(seen[0].body).toEqual({ issueOnPayment: false });
	});

	it("turning it on in live comes back as an open error code", async () => {
		const { arquivix } = setup(
			{ code: "ERROR_INTEGRATION_ISSUE_ON_PAYMENT_LOCKED", message: "Em breve." },
			409,
		);
		const { error } = await arquivix.integrations.connections.update(ID, {
			issueOnPayment: true,
		});
		expect(error?.status).toBe(409);
		expect(error?.code).toBe("ERROR_INTEGRATION_ISSUE_ON_PAYMENT_LOCKED");
	});

	it("create takes issueOnPayment", async () => {
		const { arquivix, seen } = setup({ data: { id: ID, issueOnPayment: false } });
		await arquivix.integrations.connections.create({
			companyId: ID,
			provider: "asaas",
			environment: "test",
			credentials: { access_token: "x" },
			issueOnPayment: false,
		});
		expect((seen[0].body as { issueOnPayment: boolean }).issueOnPayment).toBe(false);
	});

	it("listUnmatched reads GET /integrations/payments/unmatched with its candidates", async () => {
		const payment = {
			id: ID,
			paymentMatch: "ambiguous",
			paidInvoiceId: null,
			candidates: [
				{
					invoiceId: INVOICE,
					nfseNumber: "7",
					amountCents: 100000,
					issuedAt: "2026-12-01T00:00:00.000Z",
					paidAt: null,
				},
			],
		};
		const { arquivix, seen } = setup({ data: [payment] });
		const { data } = await arquivix.integrations.payments.listUnmatched({
			environment: "test",
			limit: 20,
		});
		const rows = data as IntegrationUnmatchedPayment[];
		expect(rows[0].paymentMatch).toBe("ambiguous");
		expect(rows[0].candidates[0].invoiceId).toBe(INVOICE);
		expect(seen[0].method).toBe("GET");
		expect(seen[0].url.pathname).toBe("/v1/integrations/payments/unmatched");
		expect(seen[0].url.searchParams.get("environment")).toBe("test");
		expect(seen[0].url.searchParams.get("limit")).toBe("20");
	});

	it("matchPayment posts the chosen invoice", async () => {
		const { arquivix, seen } = setup({
			data: { id: ID, paymentMatch: "matched", paidInvoiceId: INVOICE },
		});
		const { data } = await arquivix.integrations.operations.matchPayment(ID, {
			invoiceId: INVOICE,
		});
		expect(data?.paymentMatch).toBe("matched");
		expect(data?.paidInvoiceId).toBe(INVOICE);
		expect(seen[0].method).toBe("POST");
		expect(seen[0].url.pathname).toBe(`/v1/integrations/operations/${ID}/match`);
		expect(seen[0].body).toEqual({ invoiceId: INVOICE });
	});

	it("an unknown paymentMatch passes through unchanged", async () => {
		const { arquivix } = setup({
			data: { id: ID, paymentMatch: "something_new", paidInvoiceId: null },
		});
		const { data } = await arquivix.integrations.operations.get(ID);
		expect(data?.paymentMatch as string).toBe("something_new");
	});
});
