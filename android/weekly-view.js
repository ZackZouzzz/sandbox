import {weeklyTroops,weeklySummary,weeklyEvidence,weeklyDelta} from '../src/core/systems/east-weekly';

export function weeklyView(nodes,g,b,week,stage,draft,editing,ui){
  const {btn,primary,card,section,group,choices}=ui;
  nodes.push(card('江东周战役','每周一 00:00（北京时间）轮换 · 通关 '+week.cleared+' / 3。合肥首胜后开放。'));
  nodes.push(choices(week.entries.map((s,i)=>btn((i+1)+' · '+s.name+(s.record?.won?' ✓':''),'weeklyStage',s.id)),stage.id));
  nodes.push(card(stage.name,stage.hint),card('周首胜奖励','借兵 48 人，自带武将。每关精英券 1 张、木材 60；通关再得精英券 2 张。'));
  if(!stage.open)nodes.push(card('尚未开放',week.available?'先赢下上一关。':'先在江东战区攻下合肥。'));
  else if(editing){
    const total=b.total(draft.army),cap=g.commandLimit(draft.team);
    nodes.push(section('编队 '+total+' / 48 · 武将可领 '+cap+' 人'));
    for(let i=0;i<3;i++){
      const name=['主将','副将一','副将二'][i];
      nodes.push(card(name,draft.team[i]===undefined?'空席':g.heroes[draft.team[i]].name));
      nodes.push(choices([btn('空席','weeklyHero',i,-1),...g.state.owned.filter(h=>h===draft.team[i]||!draft.team.includes(h))
        .map(h=>btn(g.heroes[h].name,'weeklyHero',i,h))],draft.team[i]??-1));
    }
    nodes.push(section('阵型'),choices(Object.entries(b.formations).map(([key,f])=>btn(f.name,'weeklyFormation',key)),draft.formation));
    for(const k of b.unitIds)nodes.push({kind:'stepper',title:b.unitTypes[k].name,detail:String(draft.army[k]),buttons:[
      {...btn('−1','weeklyUnit',k,-1),enabled:draft.army[k]>0},{...btn('−5','weeklyUnit',k,-5),enabled:draft.army[k]>0},
      {...btn('＋5','weeklyUnit',k,5),enabled:draft.army[k]<weeklyTroops},{...btn('＋1','weeklyUnit',k,1),enabled:draft.army[k]<weeklyTroops}]});
    nodes.push({...primary(stage.record?'以当前编队再战':'挑战本关','weeklyFight'),enabled:total===weeklyTroops&&draft.team.length>0&&cap>=weeklyTroops});
    if(stage.record)nodes.push(btn('返回周战报','weeklyReport'));
  }else if(stage.record){
    const r=stage.record,last=r.last;
    const line=report=>report.team.map(h=>h.name+' Lv.'+h.level+' '+h.stars+'星'+(h.weapon?'·'+h.weapon:'')).join('、')+' · '+b.formations[report.formation].name+' · '+
      b.unitIds.map(k=>b.unitTypes[k].short+report.army[k]).join(' / ');
    nodes.push(section('周战报 · 第 '+r.attempts+' 次'),card('A 首次 · '+weeklySummary(b,r.first),line(r.first)),btn('回看 A','weeklyWatch','first'));
    if(r.attempts>1)nodes.push(card('B 最近 · '+weeklySummary(b,last),line(last)),btn('回看 B','weeklyWatch','last'),card(weeklyDelta(r)));
    if(last.weeklyReward?.elite)nodes.push(card('本场首胜奖励','精英券 '+last.weeklyReward.elite+' 张 · 木材 '+last.weeklyReward.wood));
    if(r.best!==null)nodes.push(card('本周最低胜利战损 '+r.best+' 人'));
    nodes.push(card('A · 守军军令',weeklyEvidence(r.first).join('\n')));
    if(r.attempts>1)nodes.push(card('B · 守军军令',weeklyEvidence(last).join('\n')));
    nodes.push(section('一次只改一项的同敌试算'));
    for(const [i,row] of last.advice.entries()){
      nodes.push(card(row.kind+' · '+row.label,row.saved?b.outcomes[row.outcome]+' · 少损 '+row.saved+' 人'+(row.evidence?' · '+row.evidence:''):''));
      if(row.saved)nodes.push(btn('采用此'+row.kind+'调整','weeklyApply',i));
    }
    nodes.push(primary('换将换兵换阵再打','weeklyEdit'));
  }
  nodes.push(btn('返回','back'));
}

