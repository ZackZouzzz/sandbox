const key='sanguo-rise-v1'
export function readSave(){return localStorage.getItem(key)}
export function writeSave(raw:string){localStorage.setItem(key,raw)}
export function onOtherTabSave(callback:()=>void){
  window.addEventListener('storage',e=>{if(e.key===key)callback()})
}
// Keep a wallet command and its save inside the same cross-tab critical section.
let queue:Promise<unknown>=Promise.resolve()
export async function withSaveLock<T>(command:()=>T|Promise<T>):Promise<T>{
  if(navigator.locks)return await navigator.locks.request(key+'-writer',command)
  const next=queue.then(command)
  queue=next.catch(()=>{})
  return next
}
