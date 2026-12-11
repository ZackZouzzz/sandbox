import officers from '../../data/officers.json'
export type Pool='normal'|'elite'
export const HOUR=3600000
export function newRecruitment(now:number) {
  return {cursor:now, pity:{normal:0,elite:0}, seals:0, cloth:0, credit:36,
    results:[] as {index:number;duplicate:boolean;shards?:number;cloth?:number}[], cosmetics:[] as string[], equipped:{} as Record<string,string>,
    daily:{day:-1,production:0,trained:false,fought:false,paidProduction:false,paidTraining:false}}
}
export type Recruitment=ReturnType<typeof newRecruitment>
export function accrue(r:Recruitment,now:number){
  const hours=Math.max(0,Math.floor((now-r.cursor)/HOUR))
  r.cursor+=hours*HOUR
  return hours
}
export function refreshDay(r:Recruitment,now:number){
  const day=Math.floor((now+8*HOUR)/(24*HOUR))
  if(day<=r.daily.day)return false
  r.daily={day,production:0,trained:false,fought:false,paidProduction:false,paidTraining:false}
  return true
}
const byGrade=Object.fromEntries(['常备','精英','名将'].map(grade=>[grade,officers.flatMap((h,i)=>h.grade===grade?[i]:[])]))
export function probabilities(pool:Pool,miss:number){
  if(pool==='normal')return miss>=19?[0,99.5,.5]:[91,8.5,.5]
  return miss>=79?[0,0,100]:[79,19,2]
}
export function roll(r:Recruitment,pool:Pool,random:()=>number){
  const [,elite,legend]=probabilities(pool,r.pity[pool])
  const roll=random()*100
  const grade=roll<legend?'名将':roll<legend+elite?'精英':'常备'
  const list=byGrade[grade]
  r.pity[pool]=(pool==='normal'?grade!=='常备':grade==='名将')?0:r.pity[pool]+1
  if(pool==='elite')r.seals++
  return list[Math.floor(random()*list.length)]
}
