import officers from '../data/officers.json';
import {officerBonds,unitSpecialties,describeEffect} from '../core/systems/battle-strategy';
import {skillPower} from '../core/systems/stars';
const names = {normal:'乡里访贤',elite:'精英招募'};
const grades=['常备','精英','名将'];
const sections={draw:'招募',duty:'军务发券',catalog:'点将图鉴',shop:'试玩商店'};
let section='draw',pool='normal',selected=0,filter='全部',pending=null;
export function resetRecruitmentView(){section='draw';pending=null;}
const choice=(label,action,disabled=false,extra='')=>'<button type="button" class="btn secondary" data-recruit="'+action+'" '+(disabled?'disabled ':'')+extra+'>'+label+'</button>';
export function skillList(hero,level,rank=1,stars=1){
  const [specialty]=unitSpecialties([hero]),bonds=officerBonds(hero.asset);
  const entry=(bond)=>bond.name+' · '+describeEffect(bond.effect)+'（可联手：'+officers.filter(h=>h.asset!==hero.asset&&bond.members.includes(h.asset)).map(h=>h.name).join('、')+'）';
  const strategy='<div class="strategy-bonds"><small>'+(specialty?'兵种专精 · '+describeEffect(specialty)+'。同兵种专精不叠加。':'')+'</small>'+
    bonds.map(bond=>'<small>'+entry(bond)+'</small>').join('')+'</div>';
  return strategy+ (hero.role?'<p class="hint"><strong>'+hero.role+'</strong> · '+hero.roleHint+'</p>':'')+'<div class="officer-skills">'+hero.skills.map(s=>{
    const value=skillPower(s,rank,stars);
    return '<article class="'+(s.unlock>level?'locked':'')+'"><small>'+s.unlock+' 级 · '+(s.unlock>level?'待解锁':'已解锁')+'</small><strong>'+(s.ultimate?'专属 · ':'')+s.name+'</strong><p>'+s.description.replace(s.amount+'%',value+'%')+'</p>'+
      (s.ultimate?'<p>'+s.lore+' · '+s.source+'</p><button type="button" class="btn secondary" data-preview-ultimate="'+s.ultimate+'">预览专属大招</button>':'')+'</article>';
  }).join('')+'</div>';
}
export function updateClock(state,now){
  const el=document.getElementById('recruit-clock');
  if(!el)return;
  const seconds=Math.max(0,Math.ceil((state.recruit.cursor+3600000-now)/1000));
  el.textContent=Math.floor(seconds/60)+'分 '+String(seconds%60).padStart(2,'0')+'秒';
}
export function recruitmentView(g,media){
  const {heroes,state}=g, r=state.recruit, elite=pool==='elite';
  const h=heroes[selected], owned=state.owned.includes(selected), tickets=state.wallet[elite?'elite':'orders'];
  const current=g.probabilities(pool,r.pity[pool]), base=g.probabilities(pool,0);
  const receipt=r.results.length?r.results:state.lastDraw?[state.lastDraw]:[];
  const last=receipt.at(-1), art=last?heroes[last.index]:heroes[elite?0:3];
  const balances='<div class="recruit-wallet"><span>普通券 <b>'+state.wallet.orders+'</b></span><span>精英券 <b>'+state.wallet.elite+'</b></span><span>招贤印 <b>'+r.seals+'</b></span></div>';
  const results=receipt.length?'<div class="receipt">'+receipt.map(x=>{const hero=heroes[x.index];
    const shards=x.shards===undefined?'':x.shards?'专属碎片 +'+x.shards+' ／ ':'满星碎片已集齐 ／ ';
    const cloth=x.cloth??({常备:1,精英:4,名将:12})[hero.grade];
    const reward=x.duplicate?shards+'粮 +45／衣纹 +'+cloth:'新入册';
    return '<button class="receipt-hero" data-inspect-hero="'+x.index+'">'+hero.name+' · '+hero.grade+' <small>'+reward+'</small></button>';
  }).join('')+'</div>':'';
  const pools=Object.keys(names).map(id=>'<button data-recruit="pool" data-value="'+id+'" aria-pressed="'+(id===pool)+'">'+names[id]+'</button>').join('');
  const day=r.daily;
  const options=heroes.map((x,i)=>filter==='全部'||filter===x.faction?'<option value="'+i+'" '+(selected===i?'selected':'')+'>'+x.name+' · '+x.faction+' · '+x.grade+(state.owned.includes(i)?'（已入册）':'')+'</option>':'').join('');
  const record=g.heroRecord(selected);
  const summary=owned?'已入册 · '+record.stars+' 星 · 碎片 '+record.shards:'未入册';
  const tabs='<nav class="recruit-sections" aria-label="招贤馆栏目">'+Object.entries(sections).map(([id,label])=>
    '<button type="button" id="recruit-section-'+id+'" data-recruit="section" data-value="'+id+'" aria-pressed="'+(section===id)+'">'+label+'</button>').join('')+'</nav>';
  const confirmation=pending?'<div class="exchange-confirm"><p>'+pending.label+'</p>'+choice('确认兑换','confirm')+choice('取消','cancel')+'</div>':'';
  const picker='<select aria-label="选择图鉴武将" id="catalog-officer">'+options+'</select>';
  const draw=()=>'<div class="pool-tabs">'+pools+'</div>'+
    '<div class="pool-cover">'+media.image(media.portraits[art.asset],art.faction,'pool-portrait')+'<div><small>'+(last?'最近招募':art.faction+' · '+art.grade)+'</small><h2>'+art.name+'</h2><p>'+art.skills[0].name+'</p></div></div>'+
    '<p class="hint">当抽 · '+grades.map((x,i)=>x+' '+current[i]+'%').join(' ／ ')+'</p><p class="hint">距'+(elite?'名将':'精英及以上')+'保底最多 '+((elite?80:20)-r.pity[pool])+' 抽</p>'+
    '<div class="pool-actions">'+choice('招募一次 · 1 券','single',tickets<1)+choice('招募十次 · 10 券','ten',tickets<10)+'</div>'+results+
    '<details class="hall-section"><summary>概率与奖励说明</summary><p>基础概率（常备／精英／名将） '+base.join('%／')+'%。同品质等概率。十连按十次单抽依次结算。'+(elite?'80 抽名将保底；长期含保底名将约 2.50%。每抽另得一印。':'20 抽精英及以上保底；长期含保底精英及以上约 10.61%。')+'</p><p>首次获得武将为 1 星。重复获 10 枚专属碎片，2 至 5 星依次需 10／20／30／50 枚。另得 45 粮、1／4／12 衣纹和未满级时的 10 战功；满星所需碎片集齐后，重复招募改发双倍衣纹。两池分别累计保底。</p></details>';
  const duty=()=>'<section class="hall-section"><h2>军务发券</h2><p>下张精英券 <b id="recruit-clock"></b> · 离线累计</p><p>今日收取资源 '+Math.min(day.production,2)+'/2 · 普通券 ×2 '+(day.paidProduction?'已发':'')+'</p><p>点兵 '+(day.trained?'✓':'○')+'　出征结算 '+(day.fought?'✓':'○')+' · 精英券 ×1 '+(day.paidTraining?'已发':'')+'</p></section>';
  const catalog=()=>'<section class="hall-section"><h2>点将图鉴 <small>'+state.owned.length+' / 20</small></h2><div class="faction-tabs">'+['全部','魏','蜀','吴','群'].map(f=>'<button data-recruit="filter" data-value="'+f+'" aria-pressed="'+(f===filter)+'">'+f+'</button>').join('')+'</div>'+
    picker+'<div class="officer-preview">'+media.image(media.portraits[h.asset],h.faction,'hero-art '+h.color)+'<div><strong>'+h.name+' · '+h.grade+'</strong><small>'+summary+' · 当抽概率 '+(current[grades.indexOf(h.grade)]/heroes.filter(x=>x.grade===h.grade).length).toFixed(3)+'%</small></div></div>'+
    skillList(h,owned?record.level:0,record.skill,record.stars)+choice('自选 '+h.name+' · 120 招贤印','seals-officer',owned||r.seals<120)+confirmation+'</section>';
  const shop=()=>'<section class="hall-section"><h2>试玩商店</h2><p>测试金 '+r.credit+' · 衣纹 '+r.cloth+'。仅消耗试玩余额。</p>'+
    (state.owned.length===20?'<p>图鉴已齐，继续招募将转化为重复奖励。</p>':'')+
    choice('精英券 ×6 · 6 测试金','credit-tickets',r.credit<6)+'<label for="shop-officer">兑换对象</label><select id="shop-officer" data-recruit-officer>'+
    heroes.map((hero,index)=>'<option value="'+index+'" '+(index===selected?'selected':'')+'>'+hero.name+' · '+hero.faction+'</option>').join('')+
    '</select>'+choice('点将 '+h.name+' · 18 测试金','credit-officer',owned||r.credit<18)+
    (r.cosmetics.includes('skin-'+h.asset)?choice('切换 '+h.name+' 金绶配色','cloth-skin'):choice('金绶配色 · 90 衣纹','cloth-skin',!owned||r.cloth<90)+choice('金绶配色 · 12 测试金','credit-skin',!owned||r.credit<12))+
    choice(h.faction+'军旗面 · '+(r.cosmetics.includes('flag-'+h.faction)?'切换':'30 衣纹'),'cloth-flag',r.cloth<30&&!r.cosmetics.includes('flag-'+h.faction))+
    confirmation+'</section>';
  return '<h1 class="hall-title">招贤馆</h1>'+tabs+balances+
    '<div id="recruit-section-content">'+({draw,duty,catalog,shop}[section]())+'</div>';
}
export function selectCatalog(value){selected=Number(value);pending=null;}
export function recruitAction(g,el){
  const a=el.dataset.recruit,v=el.dataset.value;
  if(a==='confirm'&&pending){const p=pending;pending=null;return g.exchange(p.item,p.index,p.currency);}
  pending=null;
  if(a==='section'&&Object.hasOwn(sections,v)){
    section=v;
    if(v==='catalog'&&filter!=='全部'&&filter!==g.heroes[selected].faction)filter='全部';
    return '';
  }
  if(a==='pool'){pool=v;return '';}
  if(a==='filter'){filter=v;if(v!=='全部'&&g.heroes[selected].faction!==v)selected=g.heroes.findIndex(h=>h.faction===v);return '';}
  if(a==='single'||a==='ten')return g.draw(pool,a==='ten'?10:1);
  if(a.includes('-')){const [currency,item]=a.split('-');pending={currency,item,index:selected,label:'兑换确认 · '+el.textContent};}
  return '';
}
