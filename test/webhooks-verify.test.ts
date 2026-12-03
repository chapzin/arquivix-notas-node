import { describe, expect, it } from "vitest";
import { Arquivix, ArquivixApiError, WEBHOOK_EVENTS } from "../src/index";
import { ArquivixWebhooks } from "../src/webhooks";

const BODY = '{"type":"nfse.invoice.authorized","data":{"id":"inv_1"}}';
const SECRET = "whsec_test_123";
const SIGNATURE = "sha256=8f9bd040d8f717b19618ab3395ddfa4b8c176b8dc863195227b88dd85426bbbc";

describe("ArquivixWebhooks.verifySignature", () => {
	it("accepts the known HMAC-SHA256 vector", () => {
		expect(ArquivixWebhooks.verifySignature(BODY, SIGNATURE, SECRET)).toBe(true);
		expect(ArquivixWebhooks.verifySignature(Buffer.from(BODY), SIGNATURE, SECRET)).toBe(true);
	});

	it("rejects a tampered body", () => {
		const tampered = BODY.replace("inv_1", "inv_2");
		expect(ArquivixWebhooks.verifySignature(tampered, SIGNATURE, SECRET)).toBe(false);
	});

	it("rejects a wrong secret", () => {
		expect(ArquivixWebhooks.verifySignature(BODY, SIGNATURE, "whsec_other")).toBe(false);
	});

	it("rejects malformed headers", () => {
		expect(ArquivixWebhooks.verifySignature(BODY, undefined, SECRET)).toBe(false);
		expect(ArquivixWebhooks.verifySignature(BODY, null, SECRET)).toBe(false);
		expect(
			ArquivixWebhooks.verifySignature(
				BODY,
				"8f9bd040d8f717b19618ab3395ddfa4b8c176b8dc863195227b88dd85426bbbc",
				SECRET,
			),
		).toBe(false);
		expect(ArquivixWebhooks.verifySignature(BODY, "sha256=zzzz", SECRET)).toBe(false);
		expect(ArquivixWebhooks.verifySignature(BODY, "", SECRET)).toBe(false);
		expect(ArquivixWebhooks.verifySignature(BODY, SIGNATURE, "")).toBe(false);
	});
});

describe("public exports", () => {
	it("exposes the client, error, events and version", () => {
		expect(typeof Arquivix).toBe("function");
		expect(typeof ArquivixWebhooks.verifySignature).toBe("function");
		expect(ArquivixApiError).toBeDefined();
		expect(WEBHOOK_EVENTS).toHaveLength(50);
		expect(WEBHOOK_EVENTS).toContain("cte.document.authorized");
		expect(WEBHOOK_EVENTS).toContain("nfse.invoice.cancelled");
		expect(WEBHOOK_EVENTS).toContain("nfse.invoice.cancellation_rejected");
		expect(WEBHOOK_EVENTS).toContain("nfse.invoice.fiscal_discrepancy");
		expect(WEBHOOK_EVENTS).not.toContain("webhook.test");
	});
});
