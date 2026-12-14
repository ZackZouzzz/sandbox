import {rallyLines} from '../core/systems/joint-report';
import {chooseCloud} from '../save/cloud';
import './wilds.css';

const states={idle:'空闲可抢',locked:'已被锁定',fight:'交战中',cooldown:'即将刷新'};
const phases={rallyWait:'等候友军',march:'行军',prepare:'接战准备',fight:'交战',return:'归营'};
const tiers={common:'常规',elite:'精锐',boss:'首领'};
const focus={all:[111,31.5],west:[105.2,31.9],central:[112,31.8],east:[117.4,31.3]};
const resources={food:'粮草',wood:'木材',stone:'石料',recruits:'新兵',xp:'武将战功',iron:'锻铁',tokens:'信物'};
const counters={food:'长矛兵可阻挡掠粮突骑',wood:'骑兵可突袭林间伏弩',stone:'工兵可破解据垒固守'};
const secs=(time,now)=>Math.max(0,Math.ceil((time-now)/1000));
const button=(label,data,value)=>{const e=document.createElement('button');e.type='button';e.textContent=label;e.dataset[data]=value;return e;};

export function initWilds(game,{transact,refreshGame,camp,report,teams}){
  const b=globalThis.SanguoBattle;
  const dialog=document.createElement('dialog');dialog.id='wild-dialog';dialog.setAttribute('aria-labelledby','wild-title');
  dialog.innerHTML=`<header><div><small>三国舆图 · 共享战区</small><h2 id="wild-title">讨寇军情</h2></div><button data-do="close">返回舆图 ×</button></header>
    <section class="wild-gate" hidden><p>各路部队共用 X5 的营地、行军时钟和战果。进入云端试玩后，可侦察、编队和参战。</p><button data-do="cloud">进入云端试玩</button></section>
    <div class="wild-body"><nav class="wild-zones" aria-label="战区"></nav><div class="wild-columns"><div>
    <div class="wild-map"><p class="wild-loading">正在展开舆图…</p><output class="wild-tile" hidden></output><div class="wild-zoom"><button data-do="minus" aria-label="缩小">−</button><button data-do="full">全图</button><button data-do="plus" aria-label="放大">＋</button></div></div>
    <p class="wild-news" role="status"></p><div class="wild-list" aria-label="可见怪点"></div><div class="wild-rumor"></div></div>
    <section class="wild-order"><small class="wild-badge"></small><h3 class="wild-name">军情</h3><p class="wild-guard"></p><p class="wild-loot"></p>
    <fieldset><legend>出征编队</legend><div class="wild-units"></div><label>阵型 <select class="wild-form"></select></label><div class="wild-team"><label>出征队伍 <select class="wild-squad"></select></label><button type="button" data-do="teams">管理队伍</button></div>
    <label>野战方式 <select class="wild-mode"><option value="classic">经典自动</option><option value="grid">九宫 · 自动指挥</option></select></label>
    <p class="wild-grid-tip" hidden>我军按所选阵型站位，抵达后自动轮换三将、满怒放绝技。单人讨伐、协攻与约战生效，截击玩家仍走经典战斗。归营后可在战果与兑换中回看。</p>
    <label>行动 <select class="wild-intent"><option value="attack">讨伐 · 抢先接战</option><option value="assist">协攻精锐</option><option value="intercept">截击争夺部队</option></select></label><select class="wild-other" aria-label="要截击的部队" hidden></select></fieldset>
    <section class="wild-rally" aria-label="双军约战"><h3>双军约战</h3>
    <label>好友约战码 <input class="rally-code" inputmode="numeric" maxlength="6" placeholder="6 位数字"></label> <button data-do="locate">查找约战</button>
    <p class="rally-info"></p><p class="rally-times"></p><button data-do="invite">按此编队约朋友</button>
    <button data-do="copy" hidden>复制约战码</button><button data-do="cancel" hidden>撤回并退粮</button><button data-do="join" hidden>应约并出发</button></section>
    <p class="wild-route"></p><button class="wild-launch" data-do="launch">出征</button> <button data-do="camp">前往军营</button>
    <p class="wild-msg" role="status"></p><div class="wild-marches"></div></section></div>
    <details class="wild-ledger"><summary>战果与兑换</summary><p class="wild-balance"></p><button data-do="iron">4 锻铁换 100 石料</button> <button data-do="tokens">3 信物换 1 精英券</button><ol></ol><button data-do="report">打开最近的野战回放</button></details><details><summary>战区动向</summary><ul class="wild-events"></ul></details></div>`;
  document.body.append(dialog);
  const q=s=>dialog.querySelector(s),unitInputs={};
  const options=(el,items)=>el.replaceChildren(...items.map(([id,name])=>new Option(name,id)));
  for(const id of b.unitIds){
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='number';input.min='0';input.step='1';input.inputMode='numeric';input.dataset.unit=id;label.append(b.unitTypes[id].name,input);q('.wild-units').append(label);unitInputs[id]=input;
  }
  options(q('.wild-form'),Object.entries(b.formations).map(([id,v])=>[id,v.name]));
  const squad=q('.wild-squad');
  const mode=()=>q('.wild-mode').value==='grid'?['grid']:[];
  const selectedTeam=()=>squad.value===''?[]:game.expeditionTeams()[Number(squad.value)]||[];
  function refreshTeams(){
    const teams=game.expeditionTeams(),prior=squad.value;
    const rows=teams.flatMap((ids,slot)=>ids&&!game.field.busy(ids)?[[String(slot),'队伍 '+(slot+1)+' · '+ids.map(id=>game.heroes[id].name).join('、')]]:[]);
    const key=JSON.stringify(rows);
    if(squad.dataset.teams===key)return;
    squad.dataset.teams=key;
    options(squad,[['','请选择队伍'],...rows]);
    squad.value=rows.some(([id])=>id===prior)?prior:rows[0]?.[0]||'';
    if(squad.value!==prior)fillWild();
  }
  let world=null,zone='west',selected='',frame,ready=false,timer,loading=false,again=false,busy=false,validQuote='',session=0;
  function fillWild(){
    if(!b.large)return;
    const preset=game.state.loadouts[squad.value],stock=game.field.available()
    let left=game.commandLimit(selectedTeam())
    for(const k of b.unitIds){
      const n=Math.min(stock[k],preset?.army[k]??left,left)
      unitInputs[k].value=n;left-=n
    }
    if(preset)q('.wild-form').value=preset.formation
  }
  squad.addEventListener('change',fillWild)
  const army=()=>Object.fromEntries(b.unitIds.map(k=>[k,Math.max(0,Math.floor(Number(unitInputs[k].value)||0))]));
  const opponent=()=>q('.wild-intent').value==='intercept'?(q('.wild-other').value||null):null;
  const signature=()=>JSON.stringify([army(),opponent()]);
  const send=(type,data={})=>frame?.contentWindow?.postMessage({channel:'wild-v1',type,...data},location.origin);
  const now=()=>game.clockNow();
  const chosen=()=>world?.nodes.find(n=>n.id===selected);
  function draw(){
    if(!world||!dialog.open)return;
    const nodes=world.nodes.filter(n=>zone==='all'||n.zone===zone);
    if(!nodes.some(n=>n.id===selected))selected=nodes[0]?.id||'';
    const n=chosen(),t=now(),h=game.state.hunt||{};
    q('.wild-zones').replaceChildren(...[{id:'all',name:'全图'},...world.zones].map(z=>{
      const el=button(z.name,'zone',z.id);el.setAttribute('aria-pressed',String(z.id===zone));return el;
    }));
    q('.wild-list').replaceChildren(...nodes.map(v=>{
      const el=button(tiers[v.tier]+' · '+v.name+'　'+states[v.status]+(v.until?' '+secs(v.until,t)+'秒':''),'node',v.id);
      el.title=v.name+' · 守军 '+v.hp+' / '+v.max;el.dataset.tier=v.tier;el.setAttribute('aria-pressed',String(v.id===selected));return el;
    }));
    const rumors=q('.wild-rumor');rumors.replaceChildren();
    for(const z of world.zones.filter(z=>!z.visible&&(zone==='all'||z.id===zone))){
      const waiting=world.scouts[z.id]?.ready>t;
      const el=button(waiting?z.name+' · 斥候 '+secs(world.scouts[z.id].ready,t)+' 秒后回报':'侦察'+z.name+' · 5 秒', 'scout',z.id);
      el.disabled=waiting||busy;rumors.append(el);
    }
    q('.wild-news').textContent=world.news;
    q('.wild-badge').textContent=n?tiers[n.tier]+' · '+states[n.status]+(n.until?' · '+secs(n.until,t)+' 秒':''):'未探明';
    q('.wild-name').textContent=n?.name||'派斥候查探';
    q('.wild-guard').textContent=n?'守军 '+n.hp+' / '+n.max+' · '+b.formations[n.formation].name+' · '+b.unitIds.filter(k=>n.defenders[k]).map(k=>b.unitTypes[k].short+n.defenders[k]).join('／')+'。建议兵力 '+Math.max(6,Math.ceil(Math.min(n.hp,n.tier==='boss'?(b.large?10000:16):n.max)*1.4))+' 人，'+counters[n.terrain]+(n.tier==='boss'?'。每次至多接战 '+(b.large?10000:16)+' 人，个人累计贡献 '+n.contribution+(n.deadline?'，撤离倒计时 '+secs(n.deadline,t)+' 秒':''):''):'斥候回报后可查看准确位置、敌军阵列和来军。';
    for(const k of b.unitIds){unitInputs[k].max=game.field.available()[k];unitInputs[k].title='可用 '+game.field.available()[k];}
    q('.wild-loot').textContent=!n?'':n.tier==='common'?('清剿补给 '+n.reward.food+' 粮、'+n.reward.wood+' 木'+(n.reward.recruits?'，另补最多 '+n.reward.recruits+' 名新兵。':'，强军清理低阶目标收益降低。')):n.tier==='elite'?'协攻按伤害分得锻铁、木材与石料。':'首领信物按贡献分配，尾刀额外获得 1 枚。';
    q('[data-do=iron]').disabled=busy||(h.iron||0)<4;q('[data-do=tokens]').disabled=busy||(h.tokens||0)<3;
    const intent=q('.wild-intent'),other=q('.wild-other'),prior=other.value;
    for(const opt of intent.options)opt.disabled=opt.value!=='attack'&&n?.tier!=='elite';
    if(intent.selectedOptions[0]?.disabled)intent.value='attack';
    const rivals=world.marches.filter(m=>m.node===selected&&!m.mine&&m.phase!=='return');
    options(other,rivals.map(m=>[m.id,'第 '+m.no+' 路军 · '+phases[m.phase]]));
    if(rivals.some(m=>m.id===prior))other.value=prior;
    other.hidden=intent.value!=='intercept';
    refreshTeams();
    q('.wild-grid-tip').hidden=!mode().length;
    const a=army(),size=b.total(a),p=n?.preview,ids=selectedTeam();
    const conflict=b.large?game.field.busy(ids)||(Object.values(h.reservations||{}).some(p=>p.node===selected)?'已有部队前往该营':''):h.active?'我军在外，归营后可再次出征':game.state.mission?'现有出征尚未归营':'';
    const hint=conflict||(!n?'等待斥候回报':n.status==='cooldown'?'等待守军刷新':size<b.MIN_TROOPS?'至少编入 '+b.MIN_TROOPS+' 名士兵':size>game.commandLimit(ids.map(Number))?'超过统兵上限':b.unitIds.some(k=>a[k]>game.field.available()[k])?'超过可用兵数':ids.length!==3?'请先选择三人出征队伍':p.cost>game.state.wallet.food?'行粮不足':intent.value==='intercept'&&!other.value?'当前没有可截击的部队':intent.value==='attack'&&n.owner?'已被锁定，精锐可协攻或截击':'');
    const r=world.rally,waiting=r?.waiting,own=r?.member,matching=r?.node===selected;
    q('.rally-info').textContent=r?((waiting?'约战码 '+r.code+' · '+secs(r.expires,t)+' 秒内有效':'双军已应约')+' · '+(world.nodes.find(v=>v.id===r.node)?.name||'营地')):'按当前编队预留行粮，好友凭码应约后两队同时出发。五分钟无人应约将自动退粮。';
    q('.rally-times').textContent=rallyLines(r,t).concat(waiting&&!own&&matching&&p?'我军预计行程 '+Math.ceil(p.travel/1000)+' 秒':[]).join('　');
    q('[data-do=invite]').hidden=!!own||!!(waiting&&matching);
    q('[data-do=invite]').disabled=!n?.canRally||!!hint||busy||validQuote!==signature();
    q('[data-do=locate]').disabled=busy||(b.large?Object.values(h.reservations||{}).some(p=>p.rally):!!h.active);
    q('[data-do=copy]').hidden=!(waiting&&r.host);
    q('[data-do=cancel]').hidden=!(waiting&&r.host);
    q('[data-do=join]').hidden=!(waiting&&!own&&matching);
    q('[data-do=join]').disabled=!!hint||!n?.canRally||busy||validQuote!==signature();
    q('.wild-route').textContent=p?game.commandText(ids.map(Number))+' · 预计 '+p.travel/1000+' 秒 · 路程 '+p.distance+' 里 · 行粮 '+p.cost+' / 库存 '+game.state.wallet.food+'。'+(p.risks.length?'沿途警戒：'+p.risks.join('、'):'沿途未发现精锐警戒')+'。'+(hint||'可出征'):'';
    q('.wild-launch').disabled=busy||!!hint||validQuote!==signature();q('.wild-launch').textContent=intent.value==='intercept'?'出发截击':intent.value==='assist'?'出发协攻':'出征讨伐';
    q('.wild-marches').textContent=world.marches.filter(m=>m.mine||m.node===selected).map(m=>(m.mine?(m.slot>=0?'队伍 '+(m.slot+1):'我军'):'第 '+m.no+' 路军')+' · '+(world.nodes.find(v=>v.id===m.node)?.name||'野外')+' · '+phases[m.phase]+' · '+secs(m.due,t)+' 秒').join('　');
    q('.wild-balance').textContent='锻铁 '+(h.iron||0)+' · 首领信物 '+(h.tokens||0)+'。今日足额奖励剩余 '+world.fullRewards+' / 3 次，之后按四分之一计算，含参与保底。';
    const list=(sel,items)=>q(sel).replaceChildren(...items.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));
    list('.wild-ledger ol',(h.history||[]).map(e=>e.text+'　'+Object.entries(e.reward).filter(([,v])=>v>0).map(([k,v])=>resources[k]+' +'+v).join(' · ')+(e.losses?'　损兵 '+b.total(e.losses):'')));
    list('.wild-events',world.events.map(e=>e.text));
    q('[data-do=report]').disabled=!game.state.reports.some(r=>r.wild);
    if(ready)send('world',{world,selected,zone,focus:focus[zone],path:p?.path||[]});
  }
  async function poll(){
    if(!dialog.open||!game.cloud)return;
    if(loading){again=true;return;}loading=true;
    const gen=session,key=signature(),a=army(),other=opponent();
    try{
      const before=game.cloudRevision;const data=await transact(()=>game.wildView(a,other));if(gen!==session)return;
      world=data;validQuote=key;if(before!==game.cloudRevision)refreshGame();draw();
      if(key!==signature())again=true;
    }catch{if(gen===session){validQuote='';q('.wild-launch').disabled=true;q('.wild-msg').textContent='军情同步中断，正在重试。';}}
    finally{if(session===gen){loading=false;if(again){again=false;void poll();}}}
  }
  async function command(op,...args){
    if(busy)return;busy=true;q('.wild-launch').disabled=true;
    try{q('.wild-msg').textContent=await transact(()=>game[op](...args));refreshGame();}
    catch{q('.wild-msg').textContent='指令未确认，请刷新军情。';}
    finally{busy=false;await poll();
      if(op==='wildLocate'&&world?.rally?.code===args[0]){q('.wild-intent').value='attack';selectNode(world.rally.node);}
    }
  }
  function open(){
    if(dialog.open)return;
    q('.wild-tile').hidden=true;
    session++;loading=false;again=false;world=null;ready=false;validQuote='';dialog.showModal();
    q('.wild-gate').hidden=!!game.cloud;q('.wild-body').hidden=!game.cloud;
    if(!game.cloud)return;
    q('.wild-launch').disabled=true;q('.wild-loading').hidden=false;q('.wild-msg').textContent='';
    let slots=b.large?3000:18;for(const k of b.unitIds){const amount=Math.min(slots,game.field.available()[k]);unitInputs[k].value=amount;slots-=amount;}
    refreshTeams();fillWild();
    frame=document.createElement('iframe');frame.title='三国讨寇地图';frame.src='./shudao/index.html?wild=1';q('.wild-map').prepend(frame);
    sessionStorage.setItem('wild-open','1');void poll();timer=setInterval(poll,2000);
  }
  dialog.addEventListener('close',()=>{session++;clearInterval(timer);frame?.remove();frame=null;sessionStorage.removeItem('wild-open');});
  dialog.addEventListener('input',e=>{if(e.target.matches('fieldset input,fieldset select')){validQuote='';draw();void poll();}});
  function clearCell(){q('.wild-tile').hidden=true;send('clear-cell');}
  function selectNode(id){const n=world?.nodes.find(n=>n.id===id);if(n){clearCell();selected=id;if(zone!=='all')zone=n.zone;draw();void poll();}}
  dialog.addEventListener('click',e=>{
    const el=e.target.closest('button');if(!el)return;
    if(el.dataset.node)return selectNode(el.dataset.node);
    if(el.dataset.zone){clearCell();zone=el.dataset.zone;draw();return;}
    if(el.dataset.scout)return void command('wildScout',el.dataset.scout);
    const action=el.dataset.do;
    if(action==='close')dialog.close();
    if(action==='teams'){dialog.close();return teams();}
    if(action==='cloud'){sessionStorage.setItem('wild-open','1');chooseCloud(true);}
    if(action==='plus'||action==='minus')send('zoom',{step:action==='plus'?1:-1});
    if(action==='full'){clearCell();zone='all';draw();send('zoom',{step:0});}
    if(action==='copy'){navigator.clipboard?.writeText(world.rally.code).then(()=>q('.wild-msg').textContent='约战码已复制').catch(()=>q('.wild-msg').textContent='约战码 '+world.rally.code);return;}
    if(action==='cancel'&&world.rally)return void command('wildCancel',world.rally.code);
    if(action==='locate'){
      const code=q('.rally-code').value.trim();if(/^\d{6}$/.test(code))void command('wildLocate',code);else q('.wild-msg').textContent='请输入 6 位约战码';return;
    }
    if((action==='invite'||action==='join')&&chosen()&&!el.disabled){
      const party=[selected,chosen().generation,army(),q('.wild-form').value,selectedTeam()];
      return void (action==='invite'?command('wildInvite',...party,...mode()):command('wildJoin',...party,world.rally.code,...mode()));
    }
    if(action==='launch'&&chosen()&&!el.disabled)void command('wildDispatch',selected,chosen().generation,army(),q('.wild-form').value,selectedTeam(),q('.wild-intent').value,opponent(),...mode());
    if(action==='camp'){dialog.close();camp();}
    if(action==='iron'||action==='tokens')void command('wildTrade',action);
    if(action==='report'){const i=game.state.reports.findIndex(r=>r.wild);if(i>=0){dialog.close();report(i);}}
  });
  window.addEventListener('message',e=>{
    if(!frame||e.source!==frame.contentWindow||e.origin!==location.origin||e.data?.channel!=='wild-v1')return;
    if(e.data.type==='ready'){ready=true;q('.wild-loading').hidden=true;draw();}
    if(e.data.type==='terrain'){
      const tile=q('.wild-tile');tile.textContent=e.data.name+'　'+e.data.col+' · '+e.data.row;tile.hidden=false;
    }
    if(e.data.type==='select')selectNode(e.data.id);
    if(e.data.type==='error')q('.wild-loading').textContent='地形未加载，可用下方怪点列表出征。';
  });
  document.addEventListener('click',e=>{if(e.target.closest('[data-wild-open]'))open();});
  document.getElementById('open-wilds').disabled=false;
  if(sessionStorage.getItem('wild-open')==='1')open();
  return {open};
}

