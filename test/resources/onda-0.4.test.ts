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
	origem: "todas",
	limite_base: "producao",
	faturado_ano: 64800,
	faturado_por_origem: { arquivix: 64800, externa: 0 },
	por_mes: [5400, 5400, 5400, 5400, 5400, 5400, 5400, 5400, 5400, 5400, 5400, 5400],
	limite_vigente: 81000,
	limite_regra: "MEI: R$ 81.000,00 por ano",
	percentual_usado: 80,
	projecao_ano: 64800,
	faixa: "atencao",
	excesso: null,
	excesso_efeito: null,
	aviso_ano_anterior: null,
	proximo_das: { vencimento: "2026-12-21", competencia: "2026-11", adiado_por: "domingo" },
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
		expect(data?.limite_base).toBe("producao");
		expect(data?.por_mes).toHaveLength(12);
		expect(data?.top_servicos[0].codigo).toBe("010101");
	});

	it("leaves the year out when not given", async () => {
		const { arquivix, urls } = setup({ data: summary });
		await arquivix.companies.revenueSummary(COMPANY);
		expect(urls[0].searchParams.has("year")).toBe(false);
	});
});

const EFEITO =
	"Acima de 20% do limite: a empresa deixa de ser MEI desde 1º de janeiro (LC 123/2006, art. 18-A, §7º, III).";
const AVISO =
	"Em 2025 o faturamento passou do limite do MEI: a empresa pode não ser mais MEI em 2026.";

describe("companies.revenueSummary: excess of the MEI", () => {
	it("returns excesso, excesso_efeito and aviso_ano_anterior of a MEI above the limit", async () => {
		const { arquivix } = setup({
			data: {
				...summary,
				faturado_ano: 102000,
				percentual_usado: 125.93,
				faixa: "passou",
				excesso: "acima_20",
				excesso_efeito: EFEITO,
				aviso_ano_anterior: AVISO,
			} satisfies RevenueSummary,
		});
		const { data } = await arquivix.companies.revenueSummary(COMPANY, { year: 2026 });
		expect(data?.excesso).toBe("acima_20");
		expect(data?.excesso_efeito).toBe(EFEITO);
		expect(data?.aviso_ano_anterior).toBe(AVISO);
	});

	it("returns the three fields as null outside the MEI", async () => {
		const { arquivix } = setup({
			data: {
				...summary,
				regime: "Simples Nacional",
				limite_vigente: 4800000,
				limite_regra: "Simples Nacional: R$ 4.800.000,00 por ano",
				percentual_usado: 1.35,
				faixa: "ok",
			} satisfies RevenueSummary,
		});
		const { data } = await arquivix.companies.revenueSummary(COMPANY);
		expect(data?.regime).toBe("Simples Nacional");
		expect(data?.excesso).toBeNull();
		expect(data?.excesso_efeito).toBeNull();
		expect(data?.aviso_ano_anterior).toBeNull();
	});
});

describe("companies.revenueSummary: next DAS-MEI", () => {
	it("returns proximo_das of a MEI", async () => {
		const { arquivix } = setup({ data: summary });
		const { data } = await arquivix.companies.revenueSummary(COMPANY);
		expect(data?.proximo_das).toEqual({
			vencimento: "2026-12-21",
			competencia: "2026-11",
			adiado_por: "domingo",
		});
	});

	it("returns proximo_das as null outside the MEI", async () => {
		const { arquivix } = setup({
			data: { ...summary, regime: "Lucro Presumido", proximo_das: null } satisfies RevenueSummary,
		});
		const { data } = await arquivix.companies.revenueSummary(COMPANY);
		expect(data?.proximo_das).toBeNull();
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
