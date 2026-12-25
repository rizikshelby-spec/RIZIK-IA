import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../.github/workflows/", import.meta.url);
const read = name => readFileSync(new URL(name, root), "utf8");
const triggerBlock = source => {
  const start = source.indexOf("\non:");
  const permissions = source.indexOf("\npermissions:", start);
  assert.ok(start >= 0 && permissions > start, "workflow precisa declarar on: antes de permissions:");
  return source.slice(start, permissions);
};
const assertBlockedManualOnly = (name, source) => {
  const triggers = triggerBlock(source);
  assert.match(triggers, /workflow_dispatch:/, name + " precisa permanecer manual");
  assert.doesNotMatch(triggers, /^\s+(?:push|pull_request|workflow_run):/m,
    name + " não pode ter gatilhos automáticos");
  assert.match(source, /^  fixed-bpe-baseline:\s*$/m,
    name + " precisa manter o job histórico identificável");
  assert.match(source, /^    if: \$\{\{ false \}\}/m,
    name + " precisa estar explicitamente bloqueado enquanto OASST estiver em quarentena");
  assert.doesNotMatch(source, /^    if: github\.ref == 'refs\/heads\/main'/m,
    name + " não pode ter uma segunda condição que reative o job");
};

const assertManualOnly = (name, source, requireCheckpointBinding = true) => {
  const triggers = triggerBlock(source);
  assert.match(triggers, /workflow_dispatch:/, name + " precisa ser manual");
  assert.doesNotMatch(triggers, /^\s+(?:push|pull_request|workflow_run):/m,
    name + " não pode iniciar os 31 casos automaticamente");
  assert.match(source, /if: github\.ref == 'refs\/heads\/main'/,
    name + " só pode ser executado a partir da main");
  assert.match(source, /scripts\/validar_gate_generalizacao\.py/,
    name + " precisa validar a prova neural independente");
  assert.match(source, /GENERALIZATION_REPORT_SHA256/,
    name + " precisa conferir o SHA-256 do relatório");
  assert.ok(source.includes('[[ "$current_commit" == "$expected_commit_sha" ]]'),
    name + " precisa exigir o mesmo commit da main que produziu a prova neural");
  if (requireCheckpointBinding) {
    // Diferentes workflows vinculam o hash do checkpoint usando formatos explícitos.
    assert.match(source, /neural_generalization/,
      name + " precisa ler a evidência neural");
    assert.match(source, /report\["neural_generalization"\]\["checkpoint_sha256"\]|checkpoint":neural\["checkpoint_sha256"\]/,
      name + " precisa vincular a execução ao hash exato do checkpoint");
  }
};

const bpe = read("avaliar-bachgpt-bpe-fixed-baseline.yml");
assertBlockedManualOnly("baseline BPE", bpe);
assert.ok(bpe.indexOf("Validar generalização neural antes dos 31 casos") <
  bpe.indexOf("Rodar novamente os 31 casos"),
  "o baseline não pode abrir os 31 casos antes da prova neural");
assert.match(bpe, /checkpoint_sha256[\s\S]*tokenizer_sha256[\s\S]*manifest_sha256/,
  "baseline precisa comparar checkpoint, tokenizer e manifesto reais");
assert.match(bpe, /06928b5ee10334449ec5b0302f5d82597043a5e54a901478872daa91e92ce17c/,
  "baseline precisa permanecer vinculado ao checkpoint preservado exato");

const sft = read("avaliar-bachgpt.yml");
assertManualOnly("benchmark pós-SFT", sft);
assert.match(triggerBlock(sft), /training_run_id:/,
  "benchmark pós-SFT exige o ID exato do treinamento manual");
assert.match(sft, /workflowName == "Treinar conversação própria da BACH"/,
  "benchmark pós-SFT só aceita a execução oficial de SFT");
assert.ok(sft.includes('[[ "$training_commit_sha" == "$current_commit" ]]'),
  "benchmark pós-SFT só aceita SFT produzido pelo mesmo commit da prova neural");
assert.match(sft, /bach-chat-sft-candidate/,
  "benchmark pós-SFT deve baixar o artefato real do SFT informado");
assert.match(sft, /candidate_training_run_id.*TRAINING_RUN_ID|candidate_training_run_id.*training_run_id/,
  "benchmark pós-SFT precisa exigir que a prova neural e o SFT usem o mesmo run");
assert.ok(sft.indexOf("Vincular prova neural ao checkpoint, tokenizer e manifesto exatos") <
  sft.indexOf("Executar benchmark e gate determinístico"),
  "o SFT precisa provar identidade do checkpoint antes do benchmark");
assert.match(sft, /"onnx":neural\["onnx_sha256"\]/,
  "o ONNX precisa corresponder ao checkpoint avaliado");

const experimentalActivation = read("ativar-bachgpt-v2-experimental.yml");
const activationTriggers = triggerBlock(experimentalActivation);
assert.match(activationTriggers, /workflow_dispatch:/,
  "a ativação experimental precisa ser manual");
assert.doesNotMatch(activationTriggers, /^\\s+(?:push|pull_request|workflow_run):/m,
  "a ativação experimental não pode ser disparada por push");
assert.match(experimentalActivation, /AUTORIZO ATIVAR BACHGPT V2 COMO NÚCLEO EXPERIMENTAL/,
  "a ativação experimental precisa de autorização humana explícita");
assert.match(experimentalActivation, /"production_approved":False/,
  "a ativação experimental não pode aprovar produção");
assert.match(experimentalActivation, /"public_chat_model_published":False/,
  "a ativação experimental não pode publicar o chat conversacional");

const ia1 = read("avaliar-bach-ia1-31-e2e.yml");
assertManualOnly("E2E IA 1", ia1, false);
assert.ok(ia1.indexOf("Validar evidência neural independente antes dos 31 casos") <
  ia1.indexOf("Executar os 31 casos pelo chat publicado"),
  "o E2E IA 1 precisa validar generalização neural antes dos casos congelados");

console.log(JSON.stringify({
  status: "passed",
  checks: [
    "todos os fluxos de 31 casos são manuais",
    "nenhum fluxo possui gatilho push/pull_request/workflow_run",
    "todos validam relatório neural oficial e seu SHA-256",
    "baseline compara o checkpoint/tokenizer/manifesto preservados",
    "pós-SFT compara o checkpoint/tokenizer/manifesto/ONNX do artefato informado"
    ,"baseline OASST permanece manual e explicitamente desativado durante a quarentena"
  ]
}, null, 2));
