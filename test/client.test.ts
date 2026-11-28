import { afterEach, describe, expect, it, vi } from "vitest";
import { Arquivix } from "../src/client";
import { API_KEY, jsonResponse } from "./helpers";

afterEach(() => {
	vi.unstubAllEnvs();
	vi.unstubAllGlobals();
});

describe("Arquivix", () => {
	it("throws on construction without apiKey", () => {
		vi.stubEnv("ARQUIVIX_API_KEY", "");
		expect(() => new Arquivix({ baseUrl: "http://localhost:4000" })).toThrow(/apiKey/);
	});

	it("reads ARQUIVIX_API_KEY and ARQUIVIX_BASE_URL from environment", async () => {
		vi.stubEnv("ARQUIVIX_API_KEY", `arquivix_live_${"b".repeat(40)}`);
		vi.stubEnv("ARQUIVIX_BASE_URL", "https://instalacao.exemplo.com");
		const seen: string[] = [];
		const arquivix = new Arquivix({
			fetch: async (url: string) => {
				seen.push(url);
				return jsonResponse({ status: "ok" });
			},
		});
		await arquivix.health.live();
		expect(seen[0]).toBe("https://instalacao.exemplo.com/v1/health/live");
	});

	it("uses https://api-notas.arquivix.com as default baseUrl", async () => {
		vi.stubEnv("ARQUIVIX_BASE_URL", "");
		vi.stubEnv("ARQUIVIX_API_KEY", "");
		const seen: string[] = [];
		const arquivix = new Arquivix({
			apiKey: API_KEY,
			fetch: async (url: string) => {
				seen.push(url);
				return jsonResponse({ status: "ok" });
			},
		});
		await arquivix.health.ready();
		expect(seen[0]).toBe("https://api-notas.arquivix.com/v1/health/ready");
	});

	it("health.live returns the raw object (no data envelope)", async () => {
		const arquivix = new Arquivix({
			apiKey: API_KEY,
			baseUrl: "http://localhost:4000",
			fetch: async () =>
				jsonResponse({ status: "ok", timestamp: "2026-10-12T16:04:48.268Z", uptime: 10867 }),
		});
		const res = await arquivix.health.live();
		expect(res.error).toBeUndefined();
		expect(res.data).toEqual({
			status: "ok",
			timestamp: "2026-10-12T16:04:48.268Z",
			uptime: 10867,
		});
	});
});
