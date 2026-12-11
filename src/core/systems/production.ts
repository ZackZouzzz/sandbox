export const resourceBuildings=['farm','forest','quarry']
export const storageBatches=5
export const supplyPeriod=(level:number)=>10000*(1+level)
interface Batch {type:string;amount:number;seconds:number}
interface Job extends Batch {end:number;bank?:number;batches?:number}
export function beginBatch(spec:Batch,now:number):Job{
  return {type:spec.type,amount:spec.amount,seconds:spec.seconds,end:now+spec.seconds*1000,bank:0,batches:0}
}
// The running batch keeps its original yield and deadline. Later batches use the current facility.
export function inventory(job:Job,next:Batch,now:number):Job{
  const batches=job.batches||0,bank=job.bank||0
  if(batches===storageBatches||now<job.end)return {...job,batches,bank}
  const additional=Math.min(storageBatches-batches-1,Math.floor((now-job.end)/(1000*next.seconds)))
  return {...beginBatch(next,job.end+additional*next.seconds*1000),
    batches:batches+1+additional,bank:bank+job.amount+additional*next.amount}
}
