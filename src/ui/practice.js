import {initGridPractice} from './grid-practice';
import {createPractice,positions,practiceSides,practiceAnalysis,practiceLineup,practiceLimit,practicePresets,practiceReview,trialOfficers} from '../core/systems/practice';
import './practice.css';

export function initPractice(){
  const battle=globalThis.SanguoBattle, practice=createPractice(battle);
  const openGrid=initGridPractice();
  let reviewSide='ally';
  const dialog=document.createElement('dialog');
  dialog.className='practice-hall';dialog.setAttribute('aria-labelledby','practice-title');
  document.body.append(dialog);
  const button=(action,title,value='',disabled=false)=>'<button type="button" data-drill="'+action+'" value="'+value+'" '+(disabled?'disabled':'')+'>'+title+'</button>';
  const options=(values,active)=>values.map(([key,label])=>'<option value="'+key+'" '+(key===active?'selected':'')+'>'+label+'</option>').join('');
  function heading(title){return '<header><h2 id="practice-title">'+title+'</h2>'+button('close','关闭')+'</header>';}
  function sideTabs(action,selected,suffix){
    return '<div class="practice-actions">'+Object.entries(practiceSides).map(([id,name])=>'<button type="button" data-drill="'+action+'" value="'+id+'" aria-pressed="'+(id===selected)+'">'+name+suffix+'</button>').join('')+'</div>';
  }
  function muster(){
    const d=practice.draft,total=battle.total(d.army),label=practiceSides[practice.side];
    dialog.innerHTML=heading('双军演武')+button('grid','用双方阵容进入九宫演武','',Object.values(practice.sides).some(v=>battle.total(v.army)<15))+'<p>双方各借兵百人，任选三名五级一星武将。可反复对练，无消耗、无奖励。</p>'+
      Object.entries(practiceSides).map(([id,name])=>'<p><b>'+name+'</b>　'+practiceLineup(practice.sides[id],battle)+'</p>').join('')+sideTabs('side',practice.side,'编队')+
      '<div class="practice-team">'+d.team.map((key,i)=>{
        const h=trialOfficers.find(h=>h.asset===key);
        return '<label><img alt="" src="./assets/heroes/'+key+'.jpg"><b>'+positions[i]+'</b><select data-seat="'+i+'" aria-label="'+positions[i]+'">'+options(trialOfficers.map(h=>[h.asset,h.name+' · '+h.faction+' · '+h.grade]),key)+'</select><small>'+(h.role||h.skills[2].name)+'</small></label>';
      }).join('')+'</div><p>'+d.team.map(key=>{const h=trialOfficers.find(h=>h.asset===key);return h.name+' · '+(h.roleHint||h.skills[2].description);}).join('<br>')+'</p>'+
      '<div class="practice-select"><label>'+label+'阵型<select data-setting="formation">'+options(Object.entries(battle.formations).map(([id,f])=>[id,f.name]),d.formation)+'</select></label></div>'+
      '<h3>'+label+'配兵　'+total+' / '+practiceLimit+'</h3><div class="practice-actions">'+Object.entries(practicePresets).map(([id,p])=>button('preset',p.name,id)).join('')+'</div>'+
      battle.unitIds.map(k=>'<div class="practice-unit"><span>'+battle.unitTypes[k].name+'　'+d.army[k]+'</span>'+button('minus','−5',k,d.army[k]===0)+button('plus','＋5',k,total===practiceLimit)+'</div>').join('')+
      '<p>每次调动 5 人，编满时先减兵再换兵种。相同配置可复现同一战局。</p><div class="practice-actions">'+button('fight','开始演武','',!practice.ready())+(!practice.ready()?'双方兵力均须达到 '+battle.MIN_TROOPS+' 人。':'')+(practice.last?button('review','上场复盘'):'')+'</div>';
  }
  function review(){
    const r=practice.last,analysis=practiceAnalysis(battle,r,reviewSide);
    dialog.innerHTML=heading('演武复盘 · '+battle.outcomes[r.outcome])+'<p>'+battle.formations[r.formation].name+' 对 '+r.opponent.name+' · '+r.rounds.length+' 回合<br>我军余 '+r.player+' / '+r.count+' 人，敌军余 '+r.enemy+' / '+r.opponent.troops+' 人。</p>'+
      sideTabs('reviewSide',reviewSide,'复盘')+'<p>'+analysis.summary+'</p>'+
      practiceReview(battle,r,reviewSide).map(l=>'<article><h3>'+l.title+'</h3><p>'+l.detail+'</p>'+(l.index<0?'':button('watch','回看施放',l.index))+'</article>').join('')+
      '<h3>逐回合克制</h3><p>固定本次暴击和随机值，分别移除阵型或兵种克制，比较伤亡差。</p>'+analysis.rounds.map(l=>'<article><b>'+l.title+'</b><p>'+l.detail.split('\n').join('<br>')+'</p></article>').join('')+
      '<div class="practice-actions">'+button('watch','完整回放',0)+button('muster','调整编队再战')+'</div>';
  }
  document.addEventListener('click',e=>{
    if(!e.target.closest('[data-open-practice]')||dialog.open)return;
    muster();dialog.showModal();dialog.scrollTop=0;
  });
  dialog.addEventListener('change',e=>{
    const select=e.target;
    if(select.hasAttribute('data-seat')){
      practice.change('slot',Number(select.dataset.seat));practice.change('officer',select.value);
    }else if(select.dataset.setting)practice.change(select.dataset.setting,select.value);
    else return;
    const focus=select.dataset.setting?'[data-setting="'+select.dataset.setting+'"]':'[data-seat="'+select.dataset.seat+'"]';
    muster();dialog.querySelector(focus)?.focus({preventScroll:true});
  });
  dialog.addEventListener('click',e=>{
    const btn=e.target.closest('[data-drill]');if(!btn)return;
    const op=btn.dataset.drill;
    if(op==='close'){dialog.close();return;}
    if(op==='grid'){openGrid(practice.sides);return;}
    if(op==='reviewSide'){reviewSide=btn.value;review();return;}
    if(op==='fight'||op==='watch'){
      if(op==='fight')reviewSide='ally';
      const r=op==='fight'?practice.fight():practice.last;
      if(!r)return;
      review();dialog.scrollTop=0;
      globalThis.SanguoBattleDetail.show(r,false,dialog.querySelector('[data-drill=muster]'),null,op==='watch'?Number(btn.value):0);
    }else if(op==='review'){review();dialog.scrollTop=0;}
    else{
      if(op==='plus'||op==='minus')practice.change('arm',btn.value,op==='plus'?5:-5);
      else if(op==='preset'||op==='side')practice.change(op,btn.value);
      muster();
      if(op==='muster')dialog.scrollTop=0;
      else dialog.querySelector('[data-drill="'+op+'"][value="'+btn.value+'"]')?.focus({preventScroll:true});
    }
  });
}
