import { readFileSync } from "node:fs";
import { criarBuscaFontes, medirFontes } from "../bach_fontes_evidencia.js";

const corpus = JSON.parse(
  readFileSync(new URL("../data/fontes_semente_20261225.json", import.meta.url), "utf8"));
const conjunto = JSON.parse(
  readFileSync(new URL("./casos_fontes_novos_20261225.json", import.meta.url), "utf8"));

const busca = criarBuscaFontes(corpus.documentos);
const porCategoria = {};
for (const categoria of ["literal", "parafrase", "sem_cobertura"]) {
  porCategoria[categoria] = medirFontes(
    busca, conjunto.casos.filter((c) => c.categoria === categoria));
}
const geral = medirFontes(busca, conjunto.casos);

const portas = {
  acertoFonteAcimaDe90: geral.acertoFonteTopo1 > 0.9,
  citacaoCorreta100: geral.citacaoCorreta === 1,
  recusaCorretaAcimaDe90: geral.recusaCorreta > 0.9,
  latenciaP95DentroDe300ms: geral.latenciaP95Ms <= 300,
};

console.log(JSON.stringify({
  documentosNoManifesto: busca.total(),
  documentosRecusados: busca.recusados(),
  geral,
  porCategoria,
  portas,
  todasAsPortasPassaram: Object.values(portas).every(Boolean),
}, null, 2));
