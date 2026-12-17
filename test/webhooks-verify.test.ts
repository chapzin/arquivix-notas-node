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

const V1_SECRET = "whsec_test_123";
const V1_TIMESTAMP = "1797528000";
const V1_BODY = '{"id":"evt_1","type":"nfse.invoice.authorized"}';
const V1_SIGNATURE = "v1=426d10cefb4f5edfa3120727c67d6553affe160f8a5a86551f93e20c04b7f2a5";
const V1_NOW = 1797528000 * 1000;

describe("ArquivixWebhooks.verifySignatureV1", () => {
	const verify = (
		overrides: {
			body?: string | Buffer;
			timestamp?: string | string[] | null;
			signature?: string | string[] | null;
			secret?: string;
			now?: Date | number;
			toleranceSeconds?: number;
		} = {},
	) =>
		ArquivixWebhooks.verifySignatureV1(
			overrides.body ?? V1_BODY,
			"timestamp" in overrides ? overrides.timestamp : V1_TIMESTAMP,
			"signature" in overrides ? overrides.signature : V1_SIGNATURE,
			overrides.secret ?? V1_SECRET,
			{ now: overrides.now ?? V1_NOW, toleranceSeconds: overrides.toleranceSeconds },
		);

	it("accepts the documented vector", () => {
		expect(verify()).toBe(true);
		expect(verify({ body: Buffer.from(V1_BODY) })).toBe(true);
		expect(verify({ now: new Date(V1_NOW) })).toBe(true);
		expect(verify({ timestamp: [V1_TIMESTAMP], signature: [V1_SIGNATURE] })).toBe(true);
	});

	it("accepts up to 300 seconds in both directions and rejects beyond", () => {
		expect(verify({ now: V1_NOW + 300_000 })).toBe(true);
		expect(verify({ now: V1_NOW - 300_000 })).toBe(true);
		expect(verify({ now: V1_NOW + 360_000 })).toBe(false);
		expect(verify({ now: V1_NOW - 360_000 })).toBe(false);
		expect(verify({ now: V1_NOW + 360_000, toleranceSeconds: 600 })).toBe(true);
	});

	it("rejects a tampered body or a wrong secret", () => {
		expect(verify({ body: V1_BODY.replace("evt_1", "evt_2") })).toBe(false);
		expect(verify({ secret: "whsec_other" })).toBe(false);
		expect(verify({ secret: "" })).toBe(false);
	});

	it("rejects a missing or malformed timestamp", () => {
		expect(verify({ timestamp: undefined })).toBe(false);
		expect(verify({ timestamp: null })).toBe(false);
		expect(verify({ timestamp: "" })).toBe(false);
		expect(verify({ timestamp: "1797528000.5" })).toBe(false);
		expect(verify({ timestamp: "abc" })).toBe(false);
		expect(verify({ timestamp: "1797528001" })).toBe(false);
	});

	it("rejects a missing or malformed v1 signature", () => {
		expect(verify({ signature: undefined })).toBe(false);
		expect(verify({ signature: "" })).toBe(false);
		expect(verify({ signature: V1_SIGNATURE.slice(3) })).toBe(false);
		expect(verify({ signature: V1_SIGNATURE.replace("v1=", "sha256=") })).toBe(false);
		expect(verify({ signature: V1_SIGNATURE.toUpperCase().replace("V1=", "v1=") })).toBe(false);
		expect(verify({ signature: V1_SIGNATURE.slice(0, -2) })).toBe(false);
		expect(verify({ signature: "v1=zzzz" })).toBe(false);
	});
});

describe("public exports", () => {
	it("exposes the client, error, events and version", () => {
		expect(typeof Arquivix).toBe("function");
		expect(typeof ArquivixWebhooks.verifySignature).toBe("function");
		expect(typeof ArquivixWebhooks.verifySignatureV1).toBe("function");
		expect(ArquivixApiError).toBeDefined();
		expect(WEBHOOK_EVENTS).toHaveLength(51);
		expect(WEBHOOK_EVENTS).toContain("cte.document.authorized");
		expect(WEBHOOK_EVENTS).toContain("nfse.invoice.cancelled");
		expect(WEBHOOK_EVENTS).toContain("nfse.invoice.cancellation_rejected");
		expect(WEBHOOK_EVENTS).toContain("nfse.invoice.fiscal_discrepancy");
		expect(WEBHOOK_EVENTS).not.toContain("webhook.test");
	});
});
