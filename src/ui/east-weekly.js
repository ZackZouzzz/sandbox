import {riverPlans,weeklyTactic} from '../core/systems/weekly-orders';
import {gridAdvice,weeklyDraft,weeklyTroops,weeklySummary,weeklyEvidence,weeklyDelta} from '../core/systems/east-weekly';

export function installEastWeekly(g,b,transact,refresh,openGrid){
  const dialog=document.createElement('dialog');
  dialog.className='practice-hall east-weekly';dialog.id='east-weekly';dialog.setAttribute('aria-labelledby','east-weekly-title');
  document.body.append(dialog);
  let stageId,weekId,draft,editing=false,busy=false,note='';
  let adviceRows=[],adviceJob=0;
  const unit=key=>b.unitTypes[key].name;
  const action=(key,label,value='',disabled=false)=>'<button type="button" data-weekly="'+key+'" value="'+value+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
  const currentWeek=()=>g.eastWeek(g.clockNow());
  const stageOf=week=>week.entries.find(s=>s.id===stageId);
  function begin(stage,week){
    adviceJob++;adviceRows=[];
    stageId=stage.id;weekId=week.start;draft=weeklyDraft(g,b,stage.record);editing=!stage.record;note='';
  }
  function render(){
    const week=currentWeek(),current=stageOf(week);
    if(weekId!==week.start||!current){begin(week.entries.find(s=>s.id===week.battle?.weekly)||week.entries.find(s=>s.open&&!s.record?.won)||week.entries[0],week);}
    const stage=stageOf(week),record=stage.record,total=b.total(draft.army),cap=g.commandLimit(draft.team);
    const focused=document.activeElement;
    const scene=stage.id==='weekly-fire'?'hengjiang-field':'front-east';
    dialog.innerHTML='<header class="river-title"><div><h2 id="east-weekly-title">江东周战役</h2><small>通关 '+week.cleared+' / 3　·　每周一零点轮换</small></div>'+action('close','关闭')+'</header>'+
      '<div class="river-stages">'+week.entries.map(s=>action('stage',s.name+(s.record?.won?' ✓':''),s.id)).join('')+'</div>'+
      '<p class="river-brief"><b>'+stage.enemy+' · '+b.formations[stage.formation].name+'</b><br>'+stage.hint+'</p>'+
      (!stage.open?'<p>'+(week.available?'先赢下上一关。':'先在江东战区攻下合肥。')+'</p>':'')+
      (week.battle?'<section class="river-order"><b>'+week.battle.practice.name+' · 第 '+(week.battle.rounds.length+1)+' 回合</b><p>我军 '+week.battle.player+' 人 · 敌军 '+week.battle.enemy+' 人。战局保留至本周结束，完成后可挑战其他关卡。</p><div class="practice-actions">'+action('resume','继续指挥')+action('finish','托管剩余回合')+'</div></section>':'')+
      (record&&!editing?reportPane(record):stage.open&&!week.battle?muster(total,cap,record):'')+
      '<p id="weekly-status" role="status"></p>'+
      '<details class="river-rewards"><summary>借兵 48 人 · 本周首胜奖励与规则</summary><p>自带武将，不扣库存。合肥首胜后开放。每关每周首胜得精英券 1 张、木材 60，打通三关另得精英券 2 张。九宫和经典共用首胜进度。每周一 00:00（北京时间）轮换。</p></details>';
    dialog.querySelector('[data-weekly=stage][value="'+stageId+'"]').setAttribute('aria-pressed','true');
    const art=new URL('./assets/effects/'+scene+'.webp',document.baseURI);
    dialog.querySelector('.river-title').style.setProperty('--river','url("'+art.href+'")');
    dialog.querySelector('#weekly-status').textContent=note;
    if(focused?.id)dialog.querySelector('#'+focused.id)?.focus({preventScroll:true});
  }
  function orderHint(){
    const plan=riverPlans[stageId],a=draft.army;
    const order=weeklyTactic(stageId,stageId==='weekly-landing'?1:2,a,a,draft.formation);
    return '<b>'+order.label+' · '+(order.met?'开局达标':'敌军增伤 +'+order.percent+'%')+'</b><br>'+
      order.crew.replace('存活','已编');
  }
  function muster(total,cap,record){
    const ready=total===weeklyTroops&&draft.team.length>0&&cap>=weeklyTroops;
    const plan=riverPlans[stageId];
    return '<section class="river-order"><div class="river-check"><div id="river-hint">'+orderHint()+'</div>'+action('preset','套用克制兵阵')+'</div>九宫守军基础增伤 '+plan.power+'%。'+plan.hint+'</section><div class="practice-team">'+[0,1,2].map(i=>'<label>'+['主将','副将一','副将二'][i]+
      '<select id="weekly-seat-'+i+'" data-weekly-seat="'+i+'"><option value="">空席</option>'+
      g.state.owned.filter(h=>h===draft.team[i]||!draft.team.includes(h)).map(h=>'<option value="'+h+'" '+(draft.team[i]===h?'selected':'')+'>'+g.heroes[h].name+' · '+g.heroRecord(h).level+'级</option>').join('')+'</select></label>').join('')+'</div>'+
      '<div class="river-formation"><label>阵型 <select id="weekly-formation">'+Object.entries(b.formations).map(([id,f])=>'<option value="'+id+'" '+(draft.formation===id?'selected':'')+'>'+f.name+'</option>').join('')+'</select></label>'+
      '<strong id="weekly-strength">编队 '+total+' / 48 · 可领 '+cap+' 人</strong></div><div class="river-units">'+
      b.unitIds.map(k=>'<div class="practice-unit"><label for="weekly-'+k+'">'+unit(k)+'</label><input id="weekly-'+k+'" data-weekly-unit="'+k+'" type="number" inputmode="numeric" min="0" max="48" value="'+draft.army[k]+'"></div>').join('')+
      '</div><div class="practice-actions river-launch">'+action('grid',draft.team.length===3?'九宫 · 亲自指挥':'九宫需三名武将','',busy||!ready||draft.team.length!==3)+action('fight',record?'以当前编队再战':'挑战本关 · 经典','',busy||!ready)+(record?action('report','返回周战报'):'')+'</div>';
  }
  const adviceHtml=rows=>rows.map((row,i)=>'<p><b>'+row.kind+'</b> · '+row.label+
    (row.saved?' · '+b.outcomes[row.outcome]+' · 少损 '+row.saved+' 人'+(row.evidence?' · '+row.evidence:'')+' '+action('apply','采用并调整',i):'')+'</p>').join('');
  function reportPane(record){
    const latest=record.last;
    const line=r=>(r.grid?'九宫 · ':'经典 · ')+r.team.map(h=>h.name+' Lv.'+h.level+' '+h.stars+'星'+(h.weapon?'·'+h.weapon:'')).join('、')+' · '+b.formations[r.formation].name+' · '+b.unitIds.map(k=>b.unitTypes[k].short+r.army[k]).join(' / ');
    return '<h3>周战报 · 第 '+record.attempts+' 次</h3>'+
      '<p><b>A 首次</b> · '+weeklySummary(b,record.first)+'<br>'+line(record.first)+'</p>'+
      (record.attempts>1?'<p><b>B 最近</b> · '+weeklySummary(b,latest)+'<br>'+line(latest)+'</p><strong>'+weeklyDelta(record)+'</strong>':'')+
      '<div class="practice-actions">'+action('watch','回看 A','first')+(record.attempts>1?action('watch','回看 B','last'):'')+'</div>'+
      (latest.weeklyReward?.elite?'<p>本场首胜奖励 · 精英券 '+latest.weeklyReward.elite+' 张 · 木材 '+latest.weeklyReward.wood+'</p>':'')+
      (record.best!==null?'<p>本周最低胜利战损 '+record.best+' 人</p>':'')+
      '<h3>守军军令</h3>'+weeklyEvidence(record.first).map(x=>'<p>A · '+x+'</p>').join('')+
      (record.attempts>1?weeklyEvidence(latest).map(x=>'<p>B · '+x+'</p>').join(''):'')+
      '<h3>一次只改一项的同敌试算</h3>'+(latest.grid?'<section id="river-advice">按当前武将等级，双方均从默认阵位全程托管，手动战损可能不同。'+action('predict','试算换将、换兵、换阵')+'</section>':adviceHtml(latest.advice))+
      '<div class="practice-actions">'+action('edit','换将换兵换阵再打')+'</div>';
  }
  dialog.addEventListener('input',event=>{
    const key=event.target.dataset.weeklyUnit;if(!key||!editing||busy)return;
    draft.army[key]=Math.max(0,Math.min(48,Math.trunc(Number(event.target.value)||0)));
    const total=b.total(draft.army),cap=g.commandLimit(draft.team);
    dialog.querySelector('#weekly-strength').textContent='编队 '+total+' / 48 · 可领 '+cap+' 人';
    const disabled=total!==weeklyTroops||!draft.team.length||cap<weeklyTroops;
    dialog.querySelector('[data-weekly=fight]').disabled=disabled;
    dialog.querySelector('[data-weekly=grid]').disabled=disabled||draft.team.length!==3;
    dialog.querySelector('#river-hint').innerHTML=orderHint();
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
  function visit(m){
    const id=m.weekly,week=weekId;
    function current(){
      if(m.outcome)return m;
      const w=currentWeek();
      if(w.start!==week)return;
      return [w.battle,w.stages[id]?.last].find(r=>r?.grid&&r.start===m.start&&r.weekly===id);
    }
    const send=cmd=>transact(async()=>{
      const live=current();
      if(live&&!live.outcome&&live.rounds.length+1===cmd.round)note=await g.weeklyOrder(cmd);
      refresh();
      return current();
    });
    openGrid(m,send,current,()=>{
      editing=false;
      render();dialog.scrollTop=0;
    });
  }
  function predict(stage){
    const panel=dialog.querySelector('#river-advice'),job=++adviceJob;
    const steps=gridAdvice(g,b,stage,stage.record.last);
    const rows=[];
    let baseline;
    panel.textContent='正在推演相同敌阵…';
    const run=()=>{
      if(!panel.isConnected||!dialog.open||job!==adviceJob)return;
      const end=performance.now()+8;
      do{
        const {value,done}=steps.next();
        if(done){
          adviceRows=rows;
          panel.innerHTML='<p>当前编队托管损兵 '+baseline+' 人 · 以下均与该托管结果比较。</p>'+adviceHtml(rows);
          return;
        }
        if(value?.kind)rows.push(value);
        else if(value)baseline=value.baseline;
      }while(performance.now()<end);
      requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  }
  dialog.addEventListener('click',async event=>{
    const button=event.target.closest('[data-weekly]');if(!button||busy)return;
    const week=currentWeek(),stage=stageOf(week),key=button.dataset.weekly;
    if(key==='close'){dialog.close();return;}
    if(key==='stage'){begin(week.entries.find(s=>s.id===button.value),week);render();return;}
    if(!stage||weekId!==week.start){render();return;}
    if(key==='predict')return predict(stage);
    if(key==='preset'){
      const plan=riverPlans[stageId];
      draft.army={...plan.army};draft.formation=plan.formation;render();return;
    }
    if(key==='watch'&&stage.record[button.value].grid)return visit(stage.record[button.value]);
    if(key==='resume'||key==='finish'){
      if(!week.battle){render();return;}
      begin(week.entries.find(s=>s.id===week.battle.weekly),week);editing=false;
      if(key==='resume')return visit(week.battle);
      busy=true;button.disabled=true;
      try{
        const m=week.battle;
        note=await transact(()=>g.weeklyOrder({start:m.start,round:m.rounds.length+1,finish:true}));
        refresh();
      }catch{note='未确认托管结果，请重新核对战局。';}
      finally{busy=false;render();dialog.scrollTop=0;}
      return;
    }
    if(key==='watch'){globalThis.SanguoBattleDetail.show(stage.record[button.value],false,button);return;}
    if(key==='apply'){
      const row=(stage.record.last.advice||adviceRows)[Number(button.value)];
      draft={formation:row.formation,army:{...row.army},team:[...row.team]};editing=true;
    }else if(key==='edit'){draft=weeklyDraft(g,b,stage.record);editing=true;}
    else if(key==='report')editing=false;
    else if(key==='fight'||key==='grid'){
      busy=true;button.disabled=true;note='';
      const previous=stage.record?.attempts||0;
      try{
        note=await transact(()=>g[key==='grid'?'weeklyGrid':'weeklyFight'](weekId,stageId,draft.formation,draft.army,draft.team));
        if((stageOf(currentWeek())?.record?.attempts||0)>previous){editing=false;dialog.scrollTop=0;}
        refresh();
      }catch{note='云端暂时未确认，请核对周战报后重试。';}
      finally{busy=false;}
      const m=currentWeek().battle;
      if(key==='grid'&&m?.weekly===stageId){render();visit(m);return;}
    }
    render();
  });
  return ()=>{
    stageId=null;note='';render();dialog.showModal();
  };
}
