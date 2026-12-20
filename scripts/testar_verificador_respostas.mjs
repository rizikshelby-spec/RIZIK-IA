import assert from "node:assert/strict";
import { BACHResponseVerifier } from "../bach_verificador_respostas.js";

const evidence={
 passages:[
  {id:"E1",title:"Ficha técnica",domain:"fabricante.example",url:"https://fabricante.example/a",text:"O telefone possui bateria de 3.227 mAh e tela OLED de 6,1 polegadas."},
  {id:"E2",title:"Manual",domain:"manual.example",url:"https://manual.example/b",text:"O aparelho oferece carregamento sem fio e proteção contra água."}
 ],
 contradictions:[]
};
const valid=BACHResponseVerifier.audit("O telefone possui bateria de 3.227 mAh. [E1]",{evidence});
assert.equal(valid.status,"partially_supported","a checagem estrutural não deve alegar entailment semântico completo");
assert.deepEqual(valid.validCitationIds,["E1"]);
assert.equal(valid.unknownCitationIds.length,0);
assert.equal(valid.unsupportedSegments.length,0);
assert.equal(valid.abstain,false);
assert.equal(valid.semanticEntailment,"not_evaluated");

const wrongNumber=BACHResponseVerifier.audit("O telefone possui bateria de 4.500 mAh. [E1]",{evidence});
assert.equal(wrongNumber.status,"unsupported");
assert.equal(wrongNumber.unsupportedSegments.length,1);
assert.equal(wrongNumber.abstain,true);

const bulletedWrongNumber=BACHResponseVerifier.audit("• A bateria tem 4.500 mAh. [E1]",{evidence});
assert.equal(bulletedWrongNumber.status,"unsupported","afirmações com marcador devem ser auditadas");
assert.equal(bulletedWrongNumber.unsupportedSegments.length,1);
assert.equal(bulletedWrongNumber.abstain,true);

const numberedWrongNumber=BACHResponseVerifier.audit("1. A bateria tem 4.500 mAh. [E1]",{evidence});
assert.equal(numberedWrongNumber.status,"unsupported","itens numerados também devem ser auditados");
assert.equal(numberedWrongNumber.unsupportedSegments.length,1);

const uncitedBullet=BACHResponseVerifier.audit("• A tela tem taxa de atualização de 144 Hz.",{evidence});
assert.equal(uncitedBullet.uncitedSegments.length,1,"afirmações em lista sem citação devem ser sinalizadas");

const unknown=BACHResponseVerifier.audit("O telefone possui bateria de 3.227 mAh. [E9]",{evidence});
assert.equal(unknown.status,"unsupported");
assert.deepEqual(unknown.unknownCitationIds,["E9"]);
assert.equal(unknown.abstain,true);

const uncited=BACHResponseVerifier.audit("O telefone possui bateria de 3.227 mAh. [E1]\nA tela tem taxa de atualização de 144 Hz.",{evidence});
assert.equal(uncited.uncitedSegments.length,1);
assert.equal(uncited.abstain,false,"trecho sem citação deve ser sinalizado, não ocultado");

const conflict=BACHResponseVerifier.audit("As fontes divergem sobre a capacidade. [E1]",{
 evidence:{...evidence,contradictions:[{evidence:["E1","E2"],kind:"numeric_value_mismatch"}]}
});
assert.equal(conflict.status,"conflicted");
assert.equal(conflict.abstain,true);

const noEvidence=BACHResponseVerifier.audit("A resposta é esta.",{evidence:{passages:[]}});
assert.equal(noEvidence.status,"not_verifiable");
assert.equal(noEvidence.abstain,true);

const irrelevantCitation=BACHResponseVerifier.audit("A capital do país é Brasília. [E2]",{evidence});
assert.equal(irrelevantCitation.status,"not_verifiable","citação sem correspondência não comprova suporte");
assert.equal(irrelevantCitation.abstain,true,"sem correspondência suficiente, a resposta deve ser suspensa");
assert.ok(irrelevantCitation.warnings.some(item=>item.kind==="weak_lexical_overlap"));

const extracted=BACHResponseVerifier.numericFacts("A bateria tem 3.227 mAh, custa R$ 1.299,90 e pesa 180 g.");
assert.deepEqual(extracted.map(item=>item.unit),["mah","R$","g"]);
console.log("BACHResponseVerifier: citações, valores estruturados, ausência de evidência e conflitos aprovados.");
