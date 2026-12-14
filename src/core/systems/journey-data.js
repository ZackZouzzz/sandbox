// Stable stage keys also identify the unique treasure earned there. Never key a save by array position.
const relic=(name,stat,value)=>({name,stat,value})
export const relicText=r=>({
  attack:'战法伤害 +',guard:'亲卫减伤 +',opening:'首轮战法伤害 +',
  finisher:'对半血及以下目标增伤 +',rage:'5 级起初始怒气 +',ultimate:'绝技伤害 +'
}[r.stat])+r.value+(r.stat==='rage'?'':'%')

export const story=[
  {id:'bell',name:'空车夜归',enemy:'劫粮游骑',region:'west',art:'chengdu-field',formation:'wedge',battlefield:'plain',
    soldiers:[6,12,4,4],limit:48,loot:relic('铜雀铃','opening',28),
    intro:'三更，青川城下只回来一匹驮马。马鞍上的铜铃还缠着半截染血的粮袋，蹄印一路向北。',
    ending:'驮马认出了老车夫。车夫说，粮队被逼上了旧栈道。有人在桥头举着青川的令旗。',
    hint:'敌骑绕后。把长矛兵放在同路前排，保护后方武将。',plan:[22,6,8,12]},
  {id:'bridge',name:'栈桥疑旗',enemy:'山道伏弩',region:'west',art:'front-west',formation:'crane',battlefield:'pass',
    soldiers:[8,4,6,16],limit:48,loot:relic('护心镜','guard',18),
    intro:'那面旗的绣线反了。第一辆粮车刚到桥心，崖上便亮起火把。车夫伏在车辕下，朝你挥手。',
    ending:'桥头旗手扔下了假印和一张渡口的船单。末行写着「天亮前，一把火烧净」。',
    hint:'栈道不利骑兵。用锋矢阵克制雁行阵，工兵能掩护身后一格。',plan:[12,6,12,18]},
  {id:'ferry',name:'火照江津',enemy:'截江别部',region:'east',art:'hengjiang-field',formation:'square',battlefield:'fort',
    soldiers:[12,4,14,10],limit:48,loot:relic('青川印','attack',16),
    intro:'江雾散了，渡口的木垒后排着十几辆粮车。守军在泼油，老车夫却指着水下的暗桩。',
    ending:'暗桩倒下，粮船顺水入城。老车夫把一枚旧印交给你，印底刻着九层楼阁。城北的试炼塔开门了。',
    hint:'关隘使工兵增伤 30%。雁行阵克制方圆阵，先破木垒。',plan:[10,6,18,14]}
]
export const seals={
  breach:{name:'联营',goal:'首轮击溃至少一名敌将',percent:35},
  shelter:{name:'乱心',goal:'第二轮开始时我方三将均在场',percent:40},
  rush:{name:'背水',goal:'首轮击退四分之一敌军',percent:45}
}
// Army arrays are always spear, horse, engineer, bow. Each third floor is guarded by a named team.
export const tower=[
  ['oak','伏林','林中伏兵','woods','crane',[10,5,9,20],56,'shelter',[14,8,12,22],relic('流云佩','finisher',35)],
  ['wall','铁壁','重甲军','fort','square',[17,5,18,8],56,'rush',[12,6,22,16],relic('玄铁符','guard',23)],
  ['storm','黄天','张角','heights','crane',[12,6,10,22],60,'breach',[12,10,12,26],relic('太平残卷','rage',30),['zhang-jiao','zhang-liang','hou-cheng'],3],
  ['cliff','栈道','险道枪阵','pass','square',[24,8,16,8],66,'breach',[18,6,16,26],relic('山河图','opening',42)],
  ['wind','追风','轻骑前锋','plain','wedge',[10,30,8,12],70,'shelter',[32,10,10,18],relic('白马缨','attack',20)],
  ['ford','逍遥津','张辽','plain','wedge',[12,28,10,14],76,'rush',[34,12,12,18],relic('虎贲令','ultimate',45),['zhang-liao','xu-huang','yu-jin'],5],
  ['ember','烽烟','烈火营','woods','crane',[13,9,14,34],82,'rush',[20,14,16,32],relic('赤羽扇','rage',60)],
  ['gate','陷阵','高顺','fort','square',[24,10,28,14],88,'shelter',[18,10,34,26],relic('玄武镜','guard',30),['gao-shun','hou-cheng','zhang-liang'],5],
  ['peak','无双','吕布','plain','wedge',[22,44,12,22],96,'breach',[44,14,14,24],relic('飞将金印','attack',28),['lu-bu','gao-shun','hou-cheng'],7]
].map(([id,name,enemy,battlefield,formation,soldiers,limit,seal,plan,loot,foes,level],i)=>({
  id,name,enemy,battlefield,formation,soldiers,limit,seal,plan,loot,foes,level,floor:i+1,
  power:[4,8,18,22,26,32,36,42,50][i],
  region:'central',art:({woods:'forest-field',fort:'quarry-field',pass:'front-west',heights:'front-central'})[battlefield]||'front-camp',
  ending:i===8?'九层灯火尽明。飞将金印归你，试炼塔已全部通关。':'守军让开石阶，上一层的号角已经响起。'
}))
export const chapters=[...story,...tower]
export const chapterById=id=>chapters.find(c=>c.id===id)
export const cleared=(state,id)=>Number.isInteger(state.journey?.won?.[id])
export function unlocked(state,chapter){
  const i=chapters.indexOf(chapter)
  return i===0||i>0&&cleared(state,chapters[i-1].id)
}
export function worn(state,id){
  const key=state.journey?.wear?.[id]
  return key&&cleared(state,key)?chapterById(key)?.loot:undefined
}
export function towerOrder(s){
  const key=s.field.site.seal,rule=seals[key]
  if(!rule||s.round!==2)return null
  const live=side=>s.units.filter(u=>u.side===side&&u.i<3&&u.hp).length
  const lost=s.units.slice(7).reduce((n,u)=>n+u.max-u.hp,0)
  const need=Math.ceil(s.units.slice(7).reduce((n,u)=>n+u.max,0)/4)
  const met=key==='breach'?live(1)<3:key==='shelter'?live(0)===3:lost>=need
  const result=key==='breach'?'击溃敌将 '+(3-live(1))+' / 1':key==='shelter'?'我方在场 '+live(0)+' / 3':'击退 '+lost+' / '+need
  return {label:rule.name,crew:result,side:'enemy',percent:met?0:rule.percent,met,tower:true}
}
