function safeWebUrl(value){
 try{const url=new URL(String(value||"").trim());return url.protocol==="https:"||url.protocol==="http:"?url.href:null;}
 catch{return null;}
}
function cleanTitle(value){return String(value||"").replace(/[*]/g,"").replace(/\s+/g," ").trim().slice(0,180);}
function extractSources(text="",extra=[]){
 const found=[],seen=new Set();
 const add=(title,url,description="",status="",imageUrl="")=>{
  const href=safeWebUrl(url);if(!href)return;
  let parsed;try{parsed=new URL(href);}catch{return;}
  const domain=parsed.hostname.replace(/^www\./i,"").toLowerCase();
  const key=domain+parsed.pathname+parsed.search;if(seen.has(key))return;seen.add(key);
  found.push({title:cleanTitle(title)||domain,domain,url:href,
   description:String(description||"").replace(/\s+/g," ").trim().slice(0,220),status:String(status||""),imageUrl:safeWebUrl(imageUrl)||""});
 };
 const raw=String(text||"");
 const markdown=/\[([^\]\n]{2,180})\]\((https?:\/\/[^)\s]+)\)/g;
 for(const match of raw.matchAll(markdown)){
  const lineStart=raw.lastIndexOf("\n",match.index)+1;
  const lineEnd=raw.indexOf("\n",match.index)>=0?raw.indexOf("\n",match.index):raw.length;
  const description=raw.slice(lineStart,lineEnd).replace(match[0]," ")
   .replace(/https?:\/\/\S+/g," ").replace(/[>*_#]/g," ").replace(/\s+/g," ").trim();
  add(match[1],match[2],description);
 }
 for(const item of Array.isArray(extra)?extra:[]){
  add(item?.titulo||item?.title||item?.nome||item?.domain||"",item?.url||"",
   item?.snippet||item?.searchSnippet||item?.description||"",item?.readStatus||item?.status||"",item?.imageUrl||item?.previewImage||"");
 }
 return found.slice(0,8);
}
function createLogo(doc,source){
 const node=doc.createElement("span");node.className="bach-source-dot";
 const fallback=doc.createElement("span");fallback.className="bach-source-fallback";
 fallback.textContent=(source.domain||"?").slice(0,1).toUpperCase();
 const image=doc.createElement("img");image.alt="";image.loading="lazy";image.decoding="async";image.referrerPolicy="no-referrer";
 image.src=new URL("/favicon.ico",source.url).href;
 image.onerror=()=>image.remove();
 image.onload=()=>{fallback.hidden=true;};
 node.append(fallback,image);return node;
}
function attach(root,text="",extra=[]){
 if(!root||typeof root.append!=="function")return false;
 root.querySelector?.(".bach-sources")?.remove();
 const sources=extractSources(text,extra);if(!sources.length)return false;
 const section=document.createElement("section");section.className="bach-sources";section.setAttribute("aria-label","Fontes da resposta");
 const toggle=document.createElement("button");toggle.type="button";toggle.className="bach-sources-toggle";toggle.setAttribute("aria-expanded","false");
 const stack=document.createElement("span");stack.className="bach-sources-stack";
 sources.slice(0,4).forEach(source=>stack.append(createLogo(document,source)));
 const count=document.createElement("span");count.className="bach-sources-count";count.textContent=sources.length===1?"1 fonte consultada":sources.length+" fontes consultadas";
 const chevron=document.createElement("span");chevron.className="bach-sources-chevron";chevron.textContent="⌄";toggle.append(stack,count,chevron);
 const list=document.createElement("div");list.className="bach-sources-list";list.hidden=true;
 for(const source of sources){
  const link=document.createElement("a");link.className="bach-source-card";link.href=source.url;link.target="_blank";link.rel="noopener noreferrer";
  link.title="Abrir "+source.title+" em nova aba";
  if(source.imageUrl){
   const cover=document.createElement("span");cover.className="bach-source-cover";
   const image=document.createElement("img");image.src=source.imageUrl;image.alt="Prévia de "+source.title;
   image.loading="lazy";image.decoding="async";image.referrerPolicy="no-referrer";
   image.onerror=()=>cover.remove();cover.append(image);link.append(cover);
  }
  const body=document.createElement("span");body.className="bach-source-body";body.append(createLogo(document,source));
  const copy=document.createElement("span");copy.className="bach-source-copy";
  const title=document.createElement("span");title.className="bach-source-title";title.textContent=source.title;
  const domain=document.createElement("span");domain.className="bach-source-domain";domain.textContent=source.domain;copy.append(title,domain);
  if(source.description){const description=document.createElement("span");description.className="bach-source-description";description.textContent=source.description;copy.append(description);}
  if(source.status){const status=document.createElement("span");status.className="bach-source-domain";status.textContent=source.status==="read"?"Página lida":"Referência listada";copy.append(status);}
  const open=document.createElement("span");open.className="bach-source-open";open.textContent="↗";body.append(copy,open);link.append(body);list.append(link);
 }
 toggle.addEventListener("click",()=>{const expanded=toggle.getAttribute("aria-expanded")!=="true";toggle.setAttribute("aria-expanded",String(expanded));list.hidden=!expanded;section.classList.toggle("aberto",expanded);});
 section.append(toggle,list);root.append(section);return true;
}
export const BACHSources={extract:extractSources,attach};
