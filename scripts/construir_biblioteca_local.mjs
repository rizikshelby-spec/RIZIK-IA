import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {fileURLToPath} from "node:url";

const STOP=new Set(["a","o","as","os","um","uma","de","do","da","dos","das","e","ou","em","no","na","nos","nas","por","para","com","que","como","qual","quais","é","ser","ao","à","se","sua","seu","mais","menos","sobre","entre","também","tambem","relação","relacao","local","base","conhecimento"]);
const normalizeTerm=value=>String(value||"").normalize("NFD").replace(/\p{M}/gu,"").toLocaleLowerCase("pt-BR");
const tokenize=value=>(String(value||"").normalize("NFKC").toLocaleLowerCase("pt-BR").match(/[\p{L}\p{N}_]+/gu)||[])
 .filter(term=>term.length>1&&!STOP.has(term)).map(normalizeTerm);

function splitChunks(text,size=900,overlap=140){
 const paragraphs=[];let heading="",buffer=[];
 const flush=()=>{const body=buffer.map(line=>line.trim()).filter(Boolean).join(" ").trim();if(body)paragraphs.push({heading,body});buffer=[];};
 for(const line of String(text||"").replace(/\r\n?/g,"\n").split("\n")){
  const value=line.trim();
  const match=value.match(/^#{1,6}\s+(.+?)\s*#*$/);
  if(match){flush();heading=match[1].trim();}
  else if(!value)flush();
  else buffer.push(value);
 }
 flush();
 const parts=[];
 for(const paragraph of paragraphs){
  const prefix=paragraph.heading?paragraph.heading+"\n":"";
  const bodyLimit=Math.max(1,size-prefix.length);
  let start=0;
  while(start<paragraph.body.length){
   let end=Math.min(paragraph.body.length,start+bodyLimit);
   if(end<paragraph.body.length){
    const cut=paragraph.body.lastIndexOf(" ",end);
    if(cut>start+Math.floor(bodyLimit*0.55))end=cut;
   }
   const text=(prefix+paragraph.body.slice(start,end).trim()).trim();
   if(text)parts.push({text,section:paragraph.heading});
   if(end>=paragraph.body.length)break;
   start=Math.max(start+1,end-overlap);
  }
 }
 return parts;
}
function walk(root){
 if(!fs.existsSync(root))return [];
 const rows=[];
 for(const entry of fs.readdirSync(root,{withFileTypes:true})){
  const file=path.join(root,entry.name);
  if(entry.isDirectory())rows.push(...walk(file));
  else if(entry.isFile()&&/\.(?:md|txt)$/i.test(entry.name))rows.push(file);
 }
 return rows;
}
function assertSource(source){
 const id=String(source.id||"").trim();
 if(typeof source.id!=="string"||!id||!String(source.title||"").trim()||!String(source.author||"").trim())throw new Error("Cada fonte precisa de id, título e autoria.");
 if(source.owner_confirmed!==true||source.human_authored!==true||source.retrieval_permission!==true||source.ai_generated!==false)
  throw new Error("Fonte "+id+" bloqueada: confirme autoria humana, titularidade e permissão de recuperação; conteúdo de IA não entra.");
}
export function buildIndex({root=process.cwd(),manifestPath="biblioteca/fontes.json",outputPath="rag/biblioteca-propria.json"}={}){
 const projectRoot=path.resolve(root),manifestFile=path.resolve(projectRoot,manifestPath);
 if(!manifestFile.startsWith(projectRoot+path.sep)||!fs.existsSync(manifestFile))throw new Error("Manifesto local ausente ou fora do projeto: "+manifestPath);
 const manifest=JSON.parse(fs.readFileSync(manifestFile,"utf8"));
 if(manifest.schema_version!==1||!Array.isArray(manifest.sources)||!Array.isArray(manifest.documents))throw new Error("Manifesto da biblioteca local inválido.");
 const sources=new Map();
 for(const source of manifest.sources){assertSource(source);if(sources.has(source.id))throw new Error("Fonte duplicada: "+source.id);sources.set(source.id,source);}
 const contentRoot=path.resolve(projectRoot,"biblioteca/conteudo");
 const contentRootReal=fs.existsSync(contentRoot)?fs.realpathSync(contentRoot):contentRoot;
 const seen=new Set(),records=[];
 for(const doc of manifest.documents){
  if(!doc||typeof doc.path!=="string"||!doc.path.trim())throw new Error("Documento sem caminho.");
  const absolute=path.resolve(projectRoot,doc.path),relative=path.relative(contentRoot,absolute);
  if(relative.startsWith("..")||path.isAbsolute(relative)||!contentRoot.startsWith(projectRoot+path.sep))throw new Error("Documento fora de biblioteca/conteudo: "+doc.path);
  const realFile=fs.realpathSync(absolute),realRelative=path.relative(contentRootReal,realFile),symbolicLink=fs.lstatSync(absolute).isSymbolicLink();
  if(realRelative.startsWith("..")||path.isAbsolute(realRelative)||symbolicLink)throw new Error("Links simbólicos ou arquivos fora da biblioteca não são permitidos: "+doc.path);
  if(!/\.(?:md|txt)$/i.test(absolute))throw new Error("A biblioteca local aceita somente Markdown ou texto: "+doc.path);
  if(seen.has(absolute))throw new Error("Documento duplicado: "+doc.path);seen.add(absolute);
  const source=sources.get(String(doc.source_id||""));
  if(!source)throw new Error("Fonte não cadastrada para "+doc.path);
  const bytes=fs.readFileSync(absolute),raw=bytes.toString("utf8");
  if(bytes.length>5*1024*1024)throw new Error("Documento maior que 5 MB: "+doc.path);
  if(!raw.trim())throw new Error("Documento vazio: "+doc.path);
  const digest=crypto.createHash("sha256").update(bytes).digest("hex");
  if(doc.sha256&&String(doc.sha256).toLowerCase()!==digest)throw new Error("SHA-256 divergente: "+doc.path);
  const parts=splitChunks(raw);
  parts.forEach((part,chunk)=>{
   const terms=tokenize(part.text);
   if(!terms.length)return;
   records.push({
    id:source.id+":"+path.basename(absolute,path.extname(absolute))+":"+chunk,
    text:part.text,terms,length:terms.length,source_id:source.id,source_title:source.title,
    source_author:source.author,source_license:String(source.license||""),
    source_url:String(source.url||""),path:doc.path,source_sha256:digest,chunk,section:part.section||"",
    project:String(source.project||"BACH AI"),status:String(source.status||"active"),
    tags:Array.isArray(source.tags)?source.tags.filter(x=>typeof x==="string").slice(0,12):[],
    updated_at:String(source.updated_at||""),library_scope:"private-local",training_permission:false
   });
  });
 }
 const actual=walk(contentRoot).map(file=>path.resolve(file));
 const unlisted=actual.filter(file=>!seen.has(file));
 if(unlisted.length)throw new Error("Arquivos sem origem declarada: "+unlisted.map(file=>path.relative(projectRoot,file)).join(", "));
 const documentFrequency=new Map();
 for(const doc of records)for(const term of new Set(doc.terms))documentFrequency.set(term,(documentFrequency.get(term)||0)+1);
 const index={schema_version:1,algorithm:"bm25-local-v1",scope:"private-local-retrieval-only",
  document_count:records.length,average_length:records.length?records.reduce((sum,doc)=>sum+doc.length,0)/records.length:0,
  k1:1.5,b:0.75,document_frequency:Object.fromEntries([...documentFrequency].sort(([a],[b])=>a.localeCompare(b))),
  documents:records};
 const output=path.resolve(projectRoot,outputPath),outputRoot=path.resolve(projectRoot,"rag");
 if(!output.startsWith(outputRoot+path.sep))throw new Error("A saída deve ficar dentro da pasta rag.");
 fs.mkdirSync(path.dirname(output),{recursive:true});
 fs.writeFileSync(output,JSON.stringify(index,null,2)+"\n","utf8");
 return {documents:records.length,sources:sources.size,output:path.relative(projectRoot,output)};
}
function argsOf(argv){
 const options={};
 for(let i=0;i<argv.length;i++){
  if(argv[i]==="--root")options.root=argv[++i];
  else if(argv[i]==="--manifest")options.manifestPath=argv[++i];
  else if(argv[i]==="--out")options.outputPath=argv[++i];
  else throw new Error("Opção desconhecida: "+argv[i]);
 }
 return options;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=buildIndex(argsOf(process.argv.slice(2)));
 console.log(JSON.stringify(result));
}
