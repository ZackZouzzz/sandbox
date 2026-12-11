import {battleParties,castIdentity,battleCue,keyMoments,hitAccounting,matchingFrame,frameDuration,skillVisual,beats} from '../src/core/systems/battle-presentation';
import {route as wildRoute} from '../src/server/wilds/march';
import {rallyLines,jointLines} from '../src/core/systems/joint-report';
import {crossingBoatGeo,crossingPanel,crossingReport} from '../src/core/systems/jiangdong-crossing';
import {preparationStatus,availableArmy} from '../src/core/systems/preparation';
import {fireSkiffScene} from '../src/battlefield/fire-skiff';
import {redCharge} from '../src/battlefield/red-charge';
import {createRematch,encounterFor,chargeFrame,chargeResult,sampleSummary,redRow,redLosses,redDelta} from '../src/core/systems/rematch';
import {interceptOrders,veteranReviewLines,orderedTarget} from '../src/core/systems/veterans';
import {createLineupComparison,comparisonNote} from '../src/core/systems/lineup-comparison';
import {freight} from '../src/core/systems/convoy';
import {waterHit,waterLineup,waterSites} from '../src/core/systems/waterfront';
import {roadBrief,roadSites,roadResult,roadPreview,districts} from '../src/core/systems/grain-road';
import {theatreBounds,theatreImage,siteBuilding,frontField} from '../src/render/campaign-art';
import {initBattle} from '../src/core/battle';
import {createPractice,practiceSides,practiceLimit,practicePresets,trialOfficers,practiceReview,practiceLineup,practiceAnalysis} from '../src/core/systems/practice';
import {returnBrief} from '../src/core/systems/return-brief';
import {latestOfficerBattle,officerAwards} from '../src/core/systems/officer-ledger';
import {weeklyDraft,weeklyTroops} from '../src/core/systems/east-weekly';
import {weeklyView} from './weekly-view';
import {initGame} from '../src/core/game';
import {fillRoster,optimizeRoster} from '../src/core/systems/army-draft';
import {terrainFor,terrainRules,formationEdge,signed,activeEffects,openingHighlights} from '../src/core/systems/battle-strategy';
import {isCorridorDispatch} from '../src/core/systems/military-news';
import {shudaoSites} from '../src/core/systems/shudao';
import corridorAtlas from '../public/shudao-art/atlas.json';
import {tacticFor} from '../src/core/systems/garrison';

const unitKeys=['spear','horse','engineer','bow'];
const regionKeys=['west','central','east'];
const craft={drill:'演武',level:'升级',skill:'研习技能',forge:'锻造武器',star:'升星'};
let game,battle,save,dirty,online=false,offset=0,wild=null;
let page='city',region='west',target='chengdu-fields',formation='wedge',wildId='',intent='attack',intercept='';
let weeklyId=null,weeklyStart=null,weeklyLineup=null,weeklyEditing=false,weeklyReplay=null,weeklyOrigin='city';
let pool='normal',practice=null,reviewSide='ally',drillGrade='全部';
let reportStart=null,rate=1,firstReplay=false,impactReview=0;
let trainingPlan=null,identity=null,newsScope='town',newsStamp=null;
let redLab=null,redReport=null,redOrigin='heroes',clipStop=null;
let order='volley',roadDistrict=null,comparison,comparisonTrial=null,comparisonOther=null;
let musterIntel=false;
let expeditionSlot=null,editSlot=0,teamDraft=[],teamOrigin='heroes';
let convoy='',army={},team=[],hero=null,report=0,step=0,playing=false,campUnit='spear',facility='farm',pending=null,notice='';
const now=()=>Date.now()+(online?offset:0);
const card=(title,detail='',art='')=>({kind:'card',title,detail,art});
const btn=(title,op,...args)=>({kind:'button',title,op,args});
const group=(...buttons)=>({kind:'group',buttons});
const choices=(buttons,active)=>({kind:'choices',buttons,active});
const primary=(title,op,...args)=>({...btn(title,op,...args),primary:true});
const folio=(title,eyebrow,detail,art='',extra={})=>({kind:'folio',title,eyebrow,detail,art,...extra});
const names={food:'粮',wood:'木',stone:'石',elite:'精英券',orders:'普通券',troops:'兵'};
const price=o=>Object.entries(o||{}).map(([k,v])=>(names[k]||k)+' '+v).join(' · ');
const sec=t=>Math.max(0,Math.ceil((t-now())/1000));
const stat=()=>game.state;
const unitName=k=>battle.unitTypes[k].name;
const sTitle=r=>battle.reportTarget(r)?.name||r.opponent?.name||'野战';
const section=title=>({kind:'section',title});
function open(raw){
  dirty=false;save=raw||null;
  game=initGame({read:()=>save,write:s=>{save=s;dirty=true;}},false);
}
export function boot(raw){
  initBattle();battle=globalThis.SanguoBattle;practice=createPractice(battle);comparison=createLineupComparison(battle);comparisonTrial=null;open(raw);return update('tick',[]);
}
function roster(){
  for(const k of unitKeys)army[k]=Math.min(stat().units[k],army[k]||0);
  team=team.filter(h=>stat().owned.includes(h));
}
function resetArmy(){
  comparison.clear();musterIntel=false;order='volley';
  const teams=game.expeditionTeams();
  if(!teams[expeditionSlot])expeditionSlot=teams.findIndex(Boolean);
  team=teams[expeditionSlot]||game.orderedOfficers().slice(0,3);
  fillArmy();
}
function sameTeam(a,b){return Boolean(a&&b&&a.length===b.length&&a.every((id,i)=>id===b[i]));}
function selectedExpedition(){
  const saved=game.expeditionTeams()[expeditionSlot];
  return sameTeam(saved,team)?saved:null;
}
function selectExpedition(slot){
  if(!Number.isInteger(slot)||slot<0||slot>=game.expeditionTeams().length)return;
  const saved=game.expeditionTeams()[slot];
  if(!saved)return;
  expeditionSlot=slot;
  team=saved;
}
function editExpedition(slot){
  if(!Number.isInteger(slot)||slot<0||slot>=game.expeditionTeams().length)return;
  editSlot=slot;
  teamDraft=game.expeditionTeams()[slot]||[null,null,null];
}
function editExpeditionSeat(slot,officer){
  if(!Number.isInteger(slot)||slot<0||slot>=3||!(officer===-1||stat().owned.includes(officer)))return;
  const old=teamDraft.indexOf(officer);
  if(old>=0)[teamDraft[slot],teamDraft[old]]=[teamDraft[old],teamDraft[slot]];
  else teamDraft[slot]=officer===-1?null:officer;
}
function draftLimit(){
  return Math.min(game.commandLimit(team),convoy?freight.max:Infinity,battle.total(stat().units));
}
function fillArmy(seed={}){
  army=fillRoster(battle,stat().units,seed,draftLimit());
}
function optimizeArmy(){
  if(wildId)return;
  const site=orderedTarget(convoy?game.scoutRoute(convoy):selected(),order);
  if(!site)return;
  const total=Math.min(draftLimit(),Math.max(convoy?freight.min:battle.MIN_TROOPS,battle.total(army)));
  if(!total)return;
  const officers=team.map(game.commandProfile),pact=game.regionalPact(site.region);
  const bonus=Object.keys(stat().campaign).length*.05+(officers[0]?.attack||0);
  army=optimizeRoster(battle,stat().units,army,total,line=>battle.openingStrength(line,formation,site,bonus,pact,officers));
  notice='已按当前武将、阵型和敌情调整配兵';
}
function chooseSeat(slot,officer){
  if(!Number.isInteger(slot)||slot<0||slot>=3||slot>team.length)return;
  if(officer===-1){team.splice(slot,1);return;}
  if(!stat().owned.includes(officer))return;
  const from=team.indexOf(officer);
  if(from>=0){
    if(slot<team.length)[team[slot],team[from]]=[team[from],team[slot]];
  }else team[slot]=officer;
}
function wildNode(){return wild?.nodes.find(n=>n.id===wildId);}
function command(op,args){
  if(online){pending={op,args};return;}
  let result;
  if(op==='work')result=game.work(args[0],now(),args[1]);
  else if(op==='resolveNews')result=game.resolveNews(args[0],args[1],args[2],now());
  else if(op==='guideAct')result=game.guideAct(args[0],now());
  else if(op==='deploy'||op==='startConvoy')result=game[op](...args.slice(0,3),now(),Math.random,args[3],args[4],args[5]);
  else result=game[op](...args);
  notice=result||'当前条件不足';
}
function selectWeekly(week,stage){
  weeklyId=stage.id;weeklyStart=week.start;weeklyLineup=weeklyDraft(game,battle,stage.record);weeklyEditing=!stage.record;
}
function weeklyStage(week){
  if(!weeklyLineup||weeklyStart!==week.start)selectWeekly(week,week.entries.find(s=>s.open&&!s.record?.won)||week.entries[0]);
  return week.entries.find(s=>s.id===weeklyId);
}
function click(op,a){
  switch(op){
  case 'frontHome':page='city';command('frontPreference',['show']);return;
  case 'waterLineup':{
    if(page==='muster'&&!wildId&&waterSites[target]){
      const next=waterLineup(waterSites[target],stat().units,formation,game.commandLimit(team));
      army=next.army;formation=next.formation;
    }
    return;
  }
  case 'roadDistrict':roadDistrict=a[0];return;
  case 'roadMuster':
    if(Object.hasOwn(roadSites,a[0])&&roadBrief(stat(),now(),roadSites[a[0]].region)?.open){
      roadDistrict=region=roadSites[a[0]].region;target=a[0];wildId='';convoy='';page='muster';resetArmy();
    }
    return;
  case 'regionAgreement':page='agreement';return;
  case 'frontPact':{
    const plan=game.frontPlan(now());
    if(plan?.canPact&&plan.focus.id===a[0]){region=plan.focus.id;page='agreement';}
    return;
  }
  case 'frontGo':{
    const plan=game.frontPlan(now()),next=plan?.[a[0]];
    if(!next||next.disabled||next.op!==a[1]||(next.id||'')!==a[2])return;
    if(next.op==='work')command('work',[next.id,'spear']);
    else if(next.op==='upgrade')command('upgrade',[next.id]);
    else if(next.op==='mission')page='reports';
    else if(next.op==='hunt')click('wild',[]);
    else{
      region=plan.focus.id;target=next.op==='site'?next.id:plan.focus.gateId;wildId='';convoy='';
      page=next.op==='site'?'muster':'map';resetArmy();
    }
    return;
  }
  case 'page': clipStop=null;page=a[0];hero=null;playing=false;if(page==='map')wildId='';return;
  case 'drillOpen':page='drill';playing=false;return;
  case 'drillOfficer':practice.change('officer',a[0]);return;
  case 'drillSide':practice.change('side',a[0]);return;
  case 'drillGrade':drillGrade=a[0];return;
  case 'reviewSide':reviewSide=a[0];return;
  case 'drillFormation':practice.change('formation',a[0]);return;
  case 'drillEdit':practice.change(...a);return;
  case 'drillFight':
    if(practice.fight()){reviewSide='ally';page='drillReplay';step=0;playing=true;}return;
  case 'drillReview':if(practice.last){page='drillReview';playing=false;}return;
  case 'drillWatch':
    if(practice.last){page='drillReplay';step=a[0]||0;playing=!step;}return;
  case 'guideReport':
    if(!stat().guideDone&&stat().reports[0]){
      click('report',[0]);firstReplay=true;playing=true;command('finishGuide',[]);
    }
    return;
  case 'facility':trainingPlan=null;facility=a[0];return;
  case 'campUnit':trainingPlan=null;campUnit=a[0];return;
  case 'pool':pool=a[0]==='elite'?'elite':'normal';return;
  case 'hero':if(stat().owned.includes(a[0])){page='heroes';hero=a[0];playing=false;}return;
  case 'resumeRolePlay':{
    const brief=returnBrief(stat(),battle,now());
    if(brief?.kind==='report')click('report',[0]);
    if(brief?.kind==='mission')click('page',['reports']);
    if(brief?.kind==='hunt')click('wild',[]);
    if(brief?.kind==='preparation')click('prepResume',[]);
    if(brief?.kind==='camp'){page='city';click('facility',['camp']);}
    return;
  }
  case 'convoy':convoy=a[0];page='muster';resetArmy();return;
  case 'atlasOpen':page='atlas';return;
  case 'newsOpen':{
    const event=game.militaryNews(a[0],now());
    if(event){newsScope=a[0];newsStamp=event.slot;page='news';}
    return;
  }
  case 'newsMuster':{
    const event=game.militaryNews('field',now());
    if(event?.target===a[0]&&event.slot===a[1]&&!event.resolved){
      target=event.target;region=battle.targets[target].region;wildId='';convoy='';page='muster';resetArmy();
    }
    return;
  }
  case 'corridorOpen':page='corridor';return;
  case 'corridorTarget':target=a[0];wildId='';convoy='';return;
  case 'atlasRegion':page='map';click('region',a);return;
  case 'region':convoy='';region=a[0];wildId='';target=Object.keys(battle.targets).find(k=>battle.targets[k].region===region&&!battle.targets[k].archived);return;
  case 'target':convoy='';target=a[0];wildId='';return;
  case 'wildRegion':region=a[0];wildId='';return;
  case 'wildTarget':wildId=a[0];if(wildNode())region=wildNode().zone;intent='attack';intercept='';return;
  case 'partyInvite':case 'partyJoin':{
    const n=wildNode();if(!n)return;
    if(!selectedExpedition()){notice='请先选择一支完整的三人出征队伍';return;}
    const params=[n.id,n.generation,army,formation,team];
    if(op==='partyJoin'){if(!wild.rally)return;params.push(wild.rally.code);}
    command(op==='partyJoin'?'wildJoin':'wildInvite',params);return;
  }
  case 'wildView':pending={op:'wildView',args:[army,intercept||null]};return;
  case 'intent':intent=a[0];intercept=a[1]||'';return;
  case 'team':if(team.includes(a[0]))team=team.filter(h=>h!==a[0]);else if(team.length<3)team.push(a[0]);else notice='最多可上阵三位武将';return;
  case 'arm':army[a[0]]=Math.max(0,Math.min(stat().units[a[0]],(army[a[0]]||0)+a[1]));return;
  case 'musterSeat':chooseSeat(a[0],a[1]);return;
  case 'expeditionOpen':
    teamOrigin=page;page='expeditions';editExpedition(expeditionSlot>=0&&expeditionSlot!==null?expeditionSlot:0);return;
  case 'expeditionEdit':editExpedition(a[0]);return;
  case 'expeditionSeat':editExpeditionSeat(a[0],a[1]);return;
  case 'expeditionRecommend':teamDraft=game.orderedOfficers().slice(0,3);return;
  case 'expeditionSave':command('saveExpeditionTeam',[editSlot,[...teamDraft]]);return;
  case 'expeditionClear':command('saveExpeditionTeam',[editSlot,[]]);teamDraft=[null,null,null];return;
  case 'expeditionPick':selectExpedition(a[0]);return;
  case 'musterIntel':musterIntel=!musterIntel;return;
  case 'armQuick':{
    const [unit,delta]=a;
    if(!unitKeys.includes(unit)||![-5,-1,1,5].includes(delta))return;
    const room=Math.max(0,draftLimit()-battle.total(army));
    army[unit]=Math.max(0,Math.min(stat().units[unit],army[unit]+(delta>0?Math.min(delta,room):delta)));
    return;
  }
  case 'optimizeArmy':optimizeArmy();return;
  case 'all':fillArmy(army);return;
  case 'formation':formation=a[0];return;
  case 'muster':convoy='';page='muster';resetArmy();return;
  case 'interceptOrder':if(Object.hasOwn(interceptOrders,a[0]))order=a[0];return;
  case 'compareOpen':
    if(page==='muster'&&!wildId)comparison.begin(compareKey(),{army,formation,team,order});
    return;
  case 'compareClose':comparison.fold();return;
  case 'compareSlot':
    if(comparison.key===compareKey()){
      ({army,formation,team,order}=comparison.choose(a[0],{army,formation,team,order}));
      expeditionSlot=game.expeditionTeams().findIndex(saved=>sameTeam(saved,team));
    }
    return;
  case 'compareTrial':{
    if(page!=='muster'||comparison.key!==compareKey())return;
    const rows=compareReview().rows,r=rows[a[0]].report;comparisonOther=rows[1-a[0]]?.report;
    if(r){comparisonTrial=r;page='comparisonReplay';step=0;playing=true;}return;
  }
  case 'dispatchSaved':
    if(!selectedExpedition()){notice='请先选择一支完整的三人出征队伍';return;}
    return click('dispatch',[]);
  case 'dispatch':{
    const count=battle.total(army);
    if(count>game.commandLimit(team)){notice=game.commandText(team);return;}
    if(count<battle.MIN_TROOPS){notice='至少编入 6 名士兵';return;}
    if(wildId&&!wildNode()){notice='目标军情已变化，请刷新';return;}
    if(wildId&&wildNode())command('wildDispatch',[wildId,wildNode().generation,army,formation,team,intent,intercept||null]);
    else if(convoy)command('startConvoy',[convoy,formation,count,army,team]);
    else command('deploy',[target,formation,count,army,team,...(target==='sanying'?[order]:[])]);
    if(!online&&stat().mission)page=departurePage();
    return;
  }
  case 'report':{
    clipStop=null;firstReplay=false;report=a[0];const m=report<0?stat().mission:stat().reports[report];if(!m)return;
    reportStart=m.start;step=0;playing=report<0;page='replay';return;
  }
  case 'crossingGo':{
    const chapter=crossingPanel(stat());
    if(chapter.target){target=chapter.target;region='east';wildId='';convoy='';page='muster';resetArmy();}
    return;
  }
  case 'prepSave':{
    const source=page==='redEdit'?redLab.a:page==='replay'&&report>=0?stat().reports[report]:null;
    if(!source||encounterFor(source)?.id!=='huochuan')return;
    const edited=page==='redEdit'&&a[0]==='draft';
    command('savePreparation',[edited?redLab.formation:source.formation,edited?redLab.army:source.army,(source.team||[]).map(h=>h.index).filter(Number.isInteger)]);
    if(!online&&stat().preparation){page='preparation';playing=false;}return;
  }
  case 'prepResume':if(stat().preparation){page='preparation';playing=false;}return;
  case 'prepCamp':if(stat().preparation?.id===a[0]&&unitKeys.includes(a[1])){
    trainingPlan=a[0];campUnit=a[1];page='city';facility='camp';
  }return;
  case 'prepAdjust':command('adjustPreparation',a);if(!online&&!stat().preparation)page='city';return;
  case 'collectPreparation':command(op,a);if(!online&&notice.startsWith('点兵入伍'))page='preparation';return;
  case 'prepConfirmSaved':if(!game.assignedPreparationTeam()){notice='请先选择三人出征队伍';return;}return click('prepConfirm',a);
  case 'prepTeam':command('choosePreparationTeam',[stat().preparation?.id,a[0]]);return;
  case 'prepConfirm':command('confirmPreparation',a);if(!online&&stat().mission&&!stat().preparation)page='reports';return;
  case 'redOpen':{
    const m=page==='replay'&&report>=0?stat().reports[report]:page==='comparisonReplay'?comparisonTrial:null;
    redOrigin=page;redLab=createRematch(battle,encounterFor(m)?m:null,a[0]==='huochuan'?'huochuan':'chiying');page='redEdit';playing=false;clipStop=null;return;
  }
  case 'redChange':if(page==='redEdit')redLab.change(a[0],a[1]);return;
  case 'redFight':if(page==='redEdit')redLab.fight();return;
  case 'redWatch':{
    redReport=a[0]==='b'?redLab.b:redLab.a;if(!redReport)return;
    page='redClip';const idx=chargeFrame(battle,redReport);step=Math.max(0,idx);clipStop=idx>=0?idx:null;impactReview++;playing=true;return;
  }
  case 'chargeReplay':step=clipStop=Math.max(0,Number(a[0])||0);impactReview++;playing=true;return;
  case 'impactReplay':clipStop=null;step=Math.max(0,Number(a[0])||0);impactReview++;playing=true;return;
  case 'moment':clipStop=null;step=Math.max(0,Number(a[0])||0);playing=false;return;
  case 'comparePeer':{
    if(page!=='comparisonReplay'||!comparisonOther)return;
    const current=battle.battleTimeline(comparisonTrial);
    const source=current[Math.min(step,current.length-1)];
    [comparisonTrial,comparisonOther]=[comparisonOther,comparisonTrial];
    step=matchingFrame(battle.battleTimeline(comparisonTrial),source);playing=false;return;
  }
  case 'speed':rate=rate===1?2:1;return;
  case 'frame':clipStop=null;step=Math.max(0,step+a[0]);playing=false;return;
  case 'play':{
    const drill=page==='drillReplay'||page==='comparisonReplay',m=page==='weeklyClip'?weeklyReplay:page==='redClip'?redReport:page==='comparisonReplay'?comparisonTrial:drill?practice.last:report<0?stat().mission:stat().reports[report];
    if(!playing&&(drill||page==='weeklyClip'||report>=0)&&m&&step>=battle.battleTimeline(m).length-1)step=0;
    playing=!playing;return;
  }
  case 'back':
    clipStop=null;
    if(page==='weeklyClip'){page='weekly';playing=false;}
    else if(page==='weekly')page=weeklyOrigin;
    else if(page==='preparation')page='city';
    else if(page==='redClip'){page='redEdit';playing=false;}
    else if(page==='redEdit'){page=redOrigin;playing=false;}
    else if(page==='comparisonReplay'){page='muster';playing=false;}
    else if(page==='drillReplay'){page='drillReview';playing=false;}
    else if(page==='drillReview')page='drill';
    else if(page==='drill')page='heroes';
    else if(page==='heroes'&&hero!==null)hero=null;
    else if(page==='replay'){page='reports';playing=false;}
    else if(page==='news')page=newsScope==='town'?'city':'map';
    else if(page==='expeditions'){
      page=teamOrigin;
      if(page==='muster'){
        if(game.expeditionTeams()[editSlot])selectExpedition(editSlot);
        else if(!selectedExpedition())selectExpedition(game.expeditionTeams().findIndex(Boolean));
      }
    }
    else if(page==='muster'||page==='wild'||page==='atlas'||page==='corridor')page='map';
    else page='city';return;
  case 'weeklyOpen':{
    const week=game.eastWeek(now());
    weeklyOrigin=page;page='weekly';selectWeekly(week,week.entries.find(s=>s.open&&!s.record?.won)||week.entries[0]);return;
  }
  case 'weeklyStage':{
    const week=game.eastWeek(now()),stage=week.entries.find(s=>s.id===a[0]);
    if(stage)selectWeekly(week,stage);return;
  }
  case 'weeklyEdit':{
    const stage=weeklyStage(game.eastWeek(now()));weeklyLineup=weeklyDraft(game,battle,stage.record);weeklyEditing=true;return;
  }
  case 'weeklyReport':weeklyEditing=false;return;
  case 'weeklyApply':{
    const row=weeklyStage(game.eastWeek(now())).record?.last.advice[a[0]];
    if(row?.saved){weeklyLineup={army:{...row.army},formation:row.formation,team:[...row.team]};weeklyEditing=true;}return;
  }
  case 'weeklyFormation':weeklyLineup.formation=a[0];return;
  case 'weeklyHero':
    if(a[1]===-1)weeklyLineup.team.splice(a[0],1);else weeklyLineup.team[a[0]]=a[1];
    weeklyLineup.team=weeklyLineup.team.filter(Number.isInteger);return;
  case 'weeklyUnit':weeklyLineup.army[a[0]]=Math.max(0,Math.min(weeklyTroops,weeklyLineup.army[a[0]]+a[1]));return;
  case 'weeklyFight':{
    const week=game.eastWeek(now()),stage=weeklyStage(week),n=stage.record?.attempts||0;
    command('weeklyFight',[week.start,stage.id,weeklyLineup.formation,weeklyLineup.army,weeklyLineup.team]);
    if(!online&&((weeklyStage(game.eastWeek(now())).record?.attempts||0)>n))weeklyEditing=false;
    return;
  }
  case 'weeklyWatch':{
    const r=weeklyStage(game.eastWeek(now())).record;
    if(r){weeklyReplay=r[a[0]];page='weeklyClip';step=0;playing=true;clipStop=null;}return;
  }
  case 'connect':pending={op:'start',args:[]};return;
  case 'sync':pending={op:'sync',args:[]};return;
  case 'wild':page='wild';wildId='';resetArmy();pending={op:'wildView',args:[army,null]};return;
  default:command(op,a);
  }
}
function frontier(nodes,p){
  if(!p)return;
  if(p.collapsed){nodes.push(btn('展开战区进军 · '+p.title,'frontPreference','show'));return;}
  const finished=p.complete===p.routes.length;
  nodes.push(section('战区进军 · '+p.complete+' / '+p.routes.length+' 关'));
  nodes.push(choices(p.routes.map(r=>({...btn(r.gate.name+(r.done?' ✓':''),'frontPreference',r.id),enabled:!r.done})),finished?'':p.focus.id));
  const actions=[];
  for(const slot of ['action','support']){
    const a=p[slot];
    if(a)actions.push({...btn(a.label,'frontGo',slot,a.op,a.id||''),primary:slot==='action',enabled:!a.disabled});
  }
  nodes.push(folio(p.title,p.focus.name,p.progress+'\n'+(finished?'':p.holdings+'\n')+p.detail,'',
    {metric:finished?'':p.reward+(p.pact?'　已立约 · '+p.pact:''),actions}));
  const controls=[btn('收起进军','frontPreference','hide')];
  if(!finished&&p.canPact&&!['mission','hunt'].includes(p.action.op))controls.unshift(btn('查看地方约定','frontPact',p.focus.id));
  nodes.push(group(...controls));
}
function roadIntel(nodes,mapRegion){
  const open=regionKeys.filter(k=>stat().campaign[districts[k].gate]);
  const chosenRegion=mapRegion||(open.includes(roadDistrict)?roadDistrict:open[0]);
  if(!chosenRegion)return;
  const brief=roadBrief(stat(),now(),chosenRegion);if(!brief)return;
  if(!mapRegion&&open.length>1)nodes.push(choices(open.map(k=>btn(districts[k].name.split(' · ')[1],'roadDistrict',k)),chosenRegion));
  nodes.push(section(districts[chosenRegion].name),card(brief.message));
  if(brief.open)for(const [id,site] of Object.entries(roadSites).filter(([,s])=>s.region===chosenRegion)){
    nodes.push(folio(site.name,site.enemy+' '+site.troops+' 人 · 基础去程 '+site.march/1000+' 秒',site.tip,'',
      {actions:[primary('编队'+site.name,'roadMuster',id)]}));
  }
  if(brief.report){
    nodes.push(btn(roadResult(brief.report)+'　看战报','report',stat().reports.indexOf(brief.report)));
  }
  if(brief.pending){
    const stock=game.production('farm',now());
    nodes.push({...btn('护粮 '+brief.pending+' · '+(stock.batches?'随本批农田收获':'农田 '+sec(stock.end)+' 秒后可收'),'work','farm','spear'),enabled:stock.batches>0});
  }
}
function resumePrep(nodes){
  if(stat().preparation){
    const s=preparationStatus(game,battle);
    nodes.push(btn('返回横江备战 · '+(s.needed?'缺兵 '+s.needed+' 人':'兵力已齐'),'prepResume'));
  }
}
function preparation(nodes){
  const d=stat().preparation;if(!d){page='city';city(nodes);return;}
  const s=preparationStatus(game,battle);
  nodes.push(section('横江火船营 · 备战'),card(s.name+' · '+battle.formations[d.formation].name+' · 拟出征 '+s.count+' 人',
    game.commandText(d.team)+' · 主城可驻 '+game.troopCap()+' 人'));
  nodes.push({kind:'siteIndex',sites:game.expeditionTeams().flatMap((ids,slot)=>ids?[{id:slot,title:expeditionLabel(slot),
    detail:ids.map(id=>game.heroes[id].name).join('、'),active:game.assignedPreparationTeam()&&d.expeditionSlot===slot,op:'prepTeam'}]:[])});
  nodes.push(btn('出征武将 · 管理队伍','expeditionOpen'));
  const chapter=crossingPanel(stat());
  if(chapter.step==='final')nodes.push(card('横江决战',chapter.route.effect));
  if(d.team.length)nodes.push(card('下一次晋级',game.commandGrowth(d.team)));
  for(const k of unitKeys){
    nodes.push(card(unitName(k)+'　'+d.army[k]+' 人','在册 '+stat().units[k]+' 人 · '+(s.missing[k]?'缺 '+s.missing[k]+' 人':'已备齐')));
    if(s.missing[k])nodes.push(btn('去征'+unitName(k),'prepCamp',d.id,k));
  }
  nodes.push(card(s.needed?'待补　'+s.shortage:'兵力已齐',s.blocked||s.hint||'确认后向横江火船营进军。'));
  if(s.needed&&availableArmy(battle,d,stat().units))nodes.push(btn('按现兵重配','prepAdjust',d.id,'stock'));
  nodes.push({...primary('确认出征横江','prepConfirmSaved',d.id),enabled:s.ready&&game.assignedPreparationTeam()},group(btn('稍后再备','back'),btn('撤下草案','prepAdjust',d.id,'discard')));
}
function chapterCard(nodes){
  nodes.push(btn('江东周战役','weeklyOpen'));
  const chapter=crossingPanel(stat());
  const actions=chapter.actions.map(([op,label])=>op==='go'?btn(label,'crossingGo'):op==='supply'?btn(label,'collectSupply'):btn(label,'crossingOrder',op));
  nodes.push(folio('江东争渡 · '+chapter.title,'江东战事',chapter.detail,'',{actions}));
}
function newsButton(nodes,scope){
  const news=game.militaryNews(scope,now());
  if(news)nodes.push(btn((news.resolved?'军情已处理 · ':'突发军情 · ')+news.title,'newsOpen',scope));
}
function news(nodes){
  const event=game.militaryNews(newsScope,now());
  if(!event||event.slot!==newsStamp)nodes.push(card('军情已轮换','返回地图查看最新消息。'));
  else{
    nodes.push(folio(event.title,'突发军情',event.text,'',{note:event.resolved?'本轮已处理':'剩余 '+Math.ceil(sec(event.expires)/60)+' 分钟'}));
    if(!event.resolved){
      if(event.target)nodes.push(primary('查看敌情并编队','newsMuster',event.target,event.slot));
      else for(const [id,choice] of Object.entries(event.choices)){
        const label=choice.label+' · '+(Object.keys(choice.cost).length?'耗 '+price(choice.cost)+' · ':'')+'获 '+price(choice.reward);
        nodes.push({...btn(label,'resolveNews',event.id,event.slot,id),enabled:game.canAfford(choice.cost)});
      }
    }
  }
  nodes.push(btn('返回地图','back'));
}
function city(nodes){
  resumePrep(nodes);
  const s=stat(),b=game.buildings[facility];
  const guide=game.guideStep(now());
  if(guide){
    const main=guide.code==='report'?primary(guide.action,'guideReport'):primary(guide.action,'guideAct',guide.code);
    nodes.push(folio(guide.title,'首战指引　'+guide.number+' / 5',guide.description,'',{
      fill:guide.number/5,actions:[{...main,enabled:!guide.waiting},btn('跳过引导','finishGuide')]
    }));
  }
  if(!guide){frontier(nodes,game.frontPlan(now()));roadIntel(nodes);}
  const art=id=>'buildings/'+id+'-'+s.levels[id]+'.webp';
  nodes.push({kind:'town',title:'青川城',subtitle:'主城 '+s.levels.town+' 级',height:261,art:'buildings/qingchuan.webp',
    pins:Object.entries(game.buildings).map(([id,v])=>({id,title:v.name,px:v.pos[0]/100,py:v.pos[1]/100,art:art(id),active:id===facility,
      ready:['farm','forest','quarry'].includes(id)?game.production(id,now()).batches>0:id==='camp'&&s.jobs.camp&&sec(s.jobs.camp.end)===0}))});
  newsButton(nodes,'town');
  nodes.push(choices(Object.entries(game.buildings).map(([id,v])=>btn(v.name,'facility',id)),facility));
  const panel=folio(b.name,'城内设施　·　'+s.levels[facility]+' 级',b.desc,art(facility),{actions:[]});
  if(facility==='camp'){
    const job=s.jobs.camp;
    const fromDraft=trainingPlan!=null&&trainingPlan===s.preparation?.id;
    const guided=fromDraft&&!job&&game.preparationBatch(campUnit);
    const spec=guided||game.jobSpec('camp',campUnit);
    nodes.push(choices(unitKeys.map(k=>btn(unitName(k),'campUnit',k)),campUnit));
    panel.detail=job?unitName(job.unit)+' × '+job.amount+'　'+(sec(job.end)?'还需 '+sec(job.end)+' 秒':'已完成训练'):unitName(campUnit)+' × '+spec.amount+'　'+spec.seconds+' 秒';
    panel.metric=job?'兵力 '+s.wallet.troops+' / '+game.troopCap():price(spec.cost);
    panel.fill=job?1-sec(job.end)/job.seconds:0;
    if(fromDraft&&job)panel.actions.push({...primary('点兵入伍并返回备战','collectPreparation',trainingPlan,job.end),enabled:sec(job.end)===0});
    else if(fromDraft&&!guided)panel.actions.push(btn('查看缺口与驻军空位','prepResume'));
    else panel.actions.push({...(guided?primary('按缺口征'+unitName(campUnit),'trainPreparation',trainingPlan,campUnit):primary(job?'点兵入伍':'开始征兵','work','camp',campUnit)),enabled:job?sec(job.end)===0:game.canAfford(spec.cost)&&s.wallet.troops<game.troopCap()});
  }else if(facility!=='town'){
    const stock=game.production(facility,now());panel.detail='已入库 '+stock.bank+' '+names[stock.type]+'　·　'+stock.batches+' / 5 批'+(facility==='farm'&&s.roadGrain?'　另有护粮 +'+s.roadGrain:'');
    panel.metric=stock.batches===5?'仓储已满':('下一批 '+sec(stock.end)+' 秒');panel.fill=stock.batches===5?1:1-sec(stock.end)/stock.seconds;
    panel.actions.push({...primary('收取'+b.name+'产出','work',facility,'spear'),enabled:stock.bank>0});
  }
  const cost=b.costs[s.levels[facility]-1];
  if(cost){
    const allowed=facility==='town'||s.levels[facility]<s.levels.town;
    panel.note=(allowed?'升级所需　':'先升级主城　')+price(cost);
    panel.actions.push({...btn('升级'+b.name,'upgrade',facility),primary:facility==='town',enabled:allowed&&game.canAfford(cost)});
  }
  nodes.push(panel);
  if(s.crossing||s.guideDone||s.reports.length)chapterCard(nodes);
  nodes.push(section('领地'),btn('收取已占资源地的补给','collectSupply'));
  const task=game.tasks[s.task];if(task)nodes.push(card(task.name,task.description+'　奖励 '+task.reward));
  for(const goal of game.expeditionGoals())if(goal.ready&&!goal.claimed)nodes.push(btn('领取 '+goal.name,'claimExpedition',goal.id));
  nodes.push(section('存档'),btn(online?'同步 X5 军情':'进入 X5 云端试玩',online?'sync':'connect'));
  if(online&&identity){
    nodes.push(card('云端角色 '+identity.id,identity.bound?'已绑定 · 可跨设备登录':'尚未绑定 · 保存找回码后可以跨设备登录'));
    nodes.push(btn(identity.bound?'更换角色找回码':'绑定当前云端角色',identity.bound?'showRoleRotate':'showRoleBind'));
    if(identity.bound)nodes.push(btn('退出此设备','showRoleLogout'));
  }
  nodes.push(btn('用找回码登录','showRoleLogin'));
  if(online)nodes.push(btn('返回本机进度','offline'));
}
function officer(id){
  const h=game.heroes[id],r=game.heroRecord(id);
  return {id,name:h.name,faction:h.faction,grade:h.grade,weapon:h.weapon,stars:r.stars,level:r.level,xp:r.xp,shards:r.shards,asset:h.asset};
}
function ultimateEntry(h){
  const skill=h.skills.find(s=>s.ultimate);
  return [skill.ultimate,skill.name,h.name,skill.lore,skill.description];
}
function heroes(nodes){
  const s=stat();
  if(hero!==null&&s.owned.includes(hero)){
    const h=game.heroes[hero];
    nodes.push({kind:'officer',...officer(hero)});
    if(h.role)nodes.push(card(h.role,h.roleHint));
    const growth=game.officerGrowth(hero),last=latestOfficerBattle(s.reports,hero,h);
    nodes.push(folio('领兵晋级',growth.progress,growth.capacity+'\n'+growth.unlock,'',{
      fill:growth.threshold?Math.min(1,growth.xp/growth.threshold):1,
      actions:growth.ready?[primary('晋升至 '+(growth.level+1)+' 级','develop',hero,'level')]:[]}));
    if(last)nodes.push(card('上次参战 · '+sTitle(last.report),'战功 +'+last.xp+
      (last.skills.length?' · 第 '+last.skills[0].round+' 回合施放「'+last.skills[0].name+'」':'')));
    nodes.push(section('武将技能'));
    for(const skill of h.skills){nodes.push(card((skill.ultimate?'专属 · ':'')+skill.name+'　'+(skill.unlock<=game.heroRecord(hero).level?'已习得':skill.unlock+' 级习得'),skill.description+(skill.lore?'\n'+skill.lore:'')));
      if(skill.ultimate)nodes.push(btn('预览专属大招','previewUltimate',...ultimateEntry(h)));
    }
    nodes.push(section('养成'));
    for(const [id,name] of Object.entries(craft)){
      if(id==='level')continue;
      const dev=game.development(hero,id);if(dev)nodes.push({...btn(name+'　'+(dev.requirement||price(dev.cost)),'develop',hero,id),enabled:!dev.requirement&&game.canAfford(dev.cost)});
    }
    nodes.push(btn('派驻 / 撤回'+game.buildings[h.station].name,'station',hero),btn('返回武将名册','back'));return;
  }
  const odds=game.probabilities(pool,s.recruit.pity[pool]);
  nodes.push({kind:'recruit',pool,orders:s.wallet.orders,elite:s.wallet.elite,credit:s.recruit.credit,
    chance:'本次精英 '+odds[1]+'%　名将 '+odds[2]+'%'});
  nodes.push(primary('出征武将','expeditionOpen'),primary('双军演武 · 免费试用','drillOpen'),btn('赤缨骑 · 回马再袭演练','redOpen'),btn('江东 · 横江火攻演练','redOpen','huochuan'));
  nodes.push({kind:'roster',title:'麾下武将',total:game.heroes.length,officers:game.orderedOfficers().map(officer)});
  for(const grade of ['名将','精英']){
    const label=grade+'专属战法图鉴';
    nodes.push(btn(label,'ultimateLibrary',game.heroes.filter(h=>h.grade===grade).map(ultimateEntry),label));
  }
  if(!s.owned.length)nodes.push(card('尚待良将','在招贤馆使用普通券，即可招募第一位武将。'));
}
function expeditionLabel(slot){return '队伍 '+(slot+1);}
function expeditionNames(ids){
  return ids.map((id,slot)=>['主将','副将','副将'][slot]+' '+game.heroes[id].name+' '+game.heroRecord(id).level+'级').join(' · ');
}
function expeditions(nodes){
  const slots=game.expeditionTeams(),owned=game.orderedOfficers();
  nodes.push(section('出征武将'),card('预编三人队','最多保存五支常用队伍。出征只选择其中一支。'));
  nodes.push({kind:'siteIndex',sites:slots.map((ids,slot)=>({id:slot,title:expeditionLabel(slot),
    detail:ids?ids.map(id=>game.heroes[id].name).join('、'):'空队',active:slot===editSlot,op:'expeditionEdit'}))});
  nodes.push(section(expeditionLabel(editSlot)),{kind:'musterTeam',op:'expeditionSeat',seats:['主将','副将一','副将二'].map((label,slot)=>{
    const id=teamDraft[slot];
    const entries=owned.map(index=>({id:index,title:game.heroes[index].name+' · '+game.heroRecord(index).level+'级 · '+game.heroRecord(index).stars+'星'}));
    if(id!=null)entries.push({id:-1,title:'撤下武将'});
    return {label,name:game.heroes[id]?.name||'空席',slot,enabled:entries.length>0,entries};
  })});
  if(owned.length<3)nodes.push(card('还差 '+(3-owned.length)+' 名武将','集齐三名后即可保存并出征。'),btn('前往招募','page','heroes'));
  else nodes.push(btn('按等级选三将','expeditionRecommend'));
  nodes.push(group({...primary('保存这支队伍','expeditionSave'),enabled:teamDraft.filter(Number.isInteger).length===3},
    {...btn('清空此队','expeditionClear'),enabled:Boolean(slots[editSlot])}));
  nodes.push(btn(teamOrigin==='muster'?'返回布阵':'返回武将名册','back'));
}
function selected(){return wildId?wildNode():game.campaignTarget(target);}
function fieldArt(t){
  if(frontField(t)&&t.kind!=='护运委托')return 'effects/'+frontField(t);
  return 'effects/'+({wood:'forest-field',stone:'quarry-field'}[t?.terrain||t?.land]||'chengdu-field')+'.webp';
}
function intel(nodes){
  const t=page==='muster'&&convoy?game.scoutRoute(convoy):selected();if(!t)return;
  const tactic=tacticFor(t.terrain),enemy=t.enemy||t.kind||'守军';
  if(t.crossingRoute)nodes.push(card('江东争渡 · 决战条件',crossingPanel(stat()).route.effect));
  if(t.veteran)nodes.push(card(t.level+' 级 · '+(t.elite?'精英军情':'守军情报'),t.scouting+(t.elite?' · '+(stat().eliteVictories?.[target]?'已获首胜'+(target==='sanying'?' · 濡须破阵':''):'首胜精英券 ×'+t.firstTickets):'')));
  if(t.road)nodes.push(card(districts[t.region].name.split(' · ')[1]+' · '+t.name,t.tip+' 基础去程 '+t.march/1000+' 秒。'+(page==='muster'?roadPreview(t,army,team,formation,game.regionalPact(t.region),battle.victoryLoot(t,game.regionalPact(t.region))):'')));
  if(page==='muster'&&!wildId&&waterSites[target])nodes.push(btn('按战法配兵','waterLineup'));
  const locked=!wildId&&game.campaignLock(target,now());
  const art=fieldArt(t);
  nodes.push(folio(t.name,wildId?({common:'常规营寨',elite:'精锐营寨',boss:'首领据点'}[t.tier]||'目标军情'):t.kind&&t.kind!==enemy?t.kind:'目标军情',enemy+' · 守军 '+(t.hp??t.troops)+' · '+(battle.formations[t.formation]?.name||'待侦察'),art,{
    wideArt:true,note:locked||(tactic?tactic.name+'　·　建议编入'+unitName(tactic.counter):(terrainFor(t)?.name||'')),
    actions:page==='muster'?[]:[{...primary(wildId?'编队讨伐':'选择武将与兵种','muster'),enabled:!locked}]}));
}
function agreement(nodes){
  const chosen=game.regionalPact(region);
  if(chosen)nodes.push(card('已立约 · '+chosen.name));
  else if(game.controlled(region)>0){
    const event=game.regionalEvents[region];nodes.push(section(event.title),card(event.story,'本战区可选一项'));
    for(const [id,c] of Object.entries(event.choices))nodes.push({...btn(c.name+' · '+(price(c.cost)||'免费')+' · '+c.description,'chooseRegionPact',region,id),enabled:game.canAfford(c.cost)});
  }
  nodes.push(btn('返回战区进军','frontHome'));
}
function project(bounds,[x,y]){
  const [l,b,r,t]=bounds;
  return [(x-l)/(r-l),(t-y)/(t-b)];
}
function marchOverlay(bounds,site,m,road=[]){
  const p=battle.progress(m,now());
  const origin=site.newsOrigin||battle.regions[site.region].origin;
  const points=(road.length>=2?road:[origin,site.geo]).map(geo=>project(bounds,geo));
  const time=p.phase==='march'?m.arrive-m.start:p.phase==='return'?m.end-m.battleEnd:0;
  return {id:m.targetId,points,fraction:p.fraction,phase:p.phase,duration:time,cart:Boolean(m.convoy||m.news)};
}
function departurePage(){
  const m=stat().mission;
  if(!m)return 'reports';
  if(isCorridorDispatch(m.targetId)||Object.hasOwn(shudaoSites,m.targetId)){target=m.targetId;region='west';return 'corridor';}
  return 'reports';
}
function corridor(nodes){
  const scope=game.militaryNews('field',now()),m=stat().mission;
  const sites={...shudaoSites};
  const extra=isCorridorDispatch(m?.targetId)?m.targetId:scope&&!scope.resolved?scope.target:null;
  if(extra)sites[extra]=battle.targets[extra];
  if(!Object.hasOwn(sites,target))target='shu-bandits';
  const bounds=corridorAtlas.bounds,selected=sites[target],origin=corridorAtlas.home.geo;
  const pins=Object.entries(sites).map(([id,site])=>{
    const [px,py]=project(bounds,site.geo);
    return {id,title:site.name,px,py,active:id===target,art:'buildings/'+siteBuilding(site)+'.webp'};
  });
  const moving=m&&sites[m.targetId],routeEnd=moving?corridorAtlas.road.findIndex(geo=>geo.join()===moving.geo.join()):-1;
  nodes.push({kind:'map',select:'corridorTarget',title:'成都至剑阁',subtitle:'蜀道沙盘',bounds,height:306,
    art:'regions/corridor-preview.webp',pins,origin:project(bounds,origin),march:moving?marchOverlay(bounds,moving,m,corridorAtlas.road.slice(0,routeEnd+1)):null});
  nodes.push(choices(Object.entries(sites).map(([id,site])=>btn(site.name,'corridorTarget',id)),target));
  newsButton(nodes,'field');
  if(moving)nodes.push(primary('查看当前出征','report',-1));
  else nodes.push({...primary('编队出征 · '+selected.name,'muster'),enabled:!m&&!game.campaignLock(target,now())});
  nodes.push(btn('返回世界地图','back'));
}
function atlas(nodes){
  const [l,b,r,t]=theatreBounds;
  const mission=stat().mission,site=battle.targets[mission?.targetId];
  nodes.push({kind:'map',select:'atlasRegion',bounds:theatreBounds,march:site?.region?marchOverlay(theatreBounds,site,mission):null,art:'regions/'+theatreImage(),height:340,title:'三国舆图',subtitle:'三战区',pins:regionKeys.map(id=>{
    const area=battle.regions[id];return {id,title:area.name,px:(area.pin[0]-l)/(r-l),py:(t-area.pin[1])/(t-b),art:'buildings/town-6.webp'};
  })});
  nodes.push(choices(regionKeys.map(id=>btn(battle.regions[id].name,'atlasRegion',id)),region));
}
function map(nodes){
  nodes.push(btn('三战区总览','atlasOpen'));
  if(region==='west')nodes.push(btn('蜀道沙盘','corridorOpen'));
  newsButton(nodes,'field');
  if(game.frontPlan(now()))nodes.push(btn('查看战区进军','frontHome'));
  nodes.push(choices(regionKeys.map(r=>btn(battle.regions[r].name.split(' · ')[0],'region',r)),region));
  roadIntel(nodes,region);
  const area=battle.regions[region], [l,b,r,t]=area.bounds;
  const mission=stat().mission,field=game.militaryNews('field',now());
  const sites=Object.entries(battle.targets).filter(([id,s])=>s.region===region&&!s.archived&&(!s.road||stat().campaign[districts[s.region].gate])&&
    (!s.news||(id===field?.target&&!field.resolved)||mission?.targetId===id));
  const march=mission&&sites.some(([id])=>id===mission.targetId)?marchOverlay(area.bounds,battle.targets[mission.targetId],mission):null;
  const freight=region==='east'&&stat().crossing?.cleared?{px:(crossingBoatGeo[0]-l)/(r-l),py:(t-crossingBoatGeo[1])/(t-b)}:null;
  nodes.push({kind:'map',freight,march,art:'regions/'+theatreImage(region),bounds:area.bounds,height:300,title:area.name,subtitle:area.landmark,origin:[(area.origin[0]-l)/(r-l),(t-area.origin[1])/(t-b)],pins:sites.map(([id,s])=>({id,title:id==='huochuan'&&stat().crossing?.cleared?'横江渡 · 通航':s.name,held:Object.hasOwn(stat().territory,id)||!!stat().campaign[id]||!!stat().eliteVictories?.[id],px:(s.geo[0]-l)/(r-l),py:(t-s.geo[1])/(t-b),active:id===target,art:'buildings/'+siteBuilding(s)+'.webp'}))});
  if(region==='east')chapterCard(nodes);
  intel(nodes);nodes.push(section('战区目标'),{kind:'siteIndex',sites:sites.map(([id,t])=>({
    id,title:t.name,detail:(stat().territory[id]?'已占领':t.kind)+(t.level?' · '+t.level+'级':''),active:id===target,op:'target'
  }))});
  if(game.controlled(region)>0&&!stat().regionChoices[region]){
    nodes.push(btn('查看'+game.regionalEvents[region].name,'regionAgreement'));
  }
  if(target==='hanzhong-woods'&&game.convoyUnlocked()){
    nodes.push(section('汉中护运'),card('押运 8 至 16 人','押粮 40 · 归营依战果返还'));
    for(const id of ['valley','ridge'])nodes.push(btn(game.scoutRoute(id).name,'convoy',id));
    if(stat().bridge==='pending')nodes.push(group(btn('修桥','chooseBridge','repair'),btn('请向导','chooseBridge','detour')));
  }
  if(online)nodes.push(btn('进入天下讨寇','wild'));
}
function wilds(nodes){
  nodes.push(group(btn('刷新军情','wildView'),btn('输入好友约战码','enterRallyCode')));
  const rally=wild?.rally;
  if(rally){
    nodes.push(card(rally.waiting?'约战码 '+rally.code+' · '+sec(rally.expires)+' 秒内有效':'双军已应约',rallyLines(rally,now()).join('　')));
    if(rally.waiting&&rally.host)nodes.push(group(btn('复制约战码','copyRallyCode',rally.code),btn('撤回并退粮','wildCancel',rally.code)));
    if(rally.waiting&&!rally.member)nodes.push(btn('查看好友约战目标','wildTarget',rally.node));
  }
  if(!wild)return;
  const bounds=battle.regions[region].bounds;
  const points=wild.nodes.filter(n=>n.zone===region);
  nodes.push(group(...regionKeys.map(r=>btn(battle.regions[r].name.split(' · ')[0],'wildRegion',r))));
  nodes.push({kind:'map',select:'wildTarget',bounds,art:'regions/region-'+region+'.webp',height:274,title:battle.regions[region].name,subtitle:'天下讨寇',pins:points.map(n=>({
    id:n.id,title:n.name,active:n.id===wildId,px:(n.geo[0]-bounds[0])/(bounds[2]-bounds[0]),
    py:(bounds[3]-n.geo[1])/(bounds[3]-bounds[1]),art:'buildings/camp-'+(n.tier==='boss'?10:n.tier==='elite'?6:1)+'.webp'
  }))});
  for(const n of wild.nodes)nodes.push(btn(n.name+' · '+n.hp+' / '+n.max,'wildTarget',n.id));
  for(const z of wild.zones)if(!z.visible)nodes.push(btn('侦察'+z.name,'wildScout',z.id));
  nodes.push(card(wild.news||'共享战区'),group(btn('4 锻铁换石料','wildTrade','iron'),btn('3 信物换精英券','wildTrade','tokens')));
  if(wildNode())intel(nodes);
  for(const m of wild.marches||[])if(m.mine)nodes.push(card('我军 · '+m.phase,'剩余 '+sec(m.due)+' 秒'));
}
const compareKey=()=>target+'|'+convoy;
function compareReview(){
  return comparison.review(game,{id:target,target:convoy?game.scoutRoute(convoy):game.campaignTarget(target),
    bonus:Object.keys(stat().campaign).length*.05,pact:game.regionalPact(battle.targets[target].region),
    ...(convoy?{min:freight.min,max:freight.max}:{})},{army,formation,team,order});
}
function comparePanel(nodes){
  if(wildId)return;
  if(comparison.key!==compareKey()){nodes.push(btn('对比两套配队','compareOpen'));return;}
  const {rows,verdict}=compareReview();
  nodes.push(section('同敌推演'),card(verdict,comparisonNote));
  for(const [i,r] of rows.entries()){
    const label=i?'B':'A';
    nodes.push(card('方案 '+label+'　'+(r.error||r.losses),r.error?'':r.range+'\n'+r.officers+' · '+r.units+'\n'+r.reason+'\n'+r.bondText),
      group(btn((comparison.slot===i?'正在编辑 ':'编辑方案 ')+label,'compareSlot',i),{...btn('演武试打 '+label,'compareTrial',i),enabled:!r.error}));
  }
  nodes.push(btn('收起对比','compareClose'));
}
function comparisonReplay(nodes){
  nodes.push(section('配队演武 · 方案 '+comparisonTrial.comparison));
  replayField(nodes,comparisonTrial,false);
  if(comparisonOther)nodes.push(btn('同回合看方案 '+comparisonOther.comparison,'comparePeer'));
  nodes.push(card(battle.outcomes[comparisonTrial.outcome]+' · 本场损兵 '+(comparisonTrial.count-comparisonTrial.player)+' 人','同组推演第 1 场，无消耗'),primary('返回配队对比','back'));
}
function muster(nodes){
  roster();
  const site=convoy?game.scoutRoute(convoy):selected(),ground=site&&terrainFor(site);
  const chosen=selectedExpedition();
  const limit=convoy?Math.min(freight.max,game.commandLimit(team)):game.commandLimit(team),count=battle.total(army);
  const guard=site?(site.enemy||site.kind||'守军')+' '+(site.hp??site.troops??'待侦察')+' · '+(battle.formations[site.formation]?.name||'敌阵待侦察'):'待选择目标';
  const locked=!wildId&&game.campaignLock(target,now());
  const warning=locked||(count>limit?'超过统兵上限，请减兵或增派武将。':convoy?'护运至少编入 '+freight.min+' 人':'');
  const operation=site?.crossingRoute?crossingPanel(stat()).route.effect:'';
  nodes.push(folio(site?.name||'出征布阵','出征布阵 · '+(chosen?'统兵 '+count+' / '+limit:'待选队伍'),guard,'',{
    note:[warning,operation].filter(Boolean).join(' · '),
    actions:[btn(musterIntel?'收起敌情':'查看敌情','musterIntel')]
  }));
  if(!wildId&&comparison.key===compareKey())nodes.push(choices([
    btn('方案 A','compareSlot',0),btn('方案 B','compareSlot',1)
  ],comparison.slot));
  const lists=game.expeditionTeams();
  const teams=lists.flatMap((ids,slot)=>ids?[{id:slot,title:expeditionLabel(slot),
    detail:ids.map(id=>game.heroes[id].name).join('、')+' · 可领 '+game.commandLimit(ids)+' 人',
    active:Boolean(chosen)&&slot===expeditionSlot,op:'expeditionPick'}]:[]);
  nodes.push(section('选一支出征队伍'));
  if(teams.length)nodes.push({kind:'siteIndex',sites:teams});
  if(chosen)nodes.push(card(expeditionLabel(expeditionSlot)+' · 已选',expeditionNames(chosen)));
  else nodes.push(card('请选择一支三人队',teams.length?'点选一支队伍参加本次出征。':'先到「出征武将」保存一支队伍。'));
  nodes.push(btn('出征武将 · 管理队伍','expeditionOpen'));
  if(musterIntel)intel(nodes);
  if(!wildId&&waterSites[target]&&!musterIntel)nodes.push(btn('按战法配兵','waterLineup'));
  if(!wildId&&target==='sanying')nodes.push(card('截令 · 三选一','压弩、断火、破垒分别需要骑兵、弓兵、工兵占全队四分之一。'),choices(Object.entries(interceptOrders).map(([k,v])=>btn(v,'interceptOrder',k)),order));
  const enemy=site?.formation&&battle.formations[battle.roundFormation(site,1)];
  if(ground)nodes.push(card(ground.name,terrainRules(ground,battle.formations).join(' ／ ')||ground.note));
  nodes.push(section('军阵'),choices(Object.entries(battle.formations).map(([id,f])=>{
    const edge=!enemy?'':battle.formations[f.beats]===enemy?'advantage':enemy.beats===id?'warning':'';
    const hint=edge==='advantage'?'克制优势':edge==='warning'?'被克制警告':'';
    return {...btn(f.name+(hint?'\n'+hint:''),'formation',id),edge};
  }),formation));
  if(enemy){
    const current=battle.formations[formation],side=battle.formations[current.beats]===enemy?'我方':enemy.beats===formation?'敌方':'';
    const a=ground?.formations[formation]||0,z=ground?.formations[battle.roundFormation(site,1)]||0;
    nodes.push(card('阵型对照',(side?side+'命中威力 +'+formationEdge.power+'% · 基础暴击率 +'+formationEdge.critical+' 个百分点（可被技能抵消）':'双方无克阵加成')+
      (a||z?'\n地形阵型命中威力 · 我方 '+signed(a)+' · 敌方 '+signed(z):'')));
  }
  const room=count<draftLimit();
  nodes.push(section('兵种'),group(
    {...btn('一键最优配兵','optimizeArmy'),enabled:!wildId&&draftLimit()>=battle.MIN_TROOPS},
    {...btn('一键补满兵力','all'),enabled:draftLimit()>0&&count!==draftLimit()}
  ));
  for(const k of unitKeys)nodes.push({kind:'stepper',title:unitName(k),detail:army[k]+'/'+stat().units[k],buttons:[
    {...btn('−5','armQuick',k,-5),enabled:army[k]>0},{...btn('−1','armQuick',k,-1),enabled:army[k]>0},
    {...btn('+1','armQuick',k,1),enabled:room&&army[k]<stat().units[k]},{...btn('+5','armQuick',k,5),enabled:room&&army[k]<stat().units[k]}
  ]});
  const effects=activeEffects((chosen||[]).map(game.commandProfile),army);
  for(const bond of effects.bonds)nodes.push(card(bond.name,bond.text+(bond.active?'':' · 未配对应兵种')));
  const jobs=effects.specialties.filter(effect=>effect.active);
  if(jobs.length)nodes.push(card('兵种专精',jobs.map(job=>job.name+' '+job.text).join(' ／ ')));
  if(musterIntel)for(const id of team){
    const h=game.heroes[id];
    if(h.role)nodes.push(card(h.name+' · '+h.role,(game.heroRecord(id).level<5?'五级解锁 · ':'')+h.roleHint));
  }
  if(wildId&&wildNode()){
    const r=wild.rally,n=wildNode(),join=r?.waiting&&!r.member&&r.node===n.id;
    const quote=wildRoute(n,army);
    if(join)nodes.push(card('应约合击',rallyLines(r,now()).join('　')+' · 我军行程 '+Math.ceil(quote.travel/1000)+' 秒'));
    if(!r?.member)nodes.push({...primary(join?'应约并出发':'按此编队约朋友',join?'partyJoin':'partyInvite'),enabled:Boolean(chosen)&&n.canRally&&stat().wallet.food>=quote.cost&&!stat().hunt?.active&&!stat().mission&&battle.total(army)>=6&&battle.total(army)<=game.commandLimit(team)});
    nodes.push(card('约战行粮','行程 '+Math.ceil(quote.travel/1000)+' 秒 · 需粮 '+quote.cost+' / 现有 '+stat().wallet.food+'。五分钟无人应约退粮，先到者等候友军。'));
  }
  if(wildId&&wildNode()?.tier==='elite'){
    nodes.push(btn('抢先接战','intent','attack'),btn('协攻精锐','intent','assist'));
    for(const m of wild.marches||[])if(!m.mine&&m.node===wildId&&m.phase!=='return')nodes.push(btn('截击第 '+m.no+' 路军','intent','intercept',m.id));
  }
  comparePanel(nodes);
  nodes.push({...primary((!wildId&&comparison.key===compareKey()?'以方案 '+(comparison.slot?'B':'A')+' 出征　':'出征　')+battle.total(army)+' 人','dispatchSaved'),enabled:Boolean(chosen)&&count<=limit&&count>=(convoy?freight.min:battle.MIN_TROOPS)&&(!convoy||stat().wallet.food>=freight.deposit)&&!stat().mission&&!stat().hunt?.active&&(wildId||!game.campaignLock(target,now()))&&(wildId||battle.targets[target]?.road!=='relief'||team.length>0)});
}
function reports(nodes){
  if(stat().campaign.hefei)nodes.push(btn('江东周战役 · 周战报','weeklyOpen'));
  resumePrep(nodes);
  const s=stat();
  if(s.mission){
    const m=s.mission,p=battle.progress(m,now());
    const phase=({march:'行军中',fight:'交战中',return:'回营中',done:'等待结算'})[p.phase];
    nodes.push(folio(sTitle(m),'出征军情　·　'+phase,(m.commander?.name||'青川军')+'领军 '+m.count+' 人 · '+battle.formations[m.formation].name,fieldArt(battle.reportTarget(m)),{
      wideArt:true,metric:p.seconds?'剩余 '+p.seconds+' 秒':'第 '+p.round+' 回合',fill:(now()-m.start)/(m.end-m.start),
      actions:p.phase==='fight'||p.phase==='return'?[primary('观战','report',-1)]:[]}));

  }else nodes.push(folio('部队驻城','军营　·　待命','现有兵力 '+s.wallet.troops+' 人','buildings/camp-'+s.levels.camp+'.webp',{actions:[primary('前往世界地图','page','map')]}));
  if(online&&s.hunt?.active)nodes.push(btn('查看讨寇部队','wild'));
  nodes.push(section('历史战报'));
  for(const [i,r] of s.reports.entries())nodes.push(btn((r.joint?'双军合报 · ':'')+sTitle(r)+' · '+battle.outcomes[r.outcome]+'　归营 '+r.player+' 人','report',i));
}
function replay(nodes){
  const s=stat();let m=report<0?s.mission:s.reports[report];
  if(!m||m.start!==reportStart){
    report=s.reports.findIndex(r=>r.start===reportStart);m=report<0?null:s.reports[report];
  }
  if(!m){page='reports';playing=false;reports(nodes);return;}
  replayField(nodes,m,report<0);
  if(report>=0){
    if(encounterFor(m)?.id==='huochuan'&&m.army)nodes.push(btn('按此打法备战','prepSave','report'));
    if(m.joint){nodes.push(section('双军合报'));for(const line of jointLines(m.joint))nodes.push(card(line));}
    if(m.crossing)nodes.push(card('江东争渡',crossingReport(m)));
    for(const text of veteranReviewLines(m,battle))nodes.push(card('守军军令',text));
    if(m.awards?.length)nodes.push(card('参战经验',m.awards.map(a=>a.name+' +'+a.xp).join(' · ')));
    for(const award of officerAwards(m)){
      if(!s.owned.includes(award.index))continue;
      const growth=game.officerGrowth(award.index);
      nodes.push(btn(game.heroes[award.index].name+' · '+(growth.ready?'可晋级':'查看成长'),'hero',award.index));
    }
    if(m.conquest)nodes.push(card(m.conquest,m.loot?.elite?'精英券 +'+m.loot.elite:''));
  }
  if(report>=0&&m.road)nodes.push(card(districts[roadSites[m.targetId].region].name.split(' · ')[1]+' · '+sTitle(m),roadResult(m)));
  if(firstReplay)nodes.push(folio('首战'+battle.outcomes[m.outcome],'首战指引已完成',m.count+' 人出征，'+m.player+' 人归营。回城后可收资源、升级建筑，再去沙盘挑战资源地。','',{
    actions:[primary('回主城','page','city')]
  }));
}
function replayField(nodes,m,live){
  const timeline=battle.battleTimeline(m),progress=live?battle.progress(m,now()):null;
  const frames=live&&progress.phase==='march'?timeline.slice(0,1):live&&progress.phase==='fight'?timeline.filter(e=>e.round<=progress.round):timeline;
  if(playing&&step>=frames.length&&!live)playing=false;
  step=Math.max(0,Math.min(step,frames.length-1));
  const e=frames[step],t=battle.reportTarget(m);
  const parties=battleParties(m),actor=castIdentity(parties,e),cue=battleCue(m,e);
  const before=frames[Math.max(0,step-1)];
  const sound=e.kind==='skill'?(beats.sounds[e.ultimate]?'cast-'+beats.sounds[e.ultimate]:'skill-'+(e.skillKind||'attack')):
    e.kind==='hit'?(e.critical?'critical':({brace:'skill-guard',cable:'skill-guard',rally:'skill-unit',beacon:'skill-unit'}[cue?.id]||'strike')):'';
  const effect=e.kind==='skill'?e.name:e.kind==='hit'?(e.critical?'暴击':'命中')+' · 减员 '+e.loss:'列阵';
  nodes.push({kind:'battle',fireScene:fireSkiffScene(m,e),redCharge:redCharge(m,e),height:e.water?.label==='横江火攻'?338:294,troopBeats:beats.troops,release:beats.release,impact:beats.impact,sound,beforeAllies:before.playerUnits||{},beforeFoes:before.enemyUnits||{},beforeAlly:before.player,beforeEnemy:before.enemy,visual:skillVisual(e),step,playing,rate,frameMs:frameDuration(m,e),title:sTitle(m),round:e.round,parties,actor,cue:cue?.id||'',cueTitle:cue?.title||'',baseAllies:m.army||{},baseFoes:m.enemyArmy||{},ultimate:e.ultimate||'',castDetail:e.detail||'',practiceSide:m.practice?(practiceSides[e.side]||''):'',skillKind:e.skillKind||'',loss:e.loss||0,commander:parties.ally[0].asset,caster:actor?.name||'',casterAsset:actor?.asset||'',leftForm:battle.formations[m.formation]?.name||'',rightForm:battle.formations[m.rounds[Math.max(0,e.round-1)]?.enemyFormation||m.opponent?.formation]?.name||'',art:fieldArt(t),left:m.commander?.name||'青川军',enemyCommander:parties.enemy[0].asset,right:m.opponent?.name||'守军',ally:e.player,enemy:e.enemy,allyMax:m.count,enemyMax:frames[0].enemy,effect,side:e.side||'',critical:e.critical||false,event:e.kind,cursor:(m.comparison||'')+m.start+'-'+step+'-'+impactReview,allies:e.playerUnits||{},foes:e.enemyUnits||{}});
  nodes.push({kind:'playback',step,total:frames.length,playing,live,actions:[
    {...btn('上一步','frame',-1),enabled:step>0},primary(playing?'暂停':!live&&step===frames.length-1?'重播':'播放','play'),{...btn('下一步','frame',1),enabled:step<frames.length-1},btn(rate+'×','speed')]});
  const opening=e.kind==='start'?openingHighlights(m.strategy):[];
  if(opening.length)nodes.push(card('开场羁绊',opening.join('\n')));
  if(cue)nodes.push(card(cue.title,cue.detail+' · '+hitAccounting(e)));
  else if(e.water)nodes.push(card('本次命中 · 战法对照',waterHit(e.water)));
  if(!live&&page!=='redClip'&&encounterFor(m)){
    const idx=chargeFrame(battle,m);
    nodes.push(group(...(idx>=0?[btn('回看'+encounterFor(m).skill,'chargeReplay',idx)]:[]),btn('换兵换阵再战','redOpen')));
  }
  const moments=keyMoments(m,frames);
  if(moments.length)nodes.push({kind:'siteIndex',sites:moments.map(k=>({id:k.index,title:k.label,detail:'',active:k.index===step,op:frames[k.index].water?.label&&frames[k.index].water.label===encounterFor(m)?.skill?'chargeReplay':k.label.includes('暴击 · 损兵')?'impactReplay':'moment'}))});
  const detail=e.kind==='skill'?((e.caster||'军中武将')+'施放'+e.name+(e.detail?' · '+e.detail:'')):
    e.kind==='hit'?((e.side==='ally'?'我军':'敌军')+(e.critical?'打出暴击':'命中')+'，对方损失 '+e.loss+' 人'):'两军列阵';
  nodes.push(folio(effect,'第 '+e.round+' 回合　·　'+(e.side==='enemy'?'敌军':e.side==='ally'?'我军':'战况'),detail,'',{note:e.tactic?e.tactic.name+(e.tactic.blocked?' · 已反制':' · 已生效'):'',actions:[]}));

}
function redEdit(nodes){
  const r=redLab.a;
  function row(label,r,slot){
    nodes.push(card(label+' · '+battle.outcomes[r.outcome]+' · 我军损兵 '+(r.count-r.player)+' 人',redRow(battle,r)+'　'+chargeResult(r)),
      btn(chargeFrame(battle,r)>=0?(redLab.scenario.id==='huochuan'&&slot==='b'?'回看 B · ':'回看')+redLab.scenario.skill:'回看全场','redWatch',slot));
  }
  nodes.push(section(redLab.scenario.name+'复战'),card('同敌复战',redLab.note));row('A 原编队',r,'a');
  if(redLab.scenario.id==='huochuan')nodes.push(btn('沿用 A 备战','prepSave','a'));
  nodes.push(section('B 改编队 · '+r.count+' 人'),card('次轮反制条件',redLab.scenario.hint));
  nodes.push(section('阵型'),group(...Object.entries(battle.formations).map(([k,v])=>({...btn(v.name,'redChange','formation',k),primary:k===redLab.formation}))));
  if(redLab.scenario.id==='huochuan')nodes.push(section('从原队快速配兵'),group(btn('配弓兵截火','redChange','preset','volley'),btn('配工兵断缆','redChange','preset','cable')));
  nodes.push(section('从哪个兵种调出'),group(...unitKeys.map(k=>({...btn(battle.unitTypes[k].short+' '+redLab.army[k],'redChange','donor',k),primary:k===redLab.donor}))));
  nodes.push(group(...[1,5].map(k=>({...btn('每次 '+k+' 人','redChange','amount',k),primary:k===redLab.amount}))));
  nodes.push(section('换成哪个兵种'),group(...unitKeys.map(k=>({...btn('换入'+battle.unitTypes[k].short,'redChange','transfer',k),enabled:k!==redLab.donor&&redLab.army[redLab.donor]>0}))));
  nodes.push(primary('用 B 再打'+redLab.scenario.name,'redFight'));
  if(redLab.scenario.id==='huochuan')nodes.push(primary('按此打法备战','prepSave','draft'));
  if(redLab.b){nodes.push(card(redDelta(r,redLab.b),redLosses(r,redLab.b).join('\n')));row('B 改编队',redLab.b,'b');}
  if(redLab.samples.length>1)nodes.push(card('各打法最近一次实测',redLab.samples.map(r=>sampleSummary(battle,r)).join('\n')));
  nodes.push(btn('返回','back'));
}
function redClip(nodes){replayField(nodes,redReport,false);nodes.push(primary('返回复战对比','back'));}
function drill(nodes){
  const d=practice.draft,total=battle.total(d.army),label=practiceSides[practice.side];
  const officer=key=>trialOfficers.find(h=>h.asset===key);
  nodes.push(folio('双军演武','五级一星 · 试用','双方各借兵百人，从五名名将、七名精英中任选三将。演武无消耗、无奖励。','effects/chengdu-field.webp',{wideArt:true,actions:[]}));
  for(const [id,name] of Object.entries(practiceSides))nodes.push(card(name+'阵容',practiceLineup(practice.sides[id],battle)));
  nodes.push(choices(Object.entries(practiceSides).map(([id,name])=>btn('编辑'+name,'drillSide',id)),practice.side));
  nodes.push(section(label+' · 点选军位，再选武将'),{kind:'drillTeam',active:d.slot,officers:d.team.map(key=>{const {asset,name,faction}=officer(key);return {asset,name,faction};})});
  nodes.push(choices(['全部','名将','精英'].map(g=>btn(g,'drillGrade',g)),drillGrade));
  nodes.push({kind:'siteIndex',sites:trialOfficers.filter(h=>drillGrade==='全部'||h.grade===drillGrade).map(h=>({id:h.asset,title:h.name,detail:h.faction+' · '+h.grade+' · '+h.skills[2].name,active:d.team[d.slot]===h.asset,op:'drillOfficer'}))});
  const h=officer(d.team[d.slot]);
  nodes.push(card(h.name+' · '+h.skills[2].name,h.skills[2].description));
  nodes.push(section(label+'阵型'),choices(Object.entries(battle.formations).map(([id,f])=>btn(f.name,'drillFormation',id)),d.formation));
  nodes.push(section('配兵　'+total+' / '+practiceLimit),group(...Object.entries(practicePresets).map(([id,p])=>btn(p.name,'drillEdit','preset',id))));
  for(const k of unitKeys)nodes.push({kind:'stepper',title:unitName(k),detail:''+d.army[k],buttons:[
    {...btn('−5','drillEdit','arm',k,-5),enabled:d.army[k]>0},{...btn('＋5','drillEdit','arm',k,5),enabled:total<practiceLimit}]});
  nodes.push(card('调兵','每次调动 5 人，编满时先减兵再换兵种。相同配置重打可复现同一战局。'));
  const other=practice.side==='ally'?'enemy':'ally';
  nodes.push(btn('编辑'+practiceSides[other]+'编队','drillSide',other));
  if(!practice.ready())nodes.push(card('兵力不足','双方各需至少 '+battle.MIN_TROOPS+' 人，请补足后开战。'));
  nodes.push({...primary('开始演武','drillFight'),enabled:practice.ready()});
  if(practice.last)nodes.push(btn('查看上场演武','drillReview'));
}
function drillReplay(nodes){
  replayField(nodes,practice.last,false);
  nodes.push(primary('查看演武复盘','drillReview'));
}
function drillReview(nodes){
  const r=practice.last;
  nodes.push(folio(battle.outcomes[r.outcome]+' · '+r.rounds.length+' 回合','演武复盘',battle.formations[r.formation].name+' 对 '+r.opponent.name,
    fieldArt(r.practice),{metric:'我军余 '+r.player+' / '+r.count+'　对手余 '+r.enemy+' / '+r.opponent.troops,wideArt:true,actions:[]}));
  nodes.push(choices(Object.entries(practiceSides).map(([id,name])=>btn(name+'复盘','reviewSide',id)),reviewSide));
  const analysis=practiceAnalysis(battle,r,reviewSide);
  nodes.push(card(practiceSides[reviewSide]+'阵型与阵营',analysis.summary));
  for(const line of practiceReview(battle,r,reviewSide)){
    nodes.push(card(line.title,line.detail));
    if(line.index>=0)nodes.push(btn('回看'+line.title,'drillWatch',line.index));
  }
  nodes.push(section('逐回合克制'),card('如何读战果','固定本次暴击和随机值，分别移除一种克制，比较伤亡差。两项差值独立计算。'));
  for(const line of analysis.rounds)nodes.push(card(line.title,line.detail));
  nodes.push(group(btn('完整回放','drillWatch',0),primary('调整编队再战','drillOpen')));
}
function weekly(nodes){
  const week=game.eastWeek(now()),stage=weeklyStage(week);
  weeklyView(nodes,game,battle,week,stage,weeklyLineup,weeklyEditing,{btn,primary,card,section,group,choices});
}
function weeklyClip(nodes){replayField(nodes,weeklyReplay,false);nodes.push(primary('返回周战报','back'));}
function output(){
  const nodes=[];({city,heroes,expeditions,map,atlas,corridor,news,agreement,wild:wilds,muster,reports,replay,drill,drillReplay,drillReview,comparisonReplay,redEdit,redClip,preparation,weekly,weeklyClip})[page](nodes);
  const result={page,newsScope,identity:online?identity:null,viewKey:page==='weekly'?'weekly-'+weeklyId+'-'+weeklyEditing:page==='drill'?'drill-'+practice.side:page==='heroes'&&hero!==null?'officer-'+hero:page,nodes,online,delay:(page==='replay'||page==='drillReplay'||page==='comparisonReplay'||page==='redClip'||page==='weeklyClip')&&playing?(nodes.find(n=>n.kind==='battle')?.frameMs||850)/rate:850,wallet:stat().wallet,status:price(stat().wallet),log:notice||stat().log,request:pending};
  if(online&&identity){
    result.brief=returnBrief(stat(),battle,now());
    result.roleTotals='武将 '+stat().owned.length+' 名 · 领地 '+Object.keys(stat().territory).length+' 处 · 战报 '+stat().reports.length+' 份';
  }
  if(!online&&dirty){result.save=save;dirty=false;}
  pending=null;notice='';return JSON.stringify(result);
}
export function update(op,a){
  if(!online){game.reconcile(now());game.settleBattle(now());}
  if(op==='tick'){if(playing&&step===clipStop){playing=false;clipStop=null;}else if(playing)step++;}
  else click(op,a);
  return output();
}
export function server(reply){
  const previous=page==='weekly'?weeklyStage(game.eastWeek(now())).record?.attempts||0:0;
  const switched=reply.message==='已登录云端角色'||identity&&reply.identity&&identity.id!==reply.identity.id;
  online=true;identity=reply.identity||null;offset=reply.serverTime-Date.now();open(JSON.stringify(reply.state));
  if(switched){
    page='city';region='west';target='chengdu-fields';wild=null;wildId='';hero=null;reportStart=null;redLab=null;
    trainingPlan=null;convoy='';expeditionSlot=null;playing=false;comparisonTrial=null;comparisonOther=null;practice=createPractice(battle);resetArmy();
  }
  if(reply.world)wild=reply.world;
  if(reply.message==='已找到约战，可核对目标并编队'&&wild?.rally){page='wild';click('wildTarget',[wild.rally.node]);}
  if(page==='weekly'&&!switched&&(weeklyStage(game.eastWeek(now())).record?.attempts||0)>previous)weeklyEditing=false;
  notice=reply.message||'云端军情已同步';
  if(reply.message==='已登录云端角色')notice+=' · 武将 '+stat().owned.length+' 名 · 领地 '+Object.keys(stat().territory).length+' 处 · 战报 '+stat().reports.length+' 份';
  if(trainingPlan!=null&&trainingPlan===stat().preparation?.id&&reply.message?.startsWith('点兵入伍')&&facility==='camp'&&page==='city')page='preparation';
  if(reply.message==='横江备战草案已保存'&&stat().preparation){page='preparation';playing=false;}
  if(page==='preparation'&&!stat().preparation)page=stat().mission?'reports':'city';
  if(page==='muster'&&(stat().mission||stat().hunt?.active))page=wildId?'wild':departurePage();
  return output();
}
export function offline(raw){online=false;identity=null;offset=0;wild=null;wildId='';hero=null;page='city';playing=false;open(raw);return update('tick',[]);}

export function action(op,json){return update(op,JSON.parse(json));}
export function receive(json){return server(JSON.parse(json));}
