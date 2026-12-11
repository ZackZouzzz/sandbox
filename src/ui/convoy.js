import {freight} from '../core/systems/convoy';

export function convoyStation(game,battle,media,selected){
  const {state}=game;
  const locked=!game.convoyUnlocked();
  const enabled=(action,name,value='',disabled=false)=>'<button type="button" class="btn secondary" data-battle="'+action+'" data-choice="'+value+'" '+(disabled?'disabled':'')+'>'+name+'</button>';
  let event='';
  if(state.bridge==='pending')event='<section class="bridge-event"><h3>山雨断栈</h3><p>昨夜山雨冲断木桥。可先议定下次沿谷护运的路，也可照常发车。</p>'+
    enabled('bridge','修复木桥 · 25 木，去程 12 秒','repair',state.wallet.wood<25)+enabled('bridge','请山民绕行 · 免费，22 秒，守军 6 人','detour')+'</section>';
  else if(['detour','repair'].includes(state.bridge))event='<p class="bridge-note">'+(state.bridge==='repair'?'木桥已修复':'山民已就位')+' · 仅耗用在下一次沿谷发车</p>';
  const routes=['valley','ridge'].map(id=>{
    const r=game.scoutRoute(id);
    const sec=Math.round(r.march*(1-(game.regionalPact('west')?.travel||0)))/1000;
    return '<button class="convoy-route" data-battle="convoy-route" data-choice="'+id+'" aria-pressed="'+(selected===id)+'" '+(locked?'disabled':'')+'><strong>'+r.name+'</strong><b>'+sec+' 秒</b><span>'+r.troops+' 名守军 · '+battle.formations[r.formation].name+'</span><small>胜赏　木 '+r.loot.wood+' ／ 石 '+r.loot.stone+'</small>'+(r.scouting?'<small>'+r.scouting+'</small>':'')+'</button>';
  }).join('');
  return '<section class="convoy-station"><div class="convoy-banner"><img src="'+media.effects.convoy+'" alt=""><div><small>汉中驿站</small><h2>蜀道运粮</h2></div></div>'+event+
    '<p>'+(locked?'主城达到 2 级并占领汉中林地，驿站便可发车。':'选一条路，为粮队配兵。押粮 '+freight.deposit+'，限带 '+freight.min+' 至 '+freight.max+' 名护卫。')+'</p><div class="convoy-routes">'+routes+'</div>'+
    (selected?'<p>胜、平、负分别返粮 40、30、20；胜利另得木石。</p>'+enabled('convoy-leave','返回林地讨伐'):'')+'</section>';
}
export function convoyLedger(report){
  if(!report.convoy)return '';
  const {deposit,refund,effect}=report.convoy,net=refund-deposit;
  return '<section class="convoy-ledger"><h3>粮队交割单</h3><dl><dt>出发押粮</dt><dd>−'+deposit+' 粮</dd><dt>归营返粮</dt><dd>+'+refund+' 粮</dd><dt>净收益</dt><dd>粮 '+net+' ／ 木 +'+(report.loot.wood||0)+' ／ 石 +'+(report.loot.stone||0)+'</dd></dl>'+
    (effect?'<p>本趟沿谷采用'+(effect==='repair'?'修复木桥':'山民绕行')+'方案。</p>':'')+'</section>';
}
