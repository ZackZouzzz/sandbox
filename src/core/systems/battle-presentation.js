import officers from '../../data/officers.json';
import beats from '../../data/battle-beats.json';
export {beats};
import figures from '../../data/battle-figures.json';

import casts from '../../data/battle-casts.json';

const byName=new Map(officers.map(h=>[h.name,h]));
const byAsset=new Map(officers.map(h=>[h.asset,h]));
function identity(h,fallback){
  const known=byName.get(h?.name)||(!h?.name&&byAsset.get(h?.asset));
  const asset=known?.asset||'';
  return {name:known?.name||h?.name||fallback,asset,figure:figures[asset]||'',castFigure:casts[asset]||'',skin:Boolean(h?.skin)};
}
export function battleParties(report){
  const ally=report.team?.length?report.team:[report.commander];
  const enemy=report.opponent?.team?.length?report.opponent.team:[{name:report.opponent?.name}];
  return {ally:ally.map(h=>identity(h,'青川军')),enemy:enemy.map(h=>identity(h,'守军'))};
}
export function castIdentity(parties,e){
  if(e.kind!=='skill')return null;
  const side=parties[e.side==='enemy'?'enemy':'ally'];
  const member=side.find(h=>e.caster?h.name===e.caster:e.asset&&e.asset===h.asset);
  // Legacy single-commander skills have no caster field. Never borrow a portrait from the opposite side.
  if(member)return member;
  if(e.caster||e.asset)return identity({name:e.caster,asset:e.asset},'军中武将');
  return side.length===1?side[0]:identity(null,'军中武将');
}
export function battleCue(report,e){
  if(e.kind!=='hit'||e.side!=='enemy')return null;
  const v=e.water, id=report.practice?.veteran||report.targetId;
  if(v?.weekly)return {id:v.met?'weekly-counter':'weekly-impact',title:v.label+' · '+(v.met?'已反制':'命中'),detail:v.crew};
  if(id==='chiying'&&e.round===1&&e.enemy>0&&e.player>0&&report.rounds[1]?.water?.label==='回马再袭')
    return {id:'rally',title:'骑队回旋',detail:'赤缨骑收队，次轮将发动回马再袭。'};
  if(v?.label==='回马再袭')return {id:v.met?'brace':'charge',title:v.met?'回马再袭 · 架矛截停':'回马再袭 · 骑队破阵',detail:v.crew};
  if(v?.label==='江上举火')return {id:'beacon',title:'江上举火',detail:'火号已起，下一回合引船靠岸。'};
  if(v?.label==='横江火攻'){
    const [id,title]=v.percent===0?['volley','弓手截火']:v.percent===20?['cable','工兵断缆']:['impact','引船撞阵'];
    return {id,title:'横江火攻 · '+title,detail:'火攻加成 +'+v.percent+'%'};
  }
  return null;
}
export function hitAccounting(e){
  if(e.kind!=='hit')return '';
  const v=e.water,notes=['本击实际损兵 '+e.loss+' 人'];
  if(v&&Number.isFinite(v.delta)&&v.label!=='江上举火'){
    if(v.delta!==0||v.label!=='横江火攻')notes.push(v.label+(v.delta<0?'使本击少损 ':'使本击多损 ')+Math.abs(v.delta)+' 人');
    if(v.prevented>0)notes.push('反制比未拦截少损 '+v.prevented+' 人');
  }
  return notes.join(' · ');
}
export function keyMoments(report,frames){
  const entries=[];
  frames.forEach((e,index)=>{
    const cue=battleCue(report,e);
    const name=cue?.title||(e.kind==='hit'&&e.critical&&e.loss>0?(e.side==='ally'?'我军':'敌军')+'暴击 · 损兵 '+e.loss:'')||(e.kind==='skill'?(e.ultimate||e.detail?.includes('后续')?e.name:''):e.water?.label||e.tactic?.name);
    if(name)entries.push({index,label:'第 '+e.round+' 回合 · '+name});
    if(cue&&e.critical&&e.loss>0)entries.push({index,label:'第 '+e.round+' 回合 · '+(e.side==='ally'?'我军':'敌军')+'暴击 · 损兵 '+e.loss});
  });
  return entries;
}
export function matchingFrame(frames,source){
  const same=frames.map((e,i)=>({e,i})).filter(({e})=>e.round===source.round);
  return (same.find(({e})=>e.kind===source.kind&&e.side===source.side&&(e.kind!=='skill'||e.name===source.name))||same[0])?.i??frames.length-1;
}


export function frameDuration(report,e){
  if(e.kind==='hit'&&e.water?.label==='横江火攻')return 3200;
  if(e.kind==='hit'&&e.water?.label==='回马再袭')return 2600;
  if(e.kind==='hit'&&e.critical&&e.loss>0)return 1350;
  if(battleCue(report,e)||e.ultimate||e.detail?.includes('后续'))return 1320;
  return e.kind==='hit'?720:950;
}

// The target labels are persisted in older reports as part of the effect description.
const recipientLabels={spear:'长矛兵攻击',horse:'骑兵攻击',bow:'弓兵攻击',engineer:'工兵攻击'};
const signatures=new Set(officers.flatMap(h=>h.skills.map(s=>s.ultimate).filter(Boolean)));
export function skillVisual(event){
  if(event.kind!=='skill')return null;
  const detail=event.detail||'';
  const continuation=event.asset&&byAsset.get(event.asset)?.skills.find(s=>s.follow?.name===event.name&&detail.includes(s.name+'后续'));
  const signature=signatures.has(event.ultimate)?event.ultimate:continuation?.ultimate||'';
  const all=detail.includes('全军攻击')||detail.includes('全军减伤');
  const recipients=Object.keys(recipientLabels).filter(k=>all||detail.includes(recipientLabels[k]));
  const guard=event.skillKind==='guard';
  return {signature,follow:Boolean(continuation),guard,recipients,formation:!event.asset&&['魏军','蜀军','吴军','群军'].includes(event.caster)};
}
