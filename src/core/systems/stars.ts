export const starCosts=[10,20,30,50]
export const maxStars=starCosts.length+1
export const shardsPerCopy=10
export const commandPerStar=5
export const skillPerStar=3
export function skillPower(skill:{amount:number;unlock:number},rank:number,stars:number){
  return skill.amount+(skill.unlock===1?(rank-1)*8:0)+(stars-1)*skillPerStar
}
export function remainingShards(stars:number,shards:number){
  return Math.max(0,starCosts.slice(stars-1).reduce((sum,cost)=>sum+cost,0)-shards)
}
