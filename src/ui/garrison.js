import {tacticAt,tacticFor} from '../core/systems/garrison';
import {resolveRound} from '../core/systems/formation';

export function scoutPanel(game,battle,target,army,formation,team){
  const tactic=tacticFor(target.terrain);
  if(!tactic && !target.scouting)return '';
  const enemy=battle.defendingArmy(target);
  const counter=tactic?.counter||battle.unitIds.slice().sort((a,b)=>enemy[battle.unitTypes[b].beats]-enemy[battle.unitTypes[a].beats])[0];
  const unit=battle.unitTypes[counter].name;
  const counterForm=Object.values(battle.formations).find(f=>f.beats===target.formation).name;
  const contact=tacticAt(target.terrain,1,army);
  const turns=tactic?.turns===1?'首回合':'前两回合';
  const rule=tactic?turns+(tactic.side==='ally'?'我方命中威力降低 ':'守军命中威力提高 ')+tactic.percent+'%。每回合开始时，'+unit+'达到我方现存兵力的三分之一即可破解。':target.scouting;
  const state=contact && Number.isFinite(contact.total) && contact.total>0
    ?'<strong class="scout-status">'+(contact.blocked?'开局可破解':'开局未破解')+' · '+unit+' '+contact.count+' / '+contact.total+'</strong>':'';
  const specialty=game.state.owned.flatMap(index=>{
    const officer=game.commandProfile(index),skill=officer.skills.find(s=>s.targets.includes(counter));
    return skill?[officer.name+'「'+skill.name+'」']:[];}).slice(0,2);
  const preview=Number.isFinite(battle.total(army)) && battle.total(army)>0?resolveRound(team,{turn:1,army,enemy,start:battle.total(army),formation,
    siege:false,edge:battle.formations[formation].beats===target.formation,countered:battle.formations[target.formation].beats===formation},new Set()).events:[];
  return '<h3>'+ (tactic?.name||target.enemy)+'</h3><p>'+rule+'</p>'+state+
    '<p><b>用兵</b>　'+unit+'克制守军主力，'+counterForm+'克制敌阵。</p>'+
    '<p><b>选将</b>　'+(specialty.length?'麾下可强化'+unit+'：'+specialty.join('、'):'可选有全军增攻、减伤或强化'+unit+'技能的武将')+'。</p>'+
    '<p><b>我方首回合</b>　'+(preview.length?preview.map(e=>e.caster+'「'+e.name+'」').join('、'):team.length?'当前编制无技能发动，后续回合仍可触发':'未选将')+'</p>';
}
export function tacticText(t,units){
  const ratio=units[t.counter].short+' '+t.count+'/'+t.total;
  const effect=t.side==='enemy'?'我方额外阵亡 '+t.difference+' 人':'守军少损 '+Math.abs(t.difference)+' 人';
  const saved=t.side==='enemy'?'我方少损 ':'守军多损 ';
  return t.name+' · '+ratio+' · '+(t.blocked?'已破解，'+(t.prevented?saved+t.prevented+' 人':'本击取整后伤亡相同'):'生效，'+(t.difference?effect:'本击伤亡差为 0'));
}
export function scoutingReport(report,units){
  const rows=report.rounds.flatMap((r,i)=>r.tactic?['<li>第 '+(i+1)+' 回合　'+tacticText(r.tactic,units)+'</li>']:[]);
  if(!rows.length && !report.scouting)return '';
  const cast=report.rounds.find(r=>r.effects?.length)?.effects[0];
  return '<section class="scout-panel scout-report"><h3>守军交锋记录</h3>'+(report.scouting?'<p>'+report.scouting+'</p>':'')+
    (rows.length?'<ul>'+rows.join('')+'</ul><small>人数差按本次命中、同一暴击与取整计算。</small>':'')+
    (cast?'<p>'+(cast.side==='enemy'?'敌方':'我方')+'首次发动　'+cast.caster+'「'+cast.name+'」 · '+cast.detail+'</p>':'')+'</section>';
}
