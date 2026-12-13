import assert from "node:assert/strict";
import fs from "node:fs";
const { avaliarPromocaoNeural } = await import(new URL("../promocao_neural.mjs", import.meta.url).href);

function metricas({ accuracy = 0.90, macroF1 = 0.90, loss = 0.50, f1 = 0.90, support = 6 } = {}) {
  const perClass = Object.fromEntries(
    Array.from({ length: 12 }, (_, i) => [
      "classe_" + i,
      { support, f1, precision: f1, recall: f1 }
    ])
  );
  return { total: support * 12, accuracy, macroF1, loss, perClass };
}

const calibracaoBoa = { ece: 0.08, brier: 0.18 };
const baseline = metricas();

const igual = avaliarPromocaoNeural(baseline, baseline, calibracaoBoa, calibracaoBoa);
assert.equal(igual.accepted, true, "Checkpoint sem regressão deve ser aceito.");
assert.equal(igual.status, "accepted");
assert.equal(igual.regressions.length, 0);

const quedaDeUmaAmostra = avaliarPromocaoNeural(
  metricas({ accuracy: 0.89, macroF1: 0.89, loss: 0.52, f1: 0.89 }),
  baseline,
  { ece: 0.09, brier: 0.19 },
  calibracaoBoa
);
assert.equal(quedaDeUmaAmostra.accepted, true, "Uma diferença dentro das tolerâncias de ruído não deve reprovar por si só.");

const accuracyPior = avaliarPromocaoNeural(
  metricas({ accuracy: 0.87 }),
  baseline,
  calibracaoBoa,
  calibracaoBoa
);
assert.equal(accuracyPior.accepted, false);
assert.ok(accuracyPior.regressions.some(x => x.metric === "accuracy"));

const macroPior = avaliarPromocaoNeural(
  metricas({ macroF1: 0.86 }),
  baseline,
  calibracaoBoa,
  calibracaoBoa
);
assert.equal(macroPior.accepted, false);
assert.ok(macroPior.regressions.some(x => x.metric === "macroF1"));

const lossPior = avaliarPromocaoNeural(
  metricas({ loss: 0.60 }),
  baseline,
  calibracaoBoa,
  calibracaoBoa
);
assert.equal(lossPior.accepted, false);
assert.ok(lossPior.regressions.some(x => x.metric === "loss"));

const classePior = metricas();
classePior.perClass.classe_4.f1 = 0.70;
const perdaDeClasse = avaliarPromocaoNeural(classePior, baseline, calibracaoBoa, calibracaoBoa);
assert.equal(perdaDeClasse.accepted, false);
assert.ok(perdaDeClasse.regressions.some(x => x.metric === "perClassF1:classe_4"));

const faltandoClasse = metricas();
delete faltandoClasse.perClass.classe_7;
const classeAusente = avaliarPromocaoNeural(faltandoClasse, baseline, calibracaoBoa, calibracaoBoa);
assert.equal(classeAusente.accepted, false);
assert.equal(classeAusente.status, "rejected-invalid-candidate", "Ausência de classe invalida suporte independente da candidata.");

const testeNaoPareado = avaliarPromocaoNeural(
  metricas({ support: 5 }),
  baseline,
  calibracaoBoa,
  calibracaoBoa
);
assert.equal(testeNaoPareado.accepted, false);
assert.equal(testeNaoPareado.status, "rejected-unpaired-baseline", "Comparação com quantidade diferente de exemplos não é pareada.");

const calibracaoRuim = avaliarPromocaoNeural(
  baseline,
  baseline,
  { ece: 0.15, brier: 0.25 },
  calibracaoBoa
);
assert.equal(calibracaoRuim.accepted, false, "Calibração muito pior também deve impedir a promoção.");
assert.ok(calibracaoRuim.regressions.some(x => x.metric === "calibrationECE"));
assert.ok(calibracaoRuim.regressions.some(x => x.metric === "calibrationBrier"));

const primeiroModelo = avaliarPromocaoNeural(baseline, null);
assert.equal(primeiroModelo.accepted, true);
assert.equal(primeiroModelo.status, "accepted-without-baseline");

const primeiroCheckpointReal = avaliarPromocaoNeural(baseline, null, null, null, "missing");
assert.equal(primeiroCheckpointReal.accepted, true);
assert.equal(primeiroCheckpointReal.status, "accepted-first-checkpoint");

for (const estadoInvalido of ["invalid-json", "incompatible", "invalid-architecture", "invalid-weights"]) {
  const bloqueado = avaliarPromocaoNeural(baseline, null, null, null, estadoInvalido);
  assert.equal(bloqueado.accepted, false, "Baseline " + estadoInvalido + " não pode ser tratado como primeira execução.");
  assert.equal(bloqueado.status, "rejected-invalid-baseline");
}

const baselineSemMetricas = avaliarPromocaoNeural(baseline, null, null, null, "valid");
assert.equal(baselineSemMetricas.accepted, false, "Pesos existentes sem métricas comparáveis devem bloquear a promoção.");
assert.equal(baselineSemMetricas.status, "rejected-invalid-baseline-metrics");

const invalida = avaliarPromocaoNeural({ ...baseline, loss: Number.NaN }, baseline);
assert.equal(invalida.accepted, false);
assert.equal(invalida.status, "rejected-invalid-candidate");

const trainer = fs.readFileSync(new URL("../treinar_neural.mjs", import.meta.url), "utf8");
assert.ok(trainer.includes("import { avaliarPromocaoNeural } from " + JSON.stringify("./promocao_neural.mjs")));
assert.ok(trainer.includes("const promocao=avaliarPromocaoNeural("));
assert.ok(trainer.includes("if(promocao.accepted)"));
assert.ok(trainer.includes('if (!fs.existsSync(WEIGHTS_PATH)) return {status:"missing"'));
assert.ok(trainer.includes('status:"invalid-json"'));
assert.ok(trainer.includes('status:"incompatible"'));
assert.ok(trainer.includes("baseline.status"));
assert.ok(trainer.includes("Promoção rejeitada: os pesos anteriores foram preservados."));
assert.ok(
  trainer.indexOf("if(promocao.accepted)") < trainer.indexOf('gravarAtomico(WEIGHTS_PATH,JSON.stringify(pesos))'),
  "O checkpoint só pode ser escrito dentro do portão de promoção."
);
console.log("OK: comparação pareada, tolerâncias, métricas por classe, calibração e preservação de pesos após regressão.");
