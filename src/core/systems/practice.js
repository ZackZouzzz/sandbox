import {alliance} from './formation';
import officers from '../../data/officers.json';
import {officerProfile} from './officer-profile';

export const practiceLimit=100;
export const practicePresets={
  balanced:{name:'均衡',army:{spear:30,horse:25,engineer:20,bow:25}},
  mounted:{name:'骑阵',army:{spear:20,horse:60,engineer:10,bow:10}},
  volley:{name:'弓工',army:{spear:20,horse:10,engineer:30,bow:40}}
};
export const practiceSides={ally:'我军',enemy:'对手'};
export const trialOfficers=officers.map((h,index)=>({...h,index})).filter(h=>h.grade==='名将'||h.grade==='精英');
export const positions=['主将','副将一','副将二'];

// Only takes the battle engine. A trial cannot dispatch a march or settle a campaign.
export function createPractice(battle){
  const sides={
    ally:{team:['guan-yu','lu-su','zhou-yu'],slot:0,formation:'wedge',army:{...practicePresets.balanced.army}},
    enemy:{team:['cao-cao','zhang-liao','xu-huang'],slot:0,formation:'crane',army:{...practicePresets.volley.army}}
  };
  let side='ally',last=null;
  function change(action,key,amount){
    if(action==='side'&&Object.keys(sides).includes(key)){side=key;return;}
    const draft=sides[side];
    if(action==='slot'&&[0,1,2].includes(key))draft.slot=key;
    if(action==='officer'&&trialOfficers.some(h=>h.asset===key)){
      const old=draft.team.indexOf(key);
      if(old>=0)draft.team[old]=draft.team[draft.slot];
      draft.team[draft.slot]=key;
    }
    if(action==='formation'&&Object.keys(battle.formations).includes(key))draft.formation=key;
    if(action==='preset'&&Object.keys(practicePresets).includes(key))draft.army={...practicePresets[key].army};
    if(action==='arm'&&battle.unitIds.includes(key)&&[-5,5].includes(amount)){
      const free=practiceLimit-battle.total(draft.army);
      draft.army[key]=Math.max(0,draft.army[key]+Math.min(amount,free));
    }
  }
  function ready(){
    return Object.values(sides).every(d=>battle.total(d.army)>=battle.MIN_TROOPS&&battle.total(d.army)<=practiceLimit);
  }
  function fight(){
    if(!ready())return null;
    const {ally,enemy}=sides;
    const profiles=d=>d.team.map(key=>officerProfile(trialOfficers.find(h=>h.asset===key).index,{level:5,stars:1,weapon:0,skill:1}));
    const opposition=profiles(enemy),team=profiles(ally);
    const target={name:'双军演武',enemy:opposition[0].name,formation:enemy.formation,troops:battle.total(enemy.army),
      defenders:{...enemy.army},opposition,practice:true,march:0,loot:{}};
    let seed=26121;
    const random=()=>{seed=seed*48271%2147483647;return seed/2147483647;};
    const report=battle.create(battle.total(ally.army),ally.formation,'practice',Date.now(),random,0,{...ally.army},team,null,target);
    report.practice={name:target.name,enemy:target.enemy,formation:target.formation,troops:target.troops};
    report.opponent.team=opposition;
    report.opponent.alliance=alliance(opposition);
    last=report;
    return report;
  }
  return {sides,change,ready,fight,get side(){return side;},get draft(){return sides[side];},get last(){return last;}};
}

export function practiceLineup(d,battle){
  const team=d.team.map(key=>trialOfficers.find(h=>h.asset===key));
  const bond=alliance(team);
  return team.map(h=>h.name).join('、')+' · '+battle.formations[d.formation].name+' · '+battle.total(d.army)+'人'
    +' · '+(bond?bond.faction+'军'+bond.count+'将「'+bond.name+'」':'无同阵营加成');
}

export function practiceReview(battle,report,side='ally'){
  const frames=battle.battleTimeline(report);
  const team=side==='ally'?report.team:report.opponent.team;
  return team.map(h=>{
    const skill=h.skills.find(s=>s.ultimate),index=frames.findIndex(f=>f.side===side&&f.ultimate===skill.ultimate);
    if(index<0)return {title:h.name+' · '+skill.name,detail:'未发动。'+skill.description,index};
    const event=frames[index], follow=skill.follow&&frames.find(f=>f.side===side&&f.caster===h.name&&f.name===skill.follow.name);
    let detail='第 '+event.round+' 回合 · '+event.detail;
    if(skill.follow)detail+=follow?'。第 '+follow.round+' 回合 · '+follow.name+'，'+follow.detail:
      report.rounds.length===event.round?'。交锋结束，未进入续效回合。':'。下一回合缺少所需兵种，续效未发动。';
    return {title:h.name+' · '+skill.name,detail,index};
  });
}


export function practiceAnalysis(battle,r,side){
  const bond=side==='ally'?r.alliance:r.opponent.alliance;
  const formation=side==='ally'?r.formation:r.opponent.formation;
  const rounds=r.rounds.map((round,i)=>{
    const cast=bond&&round.effects.find(e=>(e.side||'ally')===side&&e.name===bond.name&&e.caster===bond.faction+'军');
    const hit=round.hits.find(h=>h.side===side),m=hit.matchup;
    const pairs=m.pairs.map(p=>battle.unitTypes[p.from].short+'克'+battle.unitTypes[p.to].short+' +'+p.percent+'%');
    const caps=side==='ally'?round.caps:round.enemyCaps;
    return {title:'第 '+(i+1)+' 回合 · 击损 '+hit.loss+' 人',
      detail:[bond?bond.name+' · '+(cast?cast.detail:'本回合未发动'):'无阵营加成',
        m.negated?'八阵应变抵消克阵优势':m.edge?'克阵 ×1.35，多击损 '+m.formationExtra+' 人':'无克阵增幅',
        '兵种克制多击损 '+m.unitExtra+' 人'+(pairs.length?'（'+pairs.join('、')+'）':''),
        ...(caps||[]).map(s=>'叠加上限 · '+s)].join('\n')};
  });
  return {summary:battle.formations[formation].name+' · '+(bond?bond.faction+'军'+bond.count+'将「'+bond.name+'」 · '+bond.description:'无同阵营加成'),rounds};
}
