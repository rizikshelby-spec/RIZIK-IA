import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { CompreensaoInstrucoes } from "../compreensao_instrucoes.js";
import { RaciocinioIA } from "../raciocinio_ia.js";
import { Intelligence } from "../intelligence.js";
import { LinguagemPtBR } from "../linguagem_ptbr.js";
import { AgenteCognitivo } from "../agente_cognitivo.js";
import { BACHCognition } from "../bach_cognition.js";

const tasks = [];
function run(id, category, description, fn) {
  try {
    fn();
    tasks.push({
      id, category, description, passed: true,
      source: "independent-new-task",
      derived_from_benchmark31: false
    });
  } catch (error) {
    tasks.push({
      id, category, description, passed: false,
      source: "independent-new-task",
      derived_from_benchmark31: false,
      error: String(error?.message || error).slice(0, 500)
    });
  }
}
const parse = (text, context = {}) => CompreensaoInstrucoes.interpretar(text, context);

run("comp-001", "comprehension", "Separar três instruções ordenadas e preservar uma restrição.", () => {
  const plan = parse([
    "Execute estas etapas:",
    "1. Organize os relatórios por data.",
    "2. Preserve as versões anteriores.",
    "3. Registre as alterações realizadas."
  ].join("\n"));
  assert.equal(plan.isInstruction, true);
  assert.equal(plan.tasks.length, 3);
  assert.ok(plan.constraints.some(item => item.kind === "preserve"));
});

run("comp-002", "comprehension", "Extrair formatos combinados e limite exato de itens.", () => {
  const plan = parse("Compare os sensores em uma tabela e inclua exatamente 4 itens numerados.");
  assert.ok(plan.outputFormats.includes("table"));
  assert.ok(plan.outputFormats.includes("numbered_list"));
  assert.deepEqual(plan.length, { unit: "items", exact: 4 });
});

run("comp-003", "comprehension", "Distinguir pergunta explicativa de pedido executável.", () => {
  const plan = parse("Por que a maré varia ao longo do dia?");
  assert.equal(plan.isInstruction, false);
  assert.equal(plan.tasks.length, 0);
});

run("comp-004", "comprehension", "Interpretar pedido educado com tamanho de saída definido.", () => {
  const plan = parse("Escreva exatamente 2 parágrafos sobre o processo.");
  assert.equal(plan.isInstruction, true);
  assert.deepEqual(plan.length, { unit: "paragraphs", exact: 2 });
});

run("comp-005", "comprehension", "Manter proibição de pesquisa e preservação de ordem.", () => {
  const plan = parse("Não use APIs externas e preserve a ordem original dos registros.");
  assert.ok(plan.constraints.some(item => item.kind === "exclude"));
  assert.ok(plan.constraints.some(item => item.kind === "preserve"));
});

run("math-001", "mathematics_logic", "Resolver expressão com precedência de operadores.", () => {
  assert.equal(Intelligence.calculate("18 * 7 + 24 / 6"), 130);
});

run("math-002", "mathematics_logic", "Resolver potência com sinal negativo e parênteses.", () => {
  assert.equal(Intelligence.calculate("-3 ^ 2"), -9);
  assert.equal(Intelligence.calculate("(-3) ^ 2"), 9);
});

run("math-003", "mathematics_logic", "Calcular potência encadeada e expoente negativo.", () => {
  assert.equal(Intelligence.calculate("2 ^ 3 ^ 2"), 512);
  assert.equal(Intelligence.calculate("5 ^ -2"), 0.04);
});

run("math-004", "mathematics_logic", "Comparar frações não equivalentes por valor exato.", () => {
  const result = Intelligence.compareFractions("5/8", "7/12");
  assert.equal(result.order, 1);
  assert.equal(result.relation, "maior");
});

run("math-005", "mathematics_logic", "Resolver percentual aplicado a uma quantidade nova.", () => {
  const result = RaciocinioIA.resolverCalculoDireto("Calcule 12% de 850.");
  assert.equal(result?.value, 102);
});

run("math-006", "mathematics_logic", "Resolver dinâmica com força resultante em novo cenário.", () => {
  const result = RaciocinioIA.resolverFisicaNarrativa(
    "Um objeto de 5 kg recebe uma força de 24 N e atrito de 4 N durante 2 segundos, partindo do repouso. Calcule aceleração, velocidade final e deslocamento."
  );
  assert.ok(result);
  assert.equal(result.value.netForce, 20);
  assert.equal(result.value.acceleration, 4);
  assert.equal(result.value.finalVelocity, 8);
  assert.equal(result.value.displacement, 8);
});

run("pt-001", "portuguese", "Aceitar frase correta em português brasileiro.", () => {
  const result = LinguagemPtBR.audit("As pesquisadoras concluíram a análise e enviaram as recomendações.");
  assert.equal(result.passed, true);
});

run("pt-002", "portuguese", "Detectar discordância verbal em sujeito plural.", () => {
  const result = LinguagemPtBR.audit("Os sistemas funciona durante a madrugada.");
  assert.ok(result.issues.some(issue => issue.code === "subject_verb_agreement"));
});

run("pt-003", "portuguese", "Detectar grafia incorreta de exceção.", () => {
  const result = LinguagemPtBR.audit("A excessão foi registrada no relatório.");
  assert.ok(result.issues.some(issue => issue.code === "spelling_exceção"));
});

run("pt-004", "portuguese", "Detectar verbo impessoal na indicação de tempo.", () => {
  const result = LinguagemPtBR.audit("Fazem dois anos que o laboratório iniciou as medições.");
  assert.ok(result.issues.some(issue => issue.code === "impersonal_fazer_time"));
});

run("pt-005", "portuguese", "Calcular métricas lexicais de uma frase nova.", () => {
  const result = LinguagemPtBR.lexicalMetrics("A análise cuidadosa exige método, contexto e evidências.");
  assert.ok(result.word_count >= 6);
  assert.ok(result.content_word_count >= 4);
});

run("pt-006", "portuguese", "Não avaliar código-fonte como prosa gramatical.", () => {
  const result = LinguagemPtBR.audit("```js\nconst soma = (a, b) => a + b;\n```");
  assert.equal(result.passed, true);
  assert.equal(result.skipped, true);
});

run("gen-001", "generalization", "Encaminhar cálculo com dados fornecidos para rota determinística.", () => {
  const plan = AgenteCognitivo.plan("Calcule o consumo médio: 360 km percorridos com 30 litros.");
  assert.equal(plan.execution.route, "deterministic");
  assert.equal(plan.shouldResearch, false);
});

run("gen-002", "generalization", "Respeitar proibição explícita de pesquisa externa.", () => {
  const plan = AgenteCognitivo.plan("Não pesquise na internet; explique apenas como funciona a refrigeração passiva.");
  assert.equal(plan.researchForbidden, true);
  assert.equal(plan.shouldResearch, false);
});

run("gen-003", "generalization", "Encaminhar comparação de frações ao solucionador determinístico.", () => {
  const plan = AgenteCognitivo.plan("Ordene 5/12 e 3/8 do menor para o maior.");
  assert.equal(plan.execution.route, "deterministic");
});

run("gen-004", "generalization", "Validar quatro itens numerados sem alterar a solicitação.", () => {
  const plan = parse("Liste exatamente 4 itens numerados.");
  const answer = "1. Medir a pressão.\n2. Registrar a temperatura.\n3. Conferir o sensor.\n4. Salvar os dados.";
  assert.equal(BACHCognition.auditInstructionOutput(answer, plan).passed, true);
});

run("gen-005", "generalization", "Rejeitar resposta que não cumpre a quantidade exata de itens.", () => {
  const plan = parse("Liste exatamente 4 itens numerados.");
  const answer = "1. Medir a pressão.\n2. Registrar a temperatura.\n3. Conferir o sensor.";
  assert.equal(BACHCognition.auditInstructionOutput(answer, plan).passed, false);
});

run("gen-006", "generalization", "Abster-se quando a expressão contém operação inválida.", () => {
  assert.equal(RaciocinioIA.resolverCalculoDireto("Calcule 9 / 0"), null);
});

const categories = [...new Set(tasks.map(task => task.category))].sort();
const runtimePassed = tasks.length === 23 && tasks.every(task => task.passed);
const report = {
  schema_version: 1,
  suite: "bach-independent-generalization-v1",
  status: runtimePassed ? "runtime_passed_neural_pending" : "runtime_failed_neural_pending",
  scope: "generalização do runtime determinístico, parser de instruções, português e roteamento; não mede capacidade neural aprendida",
  ci: {
    workflow: process.env.GITHUB_WORKFLOW || "",
    run_id: process.env.GITHUB_RUN_ID || "",
    commit_sha: process.env.GITHUB_SHA || "",
    ref: process.env.GITHUB_REF || ""
  },
  tasks_total: tasks.length,
  tasks_passed: tasks.filter(task => task.passed).length,
  tasks,
  categories,
  benchmark31_excluded: true,
  holdout31_used: false,
  training_started: false,
  weights_modified: false,
  publication_approved: false,
  neural_generalization: {
    passed: false,
    status: "not_evaluated_no_approved_conversational_checkpoint",
    reason: "Nenhum checkpoint conversacional aprovado foi submetido a inferência independente nesta suíte.",
    tasks: [],
    tasks_total: 0,
    tasks_passed: 0,
    benchmark31_excluded: true
  },
  limitations: [
    "A aprovação deste relatório cobre somente os módulos determinísticos e o roteamento testados.",
    "Não demonstra aprendizagem neural, qualidade conversacional do Transformer ou generalização de um checkpoint.",
    "O baseline congelado de 31 casos permanece bloqueado até existir evidência neural independente aprovada."
  ]
};
const outDir = "avaliacao/resultados";
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, "generalizacao-independente.json");
fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + "\n", "utf8");
const reportSha256 = createHash("sha256").update(fs.readFileSync(outPath)).digest("hex");
console.log(JSON.stringify({
  status: report.status,
  tasks_total: report.tasks_total,
  tasks_passed: report.tasks_passed,
  categories: report.categories,
  report_path: outPath,
  report_sha256: reportSha256,
  neural_generalization_passed: false,
  benchmark31_excluded: true,
  training_started: false
}, null, 2));
if (!runtimePassed) process.exitCode = 1;
