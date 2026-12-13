/* BACH AI — DevStudio: inventário e análise estática segura de projetos.
 * Esta camada NÃO executa código, instala dependências nem altera arquivos.
 * Entrada esperada: context.arquivosProjeto = [{nome|path, texto|content}].
 */
const LIMITES = Object.freeze({arquivos:200, arquivo:200000, total:2000000});
const EXT = Object.freeze({
  js:"javascript",mjs:"javascript",cjs:"javascript",jsx:"javascript",ts:"typescript",tsx:"typescript",
  py:"python",html:"html",htm:"html",css:"css",json:"json",md:"markdown",txt:"texto",
  yml:"yaml",yaml:"yaml",toml:"toml",sql:"sql",sh:"shell"
});
const SECRETO = /(?:gh[pousr]_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/i;
const normPath = value => String(value||"").replace(/\\/g,"/").replace(/^\.\//,"").trim();
function validarCaminho(value) {
  const p=normPath(value);
  if(!p||p.startsWith("/")||/^[a-z]:/i.test(p)||p.split("/").some(x=>x===".."||x==="."||!x)) return null;
  if(/[\u0000-\u001f]/.test(p)) return null;
  return p;
}
function linguagem(nome) {
  const ext=String(nome||"").split(".").pop().toLowerCase();
  return EXT[ext]||"desconhecida";
}
function adicionar(achados,severidade,codigo,arquivo,linha,descricao) {
  achados.push({severidade,codigo,arquivo,linha:linha||null,descricao});
}
function analisarConteudo(nome,conteudo,achados) {
  const lang=linguagem(nome), linhas=conteudo.split(/\r?\n/);
  if(lang==="json") {
    try { JSON.parse(conteudo); }
    catch(e) { adicionar(achados,"erro","JSON_INVALIDO",nome,null,String(e.message||e).slice(0,180)); }
  }
  linhas.forEach((linha,i)=>{
    if(SECRETO.test(linha)) adicionar(achados,"critico","POSSIVEL_SEGREDO",nome,i+1,"Possível chave ou segredo. Valor não exibido; revogue se tiver sido publicado.");
    if(/\beval\s*\(|\bnew\s+Function\s*\(/.test(linha)) adicionar(achados,"alto","EXECUCAO_DINAMICA",nome,i+1,"Execução dinâmica de texto; evite entradas não confiáveis.");
    if(/\.innerHTML\s*=/.test(linha)) adicionar(achados,"medio","HTML_DINAMICO",nome,i+1,"Verifique sanitização; prefira textContent quando não precisar de HTML.");
    if(/\b(?:child_process\.(?:exec|execSync)|os\.system)\s*\(|\bshell\s*=\s*True/.test(linha)) adicionar(achados,"alto","COMANDO_SISTEMA",nome,i+1,"Chamada de sistema operacional; valide entradas e restrinja permissões.");
    if(lang==="html"&&/<script\b[^>]*\bsrc\s*=\s*["']http:/i.test(linha)) adicionar(achados,"medio","SCRIPT_HTTP",nome,i+1,"Script externo por HTTP não criptografado.");
    if(lang==="shell"&&/\bcurl\b[^|]*\|\s*(?:sh|bash)\b/i.test(linha)) adicionar(achados,"alto","PIPE_EXEC_REMOTO",nome,i+1,"Baixar e executar script diretamente dificulta verificar sua integridade.");
  });
  return {linguagem:lang,linhas:linhas.length,caracteres:conteudo.length};
}
function analisarProjeto(entrada) {
  if(!Array.isArray(entrada)) return {ok:false,erro:"A lista de arquivos do projeto precisa ser um array.",arquivos:[],achados:[]};
  if(entrada.length>LIMITES.arquivos) return {ok:false,erro:"Limite de "+LIMITES.arquivos+" arquivos por análise.",arquivos:[],achados:[]};
  const arquivos=[],achados=[],vistos=new Set(); let total=0,rejeitados=0;
  for(const item of entrada) {
    if(!item||typeof item!=="object"){rejeitados++;continue;}
    const nome=validarCaminho(item.path||item.nome||item.name);
    const conteudo=item.texto??item.content;
    if(!nome||typeof conteudo!=="string"){rejeitados++;adicionar(achados,"alto","ARQUIVO_INVALIDO","(entrada)",null,"Caminho inseguro ou conteúdo ausente.");continue;}
    if(vistos.has(nome)){rejeitados++;adicionar(achados,"medio","CAMINHO_DUPLICADO",nome,null,"O mesmo caminho foi enviado mais de uma vez.");continue;}
    vistos.add(nome);
    if(conteudo.length>LIMITES.arquivo||total+conteudo.length>LIMITES.total){rejeitados++;adicionar(achados,"medio","LIMITE_TAMANHO",nome,null,"Arquivo ignorado por exceder o limite de tamanho.");continue;}
    total+=conteudo.length;
    const meta=analisarConteudo(nome,conteudo,achados);
    arquivos.push({nome,...meta});
  }
  const mapa=new Set(arquivos.map(x=>x.nome));
  for(const item of entrada) {
    if(!item||typeof item!=="object")continue;
    const nome=validarCaminho(item.path||item.nome||item.name),conteudo=item.texto??item.content;
    if(!nome||typeof conteudo!=="string"||!mapa.has(nome))continue;
    const lang=linguagem(nome);
    if(lang==="javascript"||lang==="typescript") {
      const re=/\b(?:from\s*|import\s*\()(["'])(\.\.?\/[^"']+)\1/g;
      for(const m of conteudo.matchAll(re)) {
        const base=nome.split("/").slice(0,-1).join("/");
        const spec=m[2].replace(/^\.\//,"");
        const destino=validarCaminho((base?base+"/":"")+spec);
        if(!destino){adicionar(achados,"alto","IMPORT_CAMINHO_INVALIDO",nome,null,"Import relativo aponta para caminho inseguro.");continue;}
        const candidatos=[destino,destino+".js",destino+".mjs",destino+".ts",destino+".json",destino+"/index.js"];
        if(!candidatos.some(x=>mapa.has(x))) adicionar(achados,"medio","IMPORT_NAO_ENCONTRADO",nome,null,"Não localizei o import relativo "+m[2]+" entre os arquivos enviados.");
      }
    }
    if(nome==="package.json") {
      try {
        const pkg=JSON.parse(conteudo),scripts=pkg.scripts||{};
        for(const key of ["preinstall","install","postinstall"]) if(scripts[key]) adicionar(achados,"alto","SCRIPT_INSTALL",nome,null,"O script "+key+" executa automaticamente durante instalação; revise antes de instalar dependências.");
      } catch {}
    }
  }
  const ordem={critico:0,alto:1,medio:2,baixo:3};
  achados.sort((a,b)=>(ordem[a.severidade]??9)-(ordem[b.severidade]??9));
  return {ok:true,arquivos,totalCaracteres:total,rejeitados,achados,resumo:{arquivos:arquivos.length,erros:achados.filter(x=>x.severidade==="erro").length,criticos:achados.filter(x=>x.severidade==="critico").length,altos:achados.filter(x=>x.severidade==="alto").length,medios:achados.filter(x=>x.severidade==="medio").length}};
}
function handle(text,context={}) {
  const raw=String(text||"").trim();
  if(!/^\/(?:devstudio|analisar-projeto)(?:\s|$)/i.test(raw)) return null;
  const files=Array.isArray(context.arquivosProjeto)?context.arquivosProjeto:
    (context.ultimoArquivo&&typeof context.ultimoArquivo.texto==="string"?[context.ultimoArquivo]:[]);
  if(!files.length) return "🧰 **BACH DevStudio — primeira etapa**\n\nAnexe os arquivos do projeto (ou disponibilize-os em arquivosProjeto) e use `/devstudio`. Por enquanto analiso arquivos de texto enviados: JS, TS, Python, HTML, CSS, JSON, SQL e scripts.\n\nNão executo código nem instalo dependências nesta etapa.";
  const r=analisarProjeto(files);
  if(!r.ok)return "⚠️ "+r.erro;
  const linhas=r.arquivos.map(x=>"• "+x.nome+" — "+x.linguagem+", "+x.linhas+" linhas");
  const achados=r.achados.slice(0,25).map(x=>"• ["+x.severidade.toUpperCase()+"] "+x.arquivo+(x.linha?":"+x.linha:"")+" — "+x.descricao);
  return ["🧰 **BACH DevStudio — relatório estático**","Arquivos: "+r.resumo.arquivos+" • caracteres: "+r.totalCaracteres+" • entradas rejeitadas: "+r.rejeitados,"","**Inventário**",...(linhas.length?linhas:["Nenhum arquivo válido."]),"","**Achados**",...(achados.length?achados:["Nenhum padrão prioritário identificado."]),"","ℹ️ Análise estática: não executei, modifiquei nem instalei nada. Ausência de achados não garante segurança ou funcionamento."].join("\n");
}
export const DevStudio={handle,analisarProjeto,validarCaminho,limites:LIMITES};
