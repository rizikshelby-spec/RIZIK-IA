/* Planejamento autoral BACH: decomposição local, progresso e critérios verificáveis.
 * Não chama modelos, APIs ou serviços externos.
 */
const STORE_KEY="bach_execution_plan_v1";
const MAX_GOAL=420;
const norm=value=>String(value||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim();
function storage(context={}){
 if(context.storage&&typeof context.storage.getItem==="function")return context.storage;
 try{return globalThis.localStorage||null;}catch{return null;}
}
function safeGoal(value){
 return String(value||"").replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,MAX_GOAL);
}
function hasSecret(value){
 const text=String(value||"");
 return /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{12,}\b|github_pat_[A-Za-z0-9_]{20,}|\bsk-[A-Za-z0-9_-]{16,}\b|AIza[0-9A-Za-z_-]{20,}/.test(text)
  || /\b(?:senha|password|token|api[_ -]?key|chave)\s*[:=]\s*\S{8,}/i.test(text);
}
function readState(context={}){
 const store=storage(context);if(!store)return null;
 try{
  const value=JSON.parse(store.getItem(STORE_KEY)||"null");
  if(!value||value.version!==1||!value.active||!Array.isArray(value.active.steps))return null;
  return value;
 }catch{return null;}
}
function writeState(state,context={}){
 const store=storage(context);if(!store)return false;
 try{store.setItem(STORE_KEY,JSON.stringify(state));return true;}catch{return false;}
}
function classify(goal){
 const text=norm(goal);
 if(/\b(codigo|programar|programacao|javascript|python|html|css|bug|erro|aplicativo|app|site|software|github|repositorio)\b/.test(text))return"software";
 if(/\b(estudar|estudo|aprender|aprovacao|prova|concurso|curso|materia|disciplina)\b/.test(text))return"study";
 if(/\b(pesquisar|pesquisa|investigar|investigacao|dados|fontes|relatorio|comparar informacoes)\b/.test(text))return"research";
 if(/\b(escolher|decidir|decisao|comparar|vale a pena|melhor opcao)\b/.test(text))return"decision";
 if(/\b(escrever|redigir|texto|artigo|livro|roteiro|historia|conteudo|publicacao)\b/.test(text))return"writing";
 if(/\b(projeto|construir|criar|montar|lancar|negocio|produto|sistema|organizar)\b/.test(text))return"project";
 return"general";
}
function extractConstraints(goal){
 const matches=String(goal||"").match(/\b(?:sem|com|ate|até|prazo|orcamento|orçamento|prioridade|restricao|restrições|requisito|requisitos|disponivel|disponíveis)\b[^,.;\n]{0,75}/gi)||[];
 return [...new Set(matches.map(x=>x.trim()).filter(x=>x.length>3))].slice(0,5);
}
function template(kind){
 const make=(title,check)=>({title,check});
 if(kind==="software")return[
  make("Definir o resultado e como reproduzir o problema","Há um comportamento esperado e um caso de reprodução claros."),
  make("Inspecionar os arquivos e dependências envolvidos","A causa provável e os pontos afetados estão identificados."),
  make("Implementar a menor mudança que resolva o objetivo","A alteração é localizada e mantém os dados existentes."),
  make("Validar a mudança no fluxo real e nos verificadores do projeto","A verificação passa e o comportamento esperado foi observado."),
  make("Registrar o resultado, limites e próximo passo","A solução e qualquer pendência ficaram documentadas.")
 ];
 if(kind==="study")return[
  make("Definir o tema, o nível atual e o resultado esperado","O objetivo de aprendizagem pode ser observado ou respondido."),
  make("Ordenar os conceitos do básico para o avançado","Cada assunto depende do que já foi estudado."),
  make("Estudar um bloco curto e explicar a ideia sem consultar","A explicação usa palavras próprias e preserva os pontos essenciais."),
  make("Resolver exercícios sem olhar a resposta","Os acertos e dúvidas ficam registrados."),
  make("Revisar erros e testar novamente depois","As dúvidas recorrentes diminuíram no novo teste.")
 ];
 if(kind==="research")return[
  make("Transformar o objetivo em perguntas específicas","Cada subpergunta tem escopo, data e termos definidos."),
  make("Reunir evidências locais ou fontes primárias disponíveis","Cada dado tem origem rastreável; resultados não lidos ficam separados."),
  make("Comparar datas, definições e divergências","Conflitos e lacunas estão explícitos."),
  make("Sintetizar a resposta com limites e referências","Cada afirmação importante aponta para a evidência correspondente."),
  make("Revisar a cobertura de todas as subperguntas","Nenhum ponto solicitado ficou sem resposta ou sem aviso.")
 ];
 if(kind==="decision")return[
  make("Escrever a decisão que precisa ser tomada e as restrições","O objetivo e o que não pode ser violado estão claros."),
  make("Escolher critérios de comparação antes de avaliar as opções","Os critérios refletem as prioridades do usuário."),
  make("Reunir dados comparáveis para cada opção","As fontes, datas e incertezas estão registradas."),
  make("Comparar benefícios, custos, riscos e reversibilidade","A comparação usa critérios iguais para todas as opções."),
  make("Recomendar um caminho e declarar as premissas","A recomendação mostra por que serve ao objetivo e o que poderia mudá-la.")
 ];
 if(kind==="writing")return[
  make("Definir público, propósito e formato","O leitor e o resultado desejado cabem em uma frase."),
  make("Montar uma estrutura antes de redigir","A ordem cobre os pontos pedidos sem repetição."),
  make("Escrever a primeira versão","Todos os pontos essenciais aparecem no rascunho."),
  make("Revisar clareza, fatos e consistência","Afirmações incertas estão marcadas e o texto está compreensível."),
  make("Finalizar e conferir o formato de entrega","A versão final atende ao público e ao canal definidos.")
 ];
 if(kind==="project")return[
  make("Definir o resultado mínimo que comprova a ideia","Há um entregável e critérios de aceitação verificáveis."),
  make("Listar recursos, restrições e dependências","Os bloqueios e itens necessários estão visíveis."),
  make("Dividir o trabalho em entregas pequenas e ordenadas","Cada etapa termina em algo que pode ser conferido."),
  make("Executar primeiro a etapa que desbloqueia as demais","A primeira entrega reduz o maior bloqueio conhecido."),
  make("Validar o resultado e ajustar o escopo","O entregável atende aos critérios ou a diferença está registrada.")
 ];
 return[
  make("Definir o resultado final em uma frase","O resultado pode ser conferido por outra pessoa."),
  make("Mapear informações, recursos e restrições","O que já existe e o que falta estão separados."),
  make("Ordenar as etapas pelas dependências","A primeira ação não depende de trabalho ainda não feito."),
  make("Executar uma etapa pequena e registrar o resultado","Há um resultado observável para a etapa atual."),
  make("Conferir o objetivo e decidir o próximo passo","O resultado foi comparado aos critérios definidos.")
 ];
}
function createPlan(goal){
 const kind=classify(goal),constraints=extractConstraints(goal);
 const steps=template(kind).map((step,index)=>({
  id:"etapa-"+(index+1),title:step.title,check:step.check,
  dependsOn:index?["etapa-"+index]:[],
  status:index===0?"in_progress":"pending"
 }));
 return{
  version:1,id:"plan-"+Date.now().toString(36),goal,kind,
  constraints,createdAt:Date.now(),updatedAt:Date.now(),
  status:"in_progress",steps,origin:"bach-local-planner-v1"
 };
}
function nextStep(plan){
 return(Array.isArray(plan?.steps)?plan.steps:[]).find(step=>step.status!=="done")||null;
}
function renderPlan(plan,stored=true){
 const done=plan.steps.filter(step=>step.status==="done").length;
 const lines=plan.steps.map((step,index)=>{
  const marker=step.status==="done"?"✅":step.status==="in_progress"?"▶️":"▫️";
  const dependency=step.dependsOn?.length?" (depende da etapa "+step.dependsOn.map(id=>id.replace("etapa-","")).join(", ")+")":"";
  return marker+" "+(index+1)+". **"+step.title+"**"+dependency+"\n   Conferência: "+step.check;
 });
 const next=nextStep(plan);
 return "🧠 **Plano BACH montado localmente** · "+plan.kind+"\n\n**Objetivo:** "+plan.goal+
  (plan.constraints.length?"\n**Restrições detectadas:** "+plan.constraints.join("; "):"")+
  "\n\n"+lines.join("\n\n")+
  (next?"\n\n**Próxima ação:** "+next.title:"\n\n✅ Todas as etapas foram marcadas como concluídas.")+
  "\n\nAs etapas ficam salvas neste aparelho"+(stored?".":"; o armazenamento local não está disponível.")+
  "\nUse /plano status, /plano concluir ou /plano apagar. Não estimei prazo ou custo sem dados fornecidos."+
  "\nO planejador não chama outra IA nem serviço externo.";
}
function progressReply(plan){
 const done=plan.steps.filter(step=>step.status==="done").length,next=nextStep(plan);
 if(!next)return "✅ O plano **"+plan.goal+"** está concluído ("+done+"/"+plan.steps.length+" etapas).";
 return "Plano ativo: **"+plan.goal+"** · "+done+"/"+plan.steps.length+" etapas concluídas.\nPróxima ação: **"+next.title+"**\nConferência: "+next.check+
  "\n\nUse /plano concluir quando terminar esta etapa. O progresso fica salvo localmente.";
}
function handle(text,context={}){
 const raw=String(text||"").trim();
 const command=raw.match(/^\/plano(?:\s+([\s\S]*))?$/i);
 const state=readState(context),active=state?.active||null;
 if(command){
  const argument=String(command[1]||"").trim(),action=norm(argument);
  if(action==="status")return active?progressReply(active):"Ainda não há um plano ativo neste aparelho. Use /plano seguido do objetivo.";
  if(action==="proximo"||action==="continuar")return active?progressReply(active):"Ainda não há etapa para continuar. Use /plano seguido do objetivo.";
  if(action==="apagar"||action==="limpar"){
   const store=storage(context);try{store?.removeItem(STORE_KEY);}catch{}
   return "Plano local apagado deste aparelho.";
  }
  if(action==="reiniciar"){
   if(!active)return"Ainda não há plano para reiniciar.";
   const reset=createPlan(active.goal);const saved=writeState({version:1,active:reset},context);
   return renderPlan(reset,saved);
  }
  const complete=action.match(/^concluir(?:\s+(\d+))?$/);
  if(complete){
   if(!active)return"Ainda não há plano ativo. Use /plano seguido do objetivo.";
   const candidate=complete[1]?active.steps[Number(complete[1])-1]:nextStep(active);
   if(!candidate)return"Essa etapa não existe no plano atual.";
   if(candidate.status==="done")return"Essa etapa já está marcada como concluída.";
   if(candidate!==nextStep(active))return"Conclua as etapas na ordem indicada. A próxima é: "+nextStep(active).title+".";
   candidate.status="done";
   const next=nextStep(active);if(next)next.status="in_progress";
   active.updatedAt=Date.now();active.status=next?"in_progress":"done";
   const saved=writeState(state,context);
   return progressReply(active)+(saved?"":"\nNão consegui salvar o progresso neste aparelho.");
  }
  let goal=argument.replace(/^simples\s+/i,"").trim();
  if(!goal)return"Use /plano objetivo para criar um plano. Comandos: /plano status, /plano concluir, /plano reiniciar, /plano apagar.";
  if(hasSecret(goal))return"Não coloque senhas, tokens ou chaves no objetivo. Remova o dado secreto e crie o plano novamente.";
  goal=safeGoal(goal);if(goal.length<4)return"Descreva o objetivo com algumas palavras para eu dividir em etapas.";
  const plan=createPlan(goal),saved=writeState({version:1,active:plan},context);
  return renderPlan(plan,saved);
 }
 const natural=raw.match(/^(?:planeje|planejar|organize|organizar|monte um plano para|montar um plano para)\s*:?\s*(.+)$/i);
 if(!natural)return null;
 if(hasSecret(natural[1]))return"Não coloque senhas, tokens ou chaves no objetivo. Remova o dado secreto e crie o plano novamente.";
 const goal=safeGoal(natural[1]);if(goal.length<4)return null;
 const plan=createPlan(goal),saved=writeState({version:1,active:plan},context);
 return renderPlan(plan,saved);
}
export const Planning={handle,createPlan,nextStep};
