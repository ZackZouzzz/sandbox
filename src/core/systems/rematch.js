const encounters={
  chiying:{id:'chiying',name:'赤缨骑',skill:'回马再袭',short:'再袭',army:{spear:4,horse:9,engineer:6,bow:17},hint:'次轮接敌时，存活长矛兵占三分之一即可截停。'},
  huochuan:{id:'huochuan',name:'横江火船营',skill:'横江火攻',short:'火攻',army:{spear:42,horse:24,engineer:16,bow:18},hint:'按出发编制判定。弓兵占三分之一可截火；弓兵不足时，工兵占四分之一可断缆。'}
};
export function encounterFor(r){return encounters[r?.practice?.veteran||r?.targetId];}
export function specialRound(r){const skill=encounterFor(r)?.skill;return skill&&r.rounds.find(t=>t.water?.label===skill);}
export const chargeFrame=(b,r)=>b.battleTimeline(r).findIndex(e=>e.kind==='hit'&&e.side==='enemy'&&e.water?.label===encounterFor(r)?.skill&&e.water);
export function chargeResult(r){
  const round=specialRound(r);
  if(!round)return '交锋提前结束，未发动'+encounterFor(r).short;
  const m=round.water;
  if(m.label==='横江火攻')return m.crew+' · 火攻加成 +'+m.percent+'% · 本击损兵 '+round.playersLost+' 人';
  return (m.met?'架矛截停':'骑队破阵')+' · '+m.crew+' · 本击损兵 '+round.playersLost+' 人'+
    (m.met&&Number.isFinite(m.prevented)?'，截停少损 '+m.prevented+' 人':!m.met&&Number.isFinite(m.delta)?'，再袭多损 '+m.delta+' 人':'');
}
// Make the minimum number of transfers from the original roster to meet the selected rule.
function waterLineup(opening,mode){
  const army={...opening},total=Object.values(army).reduce((a,b)=>a+b,0);
  const type=mode==='volley'?'bow':'engineer',bowMin=Math.ceil(total/3);
  if(mode==='cable'&&army.bow>=bowMin){
    const excess=army.bow-bowMin+1;
    army.bow-=excess;army.engineer+=excess;
  }
  let need=Math.max(0,(mode==='volley'?bowMin:Math.ceil(total/4))-army[type]);
  for(const donor of Object.keys(army).filter(k=>k!==type).sort((a,b)=>army[b]-army[a])){
    const moved=Math.min(need,army[donor]);army[donor]-=moved;army[type]+=moved;need-=moved;
  }
  return army;
}
function dice(rolls){
  let index=0,seed=937;
  return ()=>{seed=(seed*1664525+1013904223)>>>0;return rolls[index++]??seed/4294967296;};
}
export function createRematch(b,source,id='chiying'){
  const scenario=source?encounterFor(source):encounters[id];
  const saved=source?.retry;
  const target={...b.targets[scenario.id],...source?.practice,...saved?.target,...(source?.opponent?{enemy:source.opponent.name,formation:source.opponent.formation,troops:source.opponent.troops}:{}),
    ...(source?.opponent?.team?{opposition:source.opponent.team}:{}),
    ...(source?.enemyArmy?{defenders:{...source.enemyArmy}}:{})};
  const opening=source?.army||(b.large?b.apportion(scenario.army,Math.round(target.troops*1.1)):scenario.army);
  const increments=b.total(opening)>=300?[100,500]:[1,5];
  const officers=source?.team||(source?.commander?[source.commander]:[]);
  const originalForm=source?.formation||'wedge';
  const run=(army,form)=>b.create(b.total(army),form,scenario.id,0,dice(saved?.rolls||[]),saved?.bonus||0,{...army},officers,source?.pact||null,target);
  const a=saved?source:run(opening,originalForm);
  let army={...opening},formation=originalForm,donor=b.unitIds.reduce((k,j)=>army[j]>army[k]?j:k),amount=increments[1],result=null;
  const samples=new Map();
  function remember(r){const hit=specialRound(r);if(scenario.id==='huochuan'&&hit)samples.set(hit.water.percent,r);}
  remember(a);
  return {
    a,scenario,increments,get samples(){return Array.from(samples.values());},get b(){return result},get army(){return army},get formation(){return formation},get donor(){return donor},get amount(){return amount},
    note:source&&!saved?'旧战报缺少原始掷骰，A、B 按同一组随机数复算。':'沿用同一敌军、武将、总兵力与掷骰，无消耗。',
    change(op,k){
      if(op==='preset'&&scenario.id==='huochuan'&&['volley','cable'].includes(k)){
        army=waterLineup(opening,k);result=null;
      }
      if(op==='donor'&&b.unitIds.includes(k))donor=k;
      if(op==='amount'&&increments.includes(Number(k)))amount=Number(k);
      if(op==='formation'&&b.formations[k]&&formation!==k){formation=k;result=null;}
      if(op==='transfer'&&b.unitIds.includes(k)&&k!==donor&&army[donor]>0){
        const moved=Math.min(army[donor],amount);army[donor]-=moved;army[k]+=moved;result=null;
      }
    },
    fight(){result=run(army,formation);remember(result);return result;}
  };
}
export function redRow(b,r){return b.formations[r.formation].name+' · '+b.unitIds.filter(k=>r.army[k]).map(k=>b.unitTypes[k].short+r.army[k]).join(' / ');}
export function redDelta(a,b){
  const n=(b.count-b.player)-(a.count-a.player);
  return n===0?'两场我军总战损相同。':'改编后我军全场'+(n<0?'少损 ':'多损 ')+Math.abs(n)+' 人。';
}

export function redLosses(a,b){
  const hit=r=>specialRound(r)?.playersLost;
  const pair=(x,y)=>'A '+(x==null?'未发动':x+' 人')+' ／ B '+(y==null?'未发动':y+' 人');
  return ['全场损兵　'+pair(a.count-a.player,b.count-b.player),encounterFor(a).short+'一击　'+pair(hit(a),hit(b))];
}

export function sampleSummary(b,r){
  const round=specialRound(r);
  return round.water.crew+' · '+redRow(b,r)+' · 本击 '+round.playersLost+' / 全场 '+(r.count-r.player)+' 人';
}
