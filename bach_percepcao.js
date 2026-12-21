/* Percepção BACH: medições locais próprias, sem modelos pré-treinados, APIs ou downloads.
 * A análise acústica e de pixels não equivale a transcrição nem a reconhecimento semântico.
 */
const MAX_AUDIO_SECONDS=120;
const MAX_IMAGE_BYTES=25*1024*1024;
const SAMPLE_EDGE=96;
function audioContextClass(){
 return globalThis.AudioContext||globalThis.webkitAudioContext||null;
}
async function decodeAudio(file){
 if(!(file instanceof Blob)||!String(file.type||"").startsWith("audio/"))throw new TypeError("Envie um arquivo de áudio válido.");
 const AudioCtx=audioContextClass();
 if(!AudioCtx)throw new Error("Este navegador não oferece análise local de áudio.");
 const context=new AudioCtx();
 try{
  const buffer=await context.decodeAudioData(await file.arrayBuffer());
  if(!Number.isFinite(buffer.duration)||buffer.duration<=0)throw new Error("Duração de áudio inválida.");
  if(buffer.duration>MAX_AUDIO_SECONDS)throw new Error("O limite local atual é 120 segundos por áudio.");
  return buffer;
 }finally{try{await context.close();}catch{}}
}
async function prepararAudio(file){
 const buffer=await decodeAudio(file);
 const channels=[];
 for(let c=0;c<buffer.numberOfChannels;c++)channels.push(buffer.getChannelData(c));
 const mono=new Float32Array(buffer.length);
 for(let i=0;i<mono.length;i++){let sum=0;for(const channel of channels)sum+=channel[i]||0;mono[i]=sum/channels.length;}
 return {audio:mono.buffer,duration:buffer.duration,sampleRate:buffer.sampleRate};
}
async function analisarAudio(file){
 const buffer=await decodeAudio(file);
 const sampleCount=Math.min(buffer.length,Math.max(1,Math.floor(buffer.sampleRate*30)));
 const stride=Math.max(1,Math.floor(buffer.length/sampleCount));
 let energy=0,peak=0,silent=0,count=0;
 for(let i=0;i<buffer.length;i+=stride){
  let value=0;for(let c=0;c<buffer.numberOfChannels;c++)value+=buffer.getChannelData(c)[i]||0;
  value/=buffer.numberOfChannels;
  const magnitude=Math.abs(value);energy+=value*value;peak=Math.max(peak,magnitude);
  if(magnitude<0.008)silent++;count++;
 }
 const rms=Math.sqrt(energy/Math.max(1,count));
 const silencePct=Math.round(100*silent/Math.max(1,count));
 const summary="Duração: "+buffer.duration.toFixed(1)+" s; canais: "+buffer.numberOfChannels+
  "; frequência: "+buffer.sampleRate+" Hz; nível médio (RMS): "+rms.toFixed(3)+
  "; pico: "+peak.toFixed(3)+"; amostras quase silenciosas: "+silencePct+"%.";
 return {text:summary,summary,duration:buffer.duration,sampleRate:buffer.sampleRate,
  channels:buffer.numberOfChannels,rms,peak,silencePct,engine:"BACH • análise acústica determinística",
  scope:"Medições do sinal; não reconhece fala, idioma, locutor, música ou significado."};
}
async function analisarImagem(file){
 if(!(file instanceof Blob)||!String(file.type||"").startsWith("image/"))throw new TypeError("Envie uma imagem válida.");
 if(file.size>MAX_IMAGE_BYTES)throw new Error("Imagem maior que o limite de 25 MB.");
 if(typeof createImageBitmap!=="function")throw new Error("Este navegador não oferece leitura local de pixels.");
 const bitmap=await createImageBitmap(file);
 try{
  const scale=Math.min(1,SAMPLE_EDGE/Math.max(bitmap.width,bitmap.height));
  const width=Math.max(1,Math.round(bitmap.width*scale)),height=Math.max(1,Math.round(bitmap.height*scale));
  const canvas=typeof OffscreenCanvas==="function"?new OffscreenCanvas(width,height):Object.assign(document.createElement("canvas"),{width,height});
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  if(!ctx)throw new Error("Não foi possível abrir a imagem para medição local.");
  ctx.drawImage(bitmap,0,0,width,height);
  const pixels=ctx.getImageData(0,0,width,height).data;
  let red=0,green=0,blue=0,luma=0,luma2=0,count=0;
  for(let i=0;i<pixels.length;i+=4){
   const a=pixels[i+3]/255;if(a===0)continue;
   const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
   const y=(0.2126*r+0.7152*g+0.0722*b)/255;
   red+=r*a;green+=g*a;blue+=b*a;luma+=y;luma2+=y*y;count++;
  }
  const divisor=Math.max(1,count),r=Math.round(red/divisor),g=Math.round(green/divisor),b=Math.round(blue/divisor);
  const brightness=luma/divisor,contrast=Math.sqrt(Math.max(0,luma2/divisor-brightness*brightness));
  const summary="Dimensões: "+bitmap.width+" × "+bitmap.height+" px; tamanho: "+Math.round(file.size/1024)+" KB; "+
   "cor média RGB: "+r+", "+g+", "+b+"; brilho médio: "+(brightness*100).toFixed(1)+"%; "+
   "contraste aproximado: "+(contrast*100).toFixed(1)+"%.";
  return {text:summary,summary,width:bitmap.width,height:bitmap.height,sizeBytes:file.size,
   averageRgb:{r,g,b},brightness,contrast,objects:[],engine:"BACH • análise determinística de pixels",
   scope:"Medições visuais básicas; não identifica objetos, pessoas, texto, ações ou relações."};
 }finally{bitmap.close?.();}
}
async function transcrever(file){
 await decodeAudio(file);
 const error=new Error("O reconhecimento de fala próprio da BACH ainda não foi treinado e aprovado. O áudio foi processado apenas localmente; nada foi enviado.");
 error.code="BACH_ASR_NOT_READY";
 error.stage="asr";
 throw error;
}
async function descreverImagem(file){return analisarImagem(file);}
export const BACHPercepcao={transcrever,analisarAudio,analisarImagem,descreverImagem,prepararAudio};
