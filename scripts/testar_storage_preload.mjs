// Preload do Node para módulos da BACH que esperam storage do navegador.
// Não define window/document: módulos com boot de página devem permanecer inativos no CI.
function createStorage(){
 const values=new Map();
 return{
  get length(){return values.size;},
  key(index){return [...values.keys()][index]??null;},
  getItem(key){return values.has(String(key))?values.get(String(key)):null;},
  setItem(key,value){values.set(String(key),String(value));},
  removeItem(key){values.delete(String(key));},
  clear(){values.clear();}
 };
}
if(typeof globalThis.localStorage==="undefined")globalThis.localStorage=createStorage();
if(typeof globalThis.sessionStorage==="undefined")globalThis.sessionStorage=createStorage();
