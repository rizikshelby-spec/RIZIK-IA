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
import { BASE_TREINO } from "./dataset_intencoes.mjs";
import { softmaxTemperatura, calibrarTemperatura, medirCalibracao } from "./calibracao_neural.mjs";
import { avaliarPromocaoNeural } from "./promocao_neural.mjs";

const MAX_AMOSTRAS_EXTRAS = 5000;
const MAX_TEXTO_AMOSTRA = 280;
const SEED = 20261213;
const EPOCHS_MAX = 150;
const EARLY_STOP_PATIENCE = 25;
const HOLDOUT_PATH = "dataset_holdout.json";
const WEIGHTS_PATH = "pesos_neurais.json";
const REPORT_PATH = "relatorio_treinamento.json";




function ehEntradaSensivel(texto) {
  const s=String(texto||"").trim();
  return /^\/(?:adm|admsenha|ghconfig|chave)\b/i.test(s)
    || /(?:gh[pousr]_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/i.test(s)
    || /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(s)
    || /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/.test(s)
    || /\b\d{10,11}\b/.test(s)
    || /\b(?:senha|password|authorization|api[_ -]?key|secret|token)\s*[:=]\s*\S+/i.test(s)
    || /\bmeu nome (?:e|é)\s+[a-zà-ÿ]+/i.test(s);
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

function avaliar(amostras,forward,idxMap,temperatura=1) {
  let corretas=0,loss=0;
  const porClasse=Object.fromEntries(INTENCOES.map(x=>[x,{total:0,tp:0,fp:0,fn:0}]));
  const matriz=Object.fromEntries(INTENCOES.map(x=>[x,Object.fromEntries(INTENCOES.map(y=>[y,0]))]));
  for(const [texto,label] of amostras){
    const alvo=idxMap[label];
    const {logits,probs:probsBrutas}=forward(vetorizar(texto));
    const probs=temperatura===1?probsBrutas:softmaxTemperatura(logits,temperatura);
    let melhor=0;
    for(let k=1;k<probs.length;k++)if(probs[k]>probs[melhor])melhor=k;
    const previsto=INTENCOES[melhor];
    const certo=previsto===label;
    if(certo)corretas++;
    loss-=Math.log(Math.max(probs[alvo],1e-9));
    porClasse[label].total++;
    if(certo)porClasse[label].tp++;
    else {porClasse[label].fn++;porClasse[previsto].fp++;}
    matriz[label][previsto]++;
  }
  const classes={};
  let macroF1=0,weightedF1=0,totalSupport=0,classCount=0;
  for(const [label,v] of Object.entries(porClasse)){
    if(!v.total)continue;
    const precision=v.tp/(v.tp+v.fp||1);
    const recall=v.tp/(v.tp+v.fn||1);
    const f1=precision+recall?2*precision*recall/(precision+recall):0;
    classes[label]={
      support:v.total,tp:v.tp,fp:v.fp,fn:v.fn,
      precision:Number(precision.toFixed(4)),
      recall:Number(recall.toFixed(4)),
      f1:Number(f1.toFixed(4)),
      accuracy:Number((v.tp/v.total).toFixed(4))
    };
    macroF1+=f1;
    weightedF1+=f1*v.total;
    totalSupport+=v.total;
    classCount++;
  }
  return {
    total:amostras.length,
    correct:corretas,
    accuracy:amostras.length?Number((corretas/amostras.length).toFixed(4)):0,
    macroF1:classCount?Number((macroF1/classCount).toFixed(4)):0,
    weightedF1:totalSupport?Number((weightedF1/totalSupport).toFixed(4)):0,
    loss:amostras.length?Number((loss/amostras.length).toFixed(6)):null,
    perClass:classes,
    confusionMatrix:matriz
  };
}

function gravarAtomico(arquivo,conteudo) {
  const temporario=arquivo+".tmp";
  fs.writeFileSync(temporario,conteudo);
  fs.renameSync(temporario,arquivo);
}

function criarForwardComPesos(pesos) {
  const W1=Float32Array.from(pesos.W1),b1=Float32Array.from(pesos.b1);
  const W2=Float32Array.from(pesos.W2),b2=Float32Array.from(pesos.b2);
  return x=>{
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
    return {h,logits,probs};
  };
}

function carregarBaselinePesos() {
  if (!fs.existsSync(WEIGHTS_PATH)) return {status:"missing",pesos:null,temperatura:1};
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(WEIGHTS_PATH, "utf8"));
  } catch {
    return {status:"invalid-json",pesos:null,temperatura:1};
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {status:"invalid-json",pesos:null,temperatura:1};
  }
  if (raw.v !== 2 || raw.featureSpec !== FEATURE_SPEC || raw.splitVersion !== SPLIT_VERSION) {
    return {status:"incompatible",pesos:null,temperatura:1};
  }
  const arquitetura=raw.architecture;
  if(!arquitetura||arquitetura.input!==DIM||arquitetura.hidden!==HIDDEN||arquitetura.outputs!==INTENCOES.length||arquitetura.activation!=="tanh"||arquitetura.output!=="softmax"){
    return {status:"invalid-architecture",pesos:null,temperatura:1};
  }
  const tamanhos=[["W1",DIM*HIDDEN],["b1",HIDDEN],["W2",HIDDEN*INTENCOES.length],["b2",INTENCOES.length]];
  for(const [nome,tamanho] of tamanhos){
    const arr=raw[nome];
    if(!Array.isArray(arr)||arr.length!==tamanho||!arr.every(v=>Number.isFinite(v)&&Math.abs(v)<=20)){
      return {status:"invalid-weights",pesos:null,temperatura:1};
    }
  }
  const calibration=raw.calibration;
  const calibracaoValida=calibration?.fitted===true&&
    calibration.weightsUpdatedAt===raw.updatedAt&&
    calibration.featureSpec===FEATURE_SPEC&&
    calibration.splitVersion===SPLIT_VERSION&&
    Number.isFinite(calibration.temperature)&&
    calibration.temperature>=0.05&&calibration.temperature<=20;
  return {
    status:"valid",
    pesos:raw,
    forward:criarForwardComPesos(raw),
    temperatura:calibracaoValida?calibration.temperature:1,
    calibrada:Boolean(calibracaoValida)
  };
}

async function main() {
  const arquivoTreino=lerJsonSeguro("dataset_neural.json",[]);
  const holdoutSalvo=validarHoldout(lerJsonSeguro(HOLDOUT_PATH,null));
  const extrasNuvem=await baixarExtrasNuvem();
  const candidatos=[
    ...BASE_TREINO,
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
    return {h,logits,probs};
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
  const obterLogits=texto=>forward(vetorizar(texto)).logits;
  // A temperatura é ajustada exclusivamente na validação; o conjunto de teste fica intocado.
  const ajusteCalibracao=calibrarTemperatura(validation,obterLogits,INTENCOES,{minAmostras:24});
  const temperaturaCalibrada=ajusteCalibracao.fitted?ajusteCalibracao.temperature:1;
  const metricasTreino=avaliar(dataset,forward,idxMap);
  const metricasValidacao=avaliar(validation,forward,idxMap);
  const metricasTeste=avaliar(test,forward,idxMap);
  const calibracaoValidacaoBruta=medirCalibracao(validation,obterLogits,INTENCOES,1,10);
  const calibracaoValidacaoFinal=medirCalibracao(validation,obterLogits,INTENCOES,temperaturaCalibrada,10);
  const calibracaoTesteBruta=medirCalibracao(test,obterLogits,INTENCOES,1,10);
  const calibracaoTesteFinal=medirCalibracao(test,obterLogits,INTENCOES,temperaturaCalibrada,10);
  const metricasTestePromocao=avaliar(test,forward,idxMap,temperaturaCalibrada);
  const baseline=carregarBaselinePesos();
  const metricasBaseline=baseline.pesos?avaliar(test,baseline.forward,idxMap,baseline.temperatura):null;
  const calibracaoBaseline=baseline.pesos
    ? medirCalibracao(test,texto=>baseline.forward(vetorizar(texto)).logits,INTENCOES,baseline.temperatura,10)
    : null;
  const promocao=avaliarPromocaoNeural(
    metricasTestePromocao,
    metricasBaseline,
    calibracaoTesteFinal,
    calibracaoBaseline,
    baseline.status
  );
  const hashDataset=createHash("sha256").update(JSON.stringify(dataset)).digest("hex");
  const atualizadoEm=new Date().toISOString();
  const round=arr=>Array.from(arr,v=>Math.round(v*10000)/10000);
  const calibracao={
    ...ajusteCalibracao,
    featureSpec:FEATURE_SPEC,
    splitVersion:SPLIT_VERSION,
    weightsUpdatedAt:atualizadoEm
  };

  const pesos={
    v:2,featureSpec:FEATURE_SPEC,splitVersion:SPLIT_VERSION,
    architecture:{input:DIM,hidden:HIDDEN,outputs:INTENCOES.length,activation:"tanh",output:"softmax"},
    updatedAt:atualizadoEm,epochs:epocas,bestEpoch:melhor.epoch,
    acc:Math.round(metricasTeste.accuracy*100),
    trainAcc:metricasTreino.accuracy,validationAcc:metricasValidacao.accuracy,testAcc:metricasTeste.accuracy,
    trainMacroF1:metricasTreino.macroF1,validationMacroF1:metricasValidacao.macroF1,testMacroF1:metricasTeste.macroF1,
    trainSamples:metricasTreino.total,validationSamples:metricasValidacao.total,testSamples:metricasTeste.total,
    totalSamples:dataset.length+validation.length+test.length,
    source:"bach-mlp-shared-core",
    calibration:calibracao,
    W1:round(W1),b1:round(b1),W2:round(W2),b2:round(b2)
  };
  const relatorio={
    schemaVersion:1,updatedAt:atualizadoEm,seed:SEED,featureSpec:FEATURE_SPEC,splitVersion:SPLIT_VERSION,
    architecture:pesos.architecture,epochsMax:EPOCHS_MAX,epochsRun:epocas,bestEpoch:melhor.epoch,
    earlyStopping:{patience:EARLY_STOP_PATIENCE,bestValidationLoss:melhor.loss},
    samples:{train:metricasTreino.total,validation:metricasValidacao.total,test:metricasTeste.total,total:pesos.totalSamples},
    accuracy:{train:metricasTreino.accuracy,validation:metricasValidacao.accuracy,test:metricasTeste.accuracy},
    macroF1:{train:metricasTreino.macroF1,validation:metricasValidacao.macroF1,test:metricasTeste.macroF1},
    weightedF1:{train:metricasTreino.weightedF1,validation:metricasValidacao.weightedF1,test:metricasTeste.weightedF1},
    loss:{train:metricasTreino.loss,validation:metricasValidacao.loss,test:metricasTeste.loss},
    promotion:{
      ...promocao,
      baselineStatus:baseline.status,
      baselineUpdatedAt:baseline.pesos?.updatedAt||null,
      baselineCalibrated:baseline.calibrada||false,
      candidateWeightsUpdatedAt:atualizadoEm,
      policy:"Comparação pareada no mesmo teste independente; tolerância máxima de uma amostra em accuracy, 0.025 em macro-F1, 10%/0.03 em loss e até uma amostra por classe."
    },
    calibration:{
      method:calibracao.method,
      fitted:calibracao.fitted,
      temperature:calibracao.temperature,
      validationFit:{samples:calibracao.samples,nllBefore:calibracao.nllBefore,nllAfter:calibracao.nllAfter},
      validationRaw:calibracaoValidacaoBruta,
      validationAfterScaling:calibracaoValidacaoFinal,
      testRaw:calibracaoTesteBruta,
      testAfterScaling:calibracaoTesteFinal,
      note:"A temperatura foi ajustada somente no conjunto de validação. As métricas de teste são relatório independente e não foram usadas no ajuste."
    },
    perClassTrain:metricasTreino.perClass,perClassValidation:metricasValidacao.perClass,perClassTest:metricasTeste.perClass,
    confusionMatrixValidation:metricasValidacao.confusionMatrix,confusionMatrixTest:metricasTeste.confusionMatrix,dataFingerprint:hashDataset,
    notes:["A divisão de validação e teste fica persistida em dataset_holdout.json e nunca entra no treino.",
      "A acurácia de teste é medida em exemplos separados; o holdout atual ainda é pequeno e não prova generalização ampla.",
      "O checkpoint só é publicado quando o portão pareado baseline/candidato não detecta regressões acima das tolerâncias; quando rejeitado, os pesos anteriores permanecem intactos.",
      "Como a decisão de promoção consulta o mesmo conjunto de teste em execuções futuras, deve existir também um benchmark externo/guardião maior, usado raramente e não adaptado repetidamente.",
      "O treinamento é classificação supervisionada de intenção, não pré-treinamento de linguagem."]
  };

  if(promocao.accepted){
    gravarAtomico(WEIGHTS_PATH,JSON.stringify(pesos));
  }else{
    console.warn("Promoção rejeitada: os pesos anteriores foram preservados.");
  }
  gravarAtomico("dataset_neural.json",JSON.stringify(dataset,null,2));
  gravarAtomico(HOLDOUT_PATH,JSON.stringify(holdout,null,2));
  gravarAtomico(REPORT_PATH,JSON.stringify(relatorio,null,2));
  console.log(promocao.accepted?"Treino BACH concluído e checkpoint aprovado.":"Treino candidato concluído, mas checkpoint rejeitado; pesos anteriores preservados.");
  console.log("Portão de promoção:",promocao.status,"| baseline:",baseline.status);
  console.log("Ganhos:",promocao.gains.length,"| regressões:",promocao.regressions.length);
  console.log("Arquitetura:",DIM+" -> "+HIDDEN+" -> "+INTENCOES.length,"| feature:",FEATURE_SPEC);
  console.log("Amostras treino/validação/teste:",relatorio.samples.train,relatorio.samples.validation,relatorio.samples.test);
  console.log("Acurácia treino/validação/teste:",Math.round(metricasTreino.accuracy*100)+"%",Math.round(metricasValidacao.accuracy*100)+"%",Math.round(metricasTeste.accuracy*100)+"%");
  console.log("Macro-F1 treino/validação/teste:",metricasTreino.macroF1,metricasValidacao.macroF1,metricasTeste.macroF1);
  console.log("Calibração de confiança:",calibracao.fitted?"T="+calibracao.temperature+" | validação NLL "+calibracao.nllBefore+" -> "+calibracao.nllAfter:"indisponível: "+calibracao.reason);
  console.log("Teste de calibração ECE bruto/calibrado:",calibracaoTesteBruta.ece,calibracaoTesteFinal.ece);
  console.log("Melhor época:",melhor.epoch,"| hash:",hashDataset);
}

main().catch(err=>{console.error("Falha no treinamento BACH:",err);process.exitCode=1;});
