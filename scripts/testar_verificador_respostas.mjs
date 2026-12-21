import assert from "node:assert/strict";
import { BACHResponseVerifier } from "../bach_verificador_respostas.js";

const evidence = {
  passages: [
    { id: "E1", text: "A bateria possui capacidade nominal de 5.000 mAh." },
    { id: "E2", text: "A bateria possui capacidade nominal de 5.200 mAh." }
  ],
  contradictions: []
};

const supported = BACHResponseVerifier.audit(
  "A bateria possui capacidade nominal de 5.000 mAh [E1]", { evidence });
assert.deepEqual(supported.validCitationIds, ["E1"]);
assert.equal(supported.unknownCitationIds.length, 0);
assert.equal(supported.unsupportedSegments.length, 0);
assert.equal(supported.uncitedSegments.length, 0);

const bulletedWrongNumber = BACHResponseVerifier.audit(
  "• A bateria tem 4.500 mAh [E1]", { evidence });
assert.equal(bulletedWrongNumber.status, "unsupported",
  "afirmações com marcador devem ser auditadas");
assert.equal(bulletedWrongNumber.unsupportedSegments.length, 1);
assert.equal(bulletedWrongNumber.abstain, true);

const numberedWrongNumber = BACHResponseVerifier.audit(
  "1. A bateria tem 4.500 mAh [E1]", { evidence });
assert.equal(numberedWrongNumber.status, "unsupported",
  "itens numerados também devem ser auditados");
assert.equal(numberedWrongNumber.unsupportedSegments.length, 1);
assert.equal(numberedWrongNumber.abstain, true);

const uncitedBullet = BACHResponseVerifier.audit(
  "• A tela tem taxa de atualização de 144 Hz.", { evidence });
assert.equal(uncitedBullet.uncitedSegments.length, 1,
  "afirmações em lista sem citação devem ser sinalizadas");

const unknown = BACHResponseVerifier.audit(
  "A bateria possui capacidade nominal de 5.000 mAh [E9]", { evidence });
assert.equal(unknown.status, "unsupported");
assert.equal(unknown.abstain, true);
assert.deepEqual(unknown.unknownCitationIds, ["E9"]);

const unsupportedNumber = BACHResponseVerifier.audit(
  "A bateria possui capacidade nominal de 4.500 mAh [E1]", { evidence });
assert.equal(unsupportedNumber.status, "unsupported");
assert.equal(unsupportedNumber.abstain, true);
assert.equal(unsupportedNumber.unsupportedSegments.length, 1);

const uncited = BACHResponseVerifier.audit(
  "A bateria possui capacidade nominal de 5.000 mAh [E1]\nA tela possui taxa de atualização de 144 Hz.", { evidence });
assert.equal(uncited.uncitedSegments.length, 1);

const conflictEvidence = {
  passages: evidence.passages,
  contradictions: [{ evidence: ["E1", "E2"], reason: "Valores diferentes" }]
};
const conflict = BACHResponseVerifier.audit(
  "As fontes divergem. A ficha A informa 5.000 mAh [E1]. A ficha B informa 5.200 mAh [E2].", { evidence: conflictEvidence });
assert.equal(conflict.conflictAcknowledged, true);
assert.equal(conflict.abstain, false);

const noEvidence = BACHResponseVerifier.audit("A bateria possui 5.000 mAh.", { evidence: { passages: [] } });
assert.equal(noEvidence.status, "not_verifiable");
assert.equal(noEvidence.abstain, true);

console.log("BACHResponseVerifier: citações, fatos numéricos, afirmações sem fonte, conflitos e abstenção aprovados.");
