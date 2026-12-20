/* BACH AI — quiz local em linguagem natural; conteúdo é explícito e revisável. */
const QUESTIONS=[
 {c:"matemática",q:"Quanto é 7 × 8?",a:["54","56","64","48"],ok:1,why:"7 × 8 = 56."},
 {c:"matemática",q:"Qual é a raiz quadrada de 81?",a:["7","8","9","10"],ok:2,why:"9 × 9 = 81."},
 {c:"ciências",q:"Qual gás as plantas absorvem principalmente na fotossíntese?",a:["Oxigênio","Nitrogênio","Gás carbônico","Hélio"],ok:2,why:"As plantas usam dióxido de carbono, água e luz para produzir açúcares."},
 {c:"ciências",q:"Qual é a unidade de força no Sistema Internacional?",a:["Joule","Newton","Watt","Pascal"],ok:1,why:"A força é medida em newtons (N)."},
 {c:"geografia",q:"Qual é o maior oceano da Terra?",a:["Atlântico","Índico","Ártico","Pacífico"],ok:3,why:"O oceano Pacífico é o maior."},
 {c:"programação",q:"Qual palavra declara uma constante em JavaScript?",a:["var","const","static","define"],ok:1,why:"const declara uma variável que não pode ser reatribuída."},
 {c:"história",q:"Em que ano foi proclamada a Independência do Brasil?",a:["1808","1822","1889","1500"],ok:1,why:"A Independência do Brasil foi proclamada em 1822."},
 {c:"matemática",q:"Quanto é 15% de 200?",a:["15","20","25","30"],ok:3,why:"0,15 × 200 = 30."}
];
const KEY="bach_quiz_active_v1";
const normalize=value=>String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
function getCurrent(){try{return JSON.parse(sessionStorage.getItem(KEY)||"null");}catch{return null;}}
function setCurrent(question){try{sessionStorage.setItem(KEY,JSON.stringify(question));}catch{}}
function clearCurrent(){try{sessionStorage.removeItem(KEY);}catch{}}
function handle(text){
 const raw=String(text||"").trim();
 if(!raw||raw.startsWith("/"))return null;
 const low=normalize(raw);
 if(/\b(parar|cancelar|encerrar)\b.*\bquiz\b/.test(low)){
  clearCurrent();return "Quiz encerrado.";
 }
 const start=low.match(/^(?:(?:quero|vamos|me\s+faca|faca|crie|inicie|comece|iniciar)\s+)?(?:um\s+)?quiz(?:\s+(?:de|sobre)\s+(matematica|ciencias|geografia|programacao|historia))?[.!?]?$/i);
 if(start){
  const category=start[1]?normalize(start[1]):null;
  const list=category?QUESTIONS.filter(question=>normalize(question.c)===category):QUESTIONS;
  const question=list[Math.floor(Math.random()*list.length)];
  if(!question)return "Ainda não tenho perguntas dessa categoria.";
  clearCurrent();setCurrent(question);
  return "Quiz de "+question.c+"\n\n"+question.q+"\n\n"+question.a.map((answer,index)=>String.fromCharCode(65+index)+") "+answer).join("\n")+
   "\n\nResponda com A, B, C ou D. Para parar, diga “parar quiz”.";
 }
 const current=getCurrent();
 const answer=current?raw.match(/^(?:resposta\s+|letra\s+|alternativa\s+)?([a-d])\)?[.!]?$/i):null;
 if(!answer)return null;
 clearCurrent();
 const selected=answer[1].toUpperCase().charCodeAt(0)-65;
 return selected===current.ok?"Acertou! "+current.why+"\n\nSe quiser continuar, peça outra pergunta ou um quiz de "+current.c+"."
  :"Não foi dessa vez. A resposta certa era "+String.fromCharCode(65+current.ok)+") "+current.a[current.ok]+". "+current.why+
   "\n\nSe quiser continuar, peça outra pergunta ou um quiz de "+current.c+".";
}
export const Education={handle,total:QUESTIONS.length};
