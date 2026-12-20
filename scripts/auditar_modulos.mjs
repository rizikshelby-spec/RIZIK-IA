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
 redes:["conversor_texto.js","sabedoria_universal.js"],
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
 inteligencia:["scripts/testar_raciocinio_deterministico.mjs"],
 personalidade:["scripts/testar_modulos_complementares.mjs"],
 memoria:["scripts/testar_memoria_contextual.mjs","scripts/testar_modulos_complementares.mjs"],
 pesquisa:["scripts/testar_pesquisa.mjs"],
 ciencias:["scripts/testar_ferramentas_naturais.mjs"],
 criatividade:["scripts/testar_programacao_criatividade.mjs"],
 tecnologia:["scripts/testar_programacao_criatividade.mjs","scripts/testar_ferramentas_naturais.mjs"],
 mundo:["scripts/testar_ferramentas_naturais.mjs"],
 comunicacao:["scripts/testar_avaliacao_conversacional.mjs","scripts/testar_modulos_complementares.mjs"],
 estrategia:["scripts/testar_agente_cognitivo.mjs"],
 seguranca:["scripts/testar_pesquisa.mjs","scripts/testar_modulos_complementares.mjs"],
 evolucao:["scripts/testar_modulos_complementares.mjs"],
 games:["scripts/testar_modulos_complementares.mjs"],
 entretenimento:["scripts/testar_modulos_complementares.mjs"],
 musica:["scripts/testar_modulos_complementares.mjs"],
 redes:["scripts/testar_modulos_complementares.mjs"],
 saude:["scripts/testar_modulos_complementares.mjs"],
 financas:["scripts/testar_ferramentas_naturais.mjs"],
 direito:["scripts/testar_agente_cognitivo.mjs","scripts/testar_pesquisa.mjs"],
 educacao:["scripts/testar_ferramentas_naturais.mjs"],
 documentos:["scripts/testar_modulos_complementares.mjs"],
 "jogos-mentais":["scripts/testar_modulos_complementares.mjs"],
 debate:["scripts/testar_modulos_complementares.mjs"],
 automacao:["scripts/testar_modulos_complementares.mjs"],
 utilidades:["scripts/testar_modulos_complementares.mjs"],
 "conversor-texto":["scripts/testar_modulos_complementares.mjs"],
 "saude-bemestar":["scripts/testar_modulos_complementares.mjs"],
 estudos:["scripts/testar_modulos_complementares.mjs"],
 "dev-ferramentas":["scripts/testar_modulos_complementares.mjs"],
 "programacao-termux":["scripts/testar_modulos_complementares.mjs"],
 "saberes-pro":["scripts/testar_sabedoria_universal.mjs","scripts/testar_modulos_complementares.mjs"],
 "executor-sandbox":["scripts/testar_modulos_complementares.mjs"],
 "voz-tts":["scripts/testar_modulos_complementares.mjs"],
 "erros-adm":["scripts/testar_modulos_complementares.mjs"],
 "rede-neural":["scripts/testar_rede_neural.mjs"],
 "nlu-nuvem":["scripts/testar_nlu_aprendizado_controlado.mjs"],
 praticas:["scripts/testar_modulos_complementares.mjs"],
 "fusao-estilo":["scripts/testar_modulos_complementares.mjs"],
 "buscador-midia-github":["scripts/testar_modulos_complementares.mjs"],
 "gerenciador-dialogo":["scripts/testar_modulos_complementares.mjs"],
 "auto-reparo":["scripts/testar_modulos_complementares.mjs"],
 "raciocinio-ia":["scripts/testar_raciocinio_deterministico.mjs","scripts/testar_agente_cognitivo.mjs"]
};
const testsReport=catalog.map(item=>{
 const files=functionalTests[item.id]||[];
 const missing=files.filter(file=>!fs.existsSync(path.join(ROOT,file)));
 assert.deepEqual(missing,[],item.id+": teste funcional referenciado não existe.");
 return {
  id:item.id,name:item.name,status:item.status,tests:files,
  coverage:files.length?"mapped":"gap"
 };
});
const unmappedDepartments=testsReport.filter(item=>item.coverage==="gap").map(item=>item.id);
console.log(JSON.stringify({
 status:"passed",
 departments:catalog.length,
 directHandlers:directHandlers.length,
 mappedEntrypointFiles:new Set(Object.values(entrypoints).flat()).size,
 runtimeReachableFiles:reachable.size,
 departmentsWithoutDirectHandler:catalog.length-directHandlers.length,
 departmentsWithTestMapping:testsReport.filter(item=>item.coverage==="mapped").length,
 departmentsWithoutTestMapping:unmappedDepartments.length,
 unmappedDepartments,
 catalog:moduleReport,
 functionalTestMap:testsReport
},null,2));
