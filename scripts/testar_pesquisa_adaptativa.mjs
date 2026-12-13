import assert from "node:assert/strict";
import {
  classificarIntencaoPesquisa,
  avaliarQualidadeResultados,
  criarConsultaComplementar
} from "../pesquisa_adaptativa.mjs";

assert.equal(classificarIntencaoPesquisa("preço atual do iPhone").tipo, "atualidade");
assert.equal(classificarIntencaoPesquisa("notícias de tecnologia 2026").tipo, "atualidade");
assert.equal(classificarIntencaoPesquisa("diferença entre OLED e AMOLED").tipo, "comparacao");
assert.equal(classificarIntencaoPesquisa("como configurar roteador").tipo, "tutorial");
assert.equal(classificarIntencaoPesquisa("erro 0x80070005 Windows 11").tipo, "exata");
assert.equal(criarConsultaComplementar("erro 0x80070005 Windows 11", classificarIntencaoPesquisa("erro 0x80070005 Windows 11"), 2026), "erro 0x80070005 Windows 11");
assert.equal(criarConsultaComplementar("como trocar tela", classificarIntencaoPesquisa("como trocar tela"), 2026), "como trocar tela guia passo a passo");
assert.equal(criarConsultaComplementar("notícias de tecnologia", classificarIntencaoPesquisa("notícias de tecnologia"), 2026), "notícias de tecnologia 2026");

const bom = avaliarQualidadeResultados([
  { titulo: "iPhone bateria", snippet: "bateria e autonomia", url: "https://a.example/1", dominio: "a.example", provedores: ["bing", "yahoo"] },
  { titulo: "Bateria do iPhone", snippet: "capacidade e duração", url: "https://b.example/2", dominio: "b.example", provedores: ["ddg"] },
  { titulo: "iPhone e bateria", snippet: "dados técnicos", url: "https://c.example/3", dominio: "c.example", provedores: ["bing"] }
], ["iphone", "bateria"]);
assert.equal(bom.fraco, false);
assert.equal(bom.dominios, 3);

const ruim = avaliarQualidadeResultados([
  { titulo: "Outro assunto", snippet: "sem relação", url: "https://a.example/1", dominio: "a.example" }
], ["iphone", "bateria"]);
assert.equal(ruim.fraco, true);
assert.equal(ruim.motivo, "poucos-resultados");

console.log("OK: classificação de intenção, expansão conservadora e avaliação de qualidade adaptativa.");
