import { createHmac, timingSafeEqual } from "node:crypto";

export interface VerifySignatureV1Options {
	/** Maximum distance between `X-Arquivix-Timestamp` and now, in seconds. Default 300. */
	toleranceSeconds?: number;
	/** Current time as a `Date` or milliseconds since the epoch. Default `Date.now()`. */
	now?: Date | number;
}

type HeaderValue = string | string[] | null | undefined;

const TIMESTAMP_PATTERN = /^[0-9]{1,12}$/;
const SIGNATURE_V1_PATTERN = /^v1=([0-9a-f]{64})$/;

export class ArquivixWebhooks {
	/** Default tolerance of {@link ArquivixWebhooks.verifySignatureV1}, in seconds. */
	static readonly DEFAULT_TOLERANCE_SECONDS = 300;

	private constructor() {}

	/**
	 * Verifies `X-Arquivix-Signature-V1: v1=<hex>`, the HMAC-SHA256 of `<timestamp>.<raw body>`,
	 * and rejects an `X-Arquivix-Timestamp` more than `toleranceSeconds` away from now, so a
	 * captured delivery cannot be replayed. Comparison is constant-time.
	 */
	static verifySignatureV1(
		rawBody: string | Buffer,
		timestampHeader: HeaderValue,
		signatureHeader: HeaderValue,
		secret: string,
		options: VerifySignatureV1Options = {},
	): boolean {
		if (typeof secret !== "string" || secret.length === 0) return false;
		const timestamp = singleHeader(timestampHeader);
		const signature = singleHeader(signatureHeader);
		if (timestamp === undefined || !TIMESTAMP_PATTERN.test(timestamp)) return false;
		const tolerance = options.toleranceSeconds ?? ArquivixWebhooks.DEFAULT_TOLERANCE_SECONDS;
		const nowMs = options.now instanceof Date ? options.now.getTime() : (options.now ?? Date.now());
		if (Math.abs(Math.floor(nowMs / 1000) - Number(timestamp)) > tolerance) return false;
		const match = signature === undefined ? null : SIGNATURE_V1_PATTERN.exec(signature);
		if (!match) return false;
		const received = Buffer.from(match[1], "hex");
		const expected = createHmac("sha256", secret).update(`${timestamp}.`).update(rawBody).digest();
		return timingSafeEqual(received, expected);
	}

	/**
	 * Verifies the previous `X-Arquivix-Signature: sha256=<hex>` header (HMAC of the body only).
	 *
	 * @deprecated Use {@link ArquivixWebhooks.verifySignatureV1}: this header has no timestamp, so
	 * it does not stop replays. The API sends it until 2027-06-30.
	 */
	static verifySignature(
		rawBody: string | Buffer,
		signatureHeader: string | null | undefined,
		secret: string,
	): boolean {
		if (typeof signatureHeader !== "string" || typeof secret !== "string" || secret.length === 0) {
			return false;
		}
		const match = /^sha256=([0-9a-f]{64})$/.exec(signatureHeader.trim());
		if (!match) return false;
		const received = Buffer.from(match[1], "hex");
		const expected = createHmac("sha256", secret).update(rawBody).digest();
		if (received.length !== expected.length) return false;
		return timingSafeEqual(received, expected);
	}
}

function singleHeader(value: HeaderValue): string | undefined {
	const first = Array.isArray(value) ? value[0] : value;
	return typeof first === "string" ? first.trim() : undefined;
}
