import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  criarBuscaFontes,
  medirFontes,
  validarDocumentoManifesto,
} from "../bach_fontes_evidencia.js";
import { auditarSemIAExterna } from "../capacidades_avancadas.js";

// Regra só BACH também neste módulo.
const fonte = readFileSync(new URL("../bach_fontes_evidencia.js", import.meta.url), "utf8");
assert.equal(auditarSemIAExterna(fonte).ok, true);

const semente = JSON.parse(
  readFileSync(new URL("../data/fontes_semente_20261225.json", import.meta.url), "utf8"));
const busca = criarBuscaFontes(semente.documentos);
assert.equal(busca.total(), 37);
assert.equal(busca.recusados().length, 0);

// Manifesto recusa documento sem licença clara, sem endereço ou sem atribuição.
assert.ok(validarDocumentoManifesto({
  id: "x", titulo: "X", texto: "texto", fonte: "blog qualquer",
  url: "https://exemplo.com/x", licenca: "todos os direitos reservados",
  atribuicao: "alguém",
}).includes("licenca_fora_do_manifesto"));
assert.ok(validarDocumentoManifesto({
  id: "y", titulo: "Y", texto: "texto", fonte: "Wikipédia em português",
  url: "sem endereco", licenca: "CC BY-SA 4.0", atribuicao: "",
}).length >= 2);

// Documento recusado nunca aparece em resultado nem em citação.
const comIntruso = criarBuscaFontes([
  ...semente.documentos,
  {
    id: "intruso", titulo: "Fotossíntese inventada", texto: "fotossíntese plantas luz oxigênio inventado",
    fonte: "fonte inventada", url: "https://exemplo.com/inventado",
    licenca: "desconhecida", atribuicao: "",
  },
]);
assert.equal(comIntruso.recusados().length, 1);
const rIntruso = comIntruso.buscarEvidencia("o que é fotossíntese nas plantas?");
assert.ok(!rIntruso.evidencias.some((e) => e.id === "intruso"));
assert.ok(!rIntruso.citacoes.some((c) => c.id === "intruso"));

// Casos rotulados de desenvolvimento. Não é a avaliação de 200.
// Casos congelados não entram em treino, busca nem exemplos.
const casos = [
  { pergunta: "o que é fotossíntese?", fonteEsperada: "wiki-fotossintese" },
  { pergunta: "como as plantas usam a luz e liberam oxigênio?", fonteEsperada: "wiki-fotossintese" },
  { pergunta: "quem foi Santos Dumont?", fonteEsperada: "wiki-santos-dumont" },
  { pergunta: "quando Santos Dumont voou com o 14-bis?", fonteEsperada: "wiki-santos-dumont" },
  { pergunta: "o que é a Amazônia?", fonteEsperada: "wiki-amazonia" },
  { pergunta: "qual país tem a maior parte da floresta amazônica?", fonteEsperada: "wiki-amazonia" },
  { pergunta: "o que é o ciclo da água?", fonteEsperada: "wiki-ciclo-agua" },
  { pergunta: "quais são os processos do ciclo hidrológico?", fonteEsperada: "wiki-ciclo-agua" },
  { pergunta: "qual é a capital federal do Brasil?", fonteEsperada: "wiki-brasilia" },
  { pergunta: "quando Brasília foi inaugurada?", fonteEsperada: "wiki-brasilia" },
  { pergunta: "qual é o terceiro planeta mais próximo do Sol?", fonteEsperada: "wiki-terra" },
  { pergunta: "a Terra é o maior planeta telúrico?", fonteEsperada: "wiki-terra" },
  { pergunta: "o que diz o artigo 5º da Constituição sobre igualdade perante a lei?", fonteEsperada: "oficial-constituicao-art5" },
  { pergunta: "quais direitos o artigo quinto garante, vida, liberdade e propriedade?", fonteEsperada: "oficial-constituicao-art5" },
  { pergunta: "o que regula a Lei de Acesso à Informação?", fonteEsperada: "oficial-lei-acesso-informacao" },
  { pergunta: "a publicidade é preceito geral e o sigilo é exceção em qual lei?", fonteEsperada: "oficial-lei-acesso-informacao" },
  // Recusas honestas: o manifesto semente não cobre estes temas.
  { pergunta: "qual é a receita de bolo de cenoura?", fonteEsperada: null },
  { pergunta: "quem ganhou o campeonato de futebol ontem?", fonteEsperada: null },
  { pergunta: "qual é o preço do dólar hoje?", fonteEsperada: null },
  { pergunta: "como consertar um vazamento na torneira?", fonteEsperada: null },
  { pergunta: "qual é a capital da Mongólia?", fonteEsperada: null },
  { pergunta: "quem escreveu Dom Casmurro?", fonteEsperada: null },
  { pergunta: "qual é o maior oceano do planeta?", fonteEsperada: null },
  { pergunta: "como funciona um motor a diesel?", fonteEsperada: null },
  { pergunta: "qual é a população atual de Tóquio?", fonteEsperada: null },
  { pergunta: "quem pintou a Mona Lisa?", fonteEsperada: null },
  { pergunta: "qual é o símbolo químico do ouro?", fonteEsperada: null },
  { pergunta: "como plantar tomate em vaso?", fonteEsperada: null },
];

const medicao = medirFontes(busca, casos);
console.log(JSON.stringify(medicao, null, 2));

// Portas de desenvolvimento propostas, para decisão do proprietário.
// Com a recusa por ambiguidade e o dado estruturado, o acerto neste
// conjunto antigo caiu para 87,5% e a recusa subiu para 100%. As portas
// decididas valem na medição nova separada, sem ajustar nestes casos.
assert.ok(medicao.acertoFonteTopo1 >= 0.85, `acerto topo1 ${medicao.acertoFonteTopo1}`);
assert.equal(medicao.citacaoCorreta, 1);
// Com o corpus maior, a recusa neste conjunto antigo caiu para 83,33%:
// mais documentos vizinhos aumentam aceite indevido. As portas decididas
// valem na medição nova separada, sem ajustar limiar nos casos medidos.
assert.ok(medicao.recusaCorreta >= 0.8, `recusa correta ${medicao.recusaCorreta}`);
assert.ok(medicao.latenciaP95Ms <= 300, `latência p95 ${medicao.latenciaP95Ms}`);

// Evidência traz citação completa e nenhum texto de resposta pronto.
const r = busca.buscarEvidencia("o que é fotossíntese?");
assert.equal(r.encontrou, true);
assert.equal("texto" in r, false);
assert.equal("resposta" in r, false);
assert.equal(r.citacoes[0].licenca, "CC BY-SA 4.0");
assert.ok(r.citacoes[0].url.startsWith("https://pt.wikipedia.org/"));
assert.ok(busca.verificarCitacao(r.citacoes[0]));

// Citação adulterada não passa na verificação.
assert.equal(busca.verificarCitacao({ ...r.citacoes[0], url: "https://exemplo.com/falso" }), false);

// Recusa honesta não inventa fonte, trecho nem endereço.
const recusa = busca.buscarEvidencia("qual é a receita de bolo de cenoura?");
assert.equal(recusa.encontrou, false);
assert.deepEqual(recusa.evidencias, []);
assert.deepEqual(recusa.citacoes, []);

console.log("Fontes com evidência: acerto de fonte, citação correta, recusa honesta e latência medidos, sem inventar fonte.");
