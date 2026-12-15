import {it,expect,vi} from 'vitest'
import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,readdirSync,existsSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomBytes,randomUUID} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'

const req=createRequire(import.meta.url)
const {snapshot,restore}=req('../deploy/backup.cjs')
async function serve(folder:string){
  process.env.SANGUO_TRIAL_DIR=folder
  const mod=req.resolve('../deploy/trial.cjs');delete req.cache[mod]
  const server=createServer(req(mod).trial)
  await new Promise<void>(ok=>server.listen(0,'127.0.0.1',ok))
  return {url:'http://127.0.0.1:'+(server.address() as any).port,
    stop:()=>new Promise<void>(ok=>{server.closeAllConnections();server.close(()=>ok())})}
}
function client(url:string){
  let cookie=''
  async function post(op:string,payload:object={}){
    const res=await fetch(url,{method:'POST',headers:{'content-type':'application/json','x-sanguo-trial':'1',cookie},body:JSON.stringify({op,...payload})})
    if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie')!.split(';')[0]
    return {status:res.status,data:await res.json()}
  }
  return {post,get cookie(){return cookie},set cookie(v:string){cookie=v}}
}
it('Pages 仅允许指定来源，分区登录与原站会话隔离，丢失会话不自动新建',async()=>{
  const root=mkdtempSync(join(tmpdir(),'sg-pages-')),old=process.env.SANGUO_TRIAL_DIR
  const {url,stop}=await serve(root)
  try{
    const origin='https://zackzouzzz.github.io'
    const preflight=await fetch(url,{method:'OPTIONS',headers:{origin,'access-control-request-method':'POST'}})
    expect(preflight.status).toBe(204)
    expect(preflight.headers.get('access-control-allow-origin')).toBe(origin)
    expect(preflight.headers.get('access-control-allow-credentials')).toBe('true')
    const other=await fetch(url,{method:'OPTIONS',headers:{origin:origin+'.example.org'}})
    expect(other.headers.has('access-control-allow-origin')).toBe(false)
    const post=(cookie:string,body:object)=>fetch(url,{method:'POST',headers:{origin,cookie,
      'content-type':'application/json','x-sanguo-trial':'1'},body:JSON.stringify(body)})
    const original=client(url)
    const first=await original.post('start')
    const response=await post(original.cookie,{op:'start'})
    const issued=response.headers.get('set-cookie')!
    expect(issued).toMatch(/^__Host-sanguo_pages=[a-f0-9]{64}; Path=\/; Secure; HttpOnly; SameSite=None; Partitioned;/)
    const second=await response.json()
    expect(second.identity.id).not.toBe(first.data.identity.id)
    const cookie=issued.split(';')[0]
    expect((await (await post(cookie,{op:'start',resume:true})).json()).identity.id).toBe(second.identity.id)
    expect((await post('',{op:'start',resume:true})).status).toBe(401)
    const key=randomBytes(16).toString('hex')
    await original.post('roleBind',{key,role:first.data.identity.id,revision:first.data.revision})
    const login=await post(cookie,{op:'roleLogin',key})
    expect((await login.json()).identity.id).toBe(first.data.identity.id)
    const logout=await post(login.headers.get('set-cookie')!.split(';')[0],{op:'roleLogout',role:first.data.identity.id})
    expect(logout.headers.get('set-cookie')).toContain('Max-Age=0')
    expect((await original.post('sync')).status).toBe(200)
  }finally{
    await stop()
    if(old===undefined)delete process.env.SANGUO_TRIAL_DIR
    else process.env.SANGUO_TRIAL_DIR=old
    rmSync(root,{recursive:true,force:true})
  }
})
it('原试玩身份、两端并发、换码撤销其他设备和全服隔离恢复',async()=>{
  const root=mkdtempSync(join(tmpdir(),'sg-role-test-')),live=join(root,'live'),old=process.env.SANGUO_TRIAL_DIR
  const servers=[]
  try{
    const liveServer=await serve(live);servers.push(liveServer)
    const a=client(liveServer.url),b=client(liveServer.url),c=client(liveServer.url)
    const guest=(await a.post('start')).data,legacy=a.cookie
    // Existing pre-binding save with territory and a report retains its canonical filename.
    const file=join(live,readdirSync(live).find(s=>s.endsWith('.json'))!)
    const seed=JSON.parse(readFileSync(file,'utf8'));delete seed.roleId
    seed.state.owned=[0,2];seed.state.territory['chaisang-woods']=Date.now();seed.state.reports=[{targetId:'chaisang-woods',outcome:'win',rounds:[]}]
    writeFileSync(file,JSON.stringify(seed))
    const key=randomBytes(16).toString('hex'),key2=randomBytes(16).toString('hex')
    const role=guest.identity.id,bind={role,key,revision:guest.revision}
    const first=await a.post('roleBind',bind)
    expect(first.data.identity).toEqual({id:role,bound:true})
    expect((await a.post('roleBind',bind)).data.revision).toBe(first.data.revision)
    expect((await b.post('roleLogin',{key})).data.state).toEqual(first.data.state)
    expect(a.cookie===b.cookie).toBe(false)
    expect((await b.post('roleLogin',{key:'0'.repeat(32)})).status).toBe(403)
    expect((await b.post('sync')).data.identity.id).toBe(role)
    const draw={role,revision:first.data.revision,id:randomUUID(),args:['normal',1]}
    const results=await Promise.all([a.post('draw',draw),b.post('draw',{...draw,id:randomUUID()})])
    expect(results.map(x=>x.status).sort()).toEqual([200,409])
    const other=(await c.post('start')).data
    expect((await c.post('draw',{...draw,revision:other.revision})).status).toBe(409)
    expect((await c.post('sync')).data.state.owned).toHaveLength(0)
    const wrongCard=await b.post('roleLogin',{key,expectedRole:'different-role'})
    expect(wrongCard.status).toBe(409)
    expect((await b.post('sync')).data.identity.id).toBe(role)
    const latest=(await b.post('sync')).data
    expect((await b.post('roleRotate',{role,key:key2,revision:latest.revision})).status).toBe(200)
    expect((await a.post('sync')).status).toBe(401)
    a.cookie=legacy;expect((await a.post('start')).status).toBe(401)
    expect((await c.post('roleLogin',{key})).status).toBe(403)
    const current=(await c.post('roleLogin',{key:key2})).data
    expect(current.state.territory).toEqual(seed.state.territory)
    // Snapshot includes both the account catalogue and the shared world.
    const view=await b.post('wildView',{args:[{spear:0,bow:0,horse:0,engineer:0},null]})
    const archive=snapshot(live,join(root,'vault'),true)
    const decoded=gunzipSync(readFileSync(archive)).toString()
    expect(decoded.includes(key2)).toBe(false);expect(decoded.includes(c.cookie.slice(13))).toBe(false)
    const spare=join(root,'restored');restore(archive,spare)
    expect(()=>restore(archive,spare)).toThrow()
    const replica=await serve(spare);servers.push(replica)
    const isolated=client(replica.url)
    const recovered=(await isolated.post('roleLogin',{key:key2})).data
    expect(recovered.state).toEqual(current.state);expect(recovered.identity).toEqual(current.identity)
    const restoredWorld=await isolated.post('wildView',{args:[{spear:0,bow:0,horse:0,engineer:0},null]})
    expect(restoredWorld.data.world.nodes.map((n:any)=>n.geo)).toEqual(view.data.world.nodes.map((n:any)=>n.geo))
    const token=c.cookie
    expect((await c.post('roleLogout',{role})).status).toBe(200)
    c.cookie=token;expect((await c.post('sync')).status).toBe(401)
    expect((await b.post('sync')).data.identity.id).toBe(role)
  }finally{
    for(const s of servers)await s.stop()
    if(old===undefined)delete process.env.SANGUO_TRIAL_DIR;else process.env.SANGUO_TRIAL_DIR=old
    rmSync(root,{recursive:true,force:true})
  }
})
it('已组队的角色换设备继续同一行军，从行军快照恢复后两军各结算一次',async()=>{
  const root=mkdtempSync(join(tmpdir(),'sg-bound-rally-')),folder=join(root,'live'),old=process.env.SANGUO_TRIAL_DIR
  const servers:Awaited<ReturnType<typeof serve>>[]=[],army={spear:500,bow:0,horse:0,engineer:0}
  let now=Date.UTC(2026,11,4,12,0,0)
  const tick=(ms:number)=>{now+=ms;vi.setSystemTime(now)}
  vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(now)
  try{
    const live=await serve(folder);servers.push(live)
    const party=[client(live.url),client(live.url)]
    const keys=party.map(()=>randomBytes(16).toString('hex')),ids:number[]=[]
    async function send(c:ReturnType<typeof client>,op:string,args:any[]){
      const latest=(await c.post('sync')).data
      const v=await c.post(op,{args,role:latest.identity.id,revision:latest.revision,id:randomUUID()})
      expect(v.status).toBe(200);return v.data
    }
    for(const [i,c] of party.entries()){
      const guest=(await c.post('start')).data
      await c.post('roleBind',{key:keys[i],revision:guest.revision,role:guest.identity.id})
      await send(c,'draw',['normal',1])
      ids[i]=(await send(c,'guideAct',['officers'])).state.owned
      await send(c,'saveExpeditionTeam',[0,ids[i]])
      await send(c,'work',['camp','spear'])
    }
    tick(12000)
    for(const c of party)await send(c,'work',['camp','spear'])
    const world=(await party[0].post('wildView',{args:[army,null]})).data.world
    const target=world.nodes.find((n:any)=>n.zone==='west'&&n.canRally)
    const line=[target.id,target.generation,army,'square']
    const invitation=await send(party[0],'wildInvite',[...line,ids[0]])
    const code=invitation.world.rally.code
    await send(party[1],'wildLocate',[code])
    const joined=await send(party[1],'wildJoin',[...line,ids[1],code])
    expect(joined.world.rally.parties).toHaveLength(2)
    const replacement=client(live.url)
    const host=(await replacement.post('roleLogin',{key:keys[0]})).data
    expect(host.state.hunt.active).toBeTruthy()
    expect((await replacement.post('wildView',{args:[army,null]})).data.world.rally.parties[0].mine).toBe(true)
    const archive=snapshot(folder,join(root,'vault'),true),spare=join(root,'restored')
    restore(archive,spare)
    const restored=await serve(spare);servers.push(restored)
    tick(120000)
    for(const url of [live.url,restored.url]){
      const rows=[]
      for(const [i,key] of keys.entries()){
        const c=client(url);await c.post('roleLogin',{key})
        const first=(await c.post('sync')).data.state,again=(await c.post('sync')).data.state
        expect(first.reports).toHaveLength(1);expect(again.reports).toEqual(first.reports)
        const j=first.reports[0].joint,self=j.rows.find((r:any)=>r.no===j.self)
        expect(first.hunt.active).toBeFalsy();expect(self.commander).toBe(first.reports[0].commander.name)
        expect(first.wallet.troops).toBe(500-self.loss);expect(again.wallet.troops).toBe(first.wallet.troops+first.reports[0].casualties.light);expect(again.wallet.food).toBe(first.wallet.food)
        expect(first.heroProgress[ids[i][0]].xp).toBe(self.reward.xp)
        rows.push(j.rows)
      }
      expect(rows[0]).toEqual(rows[1])
    }
  }finally{
    vi.useRealTimers()
    for(const server of servers)await server.stop()
    if(old===undefined)delete process.env.SANGUO_TRIAL_DIR;else process.env.SANGUO_TRIAL_DIR=old
    rmSync(root,{recursive:true,force:true})
  }
})
it('每天一份，保留七个日期；损坏的快照在写入前拒绝',()=>{
  const root=mkdtempSync(join(tmpdir(),'sg-snapshot-')),folder=join(root,'live'),vault=join(root,'vault')
  try{
    mkdirSync(folder);writeFileSync(join(folder,'a'.repeat(64)+'.json'),'{"state":{}}')
    for(let day=1;day<=9;day++){
      const t=new Date(Date.UTC(2026,0,day))
      snapshot(folder,vault,false,t);snapshot(folder,vault,false,t)
    }
    const names=readdirSync(vault);expect(names).toHaveLength(7);expect(names[0]).toContain('01-03')
    for(let hour=0;hour<30;hour++)snapshot(folder,vault,'hourly',new Date(Date.UTC(2026,0,9,hour)))
    const hourly=readdirSync(vault).filter(name=>name.startsWith('hourly-'))
    expect(hourly).toHaveLength(24);expect(hourly[0]).toContain('01-09T06')
    const buff=JSON.parse(gunzipSync(readFileSync(join(vault,names[0]))).toString())
    buff.body+=' ';const bad=join(root,'bad.gz');writeFileSync(bad,gzipSync(JSON.stringify(buff)))
    expect(()=>restore(bad,join(root,'bad-target'))).toThrow('校验')
    expect(existsSync(join(root,'bad-target'))).toBe(false)
  }finally{rmSync(root,{recursive:true,force:true})}
})
