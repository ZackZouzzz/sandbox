// Rules for real armies. Loaned exercise armies and archived battles keep their own scale.
export const commandRanks=[1000,1500,2000,2500,3000,3400,3800,4200,4600,5000]
export const townRanks=[4000,7000,12000,18000,27000,35000,45000,60000,75000,100000]
const batches=[500,800,1200,1500,2000,2500,3000,4000,5000,6000]
const speeds=[300,400,500,600,750,900,1100,1300,1500,1800]
const rows=[1,1,2,2,2,3,3,4,4,5]
const rates={spear:[1000,300,0,10],bow:[1000,600,0,11],horse:[1800,400,0,15],engineer:[1200,800,400,13]}
const ordinary=[800,1500,2500,4000,5500,7000,8500,10000,12000,15000]
const elite=[1500,2500,4000,5500,7500,9000,11000,13000,16000,20000]
const advice=[1500,2500,4000,5500,7500,9000,10500,12000,14000,15000]
export const scaled=cost=>Object.fromEntries(Object.entries(cost).map(([k,v])=>[k,['food','wood','stone'].includes(k)?v*10:v]))
export function musterTargets(targets,divide){
  const fixed={bandits:800,rival:2000,jiange:3000,xiangyang:3500,hefei:4000,'shu-bandits':800,'shu-pass':2500}
  for(const [id,t] of Object.entries(targets)){
    const troops=fixed[id]||(t.level?(t.elite?elite:ordinary)[t.level-1]:t.troops*100)
    const site={...t,troops,loot:scaled(t.loot||{}),suggested:t.level?advice[t.level-1]:Math.ceil(troops*1.25)}
    if(t.road){
      site.scale=100
      site.tip=t.tip.replace(/(\d+)( ?)(名|工兵|长矛兵|人|弓兵|骑|石|木|粮)/g,(_,n,gap,unit)=>n*(['石','木','粮'].includes(unit)?10:100)+gap+unit)
    }
    if(t.defenders)site.defenders=divide(t.defenders,troops)
    if(t.yield)site.yield=t.yield*10
    targets[id]=site
  }
}
export function trainSpec(level,unit,bonus,n){
  const i=level-1,limit=batches[i],speed=Math.floor(speeds[i]*(100+bonus)/100)
  const amount=n??limit,[food,wood,stone,weight]=rates[unit]
  const price=v=>Math.ceil(v*amount/1000)
  return {amount,limit,speed,slots:rows[i],type:'troops',cost:{food:price(food),wood:price(wood),...(stone?{stone:price(stone)}:{})},
    seconds:Math.ceil(amount*6*weight/speed)}
}
export function convertSave(s){
  if(s.armyVersion===2||s.mission||s.wings?.length||s.hunt?.active)return false
  s.armyVersion=2
  s.wallet=scaled(s.wallet)
  s.wallet.troops*=100
  s.recruited*=100
  for(const k of Object.keys(s.units))s.units[k]*=100
  for(const [id,j] of Object.entries(s.jobs)){
    if(id==='camp'){j.amount*=100;continue}
    j.amount*=10
    j.bank=(j.bank||0)*10
  }
  if(s.reports[0]?.army)s.lastArmy=Object.fromEntries(Object.entries(s.reports[0].army).map(([k,v])=>[k,v*100]))
  if(s.preparation)for(const k of Object.keys(s.preparation.army))s.preparation.army[k]*=100
  s.ward={light:[],heavy:{spear:0,bow:0,horse:0,engineer:0}}
  s.reserves=[]
  return true
}
export function assigned(team,n){
  let rest=n,weight=team.reduce((a,h)=>a+commandRanks[h.level-1],0)
  return team.map(h=>{
    const cap=commandRanks[h.level-1],size=Math.min(cap,Math.round(rest*cap/weight))
    rest-=size;weight-=cap
    return {name:h.name,cap,size}
  })
}
export function casualties(s,m,kind,now){
  if(s.armyVersion!==2||!m.army||!m.playerUnits)return
  const [quick,slow]={newbie:[80,20],ordinary:[60,30],elite:[50,30],pk:[40,35],siege:[30,40]}[kind]
  const result={light:0,heavy:0,dead:0,byType:{}},army={}
  for(const k of Object.keys(s.units)){
    const loss=m.army[k]-m.playerUnits[k]
    const light=Math.floor(loss*quick/100),heavy=Math.round(loss*(quick+slow)/100)-light,dead=loss-light-heavy
    result.byType[k]={light,heavy,dead}
    result.light+=light;result.heavy+=heavy;result.dead+=dead
    s.ward.heavy[k]+=heavy
    army[k]=light
  }
  if(result.light)s.ward.light.push({army,end:now+60000})
  m.casualties=result
}
export function recover(s,now){
  if(!s.ward)return false
  const ready=s.ward.light.filter(job=>job.end<=now)
  if(!ready.length)return false
  for(const job of ready)for(const [id,n] of Object.entries(job.army)){
    s.units[id]+=n;s.wallet.troops+=n
  }
  s.ward.light=s.ward.light.filter(job=>job.end>now)
  return true
}
export function marchFood(n,site){
  return Math.ceil(n*(site.march||5000)/200000)
}
