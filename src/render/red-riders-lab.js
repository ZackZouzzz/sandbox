import {prepareButton} from '../ui/preparation';
import {createRematch,chargeResult,sampleSummary,redRow,redLosses,redDelta,chargeFrame} from '../core/systems/rematch';
export function initRedLab(b,view){
  const panel=document.createElement('dialog');panel.className='duel-dialog red-lab';
  document.body.append(panel);let lab,origin;
  const button=(op,label,value='',active=false,disabled=false)=>'<button type="button" class="duel-button'+(active?' primary':'')+'" data-red-op="'+op+'" value="'+value+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
  const buttons=(label,html)=>'<fieldset><legend>'+label+'</legend>'+html+'</fieldset>';
  function card(r,label,slot){
    const clip=chargeFrame(b,r)>=0;
    return '<article><h3>'+label+' · '+b.outcomes[r.outcome]+' · 我军损兵 '+(r.count-r.player)+' 人</h3><p>'+redRow(b,r)+'</p><p>'+chargeResult(r)+'</p>'+
      button('watch',clip?(lab.scenario.id==='huochuan'&&slot==='b'?'回看 B · ':'回看')+lab.scenario.skill:'回看全场',slot)+(lab.scenario.id==='huochuan'&&slot==='a'?prepareButton(r.formation,r.army,r.team,'沿用 A 备战'):'')+'</article>';
  }
  function render(){
    const transfers=b.unitIds.map(k=>button('transfer','换入'+b.unitTypes[k].short,k,false,k===lab.donor||!lab.army[lab.donor])).join('');
    panel.innerHTML='<header class="duel-top"><h2>'+lab.scenario.name+'复战</h2>'+button('close','返回')+'</header><p>'+lab.note+'</p>'+
      card(lab.a,'A 原编队','a')+'<h3>B 改编队 · '+lab.a.count+' 人</h3><p>'+lab.scenario.hint+'</p>'+
      (lab.scenario.id==='huochuan'?buttons('从原队快速配兵',button('preset','配弓兵截火','volley')+button('preset','配工兵断缆','cable')):'')+
      buttons('阵型',Object.entries(b.formations).map(([k,f])=>button('formation',f.name,k,k===lab.formation)).join(''))+
      buttons('从哪个兵种调出',b.unitIds.map(k=>button('donor',b.unitTypes[k].short+' '+lab.army[k],k,k===lab.donor)).join(''))+
      buttons('每次调动',lab.increments.map(k=>button('amount',k+' 人',k,k===lab.amount)).join(''))+
      buttons('换成哪个兵种',transfers)+button('fight','用 B 再打'+lab.scenario.name,'',true)+(lab.scenario.id==='huochuan'?prepareButton(lab.formation,lab.army,lab.a.team):'')+
      (lab.b?'<div class="red-result" aria-live="polite"><strong>'+redDelta(lab.a,lab.b)+'</strong><p>'+redLosses(lab.a,lab.b).join('<br>')+'</p>'+card(lab.b,'B 改编队','b')+'</div>':'')+
      (lab.samples.length>1?'<section><h3>各打法最近一次实测</h3>'+lab.samples.map(r=>'<p>'+sampleSummary(b,r)+'</p>').join('')+'</section>':'');
  }
  panel.addEventListener('click',e=>{
    const el=e.target.closest('[data-red-op]');if(!el)return;
    const op=el.dataset.redOp;
    if(op==='close'){panel.close();return}
    if(op==='watch'){view(lab[el.value],el);return}
    if(op==='fight')lab.fight();else lab.change(op,el.value);
    render();
    if(op==='fight')panel.querySelector('.red-result')?.scrollIntoView({block:'nearest'});
    else panel.querySelector('[data-red-op="'+op+'"][value="'+el.value+'"]')?.focus({preventScroll:true});
  });
  panel.addEventListener('close',()=>{if(origin?.isConnected)origin.focus({preventScroll:true})});
  return (report,trigger,id)=>{origin=trigger;lab=createRematch(b,report,id);panel.setAttribute('aria-label',lab.scenario.name+'复战');render();panel.showModal();panel.scrollTop=0;};
}
