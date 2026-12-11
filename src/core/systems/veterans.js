import officers from '../../data/officers.json';
import {officerProfile} from './officer-profile';

export const interceptOrders={volley:'压弩营',fire:'断火船',wall:'破后垒'};
// Each row is a separate map encounter. Rosters are ordered spear, horse, engineer, bow.
const sites=[
 ['liangdao',4,'west','汉中西粮田','劫粮游骑','food',[105.5,33.7],'wedge',[4,16,3,5],'首回合骑兵突袭 +30%。长矛占三分之一可截停。'],
 ['chiying',4,'west','赤缨掠粮骑','赤缨骑督',null,[106.5,34.1],'wedge',[6,19,3,6],'第 2 回合回马再袭 +40%。届时仍有三分之一长矛兵即可截停。'],
 ['linkou',5,'west','秦岭林口','林口伏弩营','wood',[107.8,33.6],'crane',[6,4,4,26],'前两回合伏弩 +22%。当回合骑兵占三分之一即可破解。'],
 ['shuangshao',5,'west','双哨伏弩营','双哨弩尉',null,[108.6,34.1],'crane',[9,4,7,28],'首轮伏弩可用骑兵破解。第 2 回合拒马令我军命中威力 −30%，出发时工兵占四分之一可拆除。'],
 ['shoubu',6,'central','汉水桥头石场','汉水守埠军','stone',[111.7,31.55],'square',[34,4,8,10],'首轮桥栅令我军命中威力 −25%。工兵占四分之一可破栅。'],
 ['tiesuo',6,'central','铁索锁津营','锁津都尉',null,[112.9,31.6],'square',[40,6,8,12],'首轮锁江令我军命中威力 −30%。工兵占四分之一可拆索，也可用减伤将守过首轮。'],
 ['mengchong',7,'east','柴桑船材林','柴桑艨艟队','wood',[115.35,30.05],'wedge',[12,6,40,18],'第 2 回合接舷 +30%。弓兵克制船上工兵，适合先射。'],
 ['huochuan',7,'east','横江火船营','横江火船督',null,[116.55,30.1],'wedge',[16,8,42,22],'首轮举火，第 2 回合火攻 +40%。出发时弓兵占三分之一可截火，否则工兵占四分之一可减半。'],
 ['qishanlei',8,'west','祁山隘口石场','祁山重垒军','stone',[104.8,34.25],'square',[54,6,20,20],'前两回合外垒令我军命中威力 −28%，第 3 回合自行失效。'],
 ['shuanglei',8,'west','双垒轮戍军','轮戍营督',null,[105.35,34.75],'square',[61,8,23,24],'首两轮外垒减威 28%，工兵占四分之一可拆。第 3 回合仍有工兵与长矛可破内垒，否则该轮减威 35%。'],
 ['lunzhen',9,'east','淮南屯田','淮南轮阵军','food',[116.15,32.35],'crane',[39,35,18,40],'首轮雁行，第 2 回合起换方圆阵。可抢第一轮，也可把输出留到换阵后。'],
 ['poxiao',9,'east','合肥破晓营','张辽',null,[117.8,32.6],'wedge',[36,69,15,30],'张辽亲领。前两轮我军人数不少于敌军时，他可发动一次八百破晓，全军攻击 +26%。'],
 ['lianying',10,'east','濡须联营粮仓','濡须联营军','food',[117.45,31.25],'crane',[48,24,44,52],'第一轮弩射 +20%，第二轮接舷 +25%，第三轮起转方圆固守。'],
 ['sanying',10,'east','濡须三营都督','濡须都督',null,[118.3,30.9],'crane',[54,22,54,62],'首轮齐射 +30%，次轮火攻 +40%，第三轮结垒使我军减威 35%。出征可选一道截令，对应兵种至少占四分之一。']
];
export const veteranSites=Object.fromEntries(sites.map(([id,level,region,name,enemy,land,geo,formation,army,scouting])=>{
  const total=army.reduce((a,b)=>a+b),elite=!land;
  const target={name,enemy,region,level,geo,formation,troops:total,veteran:id,elite,scouting,
    kind:elite?'精英营寨':({food:'粮田',wood:'林地',stone:'矿场'})[land],
    defenders:{spear:army[0],horse:army[1],engineer:army[2],bow:army[3]},march:4000+level*1300,
    loot:land?{[land]:level*48}:{food:level*24,stone:level*12},
    ...(land?{land,yield:6*level+3}:{}),...(elite?{firstTickets:level<7?1:level<10?2:3}:{})};
  if(id==='poxiao'){
    const index=officers.findIndex(h=>h.name==='张辽');
    target.opposition=[officerProfile(index,{level:5,stars:1,skill:1,weapon:0})];
  }
  return [id,target];
}));
export const orderedTarget=(target,order)=>target?.veteran==='sanying'?{...target,order:Object.hasOwn(interceptOrders,order)?order:'volley'}:target;
export function roundFormation(t,turn){
  if((t.veteran==='lunzhen'&&turn>=2)||(['sanying','lianying'].includes(t.veteran)&&turn>=3))return 'square';
  return t.formation;
}
export function veteranMove(t,turn,start,live){
  const n=Object.values(start).reduce((a,b)=>a+b),left=Object.values(live).reduce((a,b)=>a+b);
  const hit=(label,side,percent,met=false,crew='按军令发动')=>({label,side,percent,met,crew,veteran:true});
  const counter=(label,side,power,met,crew)=>hit(label,side,met?0:power,met,crew);
  switch(t.veteran){
    case 'liangdao':case 'chiying':
      if(turn===(t.elite?2:1))return counter(t.elite?'回马再袭':'掠粮突袭','enemy',t.elite?40:30,live.spear*3>=left,'本轮长矛 '+live.spear+'/'+left);break;
    case 'shuangshao':
      if(turn===2)return counter('第二哨拒马','ally',-30,start.engineer*4>=n,'出发工兵 '+start.engineer+'/'+n);
      // The outer sentry uses the same opening volley as the ordinary garrison.
    case 'linkou':
      if(turn<=2)return counter('林口伏弩','enemy',22,live.horse*3>=left,'本轮骑兵 '+live.horse+'/'+left);break;
    case 'shoubu':case 'tiesuo':
      if(turn===1)return counter(t.elite?'铁索锁江':'桥栅拒渡','ally',t.elite?-30:-25,start.engineer*4>=n,'出发工兵 '+start.engineer+'/'+n);break;
    case 'mengchong':if(turn===2)return hit('艨艟接舷','enemy',30);break;
    case 'huochuan':
      if(turn===1)return hit('江上举火','enemy',0,false,'下回合火船抵达');
      if(turn===2){const bow=start.bow*3>=n,cut=start.engineer*4>=n;return hit('横江火攻','enemy',bow?0:cut?20:40,bow||cut,bow?'弓手截火':cut?'工兵断缆，火攻减半':'引船撞阵');}break;
    case 'qishanlei':case 'shuanglei':
      if(turn<=2)return counter('外垒','ally',-28,t.elite&&start.engineer*4>=n,t.elite?'出发工兵 '+start.engineer+'/'+n:'第 3 回合撤垒');
      if(turn===3&&t.elite)return counter('内垒','ally',-35,live.engineer>0&&live.spear>0,'本轮工 '+live.engineer+'、矛 '+live.spear);break;
    case 'lianying':case 'sanying':{
      if(turn>3)return;
      const [order,unit,label,side,power]=[['volley','horse','江岸齐射','enemy',t.elite?30:20],['fire','bow','中军火船','enemy',t.elite?40:25],['wall','engineer','后营结垒','ally',t.elite?-35:0]][turn-1];
      const chosen=t.elite&&(t.order||'volley')===order;
      return counter(label,side,power,chosen&&start[unit]*4>=n,chosen?interceptOrders[order]+' · 对应兵种 '+start[unit]+'/'+n:t.elite?'此营未截令':'联营军令');
    }
  }
}


export function veteranReviewLines(report,b){
  if(!report.rounds.some(r=>r.enemyFormation))return [];
  return report.rounds.map((r,i)=>{
    const changes=[],action=r.water;
    if(!i||r.enemyFormation!==report.rounds[i-1].enemyFormation)changes.push('敌阵 · '+b.formations[r.enemyFormation].name);
    if(action)changes.push(action.label+' · '+action.crew+' · '+(action.side==='ally'?'我方':'守军')+'命中威力 '+(action.percent>0?'+':'')+action.percent+'%');
    for(const e of r.effects||[])if(e.side==='enemy')changes.push(e.caster+'施放'+e.name);
    return changes.length?'第 '+(i+1)+' 回合　'+changes.join('，')+'。我方损 '+r.playersLost+'，敌方损 '+r.enemiesLost+'。':'';
  }).filter(Boolean);
}
