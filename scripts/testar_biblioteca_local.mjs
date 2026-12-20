import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {buildIndex} from "./construir_biblioteca_local.mjs";
import {BACHKnowledge} from "../rag.js";

const root=fs.mkdtempSync(path.join(os.tmpdir(),"bach-local-library-"));
try{
 const contentDir=path.join(root,"biblioteca","conteudo");
 fs.mkdirSync(contentDir,{recursive:true});
 fs.mkdirSync(path.join(root,"rag"),{recursive:true});
 const sourceText=("# Memória da BACH\n\nRecuperação local própria para corrigir falhas de busca e preservar proveniência. ").repeat(12);
 fs.writeFileSync(path.join(contentDir,"nota.md"),sourceText,"utf8");
 const manifestPath=path.join(root,"biblioteca","fontes.json");
 const manifest={
  schema_version:1,
  sources:[{id:"BACH-LOCAL-001",title:"Nota própria da BACH",author:"Rizik",
   owner_confirmed:true,human_authored:true,ai_generated:false,retrieval_permission:true,
   project:"BACH AI",status:"active",tags:["memória","busca"]}],
  documents:[{path:"biblioteca/conteudo/nota.md",source_id:"BACH-LOCAL-001"}]
 };
 fs.writeFileSync(manifestPath,JSON.stringify(manifest),"utf8");
 const built=buildIndex({root,manifestPath:"biblioteca/fontes.json",outputPath:"rag/biblioteca-propria.json"});
 assert.equal(built.documents,12);
 const index=JSON.parse(fs.readFileSync(path.join(root,"rag","biblioteca-propria.json"),"utf8"));
 assert.equal(index.scope,"private-local-retrieval-only");
 assert.equal(index.documents[0].training_permission,false);
 assert.ok(BACHKnowledge.searchIndex(index,"falhas de busca").length>0);
 const unsafe=structuredClone(manifest);unsafe.sources[0].ai_generated=true;
 fs.writeFileSync(manifestPath,JSON.stringify(unsafe),"utf8");
 assert.throws(()=>buildIndex({root,manifestPath:"biblioteca/fontes.json",outputPath:"rag/biblioteca-propria.json"}),/Fonte .* bloqueada/);
 const unowned=structuredClone(manifest);unowned.sources[0].owner_confirmed=false;
 fs.writeFileSync(manifestPath,JSON.stringify(unowned),"utf8");
 assert.throws(()=>buildIndex({root,manifestPath:"biblioteca/fontes.json",outputPath:"rag/biblioteca-propria.json"}),/Fonte .* bloqueada/);
 console.log("Biblioteca local BACH: proveniência, escopo de recuperação e bloqueios aprovados.");
}finally{
 fs.rmSync(root,{recursive:true,force:true});
}
