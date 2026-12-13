import assert from "node:assert/strict";
import { Planning } from "../planning.js?v=84";

const ia = Planning.analisar("planeje construir uma IA generativa própria", { hasAI: false });
assert.equal(ia?.tipo, "ia");
assert.ok(ia.etapas.length >= 5);
assert.match(ia.texto, /MLP classificadora de intenções/);
assert.match(ia.texto, /Transformer decoder-only/);
assert.match(ia.texto, /treino, validação e teste/);

const app = Planning.analisar(
  "organize criar um app de tarefas no iPhone, grátis e para iniciante",
  { hasAI: false }
);
assert.equal(app?.tipo, "software");
assert.ok(app.restricoes.includes("usar celular"));
assert.ok(app.restricoes.includes("baixo custo"));
assert.ok(app.restricoes.includes("nível iniciante"));
assert.match(app.texto, /não presuma que existe um computador/);
assert.match(app.texto, /recursos gratuitos/);

const bug = Planning.analisar("planeje corrigir um bug que impede o chat de abrir", { hasAI: false });
assert.equal(bug?.tipo, "diagnostico");
assert.match(bug.texto, /Reproduzir/);
assert.match(bug.texto, /rollback/);

const pesquisa = Planning.analisar("planeje pesquisar as causas de uma falha", { hasAI: false });
assert.equal(pesquisa?.tipo, "diagnostico", "problema técnico deve priorizar diagnóstico");

const simples = Planning.analisar("/plano simples organizar minha rotina", { hasAI: true });
assert.ok(simples, "modo simples deve continuar disponível");

assert.equal(Planning.analisar("oi", { hasAI: false }), null);
assert.equal(Planning.analisar("planeje", { hasAI: false })?.tipo, "ajuda");

console.log("OK: planejamento por domínio, restrições explícitas, critérios de conclusão e limites honestos.");
