import {expect,it} from 'vitest'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import officers from '../src/data/officers.json'
import {battleParties,castIdentity,battleCue,keyMoments,matchingFrame,hitAccounting,skillVisual} from '../src/core/systems/battle-presentation'
import {openGame} from '../src/core/server-game'

it('双方所有武将按身份取唯一原画，同名对阵与旧名签可复原',()=>{
  const hashes=new Set(),figures=new Set(),casts=new Set()
  for(const hero of officers){
    const p=battleParties({team:[officers[0],hero],opponent:{team:[hero]}})
    for(const side of ['ally','enemy']){
      const cast=castIdentity(p,{kind:'skill',side,caster:hero.name,asset:'unknown'})
      expect(cast?.asset).toBe(hero.asset)
    }
    const old=battleParties({commander:{name:hero.name},opponent:{name:'渡口守军'}})
    expect(old.ally[0].asset).toBe(hero.asset);expect(old.enemy[0].asset).toBe('')
    expect(p.ally[1].figure).toBe('figure-'+hero.asset+'.webp')
    figures.add(createHash('sha256').update(readFileSync('public/assets/effects/'+p.ally[1].figure)).digest('hex'))
    casts.add(createHash('sha256').update(readFileSync('public/assets/effects/'+p.ally[1].castFigure)).digest('hex'))
    hashes.add(createHash('sha256').update(readFileSync('public/assets/heroes/'+hero.asset+'.jpg')).digest('hex'))
  }
  expect(hashes.size).toBe(20);expect(figures.size).toBe(20);expect(casts.size).toBe(20)
})

it('关键事件依实际命中，同次截击差额可复算，旧战报不补算',()=>{
  openGame(null);const b=(globalThis as any).SanguoBattle
  const run=(id:string,army:any)=>{let seed=31;return b.create(b.total(army),'square',id,100,()=>(seed=(1664525*seed+1013904223)>>>0)/4294967296,0,army,[],null,b.targets[id])}
  for(const [id,army,role] of [
    ['chiying',{spear:19,bow:5,horse:5,engineer:7},'brace'],['chiying',{spear:1,bow:15,horse:10,engineer:10},'charge'],
    ['huochuan',{spear:20,bow:36,horse:16,engineer:12},'volley'],['huochuan',{spear:24,bow:16,horse:16,engineer:28},'cable'],['huochuan',{spear:32,bow:16,horse:20,engineer:16},'impact']
  ] as const){
    const report=run(id,army),frames=b.battleTimeline(report),marks=keyMoments(report,frames)
    const next=frames.findIndex((e:any)=>battleCue(report,e)?.id===role)
    expect(next).toBeGreaterThan(0);expect(marks.some(m=>m.index===next)).toBe(true)
    const e=frames[next];expect(e.water.prevented).toBeGreaterThanOrEqual(0)
    expect(hitAccounting(e)).toContain('本击实际损兵 '+e.loss)
    if(role==='charge'||role==='impact')expect(e.water.prevented).toBe(0)
    const old={...e,water:{...e.water}};delete old.water.prevented
    expect(hitAccounting(old)).not.toContain('比未拦截')
    expect(matchingFrame(frames,e)).toEqual(next)
  }
})


it('十二种专属战法、后续受益兵种与旧战报标记',()=>{
  const ids=officers.flatMap(h=>h.skills.filter(s=>'ultimate' in s).map(()=>h.asset))
  expect(new Set(ids).size).toBe(12)
  for(const key of ids){
    expect(skillVisual({kind:'skill',ultimate:key}).signature).toBe(key)
    expect(readFileSync('public/assets/effects/spell-'+key+'.webp').subarray(8,12).toString()).toBe('WEBP')
  }
  const follow={kind:'skill',asset:'zhou-yu',name:'余火蔓营',detail:'工兵攻击 +32% · 赤壁纵火后续'}
  expect(skillVisual(follow)).toMatchObject({signature:'zhou-yu',follow:true,recipients:['engineer']})
  expect(skillVisual({...follow,asset:'lu-su'}).signature).toBe('')
  expect(skillVisual({kind:'skill',name:'白马斩将'}).signature).toBe('')
  expect(skillVisual({kind:'skill',caster:'吴军',detail:'弓兵攻击 +8%'})).toMatchObject({formation:true,recipients:['bow']})
  expect(skillVisual({kind:'hit'})).toBeNull()
})
