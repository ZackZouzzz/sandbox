import {weeklyDraft,weeklyTroops,weeklySummary,weeklyEvidence,weeklyDelta} from '../core/systems/east-weekly';

export function installEastWeekly(g,b,transact,refresh){
  const dialog=document.createElement('dialog');
  dialog.className='practice-hall east-weekly';dialog.id='east-weekly';dialog.setAttribute('aria-labelledby','east-weekly-title');
  document.body.append(dialog);
  let stageId,weekId,draft,editing=false,busy=false,note='';
  const unit=key=>b.unitTypes[key].name;
  const action=(key,label,value='',disabled=false)=>'<button type="button" data-weekly="'+key+'" value="'+value+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
  const currentWeek=()=>g.eastWeek(g.clockNow());
  const stageOf=week=>week.entries.find(s=>s.id===stageId);
  function begin(stage,week){
    stageId=stage.id;weekId=week.start;draft=weeklyDraft(g,b,stage.record);editing=!stage.record;note='';
  }
  function render(){
    const week=currentWeek(),current=stageOf(week);
    if(weekId!==week.start||!current){begin(week.entries.find(s=>s.open&&!s.record?.won)||week.entries[0],week);}
    const stage=stageOf(week),record=stage.record,total=b.total(draft.army),cap=g.commandLimit(draft.team);
    const focused=document.activeElement;
    dialog.innerHTML='<header><h2 id="east-weekly-title">江东周战役</h2>'+action('close','关闭')+'</header>'+
      '<p>每周一 00:00（北京时间）轮换 · 通关 '+week.cleared+' / 3。合肥首胜后开放。</p>'+
      '<div class="practice-actions">'+week.entries.map((s,i)=>action('stage',(i+1)+' · '+s.name+(s.record?.won?' ✓':''),s.id)).join('')+'</div>'+
      '<h3>'+stage.name+'</h3><p>'+stage.hint+'</p>'+
      '<p>每场借用 48 名士兵，自带武将。每关周首胜奖励精英券 1 张、木材 60，打通三关另得精英券 2 张。</p>'+
      (!stage.open?'<p>'+(week.available?'先赢下上一关。':'先在江东战区攻下合肥。')+'</p>':'')+
      (record&&!editing?reportPane(record):stage.open?muster(total,cap,record):'')+
      '<p id="weekly-status" role="status"></p>';
    dialog.querySelector('#weekly-status').textContent=note;
    if(focused?.id)dialog.querySelector('#'+focused.id)?.focus({preventScroll:true});
  }
  function muster(total,cap,record){
    const ready=total===weeklyTroops&&draft.team.length>0&&cap>=weeklyTroops;
    return '<div class="practice-team">'+[0,1,2].map(i=>'<label>'+['主将','副将一','副将二'][i]+
      '<select id="weekly-seat-'+i+'" data-weekly-seat="'+i+'"><option value="">空席</option>'+
      g.state.owned.filter(h=>h===draft.team[i]||!draft.team.includes(h)).map(h=>'<option value="'+h+'" '+(draft.team[i]===h?'selected':'')+'>'+g.heroes[h].name+' · '+g.heroRecord(h).level+'级</option>').join('')+'</select></label>').join('')+'</div>'+
      '<label>阵型 <select id="weekly-formation">'+Object.entries(b.formations).map(([id,f])=>'<option value="'+id+'" '+(draft.formation===id?'selected':'')+'>'+f.name+'</option>').join('')+'</select></label>'+
      '<h3 id="weekly-strength">编队 '+total+' / 48 · 武将可领 '+cap+' 人</h3>'+
      b.unitIds.map(k=>'<div class="practice-unit"><label for="weekly-'+k+'">'+unit(k)+'</label><input id="weekly-'+k+'" data-weekly-unit="'+k+'" type="number" inputmode="numeric" min="0" max="48" value="'+draft.army[k]+'"></div>').join('')+
      '<div class="practice-actions">'+action('fight',record?'以当前编队再战':'挑战本关','',busy||!ready)+(record?action('report','返回周战报'):'')+'</div>';
  }
  function reportPane(record){
    const latest=record.last;
    const line=r=>r.team.map(h=>h.name+' Lv.'+h.level+' '+h.stars+'星'+(h.weapon?'·'+h.weapon:'')).join('、')+' · '+b.formations[r.formation].name+' · '+b.unitIds.map(k=>b.unitTypes[k].short+r.army[k]).join(' / ');
    return '<h3>周战报 · 第 '+record.attempts+' 次</h3>'+
      '<p><b>A 首次</b> · '+weeklySummary(b,record.first)+'<br>'+line(record.first)+'</p>'+
      (record.attempts>1?'<p><b>B 最近</b> · '+weeklySummary(b,latest)+'<br>'+line(latest)+'</p><strong>'+weeklyDelta(record)+'</strong>':'')+
      '<div class="practice-actions">'+action('watch','回看 A','first')+(record.attempts>1?action('watch','回看 B','last'):'')+'</div>'+
      (latest.weeklyReward?.elite?'<p>本场首胜奖励 · 精英券 '+latest.weeklyReward.elite+' 张 · 木材 '+latest.weeklyReward.wood+'</p>':'')+
      (record.best!==null?'<p>本周最低胜利战损 '+record.best+' 人</p>':'')+
      '<h3>守军军令</h3>'+weeklyEvidence(record.first).map(x=>'<p>A · '+x+'</p>').join('')+
      (record.attempts>1?weeklyEvidence(latest).map(x=>'<p>B · '+x+'</p>').join(''):'')+
      '<h3>一次只改一项的同敌试算</h3>'+latest.advice.map((row,i)=>'<p><b>'+row.kind+'</b> · '+row.label+
      (row.saved?' · '+b.outcomes[row.outcome]+' · 少损 '+row.saved+' 人'+(row.evidence?' · '+row.evidence:'')+' '+action('apply','采用并调整',i):'')+'</p>').join('')+
      '<div class="practice-actions">'+action('edit','换将换兵换阵再打')+'</div>';
  }
  dialog.addEventListener('input',event=>{
    const key=event.target.dataset.weeklyUnit;if(!key||!editing||busy)return;
    draft.army[key]=Math.max(0,Math.min(48,Math.trunc(Number(event.target.value)||0)));
    const total=b.total(draft.army),cap=g.commandLimit(draft.team);
    dialog.querySelector('#weekly-strength').textContent='编队 '+total+' / 48 · 武将可领 '+cap+' 人';
    dialog.querySelector('[data-weekly=fight]').disabled=total!==weeklyTroops||!draft.team.length||cap<weeklyTroops;
  });
  dialog.addEventListener('change',event=>{
    const field=event.target;
    if(!editing||busy)return;
    if(field.id==='weekly-formation')draft.formation=field.value;
    else if(field.dataset.weeklyUnit){field.value=String(draft.army[field.dataset.weeklyUnit]);return;}
    else if(field.dataset.weeklySeat!==undefined){
      const i=Number(field.dataset.weeklySeat);
      if(field.value==='')draft.team.splice(i,1);else draft.team[i]=Number(field.value);
      draft.team=draft.team.filter(Number.isInteger);
    }else return;
    render();
  });
  dialog.addEventListener('click',async event=>{
    const button=event.target.closest('[data-weekly]');if(!button||busy)return;
    const week=currentWeek(),stage=stageOf(week),key=button.dataset.weekly;
    if(key==='close'){dialog.close();return;}
    if(key==='stage'){begin(week.entries.find(s=>s.id===button.value),week);render();return;}
    if(!stage||weekId!==week.start){render();return;}
    if(key==='watch'){globalThis.SanguoBattleDetail.show(stage.record[button.value],false,button);return;}
    if(key==='apply'){
      const row=stage.record.last.advice[Number(button.value)];
      draft={formation:row.formation,army:{...row.army},team:[...row.team]};editing=true;
    }else if(key==='edit'){draft=weeklyDraft(g,b,stage.record);editing=true;}
    else if(key==='report')editing=false;
    else if(key==='fight'){
      busy=true;button.disabled=true;note='';
      const previous=stage.record?.attempts||0;
      try{
        note=await transact(()=>g.weeklyFight(weekId,stageId,draft.formation,draft.army,draft.team));
        if((stageOf(currentWeek())?.record?.attempts||0)>previous){editing=false;dialog.scrollTop=0;}
        refresh();
      }catch{note='云端暂时未确认，请核对周战报后重试。';}
      finally{busy=false;}
    }
    render();
  });
  return ()=>{
    stageId=null;note='';render();dialog.showModal();
  };
}

