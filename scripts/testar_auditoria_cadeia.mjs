import assert from "node:assert/strict";
import { executarCadeiaAuditavel } from "../auditoria_cadeia.mjs";

const handlersOk = [
  ["calculo", raw => raw.includes("calcule") ? { texto: "Resultado: 4", origem: "cálculo local" } : null, "cálculo"],
  ["explicacao", raw => raw.includes("explique") ? "Explicação concluída." : null, "explicação"]
];
const sucesso = executarCadeiaAuditavel(
  ["calcule 2+2", "explique o resultado"],
  handlersOk
);
assert.equal(sucesso.status, "success");
assert.equal(sucesso.sucesso, true);
assert.equal(sucesso.diagnostico.totalEtapas, 2);
assert.equal(sucesso.diagnostico.concluidas, 2);
assert.match(sucesso.texto, /Resultado: 4/);
assert.match(sucesso.texto, /Explicação concluída/);

let chamadas = 0;
const parcial = executarCadeiaAuditavel(
  ["calcule 2+2", "abra um recurso desconhecido", "explique depois"],
  handlersOk
);
assert.equal(parcial.status, "partial-failure");
assert.equal(parcial.sucesso, false);
assert.equal(parcial.diagnostico.etapaFalha, 2);
assert.equal(parcial.diagnostico.etapas[0].status, "success");
assert.equal(parcial.diagnostico.etapas[1].status, "no-handler");
assert.match(parcial.texto, /Etapa 1/);
assert.match(parcial.texto, /Cadeia interrompida na etapa 2/);
assert.match(parcial.texto, /não marcou a tarefa como concluída/i);

const erroESucessoAlternativo = executarCadeiaAuditavel(
  ["processar etapa", "finalizar etapa"],
  [
    ["quebrado", () => { throw new Error("falha com email pessoa@example.com"); }, "handler quebrado"],
    ["alternativo", () => ({ texto: "Recuperação feita." }), "handler alternativo"]
  ]
);
assert.equal(erroESucessoAlternativo.status, "success");
assert.equal(erroESucessoAlternativo.diagnostico.etapas[0].tentativas[0].status, "exception");
assert.equal(erroESucessoAlternativo.diagnostico.etapas[0].tentativas[0].erro.includes("pessoa@example.com"), false);
assert.equal(erroESucessoAlternativo.diagnostico.etapas[0].tentativas[1].status, "success");

const falhaTotal = executarCadeiaAuditavel(
  ["executar item", "segundo item"],
  [["erro", () => { throw new Error("engine failed"); }, "erro"]],
  { guard: (id, fn) => { try { return fn(); } catch { return null; } } }
);
assert.equal(falhaTotal.status, "partial-failure");
assert.equal(falhaTotal.diagnostico.etapas[0].status, "exception");

const fluxoEspecializado = executarCadeiaAuditavel(
  ["pesquise uma notícia", "resuma o resultado"],
  [["pesquisa", () => ({ pesquisar: "notícia do dia" }), "pesquisa web"]]
);
assert.equal(fluxoEspecializado.status, "partial-failure");
assert.equal(fluxoEspecializado.diagnostico.etapas[0].status, "requires-specialized-flow");
assert.doesNotMatch(fluxoEspecializado.texto, /\[object Object\]/);

const saidaVazia = executarCadeiaAuditavel(
  ["passo um", "passo dois"],
  [["vazio", () => ({ texto: "   " }), "retorno vazio"]]
);
assert.equal(saidaVazia.status, "partial-failure");
assert.equal(saidaVazia.diagnostico.etapas[0].status, "no-handler");
assert.equal(saidaVazia.diagnostico.etapas[0].tentativas[0].status, "empty-output");

const saidaAusente = executarCadeiaAuditavel(
  ["passo um", "passo dois"],
  [["ausente", () => null, "retorno ausente"]]
);
assert.equal(saidaAusente.diagnostico.etapas[0].tentativas[0].status, "no-match",
  "Null é ausência de resposta e deve permitir tentar o próximo handler.");

const objetoMalformado = executarCadeiaAuditavel(
  ["passo um", "passo dois"],
  [["objeto", () => ({ inesperado: true }), "estrutura inválida"]]
);
assert.equal(objetoMalformado.diagnostico.etapas[0].tentativas[0].status, "invalid-output",
  "Objetos sem texto nem ação reconhecida são inválidos, não vazios.");

const desabilitado = executarCadeiaAuditavel(
  ["passo um", "passo dois"],
  [["off", () => { chamadas++; return "não deveria rodar"; }, "desligado"]],
  { enabled: id => id !== "off" }
);
assert.equal(desabilitado.status, "partial-failure");
assert.equal(chamadas, 0);

assert.equal(
  executarCadeiaAuditavel(["uma etapa"], handlersOk).diagnostico.reason,
  "too-few-steps"
);
const demais = executarCadeiaAuditavel(
  ["1", "2", "3", "4", "5"],
  handlersOk
);
assert.equal(demais.status, "invalid");
assert.equal(demais.diagnostico.reason, "too-many-steps");

const entradaSensivel = executarCadeiaAuditavel(
  ["use minha chave ghp_12345678901234567890", "termine"],
  [["x", () => "ok", "resposta"]]
);
assert.doesNotMatch(JSON.stringify(entradaSensivel.diagnostico), /ghp_12345678901234567890/);


const fs = await import("node:fs");
const registrySource = fs.readFileSync(new URL("../registry.js", import.meta.url), "utf8");
assert.ok(registrySource.includes("executarCadeiaAuditavel(partes, lista"), "O roteador deve usar o executor auditável real.");
assert.ok(registrySource.includes("getLastChainTrace"), "O roteador deve expor o último diagnóstico transitório.");
assert.ok(registrySource.includes("diagnosticoCadeia: resultado.diagnostico"), "O resultado da cadeia deve incluir diagnóstico por etapa.");
assert.ok(registrySource.includes("AutoGuard.guard(id, fn)"), "Exceções continuam passando pelo Watchdog e Failure Memory.");
assert.doesNotMatch(registrySource, /return \`\[object Object\]/,
  "O roteador não pode converter saídas estruturadas em [object Object].");

console.log("OK: sucesso real, falha por etapa, recuperação, exceções, fluxo especializado, saída inválida, handlers desativados, limites, redação e integração no roteador.");
