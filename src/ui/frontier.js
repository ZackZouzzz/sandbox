export function renderFrontier(host,plan,tab){
  host.hidden=!plan||!['build','battle'].includes(tab);
  if(host.hidden)return;
  const button=(text,attrs,cls='')=>'<button type="button" class="guide-action '+cls+'" '+attrs+'>'+text+'</button>';
  const pref=(text,key)=>button(text,'data-front-pref="'+key+'"');
  function act(slot){
    const a=plan[slot];
    if(!a)return '';
    return button(a.label,'data-front-go="'+slot+'" data-op="'+a.op+'" data-id="'+(a.id||'')+'" '+(a.disabled?'disabled':''),slot==='action'?'primary':'');
  }
  let html;
  if(plan.collapsed||tab==='battle'){
    html=button('战区进军 · '+plan.title+'　展开','data-front-pref="show"');
  }else{
    const finished=plan.complete===plan.routes.length;
    const routes=plan.routes.map(r=>button(r.name.split(' · ')[0]+' · '+r.gate.name+(r.done?' ✓':''),'data-front-pref="'+r.id+'" aria-pressed="'+(r.id===plan.focus.id&&!finished)+'" '+(r.done?'disabled':''))).join('');
    html='<div class="front-head"><strong>战区进军 · '+plan.complete+' / '+plan.routes.length+' 关</strong>'+pref('收起','hide')+'</div>'+
      '<div class="front-routes" aria-label="选择主攻战区">'+routes+'</div><h2>'+plan.title+'</h2><p>'+plan.progress+'</p>'+
      (finished?'':'<small>'+plan.holdings+'</small>')+'<p>'+plan.detail+'</p>'+
      (finished?'':'<small>'+plan.reward+(plan.pact?'　已立约 · '+plan.pact:'')+'</small>')+
      '<div class="front-actions">'+act('action')+act('support')+(plan.canPact&&!finished&&!['mission','hunt'].includes(plan.action.op)?button('查看地方约定','data-front-go="pact" data-id="'+plan.focus.id+'"'):'')+'</div>';
  }
  if(host.innerHTML&&host.dataset.markup===html)return;
  const focused=host.contains(document.activeElement)?document.activeElement.dataset:null;
  host.innerHTML=html;host.dataset.markup=html;
  if(focused){
    const next=[...host.querySelectorAll('button:enabled')].find(b=>focused.frontPref?b.dataset.frontPref===focused.frontPref:b.dataset.frontGo===focused.frontGo);
    next?.focus({preventScroll:true});
  }
}

