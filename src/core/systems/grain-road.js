import {waterSites,waterPlan,waterResult,waterPreview} from './waterfront';
export const districts={
  west:{gate:'jiange',name:'剑阁军情 · 汉中粮道',dispatch:'汉中粮车将过剑阁。'},
  central:{gate:'xiangyang',name:'襄阳军情 · 汉水渡口',dispatch:'汉水渡口告急，可架桥夺渡，也可布枪阵守埠。'},
  east:{gate:'hefei',name:'合肥军情 · 江东水路',dispatch:'江东两路船讯已到，可轻舟抢滩，也可合兵截船。'}
};
export function lastOrder(state,region){return region==='west'?state.roadDay:(state.waterDays?.[region]??-1);}
const escort='road-escort',relief='road-relief';
const grain=40,extraGrain=20,riders=4,merit=16;
export const roadDay=now=>Math.floor((now+8*3600000)/86400000);
export const roadSites={
  ...waterSites,
  [escort]:{road:'escort',name:'栈道护粮',kind:'粮道军情',region:'west',geo:[106.05,32.68],enemy:'劫粮弓手',troops:14,formation:'crane',march:6000,loot:{},defenders:{spear:2,horse:1,engineer:0,bow:11},
    tip:'敌阵有 11 名弓手，骑兵占优。胜后护回 '+grain+' 粮；编入至少 '+riders+' 骑可多带回 '+extraGrain+' 粮，随下一次农田收获到账。'},
  [relief]:{road:'relief',name:'迎击援军',kind:'粮道军情',region:'west',geo:[106.58,32.92],enemy:'山外援军',troops:27,formation:'square',march:10000,loot:{},defenders:{spear:17,horse:3,engineer:4,bow:3},
    tip:'敌阵有 17 名长矛兵，工兵占优。须带将出战。胜后每位上阵武将额外获得 '+merit+' 战功；粮车自行撤回，本次无护粮收成。'}
};
export function roadBrief(state,now,region='west'){
  const area=districts[region];
  if(!area||!state.campaign[area.gate])return null;
  const day=roadDay(now),active=state.mission,used=lastOrder(state,region)>=day;
  const report=state.reports.find(r=>r.road&&roadSites[r.targetId]?.region===region);
  let message=area.dispatch+'本区每日可选一路。';
  if(active&&roadSites[active.targetId]?.region===region)message=roadSites[active.targetId].name+'已出发，回营后可查看战报。';
  else if(used)message='本日军令已用。北京时间次日零点可再派队。';
  else if(active||state.hunt?.active)message='部队正在外执行任务，归营后可处理本区军情。';
  return {message,open:!active&&!state.hunt?.active&&!used,report,pending:region==='west'?state.roadGrain:0};
}
export function roadReceipt(site,army,won,formation){
  const plan=waterPlan(site,army,formation);
  if(plan)return {choice:site.road,grain:0,merit:0,crew:plan.crew,wood:won?(plan.wood||0):0};
  const bonus=site.road==='escort'&&army.horse>=riders*(site.scale||1);
  return {choice:site.road,grain:won&&site.road==='escort'?(grain+(bonus?extraGrain:0))*(site.scale?10:1):0,
    merit:won&&site.road==='relief'?merit:0,bonus:won&&bonus};
}
export function roadPreview(site,army,team,formation,pact,baseLoot){
  if(site.region!=='west')return waterPreview(site,army,formation,pact,baseLoot);
  const v=roadReceipt(site,army,true);
  if(v.choice==='escort')return '当前编入 '+army.horse+' 骑。胜后可护回 '+v.grain+' 粮。';
  return team.length?'当前 '+team.length+' 将参战。胜后每人额外 +'+v.merit+' 战功。':'请先选一名武将领军。';
}
export function roadResult(r){
  const v=r.road;
  if(!v)return '';
  if(waterSites[r.targetId])return waterResult(r);
  if(r.outcome!=='win')return '粮队撤回，本次未带回护粮或额外战功。';
  if(v.choice==='escort')return '护粮 '+v.grain+' 随农田收获。'+(v.bonus?'骑兵接应，多带回 '+(v.grain/3)+' 粮。':'');
  return '击退援军，每位上阵武将额外获得 '+v.merit+' 战功。';
}

