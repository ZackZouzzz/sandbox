// Run with Rhino's shell after platform.js and the rules.js extracted from the APK.
var clock=1750000000000, saved='',view;
Date.now=function(){return clock;};
// Keep combat assertions about specific rounds independent of the build machine's random rolls.
var battleSeed=73481;
Math.random=function(){battleSeed=(battleSeed*1664525+1013904223)>>>0;return battleSeed/4294967296;};
function assert(ok,why){if(!ok)throw new Error(why);}
function read(raw){view=JSON.parse(raw);if(view.save)saved=view.save;return JSON.parse(saved);}
function act(op,args){return read(NativeGame.action(op,JSON.stringify(args||[])));}
var state=read(NativeGame.boot(''));
assert(view.page==='city'&&state.wallet.troops===0,'fresh native city');
// A completely empty roster can borrow every legendary, fight and replay without touching campaign data.
var beforeDrill=saved;
act('page',['heroes']);act('drillOpen');
assert(view.page==='drill'&&state.owned.length===0,'空档进入演武');
act('drillFight');assert(view.page==='drillReplay'&&view.nodes[0].ally===100,'借兵开战');
act('drillReview');act('reviewSide',['enemy']);var enemyLines=view.nodes.filter(function(n){return n.op==='drillWatch';});
assert(enemyLines.length>=2,'对手实际施放');act('drillWatch',enemyLines[0].args);assert(view.nodes[0].side==='enemy'&&view.nodes[0].ultimate,'对手回放跳转');
act('back');act('reviewSide',['ally']);var lines=view.nodes.filter(function(n){return n.op==='drillWatch';});
assert(lines.length===3,'推荐三将分别触发专属');
act('drillWatch',lines[0].args);assert(view.nodes[0].ultimate&&view.nodes[0].event==='skill','直达真实施放');
act('back');act('drillOpen');act('drillEdit',['slot',0]);act('drillOfficer',['lu-bu']);
act('drillEdit',['preset','mounted']);act('drillFormation',['wedge']);act('drillSide',['enemy']);act('drillFormation',['square']);act('drillOfficer',['gao-shun']);act('drillEdit',['arm','bow',-5]);act('drillSide',['ally']);
act('drillEdit',['arm','horse',-5]);act('drillEdit',['arm','bow',5]);
act('drillFight');assert(view.nodes[0].commander==='lu-bu'&&view.nodes[0].right==='高顺'&&view.nodes[0].enemyMax===95&&view.nodes[0].rightForm==='方圆阵'&&view.nodes[0].allies.horse===55,'自由选将、调兵和换阵');
act('drillReview');act('drillWatch',[0]);act('back');act('back');act('back');
assert(view.page==='heroes'&&saved===beforeDrill&&!view.request,'重复试用和回放不写档不发云端指令');
state=act('draw',['normal',1]);assert(state.owned.length===1,'招将');
state=act('work',['camp','spear']);assert(state.jobs.camp.unit==='spear','练兵');
clock+=10000;
state=act('work',['camp','spear']);assert(state.units.spear===8,'点兵');
state=act('work',['farm','spear']);assert(state.harvests>0,'收获');
act('page',['map']);act('region',['west']);act('target',['chengdu-fields']);act('muster');
act('formation',['wedge']);state=act('dispatch');
assert(state.mission.count===8&&state.mission.team[0].index===state.owned[0],'三国游戏规则出征');
var travelSave=saved,end=state.mission.end;
clock=state.mission.arrive+1;
act('report',[-1]);assert(view.nodes[0].kind==='battle','实时观战');
clock=end+1;state=act('tick');
assert(view.page==='replay'&&view.nodes[1].live===false&&state.reports.length===1,'实时观战归营后接续同一战报');
var receipt=saved;act('speed');act('frame',[1]);act('tick');
assert(saved===receipt,'回放与调速不修改已结算的存档');
// Restore the original march to exercise the separate restart-during-travel path.
saved=travelSave;clock=end-500;
read(NativeGame.boot(saved));assert(JSON.parse(saved).mission.end===end,'行军读档');
clock=end+1;state=act('tick');assert(!state.mission&&state.reports.length===1,'归营');
var troops=state.wallet.troops,food=state.wallet.food;
act('page',['reports']);act('report',[0]);assert(view.nodes[0].kind==='battle','原生战报场景');
act('frame',[1]);assert(view.nodes[0].ally<=8,'逐事件回放');
read(NativeGame.boot(saved));state=act('tick');
assert(state.reports.length===1&&state.wallet.food===food&&state.wallet.troops===troops,'重复读档不重复结算');
print('PASS · fresh city, recruitment, harvest, training, deployment, resume, settlement, replay and restart');


saved='';state=read(NativeGame.boot(''));act('page',['city']);
function guideButton(){return view.nodes[0].actions[0];}
function pressGuide(){var b=guideButton();assert(b.enabled!==false,'可执行引导');return act(b.op,b.args);}
assert(guideButton().args[0]==='recruit','主城首屏普通招募');
pressGuide();pressGuide();assert(!guideButton().enabled,'练兵倒计时');
var recruitProgress=saved;state=read(NativeGame.boot(recruitProgress));clock=state.jobs.camp.end;act('tick');
pressGuide();pressGuide();
if(guideButton().args[0]==='gather-farm')pressGuide();
clock=JSON.parse(saved).jobs.camp.end;act('tick');pressGuide();
if(guideButton().args[0]==='gather-farm')pressGuide();
assert(guideButton().args[0]==='dispatch','主城首战混编');state=pressGuide();
assert(state.mission.army.spear>0&&state.mission.army.bow>0&&state.mission.team.length===1,'已配好武将与两兵种');
clock=state.mission.end+1;act('tick');assert(guideButton().op==='guideReport','一键看首战');
state=pressGuide();assert(view.page==='replay'&&state.guideDone&&state.reports.length===1,'打开战报并完成引导');
print('PASS · five-step native first march with restart and report');

// Continue the actual first battle save with a level-two, fully supplied west garrison.
state.levels.town=2;state.territory['chengdu-fields']=clock;
state.units={spear:48,horse:0,engineer:0,bow:0};state.wallet.troops=48;
saved=JSON.stringify(state);read(NativeGame.boot(saved));act('page',['city']);
function frontAction(){
  var p=view.nodes.find(function(n){return n.kind==='folio'&&n.actions&&n.actions[0]&&n.actions[0].op==='frontGo';});
  assert(p,'战区进军主操作');return p.actions[0];
}
act('frontPreference',['east']);assert(frontAction().args[2]==='chaisang-woods','自主选择东线');
act('frontPreference',['west']);act('frontPreference',['hide']);read(NativeGame.boot(saved));
assert(view.nodes[0].op==='frontPreference','收起状态读档');act('frontPreference',['show']);
act('frontPact',['west']);act('chooseRegionPact',['west','patrol']);act('frontHome');
for(var objective of ['hanzhong-woods','jiange']){
  var action=frontAction();assert(action.args[2]===objective,'正确的本区下一站');
  act(action.op,action.args);assert(view.page==='muster','进入正常编队');
  state=act('dispatch');assert(state.mission&&state.mission.outcome==='win','真实出征且胜利');
  act('page',['city']);assert(frontAction().args[1]==='mission','行军占用入口');
  clock=state.mission.end+1;state=act('tick');
}
assert(state.campaign.jiange&&frontAction().args[2]==='jiangling-fields','剑阁首胜后转入荆州');
var issued=state.wallet.elite;read(NativeGame.boot(saved));assert(act('tick').wallet.elite===issued,'重启不重发');
print('PASS · native west pact, second land, Jiange, next region, collapse and restore');

// Use the existing Jiange victory to open both daily operations through the native UI.
var roadBase=JSON.parse(saved);
roadBase.units={spear:24,horse:6,engineer:8,bow:10};roadBase.wallet.troops=48;
for(var duty of ['road-escort','road-relief']){
  saved=JSON.stringify(roadBase);read(NativeGame.boot(saved));act('page',['map']);
  assert(view.nodes.some(function(n){return n.title==='剑阁军情 · 汉中粮道';}),'益州军情');
  act('roadMuster',[duty]);state=act('dispatch');assert(state.mission.targetId===duty,'按选择出征');
  clock=state.mission.end+1;state=act('tick');var result=state.reports[0];
  assert(result.outcome==='win'&&state.roadDay>=0,'粮道归营');
  act('page',['city']);assert(!view.nodes.some(function(n){return n.actions&&n.actions.some(function(b){return b.op==='roadMuster';});}),'同日不能再派队');
  if(duty==='road-escort'){
    assert(state.roadGrain===60,'骑兵护粮');
    clock=Math.max(clock,state.jobs.farm.end);state=act('work',['farm','spear']);
    assert(state.roadGrain===0,'护粮实际入库');
  }else assert(result.road.merit===16&&result.awards[0].xp>=38,'击援战功');
}
print('PASS · native grain-road branches, second dispatch lock and farm receipt');

// Both ports reuse normal muster, deploy and report screens. Recover the same old save for each branch.
for(var site of [['central','ford-bridge'],['central','ford-hold'],['east','river-skiffs'],['east','river-cargo']]){
  var ports=JSON.parse(JSON.stringify(roadBase));ports.campaign.xiangyang=ports.campaign.hefei=true;delete ports.waterDays;
  ports.owned=[1,2];ports.units={spear:18,horse:6,engineer:10,bow:14};ports.wallet.troops=48;
  saved=JSON.stringify(ports);read(NativeGame.boot(saved));act('page',['map']);act('region',[site[0]]);
  assert(view.nodes.some(function(n){return n.actions&&n.actions.some(function(b){return b.op==='roadMuster'&&b.args[0]===site[1];});}),'区域军情入口');
  act('roadMuster',[site[1]]);act('waterLineup');state=act('dispatch');assert(state.mission.targetId===site[1],'水路编队出征');
  clock=state.mission.end+1;state=act('tick');var operation=state.reports[0];assert(operation.rounds.some(function(r){return r.water&&r.water.met;}),'战报记录实际达标回合');
}
print('PASS · native regional musters and four waterfront reports');

// Compare a real ford guard twice with independent drafts, then march with the selected one.
saved=JSON.stringify(ports);read(NativeGame.boot(saved));act('page',['map']);act('roadMuster',['ford-hold']);
act('compareOpen');var campaignBefore=saved;
act('compareSlot',[1]);act('waterLineup');act('arm',['spear',-1]);act('formation',['square']);
var bLine=view.nodes.filter(function(n){return n.title&&n.title.indexOf('方案 B　')===0;})[0].detail;
act('compareSlot',[0]);act('compareTrial',[0]);
var aField=view.nodes.filter(function(n){return n.kind==='battle';})[0];
assert(view.page==='comparisonReplay'&&aField.allyMax===48,'原配队进演武');
act('back');act('compareTrial',[1]);var bField=view.nodes.filter(function(n){return n.kind==='battle';})[0];
assert(bField.allyMax<48&&aField.enemyMax===bField.enemyMax,'同守军两套独立配兵');
act('frame',[1]);act('back');act('compareSlot',[1]);
assert(saved===campaignBefore&&!view.request&&view.nodes.some(function(n){return n.detail===bLine;}),'试打不改存档、方案可恢复');
act('compareTrial',[1]);assert(view.nodes.some(function(n){return n.kind==='battle'&&JSON.stringify(n)===JSON.stringify(bField);}), '试打首帧可复现');
act('back');state=act('dispatch');assert(state.mission.count===bField.allyMax&&state.mission.formation==='square'&&state.mission.targetId==='ford-hold','按方案 B 正式出征');
print('PASS · paired native forecasts, independent armies, cost-free replay and real dispatch');

var advanced=JSON.parse(JSON.stringify(ports));
advanced.owned=[1,2,3];advanced.units={spear:70,horse:50,engineer:50,bow:50};advanced.wallet.troops=220;
advanced.levels.town=10;advanced.heroProgress={1:{level:10},2:{level:10},3:{level:10}};
saved=JSON.stringify(advanced);read(NativeGame.boot(saved));act('page',['map']);act('region',['east']);act('target',['sanying']);act('muster');
act('compareOpen');act('interceptOrder',['fire']);act('compareTrial',[0]);
assert(view.page==='comparisonReplay','濡须截令可演武');act('back');state=act('dispatch');
assert(state.mission.order==='fire'&&state.mission.rounds[1].water.crew.indexOf('断火船')>=0,'真实出征保留截令');
clock=state.mission.end+1;state=act('tick');assert(state.reports[0].awards.length===3,'战斗结算三将经验');
var training=JSON.parse(JSON.stringify(ports));training.owned=[1];training.heroProgress={1:{level:1,xp:0}};
saved=JSON.stringify(training);read(NativeGame.boot(saved));act('page',['map']);act('region',['west']);act('target',['liangdao']);act('muster');
act('arm',['bow',1]);state=act('dispatch');assert(!state.mission,'安卓阻止超统兵出征');act('all');act('formation',['square']);state=act('dispatch');
assert(state.mission.count===32,'一级主将 32 兵');clock=state.mission.end+1;state=act('tick');
assert(state.heroProgress[1].xp>=20,'打野实得经验');state=act('develop',[1,'level']);assert(state.heroProgress[1].level===2,'战后晋级');
print('PASS · native high guard, orders, command cap and combat advancement');

var paired=JSON.parse(JSON.stringify(advanced));paired.units={spear:20,bow:36,horse:16,engineer:12};paired.wallet.troops=84;
saved=JSON.stringify(paired);read(NativeGame.boot(saved));act('page',['heroes']);act('drillOpen');act('drillFight');
var field=view.nodes.filter(function(n){return n.kind==='battle';})[0];
assert(field.parties.ally.concat(field.parties.enemy).every(function(h){return h.figure==='figure-'+h.asset+'.webp';}),'每个军位的专属战场立绘');
assert(field.parties.ally.length===3&&field.parties.enemy.length===3&&field.parties.ally[0].asset===field.commander,'双方真实军位');
var jump=view.nodes.filter(function(n){return n.kind==='siteIndex';})[0].sites[0];
act('moment',[String(jump.id)]);field=view.nodes.filter(function(n){return n.kind==='battle';})[0];
assert(field.visual.signature===field.ultimate&&field.visual.recipients.length>0,'大招特效与受益兵种来自施法事件');
assert(field.actor.asset&&field.actor.asset===field.casterAsset&&field.parties[field.side].some(function(h){return h.name===field.caster&&h.asset===field.actor.asset;}),'关键施放所属阵营与施法者贴图');
act('page',['map']);act('region',['east']);act('target',['huochuan']);act('muster');
act('compareOpen');act('compareTrial',[0]);
var signals=view.nodes.filter(function(n){return n.kind==='siteIndex';})[0].sites;
var fire=signals.filter(function(s){return s.title.indexOf('横江火攻')>=0;})[0];
assert(fire,'安卓关键回合');act('moment',[fire.id]);act('comparePeer');
field=view.nodes.filter(function(n){return n.kind==='battle';})[0];
assert(field.round===2&&['volley','cable','impact'].indexOf(field.cue)>=0,'换方案保留同回合火攻');
print('PASS · native mirrored parties, real officer textures, key moments and paired replay');

act('page',['heroes']);act('redOpen');act('redWatch',['a']);
var chargeNode=function(){return view.nodes.filter(function(n){return n.kind==='battle';})[0];};
assert(chargeNode().cue==='charge'&&chargeNode().loss===12&&chargeNode().redCharge.cast.length>=4,'original charge at contact');
var chargeStep=chargeNode().step;act('tick');assert(chargeNode().step===chargeStep&&!chargeNode().playing,'isolated replay stops on result');
act('back');act('redChange',['donor','bow']);act('redChange',['transfer','spear']);act('redChange',['transfer','spear']);
act('redFight');assert(JSON.stringify(view.nodes).indexOf('全场损兵　A 34 人 ／ B 27 人')>=0,'paired losses');
act('redWatch',['b']);assert(chargeNode().cue==='brace'&&chargeNode().loss===8,'same enemy intercepted');act('back');
act('redChange',['formation','square']);act('redFight');act('redWatch',['b']);assert(chargeNode().leftForm==='方圆阵','changed formation');
print('PASS · red riders, timed charge replay, same enemy and both loss totals');

var prepSeed=JSON.parse(JSON.stringify(training));
prepSeed.units={spear:8,horse:8,engineer:5,bow:9};prepSeed.levels.town=3;
Object.assign(prepSeed.wallet,{troops:30,food:200,wood:200});
saved=JSON.stringify(prepSeed);read(NativeGame.boot(saved));act('page',['heroes']);act('redOpen',['huochuan']);
act('redChange',['preset','volley']);act('redChange',['formation','square']);
state=act('prepSave',['draft']);assert(view.page==='preparation'&&state.preparation,'打开横江草案');
var prep=state.preparation;
assert(prep.team.length===1&&prep.team[0]===1&&prep.army.bow===11,'实际武将与截火门槛');
act('prepConfirm',[prep.id]);assert(!read(NativeGame.action('tick','[]')).mission,'缺兵不能出征');
act('prepCamp',[prep.id,'bow']);state=act('trainPreparation',[prep.id,'bow']);
assert(state.jobs.camp.amount===2,'按缺口征两名弓兵');var trained=state.jobs.camp.end;
read(NativeGame.boot(saved));act('prepResume');assert(view.page==='preparation','重启找回草案');
act('prepCamp',[prep.id,'bow']);clock=trained+1;state=act('collectPreparation',[prep.id,trained]);
assert(view.page==='preparation'&&!state.mission&&state.units.bow===11,'点兵后回备战等待确认');
state=act('prepConfirm',[prep.id]);assert(state.mission&&state.mission.formation==='square'&&state.mission.targetId==='huochuan'&&state.mission.count===32&&!state.preparation,'确认后才真正出征');
print('PASS · native fire-skiff preparation, partial training, restart, return and explicit dispatch');

var chapterSeed=JSON.parse(JSON.stringify(advanced));
chapterSeed.territory['wujun-fields']=clock;chapterSeed.mission=null;chapterSeed.guideDone=true;
chapterSeed.units={spear:40,horse:40,engineer:40,bow:100};chapterSeed.wallet.troops=220;
saved=JSON.stringify(chapterSeed);read(NativeGame.boot(saved));act('page',['city']);
act('crossingOrder',['scout']);act('crossingOrder',['stores']);act('crossingGo');
assert(view.page==='muster'&&JSON.stringify(view.nodes).indexOf('18%')>=0,'粮道军情进入真实出征页');
act('all');state=act('dispatch');assert(state.mission.crossing.route==='stores','决战使用粮道');
clock=state.mission.end+1;state=act('tick');assert(state.crossing.cleared&&state.reports[0].outcome==='win','决战通航');
act('page',['map']);act('region',['east']);
assert(JSON.stringify(view.nodes).indexOf('横江渡 · 通航')>=0,'安卓地图渡头换旗');
read(NativeGame.boot(saved));act('page',['reports']);act('report',[0]);
assert(JSON.stringify(view.nodes).indexOf('运粮船恢复通行')>=0,'旧战报保留实际路线');
print('PASS · native Jiangdong campaign, supplies, real battle, map flag and reopened report');

var weeklySeed=JSON.parse(JSON.stringify(chapterSeed));
weeklySeed.campaign.hefei=true;weeklySeed.guideDone=true;weeklySeed.owned=[0,1,2,3,4,5,6,7];
clock=Date.UTC(2026,11,5,12);
saved=JSON.stringify(weeklySeed);read(NativeGame.boot(saved));act('page',['city']);act('weeklyOpen');
act('weeklyFormation',['square']);state=act('weeklyFight');
var weeklyA=state.eastWeekly.stages['weekly-fire'];
assert(view.page==='weekly'&&weeklyA.attempts===1&&weeklyA.first.rounds.some(function(r){return r.water&&!r.water.met;}),'native A weekly report');
var weeklyTip=weeklyA.last.advice.findIndex(function(row){return row.kind==='兵种'&&row.saved>0;});
assert(weeklyTip>=0,'native comparison has a reproducible troop recommendation');
act('weeklyApply',[weeklyTip]);state=act('weeklyFight');
var weeklyB=state.eastWeekly.stages['weekly-fire'];
assert(weeklyB.attempts===2&&weeklyB.last.player-weeklyB.first.player===weeklyA.last.advice[weeklyTip].saved,'native weekly A/B matches advice');
act('weeklyWatch',['last']);assert(view.page==='weeklyClip'&&view.nodes[0].enemyMax===36,'native weekly full replay');
act('back');assert(view.page==='weekly','native weekly returns to same report');
var nativeWeeklySave=saved;read(NativeGame.boot(nativeWeeklySave));act('page',['city']);act('weeklyOpen');act('weeklyStage',['weekly-fire']);
assert(JSON.stringify(view.nodes).indexOf('B 比 A 少损')>=0,'native weekly comparison survives restart');
print('PASS · native weekly campaign, threshold, same-enemy advice, replay and persisted comparison');

var strategySeed=JSON.parse(JSON.stringify(chapterSeed));
clock=Date.UTC(2026,0,1,0,0,10);
strategySeed.owned=[1,9];strategySeed.newsResolved={};strategySeed.mission=null;strategySeed.reports=[];
strategySeed.units={spear:16,horse:4,engineer:0,bow:4};strategySeed.wallet.troops=24;
state=read(NativeGame.boot(JSON.stringify(strategySeed)));act('page',['city']);
assert(view.nodes.some(function(n){return n.title==='突发军情 · 流寇夜袭粮仓';}),'主城军情入口');
act('newsOpen',['town']);
var raid=view.nodes.find(function(n){return n.op==='resolveNews';});
var grain=state.wallet.food;
state=act(raid.op,raid.args);assert(state.wallet.food===grain+42,'夜袭选项发粮');
read(NativeGame.boot(saved));state=act(raid.op,raid.args);assert(state.wallet.food===grain+42,'重启不重复发粮');
act('page',['map']);act('newsOpen',['field']);
var convoyNews=view.nodes.find(function(n){return n.op==='newsMuster';});
act(convoyNews.op,convoyNews.args);act('formation',['square']);act('compareOpen');
assert(JSON.stringify(view.nodes).indexOf('克制优势')>=0&&JSON.stringify(view.nodes).indexOf('骑兵攻击 -25%')>=0,'栈道与克阵原生显示');
assert(JSON.stringify(view.nodes).indexOf('蜀汉五虎 · 全军攻击 +8% · 首回合攻防比')>=0,'配队显示实算羁绊差');
act('compareSlot',[1]);act('team',[9]);
assert(JSON.stringify(view.nodes).indexOf('无生效历史羁绊')>=0,'原生方案 B 可拆羁绊');
act('compareSlot',[0]);state=act('dispatch');
var newsTrip=state.mission;
assert(newsTrip.targetId==='news-convoy'&&newsTrip.news.id==='convoy'&&view.page==='corridor','截粮进入原生蜀道');
var corridorRoute=view.nodes.find(function(n){return n.kind==='map';}).march;
assert(corridorRoute.points.length>=5&&corridorRoute.cart,'蜀道沿真实道路绘制节点');
clock+=2500;act('tick');
assert(view.nodes.find(function(n){return n.kind==='map';}).march.fraction>0,'蜀道行军按时间前进');
act('back');act('atlasOpen');
assert(view.nodes.find(function(n){return n.kind==='map';}).march.fraction>0,'三战区总览也显示同一趟行军');
clock=newsTrip.end+1;state=act('tick');act('report',[0]);
assert(state.reports.length===1&&JSON.stringify(view.nodes).indexOf('开场羁绊')>=0,'归营并从原生战报回看羁绊');
print('PASS · native rotating news, formation and bond preview, corridor march, settlement and replay');

clock=Date.UTC(2026,0,1,0,0,10);
read(NativeGame.boot(JSON.stringify(strategySeed)));act('page',['map']);act('newsOpen',['field']);
convoyNews=view.nodes.find(function(n){return n.op==='newsMuster';});
act(convoyNews.op,convoyNews.args);
function rosterCard(name){return view.nodes.find(function(n){return n.kind==='stepper'&&n.title===name;});}
function seatCard(){return view.nodes.find(function(n){return n.kind==='musterTeam';});}
assert(view.nodes[0].title==='绵谷敌粮队'&&view.nodes[0].actions[0].op==='musterIntel','首屏显示敌军摘要');
act('musterIntel');assert(view.nodes[0].actions[0].title==='收起敌情','敌情可收起');
act('musterIntel');
act('armQuick',['spear',-5]);assert(rosterCard('长矛兵').detail==='11/16','五人微调');
act('all');assert(rosterCard('长矛兵').detail==='16/16'&&rosterCard('弓兵').detail==='4/4','补满保留已有弓兵');
act('armQuick',['horse',-5]);act('optimizeArmy');
var count=view.nodes.filter(function(n){return n.kind==='stepper';}).reduce(function(sum,n){
  var parts=n.detail.split('/').map(Number);assert(parts[0]<=parts[1],'配兵不超库存');return sum+parts[0];
},0);
assert(count===20&&!state.mission,'最优配兵保留本次兵额，仍需确认出征');
assert(!view.nodes.some(function(n){return n.kind==='musterTeam';}),'出征页没有单个选将操作');
assert(!JSON.parse(saved).mission,'所有配队操作都没有出征');
print('PASS · compact muster, foldable enemy intel and quick roster limits');

var squadSeed=JSON.parse(JSON.stringify(strategySeed));
squadSeed.owned=[1,9,3,2];squadSeed.expeditionTeams={};
squadSeed.heroProgress={1:{level:2},9:{level:7},3:{level:1},2:{level:4}};
read(NativeGame.boot(JSON.stringify(squadSeed)));act('page',['heroes']);
assert(view.nodes.find(function(n){return n.kind==='roster';}).officers[0].name==='赵云','武将按等级排序');
act('expeditionOpen');
assert(view.page==='expeditions'&&seatCard().seats[0].entries[0].id===9,'独立编队页同样按等级排序');
act('expeditionSeat',[0,1]);act('expeditionSave');
assert(!JSON.parse(saved).expeditionTeams[0],'只选一名不能保存');
act('expeditionRecommend');
assert(seatCard().seats[0].name==='赵云','按等级自动选主将');
act('expeditionSeat',[0,2]);
assert(seatCard().seats[1].name==='赵云','重复武将交换军位');
act('expeditionSave');
act('expeditionEdit',[1]);act('expeditionSeat',[0,3]);act('expeditionSeat',[1,1]);act('expeditionSeat',[2,9]);act('expeditionSave');
var squads=JSON.parse(saved).expeditionTeams;
assert(JSON.stringify(squads)==='{"0":[2,9,1],"1":[3,1,9]}','两个三人队独立保存');
read(NativeGame.boot(saved));act('page',['map']);act('target',['chengdu-fields']);act('muster');
assert(!view.nodes.some(function(n){return n.kind==='musterTeam';}),'出征只选队伍');
act('expeditionPick',[1]);state=act('dispatchSaved');
assert(JSON.stringify(state.mission.team.map(function(h){return h.index;}))==='[3,1,9]','这次出征只带第二队');
assert(JSON.stringify(state.expeditionTeams)===JSON.stringify(squads),'出征保留其他预编队伍');
print('PASS · sorted native officers, two saved three-officer squads, reload and single-squad dispatch');
