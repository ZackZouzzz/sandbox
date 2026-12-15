export const waterSites={
  'ford-bridge':{road:'bridge',name:'架桥夺渡',kind:'渡口军情',region:'central',geo:[112.04,32.18],enemy:'汉水拒渡军',troops:23,formation:'square',march:8500,loot:{stone:52},defenders:{spear:13,horse:3,engineer:4,bow:3},
    tip:'带至少 4 工兵架桥，首回合我军命中威力提高 40%；缺少工兵时涉水出击，威力降低 20%。胜得 52 石。'},
  'ford-hold':{road:'pickets',name:'列枪守埠',kind:'渡口军情',region:'central',geo:[112.46,31.85],enemy:'突渡骑队',troops:27,formation:'wedge',march:7000,loot:{food:68},defenders:{spear:4,horse:16,engineer:3,bow:4},
    tip:'选方圆阵，前两回合各自开局仍有 8 长矛兵时，守军该回合命中威力降低 35%。想守两回合，可多带几名长矛兵。胜得 68 粮。'},
  'river-skiffs':{road:'skiffs',name:'轻舟抢滩',kind:'水路军情',region:'east',geo:[117.69,31.57],enemy:'滩头船匠营',troops:17,formation:'wedge',march:10000,loot:{food:48},defenders:{spear:2,horse:2,engineer:10,bow:3},
    tip:'全队至多 22 人且至少 6 弓兵，可走浅汊，去程减半、首回合我军命中威力提高 45%。增兵可强攻，但会失去轻舟优势。胜得 48 粮。'},
  'river-cargo':{road:'boarding',name:'截取辎船',kind:'水路军情',region:'east',geo:[118.35,31.33],enemy:'辎船护卫',troops:29,formation:'crane',march:10500,loot:{wood:35},defenders:{spear:11,horse:2,engineer:10,bow:6},
    tip:'发兵时配齐 6 弓兵、4 工兵，可在第二回合发动接舷合击，命中威力提高 30%。胜得 35 木，配齐船队另得 30 木。'}
};
export function waterPlan(site,army,formation){
  const unit=site.scale||1;
  let met,crew;
  switch(site.road){
  case 'bridge':
    met=army.engineer>=4*unit;crew='工兵 '+army.engineer+'/'+4*unit;
    return {met,crew,label:met?'架桥突击':'涉水受阻',first:1,last:1,side:'ally',percent:met?40:-20};
  case 'pickets':
    met=army.spear>=8*unit&&formation==='square';crew='长矛兵 '+army.spear+'/'+8*unit+' · '+(formation==='square'?'已选方圆阵':'需选方圆阵');
    return {met,crew,label:'渡头枪垒',first:1,last:2,side:'enemy',percent:met?-35:0};
  case 'skiffs':{
    const n=Object.values(army).reduce((a,b)=>a+b,0);
    met=n<=22*unit&&army.bow>=6*unit;crew='全队 '+n+'/'+22*unit+' · 弓兵 '+army.bow+'/'+6*unit;
    return {met,crew,label:'轻舟先射',first:1,last:1,side:'ally',percent:met?45:0,travel:met?.5:1};
  }
  case 'boarding':
    met=army.engineer>=4*unit&&army.bow>=6*unit;crew='弓兵 '+army.bow+'/'+6*unit+' · 工兵 '+army.engineer+'/'+4*unit;
    return {met,crew,label:'接舷合击',first:2,last:2,side:'ally',percent:met?30:0,wood:met?(site.scale?300:30):0};
  default:return null;
  }
}
// Start from the troops actually in camp. Never borrow troops or change the officer seats.
export function waterLineup(site,units,formation,limit=Infinity){
  const plans={
    bridge:[32,[['engineer',8],['spear',8]],['engineer','bow','spear','horse']],
    pickets:[36,[['spear',14],['bow',6]],['spear','horse','bow','engineer']],
    skiffs:[22,[['bow',9],['spear',5]],['bow','horse','spear','engineer']],
    boarding:[40,[['bow',9],['engineer',7]],['engineer','bow','spear','horse']]
  };
  const [cap,minimum,fill]=plans[site.road],army={spear:0,horse:0,engineer:0,bow:0};
  let left=Math.min(limit,cap*(site.scale||1));
  function add(k,count){
    const n=Math.min(units[k]-army[k],count,left);army[k]+=n;left-=n;
  }
  for(const [k,n] of minimum)add(k,n*(site.scale||1));
  for(const k of fill)add(k,left);
  return {army,formation:site.road==='pickets'?'square':formation};
}
export function waterPreview(site,army,formation,pact,baseLoot){
  if(Object.values(army).some(n=>!Number.isInteger(n)||n<0))return '请填入有效兵数后查看战法预估。';
  const p=waterPlan(site,army,formation);
  const turn=p.first===2?'第 2 回合':p.last===2?'前两回合':'首回合';
  const change=p.percent?(p.side==='ally'?'我军':'守军')+'命中威力 '+(p.percent>0?'+':'')+p.percent+'%':'无战法加成';
  const seconds=Math.round(site.march*(p.travel||1)*(1-(pact?.travel||0)))/1000;
  const spoils=baseLoot?Object.entries(baseLoot).map(([k,n])=>({food:'粮',wood:'木',stone:'石'}[k]||k)+' '+(n+(k==='wood'?(p.wood||0):0))).join('、'):'';
  return p.crew+'。'+turn+' · '+p.label+'，'+change+'。'+('预计去程 '+seconds+' 秒。')+(spoils?'预计胜利战利品 · '+spoils+'。':'')+(p.wood?'胜利可额外收回 '+p.wood+' 木。':'');
}
export function waterHit(e){
  if(e.veteran||e.delta===undefined)return e.label+' · '+e.crew+' · 命中威力 '+(e.percent>0?'+':'')+e.percent+'%';
  const side=e.side==='ally'?'敌军':'我军';
  const change=e.delta===0?'减员人数未变':(e.delta>0?'多损失 ':'少损失 ')+Math.abs(e.delta)+' 人';
  return e.label+'（'+e.crew+'，'+(e.met?'达标':'未达标')+'）· '+side+change;
}
export function waterResult(r){
  const events=r.rounds.map((turn,i)=>{
    const e=turn.water;if(!e)return '';
    return '第 '+(i+1)+' 回合 '+waterHit(e);
  }).filter(Boolean);
  if(!events.length)events.push('战斗在战法回合前结束。');
  const rewards=Object.entries(r.loot||{}).map(([k,n])=>({wood:'木材',stone:'石料',food:'粮草'}[k]||k)+' +'+n).join('、');
  return events.join('。')+'。'+(r.road.crew?'出发编队 · '+r.road.crew+'。':'')+(r.grid?'':'减员差额按同次命中移除本战法计算。')+(rewards?'归营所得 '+rewards+(r.road.wood?'（含接舷额外 '+r.road.wood+' 木）':'')+'。':'本场无胜利物资。');
}

