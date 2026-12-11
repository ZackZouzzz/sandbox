import {it,expect} from 'vitest'
import {mkdtempSync,readFileSync,writeFileSync,readdirSync,rmSync} from 'node:fs'
import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {currentNews} from '../src/core/systems/military-news'
import {weeklyStart} from '../src/core/systems/east-weekly'
it('云端钱包按时发券，重试与并发消费只入账一次',async()=>{
  const directory=mkdtempSync(join(tmpdir(),'sanguo-api-test-'))
  process.env.SANGUO_TRIAL_DIR=directory
  const {trial}=createRequire(import.meta.url)('../deploy/trial.cjs')
  const server=createServer(trial)
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve))
  try{
    const address=server.address() as {port:number}
    let cookie=''
    const call=async(body:object)=>{
      const response=await fetch('http://127.0.0.1:'+address.port,{method:'POST',headers:{'content-type':'application/json','x-sanguo-trial':'1',cookie},body:JSON.stringify(body)})
      if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie')!.split(';')[0]
      return {status:response.status,data:await response.json()}
    }
    const start=await call({op:'start'})
    expect(start.data.state.recruit.credit).toBe(36)
    const news=currentNews(start.data.state,'town',start.data.serverTime)
    const [option,reward]=Object.entries(news.choices as Record<string,{cost:Record<string,number>;reward:Record<string,number>}>)[0]
    const action={op:'resolveNews',args:[news.id,news.slot,option],id:randomUUID(),revision:start.data.revision}
    const newsReplies=await Promise.all([call(action),call(action)])
    for(const result of newsReplies){
      expect(result.status).toBe(200)
      expect(result.data.state.newsResolved.town).toBe(news.slot)
      for(const [key,n] of Object.entries(reward.reward))expect(result.data.state.wallet[key]).toBe(start.data.state.wallet[key]+n)
      for(const [key,n] of Object.entries(reward.cost))expect(result.data.state.wallet[key]).toBe(start.data.state.wallet[key]-n)
    }
    const checked=await call({...action,id:randomUUID(),revision:newsReplies[0].data.revision})
    expect(checked.data.message).toContain('已处理')
    const behind=await call({...action,args:[news.id,news.slot-1,option],id:randomUUID(),revision:checked.data.revision})
    expect(behind.data.message).toContain('已轮换')
    const buy={op:'exchange',args:['tickets',0,'credit'],id:randomUUID(),revision:behind.data.revision}
    const duplicates=await Promise.all([call(buy),call(buy)])
    expect(duplicates.map(x=>x.data.state.wallet.elite)).toEqual([6,6])
    expect((await call({...buy,id:randomUUID()})).status).toBe(409)
    const file=join(directory,readdirSync(directory)[0]), record=JSON.parse(readFileSync(file,'utf8'))
    record.state.recruit.cursor-=26*3600000;writeFileSync(file,JSON.stringify(record))
    const snap=await call({op:'sync'})
    expect(snap.data.state.wallet.elite).toBe(32)
    expect((await call({op:'sync'})).data.state.wallet.elite).toBe(32)
    const draw={op:'draw',args:['elite',10],id:randomUUID(),revision:snap.data.revision}
    const first=await call(draw),retry=await call(draw)
    expect(first.data.state.recruit.results).toEqual(retry.data.state.recruit.results)
    expect(retry.data.state.recruit.seals).toBe(10)
    expect(retry.data.state.wallet.elite).toBe(22)
    const account=JSON.parse(readFileSync(file,'utf8'))
    Object.assign(account.state.wallet,{troops:20,food:100,wood:25})
    account.state.units.spear=20
    account.state.levels.town=2
    account.state.territory['hanzhong-woods']=1
    delete account.state.bridge
    delete account.state.convoyTrips
    writeFileSync(file,JSON.stringify(account))
    expect((await call({op:'sync'})).data.state).toMatchObject({bridge:'quiet',convoyTrips:0})
    const move={op:'startConvoy',args:['valley','wedge',16,{spear:16,horse:0,bow:0,engineer:0},[]],id:randomUUID(),revision:account.revision}
    const launches=await Promise.all([call(move),call(move)])
    for(const launch of launches){
      expect(launch.data.state).toMatchObject({wallet:{food:60},mission:{convoy:{id:'shudao-1'}}})
    }
    const departed=JSON.parse(readFileSync(file,'utf8'))
    departed.state.mission.end=Date.now()-1
    writeFileSync(file,JSON.stringify(departed))
    const home=await call({op:'sync'})
    expect(home.data.state).toMatchObject({wallet:{food:100,wood:45},bridge:'pending',mission:null})
    expect((await call({op:'sync'})).data.state.reports).toHaveLength(1)
    const bridge={op:'chooseBridge',args:['repair'],id:randomUUID(),revision:home.data.revision}
    for(const reply of await Promise.all([call(bridge),call(bridge)])){
      expect(reply.data.state).toMatchObject({wallet:{wood:20},bridge:'repair'})
    }
    const old=JSON.parse(readFileSync(file,'utf8')), idx=old.state.owned[0]
    delete old.state.economyVersion
    old.state.jobs={farm:{type:'food',amount:75,seconds:7,end:Date.now()-1}}
    old.state.heroProgress[idx]={level:1,xp:0,skill:1,weapon:0,stars:1,shards:10}
    writeFileSync(file,JSON.stringify(old))
    const migrated=await call({op:'sync'})
    expect(migrated.data.state.jobs.farm.bank).toBe(75)
    expect(JSON.parse(readFileSync(file,'utf8')).state.economyVersion).toBe(1)
    const claim={op:'work',args:['farm','spear'],id:randomUUID(),revision:migrated.data.revision}
    for(const reply of await Promise.all([call(claim),call(claim)])){
      expect(reply.data.state.wallet.food).toBe(175)
      expect(reply.data.state.jobs.farm.bank).toBe(0)
    }
    const grade={op:'develop',args:[idx,'star'],id:randomUUID(),revision:(await call({op:'sync'})).data.revision}
    for(const reply of await Promise.all([call(grade),call(grade)])){
      expect(reply.data.state.heroProgress[idx]).toMatchObject({stars:2,shards:0})
    }
    expect((await call({op:'work',args:['farm','bow',0],revision:0,id:randomUUID()})).status).toBe(400)
    const roadSave=JSON.parse(readFileSync(file,'utf8'))
    roadSave.state.campaign.jiange=true
    roadSave.state.heroProgress[idx]={...roadSave.state.heroProgress[idx],level:3}
    roadSave.state.units={spear:30,horse:6,bow:6,engineer:6};roadSave.state.wallet.troops=48
    writeFileSync(file,JSON.stringify(roadSave))
    const escort={op:'deploy',args:['road-escort','wedge',48,roadSave.state.units,[idx]],revision:(await call({op:'sync'})).data.revision,id:randomUUID()}
    for(const response of await Promise.all([call(escort),call(escort)])){
      expect(response.data.state.mission.road.grain).toBe(60)
    }
    const inbound=JSON.parse(readFileSync(file,'utf8'))
    inbound.state.mission.end=Date.now()-1;inbound.state.jobs.farm.end=Date.now()-1
    writeFileSync(file,JSON.stringify(inbound))
    const harvest=await call({op:'sync'})
    expect(harvest.data.state.roadGrain).toBe(60)
    const collect={op:'work',args:['farm','spear'],revision:harvest.data.revision,id:randomUUID()}
    const [once,duplicate]=await Promise.all([call(collect),call(collect)])
    expect(once.data.state.roadGrain).toBe(0)
    expect(once.data.state.wallet.food).toBeGreaterThan(harvest.data.state.wallet.food+60)
    expect(duplicate.data.state.wallet.food).toBe(once.data.state.wallet.food)
    // A west order has already been consumed. Both unlocked waterways can still dispatch today.
    for(const [gate,id,resource,amount] of [['xiangyang','ford-bridge','stone',52],['hefei','river-cargo','wood',65]] as const){
      const port=JSON.parse(readFileSync(file,'utf8'))
      port.state.campaign[gate]=true
      const units={spear:18,horse:6,engineer:10,bow:14}
      port.state.units=units;port.state.wallet.troops=48
      writeFileSync(file,JSON.stringify(port))
      const ready=await call({op:'sync'})
      const order={op:'deploy',args:[id,'square',48,units,[idx]],revision:ready.data.revision,id:randomUUID()}
      const marching=await call(order)
      expect(marching.data.state.mission.targetId).toBe(id)
      const pending=JSON.parse(readFileSync(file,'utf8'))
      pending.state.mission.end=Date.now()-1
      writeFileSync(file,JSON.stringify(pending))
      const settled=await call({op:'sync'})
      expect(settled.data.state.wallet[resource]).toBe(ready.data.state.wallet[resource]+amount)
      const repeated=await call({...order,id:randomUUID(),revision:settled.data.revision})
      expect(repeated.data.state.mission).toBeNull()
      expect(repeated.data.state.reports[0].targetId).toBe(id)
    }
    const weeklySeed=JSON.parse(readFileSync(file,'utf8'))
    weeklySeed.state.campaign.hefei=true
    weeklySeed.state.owned=[0,1,2]
    writeFileSync(file,JSON.stringify(weeklySeed))
    const weeklyReady=(await call({op:'sync'})).data
    const weekly={op:'weeklyFight',args:[weeklyStart(Date.now()),'weekly-fire','wedge',{spear:14,horse:12,engineer:6,bow:16},[0,1,2]],
      id:randomUUID(),role:weeklyReady.identity.id,revision:weeklyReady.revision}
    const weeklyReplies=await Promise.all([call(weekly),call(weekly)])
    for(const reply of weeklyReplies){
      expect(reply.status).toBe(200)
      expect(reply.data.state.eastWeekly.stages['weekly-fire']).toMatchObject({won:true,attempts:1})
      expect(reply.data.state.wallet.elite).toBe(weeklyReady.state.wallet.elite+1)
    }
    expect((await call({...weekly,id:randomUUID()})).status).toBe(409)
    expect((await call({op:'sync'})).data.state.eastWeekly.stages['weekly-fire'].attempts).toBe(1)
    cookie=''
    const novice=await call({op:'start'})
    const firstStep={op:'guideAct',args:['recruit'],id:randomUUID(),revision:novice.data.revision}
    const firstDraw=await call(firstStep),again=await call(firstStep)
    expect(firstDraw.status).toBe(200);expect(again.data.state.owned).toEqual(firstDraw.data.state.owned)
    expect(again.data.state.draws).toBe(1);expect(again.data.state.owned).toHaveLength(1)
  }finally{await new Promise<void>(resolve=>server.close(()=>resolve()));rmSync(directory,{recursive:true,force:true});delete process.env.SANGUO_TRIAL_DIR}
})
