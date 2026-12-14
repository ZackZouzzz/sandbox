export const crossingBoatGeo=[116.88,30.46];
export const crossingRoutes={
  landing:{name:'先取渡口',site:'chaisang-woods',objective:'夺下柴桑林地的渡头',effect:'夺下渡头后，横江守军撤走约六分之一兵力，均为火船工兵。'},
  stores:{name:'先保粮道',site:'wujun-fields',objective:'驱走吴郡粮田的劫粮队',effect:'护住粮道后，横江守军兵力不变，我军在决战全程获得 18% 攻击加成。'}
};
export function crossingBrief(state){
  const chapter=state.crossing,route=crossingRoutes[chapter?.route];
  if(!chapter)return {step:'scout',detail:'江东来报，横江江面出现成排空船。派斥候沿岸查探。'};
  if(!route)return {step:'choose',detail:'斥候回报：火船将在第二回合顺流而下。先占渡头可以削减敌军，先护粮道可以增强我军。'};
  if(chapter.cleared)return {step:'clear',route,detail:'渡头已换上我军旗号。粮船每分钟运回 12 粮，最多积存 5 船，在领地补给中领取。'};
  const secured=Object.hasOwn(state.territory,route.site);
  return {step:secured?'final':'advance',route,target:secured?'huochuan':route.site,
    detail:secured?route.effect+' 弓兵满三分之一可截火，或用四分之一工兵断缆。':route.objective+'。'+route.effect};
}
export function crossingTarget(state,id,target){
  if(id!=='huochuan'||crossingBrief(state).step!=='final')return target;
  const route=state.crossing.route;
  const withdrawn=Math.round(target.troops*14/88);
  if(route==='landing')return {...target,crossingRoute:route,troops:target.troops-withdrawn,defenders:{...target.defenders,engineer:target.defenders.engineer-withdrawn}};
  return {...target,crossingRoute:route,supplyAttack:.18};
}
export function crossingReport(m){
  if(!m?.crossing)return '';
  const route=crossingRoutes[m.crossing.route];
  if(m.crossing.stage==='advance')return route.objective+(m.outcome==='win'?'成功。'+route.effect:'未成，归营后可补兵再战。');
  return route.effect+(m.outcome==='win'?' 横江解围，运粮船恢复通行。':' 援助仍在，下次出征可继续使用。');
}
export function crossingFreight(chapter,now,claim){
  if(!chapter?.cleared)return 0;
  const periods=Math.floor((now-chapter.collected)/60000);
  if(periods<1)return 0;
  if(claim)chapter.collected=periods>=5?now:chapter.collected+periods*60000;
  return Math.min(5,periods)*12;
}

export function crossingPanel(state){
  const b=crossingBrief(state),titles={scout:'江面疑云',choose:'选择进军路线',advance:b.route?.objective,final:'决战横江',clear:'横江通航'};
  const actions=b.step==='scout'?[['scout','派斥候探江']]:b.step==='choose'?
    [['landing','先取渡口 · 撤走敌方工兵'],['stores','先保粮道 · 增强我军攻击']]:
    b.step==='clear'?[['supply','领取领地补给']]:[['go',b.step==='advance'?'前往'+(b.route.site==='chaisang-woods'?'柴桑渡头':'吴郡粮道'):'前往横江布阵']];
  const detail=b.step==='choose'?b.detail+' '+Object.values(crossingRoutes).map(r=>r.effect).join(' ')+' 军令一经选定，本章沿此路进军。':b.detail;
  return {...b,title:titles[b.step],detail,actions};
}
