import {terrainFor,terrainRules} from '../core/systems/battle-strategy';
import {militaryTargets,isCorridorDispatch} from '../core/systems/military-news';
import {shudaoSites,corridorSnapshot,personalSlots,marchView} from '../core/systems/shudao';
import {createShudaoMap} from './shudao-map';
import './shudao.css';

const labels={idle:'可出征',claimed:'行军已锁定',fight:'正在交战',cooldown:'守军补充中',patrol:'巡军驻扎'};
const sec=(a,b)=>Math.max(0,Math.ceil((a-b)/1000));

export function initShudao(game,actions){
  const dialog=document.createElement('dialog');
  dialog.id='shudao-dialog';
  dialog.setAttribute('aria-labelledby','shu-title');
  dialog.innerHTML=`<div class="shu-shell"><header><div><small>益州 · 蜀郡北道</small><h2 id="shu-title">成都 <i>至</i> 剑阁</h2></div><button data-shu="close" aria-label="返回原地图">返回舆图 ×</button></header>
    <div class="shu-map"><canvas aria-label="蜀道地形与行军"></canvas><div class="shu-loading" role="status"><span>正在展开蜀道沙盘…</span><progress aria-label="地形加载进度" max="100" value="0"></progress></div><div class="shu-zoom"><button data-shu="minus" aria-label="缩小">−</button><button data-shu="reset">全览</button><button data-shu="plus" aria-label="放大">＋</button></div></div>
    <section class="shu-intel"><nav aria-label="蜀道营地"></nav><div class="shu-readout"><div><small class="shu-state"></small><h3></h3><p class="shu-guard"></p></div><button class="shu-order" data-shu="muster">编队出征</button></div><p class="shu-lines"></p><button data-shu="report" hidden>查看最近蜀道战报 →</button></section></div>`;
  document.body.append(dialog);
  const q=s=>dialog.querySelector(s),map=q('.shu-map'),status=q('.shu-loading'),nav=q('nav');
  let snapshot,offset=0,selected='shu-bandits',interval,inFlight=false,session=0,stale=false;
  const progress=status.querySelector('progress'),caption=status.querySelector('span');
  const scene=createShudaoMap(map.querySelector('canvas'),select,value=>{
    status.hidden=value===100;progress.hidden=value<0;progress.value=Math.max(0,value);
    caption.textContent=value<0?'地形未能载入，可在下方选营编队。':'正在展开蜀道沙盘…';
  });
  const clock=()=>game.cloud?game.clockNow():Date.now();
  function local(now){
    const slots=personalSlots(game.state);
    return corridorSnapshot(slots,'local',now);
  }
  function sites(now){
    const targets={...shudaoSites},id=game.state.mission?.targetId,news=game.militaryNews('field',now);
    const extra=isCorridorDispatch(id)?id:news&&!news.resolved?news.target:null;
    if(extra)targets[extra]=militaryTargets[extra];
    return targets;
  }
  function select(id){
    if(!Object.hasOwn(sites(clock()),id))return;
    selected=id;sessionStorage.setItem('shu-focus',selected);paint();
  }
  function paint(){
    if(!dialog.open)return;
    const now=Date.now()+offset,available=sites(now),mission=game.state.mission;
    if(!Object.hasOwn(available,selected))selected='shu-bandits';
    const target=available[selected],b=globalThis.SanguoBattle;
    const key=Object.keys(available).join(',');
    if(nav.dataset.sites!==key){
      nav.dataset.sites=key;
      nav.replaceChildren(...Object.entries(available).map(([id,t])=>{const el=document.createElement('button');el.dataset.site=id;el.textContent=t.name;return el;}));
    }
    const newsSite=isCorridorDispatch(selected);
    const info=newsSite?{state:mission?.targetId===selected?'claimed':'idle'}:snapshot?.sites[selected];
    nav.querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.site===selected)));
    q('h3').textContent=target.name;
    q('.shu-state').textContent=(game.cloud?'共享战区':'本地演练')+' · '+target.kind+' · '+(stale?'军情待同步':info?labels[info.state]+(info.until?' '+sec(info.until,now)+' 秒':'')+(info.departureHint&&info.state==='idle'?' · 巡军将先抵达':''):'读取军情');
    const troops=b.defendingArmy(target);
    q('.shu-guard').textContent=target.enemy+' '+target.troops+' 人 · '+b.formations[target.formation].name+' · '+b.unitIds.filter(k=>troops[k]).map(k=>b.unitTypes[k].short+troops[k]).join(' / ')+'。'+(newsSite?terrainRules(terrainFor(b.targets[selected]),b.formations).join(' ／ '):selected==='shu-bandits'?'长矛兵可挡掠粮突骑。':'工兵可破据垒固守。');
    const order=q('.shu-order');order.textContent=mission?'查看当前出征':'编队出征';
    order.disabled=!mission&&(stale||!info||Boolean(info.departureHint));
    const marches=[...(snapshot?.marches||[])];
    if(isCorridorDispatch(mission?.targetId))marches.push({...marchView(mission,'ally'),cart:true});
    const lines=marches.filter(m=>m.end>now).map(m=>{
      const who={patrol:'巡军（NPC）',other:'他军',ally:'我军'}[m.kind];
      return who+' · '+available[m.targetId].name+' · '+(now<m.arrive?sec(m.arrive,now)+' 秒抵达':now<m.battleEnd?(m.kind==='patrol'?'驻扎':'交战中'):sec(m.end,now)+' 秒归营');
    });
    q('.shu-lines').textContent=stale?'军情连接中断，正在重试。':lines.join('　｜　');
    q('[data-shu=report]').hidden=!game.state.reports.some(r=>Object.hasOwn(shudaoSites,r.targetId)||isCorridorDispatch(r.targetId));
    scene.update({now,marches,newsSites:Object.keys(available).filter(isCorridorDispatch)},selected);
  }
  async function refresh(){
    if(!dialog.open||inFlight)return;
    const gen=session;inFlight=true;
    try{
      const data=game.cloud?await game.shudaoSnapshot():local(clock());
      if(gen!==session)return;
      snapshot=data;offset=data.now-Date.now();stale=false;
    }catch{if(gen===session)stale=true;}
    finally{if(gen===session){inFlight=false;paint();}}
  }
  function open(){
    if(dialog.open)return;
    session++;stale=false;inFlight=false;snapshot=null;
    selected=game.state.mission?.targetId||sessionStorage.getItem('shu-focus')||selected;
    if(!Object.hasOwn(sites(clock()),selected))selected='shu-bandits';
    dialog.showModal();scene.show();void scene.start();sessionStorage.setItem('shu-open','1');paint();void refresh();
    interval=setInterval(refresh,1000);
  }
  dialog.addEventListener('close',()=>{session++;inFlight=false;clearInterval(interval);scene.hide();sessionStorage.removeItem('shu-open');});
  dialog.addEventListener('click',e=>{
    const btn=e.target.closest('button');if(!btn)return;
    if(btn.dataset.site)return select(btn.dataset.site);
    switch(btn.dataset.shu){
      case 'close':dialog.close();break;
      case 'muster':dialog.close();actions.muster(game.state.mission?.targetId||selected);break;
      case 'report':{const i=game.state.reports.findIndex(r=>Object.hasOwn(shudaoSites,r.targetId)||isCorridorDispatch(r.targetId));if(i>=0){dialog.close();actions.report(i);}break;}
      case 'plus':case 'minus':case 'reset':scene.zoom({plus:1.22,minus:1/1.22,reset:0}[btn.dataset.shu]);break;
    }
  });
  const launcher=document.getElementById('open-shudao');
  launcher.onclick=open;
  launcher.addEventListener('pointerenter',()=>void scene.start(),{once:true});
  launcher.addEventListener('focus',()=>void scene.start(),{once:true});
  if(sessionStorage.getItem('shu-open')==='1')open();
  return {open};
}

