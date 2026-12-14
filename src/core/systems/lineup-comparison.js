import {orderedTarget} from './veterans';
import {signed} from './battle-strategy';
// Paired samples use identical starting dice across both formations and both clients.
export const comparisonNote='同敌军、同组随机数各推演 7 次。预计损兵取中位数，试打重放第 1 场，无消耗。正式出征重新结算。';
const seeds=[937,9817,32891,70451,115967,180233,312907];
function dice(seed){
  return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
}
const copy=({army,formation,team,order,expeditionSlot})=>({army:{...army},formation,team:team.slice(),...(order?{order}:{}),expeditionSlot});

export function createLineupComparison(b){
  let context=null,expanded=false,slot=0,plans=[],cached=[];
  function begin(key,line){
    expanded=true;
    if(context===key){plans[slot]=copy(line);return;}
    context=key;slot=0;plans=[copy(line),copy(line)];cached=[];
  }
  function choose(index,line){
    plans[slot]=copy(line);slot=index;return copy(plans[index]);
  }
  function evaluate(g,env,line,i){
    const {army,team,formation}=line,n=b.total(army),target=orderedTarget(env.target,line.order);
    if(b.unitIds.some(k=>!Number.isInteger(army[k])||army[k]<0||army[k]>(g.field?.available()||g.state.units)[k]))return {error:'兵数超出当前库存或尚未填完'};
    if(n<(env.min||b.MIN_TROOPS)||n>(env.max??Infinity))return {error:env.max?'护运需编入 '+env.min+'–'+env.max+' 人':'至少编入 '+b.MIN_TROOPS+' 人'};
    if(team.length>3||new Set(team).size!==team.length||team.some(h=>!g.state.owned.includes(h)))return {error:'请调整上阵武将'};
    if(target.road==='relief'&&!team.length)return {error:'迎击援军须带将出战'};
    if(n>g.commandLimit(team))return {error:'超过统兵上限，'+g.commandText(team)};
    const officers=team.map(g.commandProfile);
    const signature=JSON.stringify([env,army,formation,officers,line.order]);
    if(cached[i]?.signature===signature)return cached[i].value;
    let report,wins=0,draws=0;
    const losses=seeds.map((seed,j)=>{
      const r=b.create(n,formation,env.id,0,dice(seed),env.bonus,army,officers,env.pact,target);
      if(j===0)report=r;
      if(r.outcome==='win')wins++;
      if(r.outcome==='draw')draws++;
      return n-r.player;
    }).sort((a,z)=>a-z);
    // The trial keeps the exact encounter (including convoy variants), without entering campaign state.
    report.practice={...target};report.comparison=i===0?'A':'B';
    const middle=losses[3],min=losses[0],max=losses[6];
    const openingEnemy=b.roundFormation(target,1);
    const edge=b.formations[formation].beats===openingEnemy?'克制敌阵':b.formations[openingEnemy].beats===formation?'受敌阵克制':'与敌阵持平';
    const bonds=report.strategy.ally.bonds.filter(effect=>effect.active);
    const strength=(withBonds)=>b.openingStrength(army,formation,target,env.bonus+(officers[0]?.attack||0),env.pact,officers,withBonds);
    const baseStrength=bonds.length?strength(false):0;
    const bondLift=baseStrength?Math.round((strength(true)/baseStrength-1)*1000)/10:0;
    const bondText=bonds.length?bonds.map(bond=>bond.name+' · '+bond.text).join('／')+' · 首回合攻防比 '+signed(bondLift):'无生效历史羁绊';
    const defenders=b.defendingArmy(target);
    const pairs=b.unitIds.filter(k=>army[k]&&defenders[b.unitTypes[k].beats]).sort((a,z)=>army[z]*defenders[b.unitTypes[z].beats]-army[a]*defenders[b.unitTypes[a].beats]);
    const counters=pairs.length?b.unitTypes[pairs[0]].name+'克'+b.unitTypes[b.unitTypes[pairs[0]].beats].name:'本队缺少克制敌军的兵种';
    const r1=report.rounds[0],t=r1?.tactic,moves=report.rounds.map(r=>r.water).filter(Boolean),
      water=target.veteran==='sanying'?moves.find(e=>!e.crew.includes('未截令')):target.veteran==='huochuan'?moves.at(-1):moves[0];
    const power=water?.percent?'，'+(water.side==='enemy'?'守军':'我方')+'命中威力 '+(water.percent>0?'+':'')+water.percent+'%':'';
    const special=water?water.label+(water.veteran?' · '+water.crew:water.met?'达标':'未达标')+power:t?t.name+(t.blocked?'已破解':'未破解'):'';
    const cast=report.rounds.flatMap(r=>r.effects||[]).find(e=>e.side!=='enemy');
    const value={report,middle,min,max,wins,draws,count:n,bondText,
      units:b.unitIds.filter(k=>army[k]).map(k=>b.unitTypes[k].short+army[k]).join(' · '),
      officers:officers.map(h=>h.name).join('、')||'无武将',
      losses:'预计损兵 '+middle+' 人（'+Math.round(100*middle/n)+'%）',
      range:'样本范围 '+min+'–'+max+' 人 · '+wins+' 胜 '+draws+' 平 '+(7-wins-draws)+' 负',
      reason:[b.formations[formation].name+edge,counters,special,report.alliance?.name,cast?cast.caster+'施放'+cast.name:''].filter(Boolean).join(' · ')};
    cached[i]={signature,value};return value;
  }
  function review(g,env,current){
    plans[slot]=copy(current);
    const rows=plans.map((line,i)=>evaluate(g,env,line,i));
    const [a,c]=rows;
    let verdict='两套编队有效后显示比较。';
    if(!a.error&&!c.error){
      const lower=a.middle<c.middle?'A':'B';
      verdict=a.middle===c.middle?'两套方案的损兵中位数相同。':'方案 '+lower+' 的损兵中位数少 '+Math.abs(a.middle-c.middle)+' 人。';
      if(a.wins!==c.wins)verdict+=' 方案 '+(a.wins>c.wins?'A':'B')+' 胜场更多（'+Math.max(a.wins,c.wins)+'/7）。';
      else if(a.count!==c.count)verdict+=' 两队投入兵力不同，可同时比较战损比例。';
    }
    return {rows,verdict};
  }
  return {begin,choose,review,fold(){expanded=false;},get key(){return expanded?context:null;},get slot(){return slot;},clear(){context=null;plans=[];cached=[];}};
}

