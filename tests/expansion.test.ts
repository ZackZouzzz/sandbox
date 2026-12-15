import {describe,it,expect,beforeEach,vi} from 'vitest'
import {initGame} from '../src/core/game.js'
import {initBattle} from '../src/core/battle.js'
import {newRecruitment,roll,accrue,probabilities,HOUR} from '../src/core/systems/recruitment'
import {resolveRound,alliance} from '../src/core/systems/formation'
import officers from '../src/data/officers.json'

let save:string|null
function boot(){initBattle();initGame();return (globalThis as any).Sanguo}
beforeEach(()=>{save=null;vi.stubGlobal('localStorage',{getItem:()=>save,setItem:(_:string,v:string)=>{save=v}})})
describe('招贤和存档',()=>{
 it('保留旧角色、在途任务与旧券，离线小时不重复发放',()=>{
   let g=boot();const old=JSON.parse(save!);delete old.recruit;delete old.wallet.elite;old.wallet.orders=7;old.owned=[0,1];old.mission={start:40,end:80};save=JSON.stringify(old)
   g=boot();expect(g.state.wallet).toMatchObject({elite:7,orders:0});expect(g.state.owned).toEqual([0,1]);expect(g.state.mission).toEqual(old.mission)
   const next=g.state.recruit.cursor+26*HOUR+17*60000;g.reconcile(next);g=boot();g.reconcile(next);expect(g.state.wallet.elite).toBe(33)
 })
 it('两池独立保底，十连顺序结算',()=>{
   const r=newRecruitment(100);expect(accrue(r,100+HOUR-1)).toBe(0)
   r.pity.normal=19;r.pity.elite=79
   expect(officers[roll(r,'normal',()=>.9)].grade).toBe('精英');expect(r.pity.elite).toBe(79)
   expect(officers[roll(r,'elite',()=>.9)].grade).toBe('名将');expect(r.pity).toEqual({normal:0,elite:0})
   const g=boot();g.state.wallet.elite=10;g.state.recruit.pity.elite=78;g.draw('elite',10,()=>.95)
   expect(g.state.recruit.results).toHaveLength(10);expect(g.state.recruit.pity.elite).toBe(8);expect(g.state.recruit.seals).toBe(10)
   for(const pool of ['normal','elite'] as const)expect(probabilities(pool,0).reduce((a,b)=>a+b,0)).toBe(100)
 })
 it('自选仅一次扣印；虚拟币售券与外观余额守恒',()=>{
   const g=boot();g.state.recruit.seals=119;expect(g.exchange('officer',0,'seals')).toBe('')
   g.state.recruit.seals++;g.exchange('officer',0,'seals');expect(g.exchange('officer',0,'seals')).toBe('')
   g.exchange('tickets',0,'credit');g.exchange('skin',0,'credit');g.exchange('skin',0,'cloth')
   expect(g.state.wallet.elite).toBe(6);expect(g.state.recruit.credit).toBe(18);expect(g.state.recruit.seals).toBe(0)
 })
 it('两批收成发两券，同日第三批不重复',()=>{
   const g=boot();for(let i=0;i<3;i++)g.work('forest',g.state.jobs.forest.end)
   expect(g.state.wallet.orders).toBe(4);expect(g.state.recruit.daily.paidProduction).toBe(true)
 })
})
describe('武将阵列',()=>{
 it('二十将六十技，品质人数与条件词有效',()=>{
   expect(officers).toHaveLength(20);expect(new Set(officers.flatMap(h=>h.skills.map(s=>s.name))).size).toBe(60)
   expect(['常备','精英','名将'].map(q=>officers.filter(h=>h.grade===q).length)).toEqual([8,7,5])
   for(const h of officers)expect(h.skills.map(s=>s.unlock)).toEqual([1,3,5])
 })
 it('同回合各将按序施技，合击封顶、魏军减伤，只发动一次终技',()=>{
   const team=[officers[1],officers[2],officers[5]]
   const c={turn:1,army:{spear:8,horse:5,bow:0,engineer:0},enemy:{spear:5,horse:1,bow:6,engineer:1},start:13,formation:'wedge',siege:false,edge:true,countered:false}
   const used=new Set<string>();const round=resolveRound(team,c,used)
   expect(alliance(team)?.name).toBe('军纪');expect(round.bonuses).toMatchObject({horse:.57,guard:.23,attack:.45,spear:.37});expect(round.caps[0]).toContain('46%')
   expect(resolveRound(team,{...c,turn:3},used).events.some(e=>e.name==='白马斩将')).toBe(false)
 })
 it('三级五级自动解锁，三将出战归营与回看只入账一次',()=>{
   const g=boot();g.state.owned=[0,1,3];g.state.heroProgress[0]={level:5,skill:3,weapon:3,xp:0};g.state.units.spear=g.state.wallet.troops=2400;g.saveExpeditionTeam(0,g.state.owned)
   expect(g.commandProfile(0).skills).toHaveLength(3);expect(g.commandProfile(1).skills).toHaveLength(1)
   const army={...g.state.units}
   expect(g.marchGrid('bandits','wedge',army,[0,0])).toBe('')
   expect(g.marchGrid('bandits','wedge',army,[0,1,3])).toBeTruthy()
   const mission=g.state.mission;const b=(globalThis as any).SanguoBattle
   g.issueGrid({start:mission.start,round:1,finish:true},mission.arrive)
   const frames=mission.grid.frames;expect(mission.grid.opening.units[0].name).toBe(g.commandProfile(0).name)
   const re=boot();re.settleBattle(mission.end);const report=re.state.reports[0];expect(report.awards.map((a:any)=>a.xp)).toEqual([22,11,11]);expect(re.settleBattle(mission.end)).toBe('')
   expect(report.grid.frames).toEqual(frames);expect(re.state.wallet.troops).toBe(mission.player)
 })
})
