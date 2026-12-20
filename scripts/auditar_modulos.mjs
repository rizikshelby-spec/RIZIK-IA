import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const read=relative=>fs.readFileSync(path.join(ROOT,relative),"utf8");
const registry=read("registry.js");
const catalog=[...registry.matchAll(/^\s*\{ id: "([^"]+)", name: "([^"]+)", status: "([^"]+)", control:/gm)]
 .map(match=>({id:match[1],name:match[2],status:match[3]}));
assert.equal(catalog.length,42,"o catálogo oficial precisa manter os 42 departamentos");
assert.equal(new Set(catalog.map(item=>item.id)).size,catalog.length,"IDs de departamentos não podem se repetir");

const entrypoints={
 inteligencia:["intelligence.js","raciocinio_ia.js"],
 personalidade:["personality.js"],
 memoria:["brain.js","gerenciador_dialogo.js","memoria_contextual.js"],
 pesquisa:["saber.js","agente_cognitivo.js"],
 ciencias:["science.js","finance.js","units.js"],
 criatividade:["creativity.js"],
 tecnologia:["programacao.js","dev_ferramentas.js","programacao_termux.js"],
 mundo:["fatos.js","units.js","utilidades.js"],
 comunicacao:["mente.js","conversa.js","fusao_estilo.js"],
 estrategia:["planning.js","raciocinio_ia.js"],
 seguranca:["security.js","autoguard.js","auto_reparo.js"],
 evolucao:["evolucao_adm.js"],
 games:["conversa.js","praticas.js"],
 entretenimento:["buscador_midia_github.js","motor_videos_bach.js","clones_bach.js","leitor_video_web.js","buscador_100_sites.js"],
 musica:["buscador_midia_github.js"],
 redes:["redes_sociais.js"],
 saude:["saude_bemestar.js","praticas.js"],
 financas:["finance.js"],
 direito:["sabedoria_universal.js","agente_cognitivo.js","saber.js"],
 educacao:["education.js","estudos.js"],
 documentos:["arquivos.js"],
 "jogos-mentais":["raciocinio_ia.js","praticas.js"],
 debate:["raciocinio_ia.js","planning.js"],
 automacao:["automation.js","planning.js"],
 utilidades:["utilidades.js"],
 "conversor-texto":["conversor_texto.js"],
 "saude-bemestar":["saude_bemestar.js"],
 estudos:["estudos.js"],
 "dev-ferramentas":["dev_ferramentas.js"],
 "programacao-termux":["programacao_termux.js"],
 "saberes-pro":["saberes_pro.js"],
 "executor-sandbox":["executor_sandbox.js"],
 "voz-tts":["voz.js"],
 "erros-adm":["erros_adm.js"],
 "rede-neural":["rede_neural.js"],
 "nlu-nuvem":["nlu_neural.js"],
 praticas:["praticas.js"],
 "fusao-estilo":["fusao_estilo.js"],
 "buscador-midia-github":["buscador_midia_github.js"],
 "gerenciador-dialogo":["gerenciador_dialogo.js"],
 "auto-reparo":["auto_reparo.js"],
 "raciocinio-ia":["raciocinio_ia.js"]
};
const catalogIds=new Set(catalog.map(item=>item.id));
assert.deepEqual(Object.keys(entrypoints).sort(),[...catalogIds].sort(),
 "cada departamento deve possuir ao menos um ponto de entrada auditável e nenhum mapeamento extra");

// A matriz funcional possui um caso próprio para cada ID do catálogo. Não
// contamos apenas a existência do arquivo: comparamos os IDs explicitamente.
const matrixTestFile="scripts/testar_matriz_42_modulos.mjs";
const matrixTestSource=read(matrixTestFile);
const matrixIds=[...matrixTestSource.matchAll(/^\s*\["([^"]+)",/gm)].map(match=>match[1]);
assert.equal(matrixIds.length,42,"a matriz funcional deve declarar exatamente 42 casos");
assert.equal(new Set(matrixIds).size,42,"a matriz funcional não pode repetir departamentos");
assert.deepEqual([...matrixIds].sort(),[...catalogIds].sort(),
 "os 42 casos de teste devem corresponder exatamente aos 42 departamentos do catálogo");

const importPattern=/\bfrom\s*["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\)|\bimport\s*["']([^"']+)["']/g;
const queue=["index.html"],reachable=new Set();
while(queue.length){
 const current=queue.shift();
 if(reachable.has(current))continue;
 reachable.add(current);
 const absolute=path.join(ROOT,current);
 if(!fs.existsSync(absolute)||!fs.statSync(absolute).isFile())continue;
 const source=current.endsWith(".html")?fs.readFileSync(absolute,"utf8"):read(current);
 // index.html loads its application modules through loadMod(name, literalUrl)
 // and then calls import(moduleUrl). Capture those literal module URLs too.
 if(current.endsWith(".html")){
  const loaderPattern=/\bloadMod\s*\(\s*["'][^"']+["']\s*,\s*["'](\.\.?\/[^"']+)["']/g;
  for(const match of source.matchAll(loaderPattern)){
   const clean=match[1].split(/[?#]/,1)[0];
   const resolved=path.normalize(path.join(path.dirname(current),clean)).replaceAll("\\","/");
   if(!resolved.startsWith("../")&&fs.existsSync(path.join(ROOT,resolved)))queue.push(resolved);
  }
 }
 for(const match of source.matchAll(importPattern)){
  const spec=match[1]||match[2]||match[3];
  if(!spec?.startsWith("."))continue;
  const clean=spec.split(/[?#]/,1)[0];
  const resolved=path.normalize(path.join(path.dirname(current),clean)).replaceAll("\\","/");
  if(resolved.startsWith("../"))continue;
  if(fs.existsSync(path.join(ROOT,resolved)))queue.push(resolved);
 }
}
const moduleReport=catalog.map(item=>{
 const files=entrypoints[item.id];
 for(const file of files)assert.ok(fs.existsSync(path.join(ROOT,file)),
  item.id+": ponto de entrada ausente: "+file);
 const connected=files.filter(file=>reachable.has(file));
 assert.ok(connected.length>0,item.id+": nenhum ponto de entrada alcançável a partir de index.html.");
 return {id:item.id,name:item.name,status:item.status,entrypoints:files,connected};
});
const start=registry.indexOf("const HANDLERS = [");
const end=registry.indexOf("const PRIORIDADE_MODO",start);
const handlerBlock=registry.slice(start,end);
assert.ok(handlerBlock.length>0,"o roteador de handlers deve continuar identificável");
const directHandlers=[...handlerBlock.matchAll(/^\s*\["([^"]+)",/gm)].map(match=>match[1]);
assert.equal(new Set(directHandlers).size,directHandlers.length,"handlers diretos não podem se repetir");
for(const id of directHandlers)assert.ok(catalogIds.has(id),"handler sem departamento catalogado: "+id);

const functionalTests={
 inteligencia:{tests:["scripts/testar_raciocinio_deterministico.mjs"],level:"behavioral"},
 personalidade:{tests:["scripts/testar_modulos_complementares.mjs"],level:"behavioral"},
 memoria:{tests:["scripts/testar_memoria_contextual.mjs"],level:"behavioral"},
 pesquisa:{tests:["scripts/testar_pesquisa.mjs","scripts/testar_biblioteca_local.mjs","scripts/testar_autoria_respostas.mjs"],level:"behavioral"},
 ciencias:{tests:["scripts/testar_ferramentas_naturais.mjs"],level:"behavioral"},
 criatividade:{tests:["scripts/testar_programacao_criatividade.mjs"],level:"behavioral"},
 tecnologia:{tests:["scripts/testar_programacao_criatividade.mjs","scripts/testar_modulos_complementares.mjs"],level:"behavioral"},
 mundo:{tests:["scripts/testar_integracao_modulos_restantes.mjs"],level:"behavioral"},
 comunicacao:{tests:["scripts/testar_integracao_modulos_restantes.mjs","scripts/testar_site_bach.mjs","scripts/testar_autoria_respostas.mjs"],level:"behavioral"},
 estrategia:{tests:["scripts/testar_integracao_modulos_restantes.mjs","scripts/testar_agente_cognitivo.mjs"],level:"behavioral"},
 seguranca:{tests:["scripts/testar_modulos_complementares.mjs","scripts/testar_pesquisa.mjs"],level:"behavioral"},
 evolucao:{tests:["scripts/testar_modulos_complementares.mjs","scripts/testar_matriz_42_modulos.mjs"],level:"behavioral"},
 games:{tests:["scripts/testar_ferramentas_naturais.mjs","scripts/testar_modulos_complementares.mjs"],level:"behavioral"},
 entretenimento:{tests:["scripts/testar_integracao_modulos_restantes.mjs","scripts/testar_matriz_42_modulos.mjs"],level:"behavioral"},
 musica:{tests:["scripts/testar_integracao_modulos_restantes.mjs","scripts/testar_matriz_42_modulos.mjs"],level:"behavioral"},
 redes:{tests:["scripts/testar_integracao_modulos_restantes.mjs","scripts/testar_modulos_complementares.mjs"],level:"behavioral"},
 saude:{tests:["scripts/testar_modulos_complementares.mjs"],level:"behavioral"},
 financas:{tests:["scripts/testar_ferramentas_naturais.mjs"],level:"behavioral"},
 direito:{tests:["scripts/testar_modulos_complementares.mjs","scripts/testar_integracao_modulos_restantes.mjs"],level:"behavioral"},
 educacao:{tests:["scripts/testar_ferramentas_naturais.mjs"],level:"behavioral"},
 documentos:{tests:["scripts/testar_modulos_complementares.mjs"],level:"behavioral"},
 "jogos-mentais":{tests:["scripts/testar_integracao_modulos_restantes.mjs","scripts/testar_matriz_42_modulos.mjs"],level:"behavioral"},
 debate:{tests:["scripts/testar_integracao_modulos_restantes.mjs"],level:"behavioral"},
 automacao:{tests:["scripts/testar_integracao_modulos_restantes.mjs"],level:"behavioral"},
 utilidades:{tests:["scripts/testar_integracao_modulos_restantes.mjs"],level:"behavioral"},
 "conversor-texto":{tests:["scripts/testar_modulos_complementares.mjs"],level:"behavioral"},
 "saude-bemestar":{tests:["scripts/testar_modulos_complementares.mjs"],level:"behavioral"},
 estudos:{tests:["scripts/testar_modulos_complementares.mjs"],level:"behavioral"},
 "dev-ferramentas":{tests:["scripts/testar_modulos_complementares.mjs"],level:"behavioral"},
 "programacao-termux":{tests:["scripts/testar_modulos_complementares.mjs"],level:"behavioral"},
 "saberes-pro":{tests:["scripts/testar_modulos_complementares.mjs","scripts/testar_integracao_modulos_restantes.mjs"],level:"behavioral"},
 "executor-sandbox":{tests:["scripts/testar_modulos_complementares.mjs","scripts/testar_site_bach.mjs"],level:"behavioral"},
 "voz-tts":{tests:["scripts/testar_modulos_complementares.mjs","scripts/testar_site_bach.mjs"],level:"behavioral"},
 "erros-adm":{tests:["scripts/testar_modulos_complementares.mjs"],level:"behavioral"},
 "rede-neural":{tests:["scripts/testar_rede_neural.mjs"],level:"behavioral"},
 "nlu-nuvem":{tests:["scripts/testar_nlu_aprendizado_controlado.mjs"],level:"behavioral"},
 praticas:{tests:["scripts/testar_modulos_complementares.mjs"],level:"behavioral"},
 "fusao-estilo":{tests:["scripts/testar_modulos_complementares.mjs"],level:"behavioral"},
 "buscador-midia-github":{tests:["scripts/testar_integracao_modulos_restantes.mjs","scripts/testar_matriz_42_modulos.mjs"],level:"behavioral"},
 "gerenciador-dialogo":{tests:["scripts/testar_integracao_modulos_restantes.mjs"],level:"behavioral"},
 "auto-reparo":{tests:["scripts/testar_integracao_modulos_restantes.mjs","scripts/testar_matriz_42_modulos.mjs"],level:"behavioral"},
 "raciocinio-ia":{tests:["scripts/testar_raciocinio_deterministico.mjs","scripts/testar_agente_cognitivo.mjs"],level:"behavioral"}
};
const testsReport=catalog.map(item=>{
 const coverage=functionalTests[item.id];
 assert.ok(coverage,item.id+": departamento sem matriz de teste.");
 const missing=coverage.tests.filter(file=>!fs.existsSync(path.join(ROOT,file)));
 assert.deepEqual(missing,[],item.id+": arquivo de teste funcional referenciado não existe.");
 return {id:item.id,name:item.name,status:item.status,tests:[...new Set([matrixTestFile,...coverage.tests])],coverage:coverage.level,matrixCase:true};
});
const unmappedDepartments=testsReport.filter(item=>!item.tests.length).map(item=>item.id);
const partialDepartments=testsReport.filter(item=>item.coverage==="partial").map(item=>item.id);
const behavioralDepartments=testsReport.filter(item=>item.coverage==="behavioral").map(item=>item.id);
console.log(JSON.stringify({
 status:"passed",
 departments:catalog.length,
 directHandlers:directHandlers.length,
 mappedEntrypointFiles:new Set(Object.values(entrypoints).flat()).size,
 runtimeReachableFiles:reachable.size,
 departmentsWithoutDirectHandler:catalog.length-directHandlers.length,
 departmentsWithAnyTestMapping:testsReport.filter(item=>item.tests.length>0).length,
 departmentsWithDedicatedMatrixCases:matrixIds.length,
 departmentsWithBehavioralTests:behavioralDepartments.length,
 departmentsWithPartialSmokeOnly:partialDepartments.length,
 departmentsWithoutTestMapping:unmappedDepartments.length,
 unmappedDepartments,
 partialDepartments,
 catalog:moduleReport,
 functionalTestMap:testsReport
},null,2));
