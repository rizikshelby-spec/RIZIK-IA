/* BACH AI — Treinador da MLP própria
 * Núcleo/normalização/representação compartilhados com rede_neural.js.
 * Treino supervisionado de intenções; não é pré-treinamento de um LLM.
 */
import fs from "node:fs";
import { createHash } from "node:crypto";
import {
  DIM, HIDDEN, INTENCOES, FEATURE_SPEC, SPLIT_VERSION,
  norm, vetorizar, mulberry32, embaralhar, dividirDatasetEstratificado
} from "./neural_core.mjs";

const MAX_AMOSTRAS_EXTRAS = 5000;
const MAX_TEXTO_AMOSTRA = 280;
const SEED = 20261213;
const EPOCHS_MAX = 150;
const EARLY_STOP_PATIENCE = 25;
const HOLDOUT_PATH = "dataset_holdout.json";
const WEIGHTS_PATH = "pesos_neurais.json";
const REPORT_PATH = "relatorio_treinamento.json";

const DATASET_BASE = [
  ["oi", "saudacao"], ["ola", "saudacao"], ["bom dia", "saudacao"], ["boa tarde", "saudacao"],
  ["boa noite", "saudacao"], ["e ai tudo bem", "saudacao"], ["aqui ta tudo bem", "saudacao"],
  ["to bem e vc", "saudacao"], ["como voce esta", "saudacao"], ["oie bach", "saudacao"],

  ["o que voce sabe fazer", "habilidades"], ["no oq vc sabe", "habilidades"],
  ["no oq vc sabe fazer", "habilidades"], ["me fala oq vc entende", "habilidades"],
  ["do que voce entende", "habilidades"], ["para que voce serve", "habilidades"],
  ["quais sao suas funcoes", "habilidades"], ["vc auto corrige", "habilidades"],
  ["como funciona sua autocorrecao", "habilidades"],

  ["pesquise sobre buraco negro", "pesquisa"], ["pesquisa como melhorar uma ia sozinha", "pesquisa"],
  ["quem foi adao e eva", "pesquisa"], ["qm foi eva", "pesquisa"], ["qm foi adam", "pesquisa"],
  ["o que e fotossintese", "pesquisa"], ["me fala do sol", "pesquisa"],
  ["qual a distancia da terra ate marte", "pesquisa"], ["historia da segunda guerra", "pesquisa"],
  ["quem inventou o aviao", "pesquisa"], ["oq eu queria era para vc pesquisar", "pesquisa"],

  ["cria um app de pomodoro", "criar_app"], ["faz um aplicativo de notas", "criar_app"],
  ["crie um jogo da cobrinha", "criar_app"], ["cria uma calculadora html", "criar_app"],
  ["abre meu painel de gastos", "criar_app"], ["quero criar um app", "criar_app"],

  ["como usar termux", "termux_dev"], ["instalar python no termux", "termux_dev"],
  ["abre terminal do termux aqui", "termux_dev"], ["abre o terminal", "termux_dev"],
  ["como criar script sh", "termux_dev"], ["o que e uma funcao em javascript", "termux_dev"],
  ["me ajuda a programar em python", "termux_dev"], ["revisar esse codigo js", "termux_dev"],

  ["voce errou", "reclamacao"], ["respondeu errado", "reclamacao"], ["nada a ver isso", "reclamacao"],
  ["voce nao entende nada", "reclamacao"], ["nunca entende nada", "reclamacao"],
  ["vc e burro", "reclamacao"], ["para de errar", "reclamacao"],
  ["pse entt nao fala bosta", "reclamacao"], ["pqp que erro", "reclamacao"],
  ["so foca em melhorar", "reclamacao"],

  ["conta uma piada", "humor_jogo"], ["vamos jogar forca", "humor_jogo"],
  ["jogar jogo da velha", "humor_jogo"], ["quero jogar quiz", "humor_jogo"],
  ["me manda uma charada", "humor_jogo"], ["me faz rir", "humor_jogo"],

  ["gera uma senha forte", "utilidades"], ["manda um cpf aleatorio de teste", "utilidades"],
  ["joga um dado d20", "utilidades"], ["cara ou coroa", "utilidades"],
  ["quanto e 15 por cento de 200", "utilidades"], ["converter 10 km para metros", "utilidades"],
  ["como esta o clima hoje", "utilidades"], ["previsao do tempo em sao paulo", "utilidades"],

  ["traduz isso para portugues", "traducao_texto"], ["como se diz obrigado em japones", "traducao_texto"],
  ["o que significa efemero", "traducao_texto"], ["sinonimo de feliz", "traducao_texto"],
  ["revisa esse texto de portugues", "traducao_texto"], ["separe as silabas de computador", "traducao_texto"],

  ["me recomenda filmes de acao", "recomendacao"], ["indica animes bons", "recomendacao"],
  ["recomenda musicas de sertanejo", "recomendacao"], ["quais series boas para assistir", "recomendacao"],

  ["meu nome e rizik", "memoria_eu"], ["qual e meu nome", "memoria_eu"],
  ["o que voce lembra de mim", "memoria_eu"], ["do que nos falamos desde o inicio", "memoria_eu"],
  ["eu gosto de programacao", "memoria_eu"], ["lembra do comeco da conversa", "memoria_eu"],

  ["muito obrigado pela ajuda", "conversa_geral"], ["tchau ate mais", "conversa_geral"],
  ["eu so te respondi", "conversa_geral"], ["so segue a conversa", "conversa_geral"],
  ["nao quero jogar agora", "conversa_geral"], ["me conta uma curiosidade", "conversa_geral"],
  ["entre essas duas qual e a melhor", "conversa_geral"], ["pode parar o timer", "conversa_geral"]
];


function ehEntradaSensivel(texto) {
  const s=String(texto||"").trim();
  return /^\/(?:adm|admsenha|ghconfig|chave)\b/i.test(s) ||
    /@rizik2442/i.test(s) ||
    /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z\-_]{20,}\b/.test(s) ||
    /\b(?:senha|password|authorization|api[_ -]?key|secret)\s*[:=]\s*\S+/i.test(s);
}

function lerJsonSeguro(arquivo, fallback) {
  try { return JSON.parse(fs.readFileSync(arquivo,"utf8")); }
  catch { return fallback; }
}

function limparAmostras(raw) {
  if(!Array.isArray(raw))return [];
  const seen=new Set(),out=[];
  for(const item of raw.slice(0,MAX_AMOSTRAS_EXTRAS*3)){
    if(!Array.isArray(item)||item.length<2||typeof item[0]!=="string"||typeof item[1]!=="string")continue;
    const texto=item[0].trim(),label=item[1].trim(),key=norm(texto);
    if(texto.length<3||texto.length>MAX_TEXTO_AMOSTRA||!key||!INTENCOES.includes(label)||ehEntradaSensivel(texto))continue;
    if(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(texto)||seen.has(key))continue;
    seen.add(key);out.push([texto,label]);
    if(out.length>=MAX_AMOSTRAS_EXTRAS)break;
  }
  return out;
}

function validarHoldout(obj) {
  if(!obj||obj.schemaVersion!==1||!Array.isArray(obj.validation)||!Array.isArray(obj.test))return null;
  const validation=limparAmostras(obj.validation),test=limparAmostras(obj.test);
  if(!validation.length||!test.length)return null;
  const keys=new Set(validation.map(x=>norm(x[0])));
  if(test.some(x=>keys.has(norm(x[0]))))return null;
  for(const label of INTENCOES){
    if(!validation.some(x=>x[1]===label)||!test.some(x=>x[1]===label))return null;
  }
  return {schemaVersion:1,seed:Number.isInteger(obj.seed)?obj.seed:SEED,splitVersion:SPLIT_VERSION,validation,test,createdAt:obj.createdAt||null};
}

async function baixarExtrasNuvem() {
  const url=process.env.CLOUD_URL||"",key=process.env.CLOUD_KEY||"";
  if(!url)return [];
  try {
    const endpoint=new URL(url);
    if(endpoint.protocol!=="https:"){console.warn("Aviso nuvem: CLOUD_URL precisa usar HTTPS; sem dados remotos.");return [];}
    endpoint.pathname=endpoint.pathname.replace(/\/+$/,"")+"/dataset";
    endpoint.search="";endpoint.hash="";
    const resposta=await fetch(endpoint,{
      headers:key?{"x-adm-key":key}:{},
      signal:AbortSignal.timeout(10000)
    });
    if(!resposta.ok){console.warn("Aviso nuvem: HTTP",resposta.status);return [];}
    const dados=await resposta.json();
    return Array.isArray(dados)?dados.slice(0,MAX_AMOSTRAS_EXTRAS):[];
  }catch(e){console.warn("Aviso nuvem:",e.message);return [];}
}

function avaliar(amostras,forward,idxMap) {
  let corretas=0,loss=0;
  const porClasse=Object.fromEntries(INTENCOES.map(x=>[x,{total:0,corretas:0}]));
  for(const [texto,label] of amostras){
    const alvo=idxMap[label];
    const {probs}=forward(vetorizar(texto));
    let melhor=0;
    for(let k=1;k<probs.length;k++)if(probs[k]>probs[melhor])melhor=k;
    const certo=melhor===alvo;
    if(certo)corretas++;
    loss-=Math.log(Math.max(probs[alvo],1e-9));
    porClasse[label].total++;
    if(certo)porClasse[label].corretas++;
  }
  const classes={};
  for(const [label,v] of Object.entries(porClasse)){
    if(v.total)classes[label]={total:v.total,corretas:v.corretas,accuracy:Number((v.corretas/v.total).toFixed(4))};
  }
  return {
    total:amostras.length,
    correct:corretas,
    accuracy:amostras.length?Number((corretas/amostras.length).toFixed(4)):0,
    loss:amostras.length?Number((loss/amostras.length).toFixed(6)):null,
    perClass:classes
  };
}

function gravarAtomico(arquivo,conteudo) {
  const temporario=arquivo+".tmp";
  fs.writeFileSync(temporario,conteudo);
  fs.renameSync(temporario,arquivo);
}

async function main() {
  const arquivoTreino=lerJsonSeguro("dataset_neural.json",[]);
  const holdoutSalvo=validarHoldout(lerJsonSeguro(HOLDOUT_PATH,null));
  const extrasNuvem=await baixarExtrasNuvem();
  const candidatos=[
    ...DATASET_BASE,
    ...limparAmostras(arquivoTreino),
    ...limparAmostras(extrasNuvem)
  ];
  const chavesHoldout=new Set(
    holdoutSalvo?[...holdoutSalvo.validation,...holdoutSalvo.test].map(x=>norm(x[0])):[]
  );
  const vistos=new Set(),dataset=[];
  for(const [texto,label] of limparAmostras(candidatos)){
    const key=norm(texto);
    if(!key||chavesHoldout.has(key)||vistos.has(key))continue;
    vistos.add(key);dataset.push([texto,label]);
  }

  let validation,test,holdout=holdoutSalvo;
  if(!holdout){
    const divisao=dividirDatasetEstratificado(dataset,SEED);
    dataset.length=0;dataset.push(...divisao.train);
    validation=divisao.validation;test=divisao.test;
    holdout={
      schemaVersion:1,seed:SEED,splitVersion:SPLIT_VERSION,
      validation,test,createdAt:new Date().toISOString()
    };
  }else{
    validation=holdout.validation;
    test=holdout.test;
  }

  const labelsTreino=new Set(dataset.map(x=>x[1]));
  for(const label of INTENCOES){
    if(!labelsTreino.has(label))throw new Error("Sem amostras de treino para a classe "+label+".");
  }
  if(!validation.length||!test.length)throw new Error("Holdout de validação/teste vazio; treinamento cancelado.");

  const rnd=mulberry32(SEED);
  const escala1=Math.sqrt(2/(DIM+HIDDEN));
  const escala2=Math.sqrt(2/(HIDDEN+INTENCOES.length));
  const W1=new Float32Array(DIM*HIDDEN),b1=new Float32Array(HIDDEN);
  const W2=new Float32Array(HIDDEN*INTENCOES.length),b2=new Float32Array(INTENCOES.length);
  for(let i=0;i<W1.length;i++)W1[i]=(rnd()*2-1)*escala1;
  for(let i=0;i<W2.length;i++)W2[i]=(rnd()*2-1)*escala2;

  const idxMap=Object.fromEntries(INTENCOES.map((label,i)=>[label,i]));
  function forward(x){
    const h=new Float32Array(HIDDEN);
    for(let j=0;j<HIDDEN;j++){
      let sum=b1[j];
      for(let i=0;i<DIM;i++)if(x[i]!==0)sum+=x[i]*W1[i*HIDDEN+j];
      h[j]=Math.tanh(sum);
    }
    const logits=new Float32Array(INTENCOES.length);
    let max=-Infinity;
    for(let k=0;k<INTENCOES.length;k++){
      let sum=b2[k];
      for(let j=0;j<HIDDEN;j++)sum+=h[j]*W2[j*INTENCOES.length+k];
      logits[k]=sum;if(sum>max)max=sum;
    }
    const probs=new Float32Array(INTENCOES.length);let total=0;
    for(let k=0;k<probs.length;k++){probs[k]=Math.exp(logits[k]-max);total+=probs[k];}
    for(let k=0;k<probs.length;k++)probs[k]/=total||1;
    return {h,probs};
  }

  function treinarAmostra(texto,target,lr){
    const x=vetorizar(texto),{h,probs}=forward(x),saida=INTENCOES.length,decay=0.0004;
    const dLog=new Float32Array(saida);
    for(let k=0;k<saida;k++)dLog[k]=probs[k]-(k===target?1:0);
    const dH=new Float32Array(HIDDEN);
    for(let j=0;j<HIDDEN;j++){
      let erro=0;
      for(let k=0;k<saida;k++){
        const id=j*saida+k;
        erro+=dLog[k]*W2[id];
        W2[id]-=lr*(h[j]*dLog[k]+decay*W2[id]);
      }
      dH[j]=erro*(1-h[j]*h[j]);
    }
    for(let k=0;k<saida;k++)b2[k]-=lr*dLog[k];
    for(let i=0;i<DIM;i++){
      if(x[i]===0)continue;
      const base=i*HIDDEN;
      for(let j=0;j<HIDDEN;j++)W1[base+j]-=lr*(x[i]*dH[j]+decay*W1[base+j]);
    }
    for(let j=0;j<HIDDEN;j++)b1[j]-=lr*dH[j];
    return -Math.log(Math.max(probs[target],1e-9));
  }

  const melhor={loss:Infinity,epoch:0,W1:null,b1:null,W2:null,b2:null};
  let epocas=0,semMelhora=0;
  for(let ep=0;ep<EPOCHS_MAX;ep++){
    const lr=0.09*(1-ep/(EPOCHS_MAX*1.25));
    const ordem=embaralhar(dataset,rnd);
    for(const [texto,label] of ordem)treinarAmostra(texto,idxMap[label],lr);
    const val=avaliar(validation,forward,idxMap);
    epocas=ep+1;
    if(Number.isFinite(val.loss)&&val.loss<melhor.loss-1e-6){
      melhor.loss=val.loss;melhor.epoch=ep+1;
      melhor.W1=new Float32Array(W1);melhor.b1=new Float32Array(b1);
      melhor.W2=new Float32Array(W2);melhor.b2=new Float32Array(b2);
      semMelhora=0;
    }else{
      semMelhora++;
      if(semMelhora>=EARLY_STOP_PATIENCE)break;
    }
  }
  if(!melhor.W1)throw new Error("Não foi possível selecionar um checkpoint válido pela validação.");

  W1.set(melhor.W1);b1.set(melhor.b1);W2.set(melhor.W2);b2.set(melhor.b2);
  const metricasTreino=avaliar(dataset,forward,idxMap);
  const metricasValidacao=avaliar(validation,forward,idxMap);
  const metricasTeste=avaliar(test,forward,idxMap);
  const hashDataset=createHash("sha256").update(JSON.stringify(dataset)).digest("hex");
  const atualizadoEm=new Date().toISOString();
  const round=arr=>Array.from(arr,v=>Math.round(v*10000)/10000);

  const pesos={
    v:2,featureSpec:FEATURE_SPEC,splitVersion:SPLIT_VERSION,
    architecture:{input:DIM,hidden:HIDDEN,outputs:INTENCOES.length,activation:"tanh",output:"softmax"},
    updatedAt:atualizadoEm,epochs:epocas,bestEpoch:melhor.epoch,
    acc:Math.round(metricasTeste.accuracy*100),
    trainAcc:metricasTreino.accuracy,validationAcc:metricasValidacao.accuracy,testAcc:metricasTeste.accuracy,
    trainSamples:metricasTreino.total,validationSamples:metricasValidacao.total,testSamples:metricasTeste.total,
    totalSamples:dataset.length+validation.length+test.length,
    source:"bach-mlp-shared-core",
    W1:round(W1),b1:round(b1),W2:round(W2),b2:round(b2)
  };
  const relatorio={
    schemaVersion:1,updatedAt:atualizadoEm,seed:SEED,featureSpec:FEATURE_SPEC,splitVersion:SPLIT_VERSION,
    architecture:pesos.architecture,epochsMax:EPOCHS_MAX,epochsRun:epocas,bestEpoch:melhor.epoch,
    earlyStopping:{patience:EARLY_STOP_PATIENCE,bestValidationLoss:melhor.loss},
    samples:{train:metricasTreino.total,validation:metricasValidacao.total,test:metricasTeste.total,total:pesos.totalSamples},
    accuracy:{train:metricasTreino.accuracy,validation:metricasValidacao.accuracy,test:metricasTeste.accuracy},
    loss:{train:metricasTreino.loss,validation:metricasValidacao.loss,test:metricasTeste.loss},
    perClassTest:metricasTeste.perClass,dataFingerprint:hashDataset,
    notes:["A divisão de validação e teste fica persistida em dataset_holdout.json e nunca entra no treino.",
      "A acurácia de teste é medida em exemplos separados; o holdout atual ainda é pequeno e não prova generalização ampla.",
      "O treinamento é classificação supervisionada de intenção, não pré-treinamento de linguagem."]
  };

  gravarAtomico(WEIGHTS_PATH,JSON.stringify(pesos));
  gravarAtomico("dataset_neural.json",JSON.stringify(dataset,null,2));
  gravarAtomico(HOLDOUT_PATH,JSON.stringify(holdout,null,2));
  gravarAtomico(REPORT_PATH,JSON.stringify(relatorio,null,2));
  console.log("Treino BACH concluído.");
  console.log("Arquitetura:",DIM+" -> "+HIDDEN+" -> "+INTENCOES.length,"| feature:",FEATURE_SPEC);
  console.log("Amostras treino/validação/teste:",relatorio.samples.train,relatorio.samples.validation,relatorio.samples.test);
  console.log("Acurácia treino/validação/teste:",Math.round(metricasTreino.accuracy*100)+"%",Math.round(metricasValidacao.accuracy*100)+"%",Math.round(metricasTeste.accuracy*100)+"%");
  console.log("Melhor época:",melhor.epoch,"| hash:",hashDataset);
}

main().catch(err=>{console.error("Falha no treinamento BACH:",err);process.exitCode=1;});
