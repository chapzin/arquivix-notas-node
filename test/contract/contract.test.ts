import { describe, expect, it } from "vitest";
import { Arquivix } from "../../src/index";

const enabled = Boolean(process.env.ARQUIVIX_API_KEY && process.env.ARQUIVIX_BASE_URL);

describe.skipIf(!enabled)("contract against a live instance", () => {
	it("reads health and a company page", async () => {
		const arquivix = new Arquivix();
		const live = await arquivix.health.live();
		expect(live.error).toBeUndefined();
		expect((live.data as { status: string }).status).toBe("ok");

		const page = await arquivix.companies.list({ limit: 1 });
		expect(page.error).toBeUndefined();
		expect(page.data?.pagination.limit).toBe(1);
		expect(Array.isArray(page.data?.data)).toBe(true);
	});
});
