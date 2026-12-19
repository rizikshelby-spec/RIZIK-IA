import assert from "node:assert/strict";
import { SinteseEvidencias } from "../sintese_evidencias.js";

const source=(title,url,readStatus="read",evidenceContributed=true)=>({
  title,url,readStatus,evidenceContributed,method:"jina_reader",
  publishedAt:"2026-12-18T00:00:00.000Z"
});

const corroboratedText="A documentação informa que o aparelho possui conexão NFC e suporta redes Wi-Fi 6.";
const corroborated=SinteseEvidencias.analisar([
  {text:corroboratedText,excerpt:corroboratedText,source:source("Manual do fabricante","https://docs.fabricante.com.br/produto/manual")},
  {text:corroboratedText,excerpt:corroboratedText,source:source("Ficha técnica independente","https://tecnologia.independente.org/ficha")}
]);
assert.equal(corroborated.evidenceCount,2);
assert.equal(corroborated.corroboratedCount,1,"afirmações semelhantes em domínios independentes devem ser agrupadas como corroboração textual");
assert.equal(corroborated.conflictCount,0);
assert.equal(corroborated.groups[0].independentDomains,2);
assert.equal(corroborated.groups[0].passages.length,2);

const conflicting=SinteseEvidencias.analisar([
  {
    text:"A bateria do telefone tem capacidade de 5000 mAh e oferece carregamento rápido.",
    excerpt:"A bateria do telefone tem capacidade de 5000 mAh e oferece carregamento rápido. A informação consta da tabela técnica.",
    source:source("Ficha técnica do fabricante","https://docs.fabricante.com.br/ficha")
  },
  {
    text:"A bateria do telefone tem capacidade de 4500 mAh e oferece carregamento rápido.",
    excerpt:"A bateria do telefone tem capacidade de 4500 mAh e oferece carregamento rápido. A informação consta da tabela de especificações.",
    source:source("Manual técnico independente","https://manual.independente.org/modelo")
  }
]);
assert.equal(conflicting.conflictCount,1,"valores diferentes para a mesma métrica e unidade devem gerar divergência possível");
assert.equal(conflicting.groups[0].status,"possible_conflict");
assert.equal(conflicting.groups[0].conflicts[0].metric,"capacidade");
assert.equal(conflicting.groups[0].conflicts[0].left,"5000 mAh");
assert.equal(conflicting.groups[0].conflicts[0].right,"4500 mAh");
assert.match(conflicting.groups[0].conflicts[0].firstExcerpt,/5000 mAh/);
assert.match(conflicting.groups[0].conflicts[0].secondExcerpt,/4500 mAh/);

const opposite=SinteseEvidencias.analisar([
  {
    text:"A motocicleta possui freio ABS e controle de tração.",
    excerpt:"A motocicleta possui freio ABS e controle de tração.",
    source:source("Catálogo de produto","https://catalogo.fabricante.com.br/moto")
  },
  {
    text:"A motocicleta não possui freio ABS e não tem controle de tração.",
    excerpt:"A motocicleta não possui freio ABS e não tem controle de tração.",
    source:source("Ficha independente","https://ficha.independente.org/moto")
  }
]);
assert.equal(opposite.conflictCount,1,"afirmações opostas sobre posse de recurso precisam ser sinalizadas");
assert.ok(opposite.groups[0].conflicts.some(item=>item.kind==="opposite_statement"));

const samePublisher=SinteseEvidencias.analisar([
  {
    text:corroboratedText,
    excerpt:corroboratedText,
    source:source("Página de documentação","https://docs.fabricante.com.br/produto")
  },
  {
    text:corroboratedText,
    excerpt:corroboratedText,
    source:source("Subdomínio de suporte","https://suporte.fabricante.com.br/ajuda")
  }
]);
assert.equal(samePublisher.singleSourceCount,1,"subdomínios do mesmo editor não contam como editores independentes");
assert.equal(samePublisher.corroboratedCount,0);

const filtered=SinteseEvidencias.analisar([
  {
    text:corroboratedText,excerpt:corroboratedText,
    source:source("Página realmente lida","https://docs.fabricante.com.br/produto")
  },
  {
    text:corroboratedText,excerpt:corroboratedText,
    source:source("Resultado de pesquisa","https://busca.independente.org/result","search_result",false)
  },
  {
    text:corroboratedText,excerpt:corroboratedText,
    source:source("API apenas com metadados","https://api.independente.net/item","metadata",true)
  },
  {
    text:corroboratedText,excerpt:corroboratedText,
    source:source("Página sem trecho útil","https://nao-lida.exemplo.net/page","read",false)
  }
],{allSources:[
  {readStatus:"read",evidenceContributed:true},
  {readStatus:"search_result",evidenceContributed:false},
  {readStatus:"metadata",evidenceContributed:true},
  {readStatus:"read",evidenceContributed:false}
]});
assert.equal(filtered.evidenceCount,1,"snippets, metadados e páginas sem evidência não podem entrar no cruzamento");
assert.equal(filtered.excluded.snippetOnlyCount,1);
assert.equal(filtered.excluded.metadataOnlyCount,1);
assert.equal(filtered.excluded.unreadCount,1);
assert.equal(filtered.singleSourceCount,1);

const formatted=SinteseEvidencias.format(conflicting);
assert.match(formatted,/Divergência possível/);
assert.match(formatted,/5000 mAh/);
assert.match(formatted,/4500 mAh/);
assert.match(formatted,/docs\.fabricante\.com\.br/);
assert.match(formatted,/manual\.independente\.org/);
assert.match(formatted,/nenhuma foi escolhida automaticamente/i);

console.log("OK: trechos exatos, corroboração, conflito numérico/semântico, subdomínios e exclusão de snippets/metadados.");
