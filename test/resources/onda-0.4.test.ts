import { describe, expect, it } from "vitest";
import { Arquivix } from "../../src/client";
import type { RevenueSummary } from "../../src/types/company";
import type { ServiceCodeSuggestion } from "../../src/types/service-code";
import { API_KEY, BASE_URL, jsonResponse } from "../helpers";

function setup(body: unknown): { arquivix: Arquivix; urls: URL[] } {
	const urls: URL[] = [];
	const arquivix = new Arquivix({
		apiKey: API_KEY,
		baseUrl: BASE_URL,
		fetch: async (url) => {
			urls.push(new URL(url));
			return jsonResponse(body);
		},
	});
	return { arquivix, urls };
}

const COMPANY = "00000000-0000-4000-8000-000000000001";

const summary: RevenueSummary = {
	company_id: COMPANY,
	year: 2026,
	regime: "MEI",
	faturado_ano: 64800,
	por_mes: [5400, 5400, 5400, 5400, 5400, 5400, 5400, 5400, 5400, 5400, 5400, 5400],
	limite_vigente: 81000,
	limite_regra: "MEI: R$ 81.000,00 por ano",
	percentual_usado: 80,
	projecao_ano: 64800,
	faixa: "atencao",
	top_clientes: [{ nome: "Cliente A", total: 32400 }],
	top_servicos: [{ codigo: "010101", descricao: "Análise de sistemas", total: 64800 }],
};

describe("companies.revenueSummary", () => {
	it("sends the year and returns the summary from data", async () => {
		const { arquivix, urls } = setup({ data: summary });
		const { data, error } = await arquivix.companies.revenueSummary(COMPANY, { year: 2026 });
		expect(error).toBeUndefined();
		expect(urls[0].pathname).toBe(`/v1/companies/${COMPANY}/revenue-summary`);
		expect(urls[0].searchParams.get("year")).toBe("2026");
		expect(data?.faixa).toBe("atencao");
		expect(data?.por_mes).toHaveLength(12);
		expect(data?.top_servicos[0].codigo).toBe("010101");
	});

	it("leaves the year out when not given", async () => {
		const { arquivix, urls } = setup({ data: summary });
		await arquivix.companies.revenueSummary(COMPANY);
		expect(urls[0].searchParams.has("year")).toBe(false);
	});
});

describe("serviceCodes.suggest (preview)", () => {
	it("sends q and company_id and returns the candidates", async () => {
		const suggestion: ServiceCodeSuggestion = {
			candidatos: [
				{
					cTribNac: "010101",
					item_lc116: "1.01",
					descricao: "Análise e desenvolvimento de sistemas.",
					motivo: "Profissão conhecida: programador",
					confianca: "alta",
				},
			],
			aviso_mei: null,
		};
		const { arquivix, urls } = setup({ data: suggestion });
		const { data } = await arquivix.serviceCodes.suggest("criação de sites", {
			companyId: COMPANY,
		});
		expect(urls[0].pathname).toBe("/v1/service-codes/suggest");
		expect(urls[0].searchParams.get("q")).toBe("criação de sites");
		expect(urls[0].searchParams.get("company_id")).toBe(COMPANY);
		expect(data?.candidatos[0].confianca).toBe("alta");
	});
});
