'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
// X5's system Node predates these standard library methods.
if(typeof globalThis==='undefined')global.globalThis=global;
if(typeof global.structuredClone!=='function'){
  const v8=require('v8');
  global.structuredClone=value=>v8.deserialize(v8.serialize(value));
}
if(!Object.hasOwn)Object.hasOwn=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
if(!Object.fromEntries)Object.fromEntries=entries=>Object.assign({},...Array.from(entries,([key,value])=>({[key]:value})));
if(!Array.prototype.at)Object.defineProperty(Array.prototype,'at',{value:function(i){return this[i<0?this.length+i:i];}});

if(!Array.prototype.flatMap)Object.defineProperty(Array.prototype,'flatMap',{value:function(f){return [].concat.apply([],this.map(f));}});
const engine = require('./engine/game.cjs');
const directory = process.env.SANGUO_TRIAL_DIR || path.join(__dirname,'trial-accounts');
const corridor=require('./corridor.cjs');
const identity=require('./identity.cjs');
const sizes={saveLoadout:3,issueField:6,defendPost:1,recallPost:1,enqueue:2,refill:0,heal:0,retrain:3,startJourney:4,journeyOrder:1,wearRelic:2,marchGrid:5,issueGrid:1,choosePreparationTeam:2,saveExpeditionTeam:2,resolveNews:3,weeklyGrid:5,weeklyOrder:1,wildInvite:5,wildJoin:6,wildLocate:1,wildCancel:1,crossingOrder:1,savePreparation:3,adjustPreparation:2,confirmPreparation:1,collectPreparation:2,trainPreparation:2,wildScout:1,wildTrade:1,wildDispatch:7,startConvoy:5,chooseBridge:1,draw:2,exchange:3,work:2,collectSupply:0,upgrade:1,develop:2,station:1,frontPreference:1,guideAct:1,finishGuide:0,showRecovery:1,claimExpedition:1,chooseRegionPact:2};
const starts=new Map();
const random=()=>crypto.randomBytes(4).readUInt32BE(0)/4294967296;
function reply(res,status,data,headers){
  res.writeHead(status,Object.assign({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'},headers));
  res.end(JSON.stringify(data));
}
function valid(op,a){
  if(!Object.prototype.hasOwnProperty.call(sizes,op)||!Array.isArray(a))return false;
  const gridHunt=['wildDispatch','wildJoin','wildInvite'].includes(op)&&a.length===sizes[op]+1&&a[sizes[op]]==='grid';
  if(['wildDispatch','wildJoin','wildInvite','weeklyGrid','startConvoy'].includes(op)&&(!Array.isArray(a[4])||a[4].length!==3))return false;
  if(a.length!==sizes[op]&&!gridHunt)return false;
  const idx=x=>Number.isInteger(x)&&x>=0&&x<20;
  const str=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(x);
  const unit=x=>['spear','bow','horse','engineer'].includes(x);
  const amount=x=>Number.isSafeInteger(x)&&x>0&&x<=100000;
  const loadout=(slot,formation,army)=>idx(slot)&&slot<5&&['wedge','crane','square'].includes(formation)&&validArmy(army);
  if(op==='issueField')return ['post','aid'].includes(a[0])&&str(a[1])&&loadout(a[2],a[3],a[4])&&Number.isSafeInteger(a[5]);
  if(op==='saveLoadout')return loadout(a[0],a[1],a[2]);
  if(op==='recallPost'||op==='defendPost')return Number.isSafeInteger(a[0])&&a[0]>0;
  if(op==='enqueue')return unit(a[0])&&amount(a[1]);
  if(op==='retrain')return unit(a[0])&&unit(a[1])&&amount(a[2]);
  if(op==='wearRelic')return idx(a[0])&&(a[1]===null||str(a[1]));
  if(op==='startJourney')return str(a[0])&&str(a[1])&&validArmy(a[2])&&Array.isArray(a[3])&&a[3].length===3&&a[3].every(idx);
  if(op==='marchGrid')return str(a[0])&&str(a[1])&&validArmy(a[2])&&Array.isArray(a[3])&&a[3].length===3&&a[3].every(idx)&&
    (a[4]===null||['wall','fire','volley'].includes(a[4]));
  if(op==='issueGrid'||op==='weeklyOrder'||op==='journeyOrder'){
    const cmd=a[0];
    if(op==='journeyOrder'&&(!cmd||!Number.isSafeInteger(cmd.serial)))return false;
    if(!cmd||!Number.isSafeInteger(cmd.start)||!Number.isInteger(cmd.round)||cmd.round<1||cmd.round>8)return false;
    if(cmd.finish===true)return true;
    const order=(o,first)=>o&&Array.isArray(o.slots)&&o.slots.length===7&&o.slots.every(Number.isInteger)&&
      (o.id===null||Number.isInteger(o.id)&&o.id>=first&&o.id<first+3)&&Number.isInteger(o.aim)&&typeof o.ultimate==='boolean';
    return order(cmd,0)&&(cmd.aid===undefined||op==='issueGrid'&&order(cmd.aid,14))&&
      (cmd.flank===undefined||op==='issueGrid'&&cmd.aid&&order(cmd.flank,21));
  }
  if(op==='startConvoy')return str(a[0])&&str(a[1])&&Number.isInteger(a[2])&&a[3]&&
    Object.keys(a[3]).length===4&&['spear','horse','engineer','bow'].every(k=>Number.isInteger(a[3][k])&&a[3][k]>=0)&&Array.isArray(a[4])&&a[4].every(idx);
  if(op==='weeklyGrid')return Number.isSafeInteger(a[0])&&['weekly-fire','weekly-cables','weekly-landing'].includes(a[1])&&['wedge','square','crane'].includes(a[2])&&validArmy(a[3])&&Array.isArray(a[4])&&a[4].length<=3&&a[4].every(idx);
  if(op==='choosePreparationTeam')return Number.isSafeInteger(a[0])&&a[0]>0&&Number.isInteger(a[1])&&a[1]>=0&&a[1]<5;
  if(op==='saveExpeditionTeam')return Number.isInteger(a[0])&&a[0]>=0&&a[0]<5&&Array.isArray(a[1])&&(a[1].length===0||a[1].length===3&&a[1].every(idx));
  if(op==='resolveNews')return str(a[0])&&Number.isSafeInteger(a[1])&&str(a[2]);
  if(op==='crossingOrder')return ['scout','landing','stores'].includes(a[0]);
  if(op==='savePreparation')return ['wedge','square','crane'].includes(a[0])&&validArmy(a[1])&&Array.isArray(a[2])&&a[2].length<=3&&a[2].every(idx);
  if(['adjustPreparation','confirmPreparation','collectPreparation','trainPreparation'].includes(op)){
    if(!Number.isSafeInteger(a[0])||a[0]<1)return false;
    if(op==='adjustPreparation')return ['stock','discard'].includes(a[1]);
    if(op==='collectPreparation')return Number.isSafeInteger(a[1])&&a[1]>0;
    return op==='confirmPreparation'||['spear','bow','horse','engineer'].includes(a[1]);
  }
  if(op==='wildLocate'||op==='wildCancel')return typeof a[0]==='string'&&/^\d{6}$/.test(a[0]);
  if(op==='wildInvite'||op==='wildJoin')return str(a[0])&&Number.isSafeInteger(a[1])&&validArmy(a[2])&&str(a[3])&&Array.isArray(a[4])&&a[4].length<=3&&a[4].every(idx)&&(op==='wildInvite'||typeof a[5]==='string'&&/^\d{6}$/.test(a[5]));
  if(op==='wildScout')return ['central','east'].includes(a[0]);
  if(op==='wildTrade')return ['iron','tokens'].includes(a[0]);
  if(op==='wildDispatch')return str(a[0])&&Number.isSafeInteger(a[1])&&validArmy(a[2])&&str(a[3])&&Array.isArray(a[4])&&a[4].length<=3&&a[4].every(idx)&&['attack','assist','intercept'].includes(a[5])&&(a[6]===null||/^m[0-9]{1,15}$/.test(a[6]));
  if(op==='draw')return ['normal','elite'].includes(a[0])&&[1,10].includes(a[1]);
  if(op==='exchange')return str(a[0])&&idx(a[1])&&str(a[2]);
  if(op==='develop')return idx(a[0])&&['drill','level','skill','forge','star'].includes(a[1]);
  if(op==='station')return idx(a[0]);
  if(op==='frontPreference')return ['west','central','east','show','hide'].includes(a[0]);
  if(op==='showRecovery')return typeof a[0]==='boolean';
  if(op==='work'||op==='upgrade')return ['farm','camp','forest','quarry','town'].includes(a[0])&&(op==='upgrade'||['spear','bow','engineer','horse'].includes(a[1]));
  return a.every(str);
}
function validArmy(a){
  return a && typeof a==='object' && Object.keys(a).length===4 && ['spear','bow','horse','engineer'].every(k=>Number.isSafeInteger(a[k])&&a[k]>=0&&a[k]<=15000);
}
function store(file,record){
  const temp=file+'.next';
  fs.writeFileSync(temp,JSON.stringify(record),{mode:0o600});
  fs.renameSync(temp,file);
}
function present(record,message){
  return {identity:{id:record.roleId,bound:!!record.binding},state:record.state,revision:record.revision,message:message||'',serverTime:Date.now()};
}
function handle(req,res,body){
  const pattern=req.pagesClient?/(?:^|;\s*)__Host-sanguo_pages=([a-f0-9]{64})(?:;|$)/:/(?:^|;\s*)sanguo_trial=([a-f0-9]{64})(?:;|$)/;
  const match=pattern.exec(req.headers.cookie||'');
  const folder=path.resolve(directory);
  fs.mkdirSync(folder,{recursive:true,mode:0o700});
  corridor.recover(folder,store);
  const filename=token=>path.join(folder,crypto.createHash('sha256').update(token).digest('hex')+'.json');
  const active=match&&identity.session(folder,match[1]);
  let file=active&&active.file,record=file&&fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;
  if(record&&(active.legacy?record.legacyClosed:
    active.entry.expires<=Date.now()||(active.entry.epoch||0)!==(record.sessionEpoch||0)))record=null;
  if(record)record.roleId=identity.roleId(file);
  if(identity.handle({body,req,folder,file,record,session:active,store,present,respond:(status,data,headers)=>reply(res,status,data,headers)}))return;
  if(record&&body.role&&body.role!==record.roleId)return reply(res,409,present(record,'云端角色已切换，请刷新'));
  if(!record){
    if(match||body.op!=='start'||(req.pagesClient&&body.resume))return reply(res,401,{error:'设备登录已失效，请用找回码登录'},identity.cookie(req,'',0));
    const now=Date.now(),ip=req.headers['cf-connecting-ip']||req.socket.remoteAddress;
    for(const [k,v] of starts)if(v.time+600000<now)starts.delete(k);
    const limit=starts.get(ip)||{time:now,count:0};if(limit.count>=12)return reply(res,429,{error:'稍后再创建试玩账户'});
    limit.count++;starts.set(ip,limit);
    const token=crypto.randomBytes(32).toString('hex');file=filename(token);
    const game=engine.openGame(null);game.reconcile();
    record={roleId:identity.roleId(file),state:game.state,revision:0,receipts:[]};store(file,record);
    return reply(res,200,present(record),identity.cookie(req,token));
  }
  const owner=path.basename(file);
  if(body.op==='shudao')return reply(res,200,engine.corridorSnapshot(corridor.slots(folder),owner,Date.now()));
  // Settle returning patrols against their original world before converting the ledger.
  if(record.state.armyVersion!==2&&record.state.hunt&&record.state.hunt.active){
    const previousWorld=corridor.world(folder,record.state.armyVersion);
    if(previousWorld){
      const original=engine.openGame(record.state);
      const advanced=engine.advance(previousWorld,Date.now(),random);
      const returned=engine.deliver(previousWorld,owner,original);
      if(returned){record.state=original.state;record.revision++;}
      if(returned||advanced)corridor.commit(folder,file,record,null,store,previousWorld);
    }
  }
  const priorVersion=record.state.armyVersion;
  const game=engine.openGame(record.state);
  const awaitingGrid=game.field.attacks().filter(m=>m.grid&&!m.outcome);
  const earned=game.reconcile(), settled=game.settleBattle();
  const migrating=record.state.economyVersion!==1||priorVersion!==game.state.armyVersion;
  record.state=game.state;
  if(earned||settled||migrating||awaitingGrid.some(m=>m.outcome)){record.revision++;store(file,record);}
  const isView=body.op==='wildView',wildOp=['wildInvite','wildJoin','wildLocate','wildCancel','wildScout','wildTrade','wildDispatch'].includes(body.op);
  if(isView&&(!Array.isArray(body.args)||body.args.length!==2||!validArmy(body.args[0])||!(body.args[1]===null||/^m[0-9]{1,15}$/.test(body.args[1]))))return reply(res,400,{error:'编队预览无效'});
  const now=Date.now();
  const existing=(isView||wildOp||record.state.hunt||body.op==='sync'||body.op==='start')&&corridor.world(folder,record.state.armyVersion);
  const world=existing||((wildOp||isView)&&engine.newWorld(now,random,record.state.armyVersion));
  if(world){
    const advanced=engine.advance(world,now,random);
    const delivered=engine.deliver(world,owner,game);
    if(delivered){record.state=game.state;record.revision++;}
    if(delivered||advanced||!existing)corridor.commit(folder,file,record,null,store,world);
  }
  if(isView)return reply(res,200,Object.assign(present(record),{world:engine.worldView(world,owner,game,now,body.args[0],body.args[1])}));
  if(body.op==='start'||body.op==='sync'){
    const response=present(record,settled);
    if(world){const boss=world.nodes.find(n=>n.kind==='chief');response.wildNews=boss.status!=='cooldown'?'黑山首领现身淮南':boss.due-now<=300000?'淮南异动 · 黑山首领即将现身':'';}
    return reply(res,200,response);
  }
  if(!valid(body.op,body.args)||typeof body.id!=='string'||!/^[\da-f-]{36}$/.test(body.id))return reply(res,400,{error:'指令格式无效'});
  const receipt=record.receipts.find(entry=>entry.id===body.id);
  if(receipt)return reply(res,200,present(record,receipt.message));
  if(body.revision!==record.revision)return reply(res,409,present(record,'进度已更新，请核对后再操作'));
  const launch=body.op==='marchGrid';
  const prior=body.op==='issueGrid'&&game.field.attacks().find(m=>m.start===body.args[0].start&&!m.outcome);
  const site=launch?body.args[0]:prior&&prior.targetId;
  const target=site&&Object.hasOwn(engine.shudaoSites,site)&&engine.shudaoSites[site];
  const slots=target&&corridor.slots(folder);
  const blocked=launch&&target&&engine.departureBlock(site,slots,now,target.march);
  const previous=game.state.mission;
  const msg=wildOp?engine.worldCommand(world,owner,game,body.op,body.args,now,random):blocked||engine.command(game,body.op,body.args,random,now)||'';
  const m=launch?game.state.mission:prior;
  const reserved=target&&!blocked&&msg&&m&&m.targetId===site&&(launch?previous!==m:
    m.outcome&&slots[site]&&slots[site].owner===owner&&slots[site].start===m.start);
  if(reserved)slots[m.targetId]={owner,start:m.start,targetId:m.targetId,arrive:m.arrive,battleEnd:m.battleEnd,end:m.end,until:m.battleEnd+(m.outcome==='win'?target.respawn:4000)};
  record.state=game.state;record.revision++;
  record.receipts.push({id:body.id,op:body.op,message:msg});
  record.receipts=record.receipts.slice(-48);
  if(wildOp)corridor.commit(folder,file,record,null,store,world);
  else if(reserved)corridor.commit(folder,file,record,slots,store);else store(file,record);
  const response=present(record,msg);
  if(['wildLocate','wildCancel','wildJoin','wildInvite'].includes(body.op))response.world=engine.worldView(world,owner,game,now,body.args[2]||{spear:0,horse:0,bow:0,engineer:0},null);
  return reply(res,200,response);
}
exports.trial=function(req,res){
  const origin=req.headers.origin;
  req.pagesClient=origin==='https://zackzouzzz.github.io';
  res.setHeader('Vary','Origin');
  if(req.pagesClient){
    res.setHeader('Access-Control-Allow-Origin',origin);
    res.setHeader('Access-Control-Allow-Credentials','true');
    if(req.method==='OPTIONS'){
      res.writeHead(204,{'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type, X-Sanguo-Trial','Access-Control-Max-Age':'600'}).end();
      return;
    }
  }else if(req.method==='OPTIONS')return reply(res,403,{error:'来源未授权'});
  if(req.method!=='POST'||req.headers['x-sanguo-trial']!=='1'||!/^application\/json\b/i.test(req.headers['content-type']||''))return reply(res,400,{error:'请通过游戏进入试玩'});
  let raw='',bytes=0;
  req.on('data',chunk=>{bytes+=chunk.length;if(bytes<=4096)raw+=chunk;});
  req.on('end',()=>{
    if(bytes>4096)return reply(res,413,{error:'请求过大'});
    let body;try{body=JSON.parse(raw);}catch{return reply(res,400,{error:'请求无效'});}
    if(!body||typeof body!=='object')return reply(res,400,{error:'请求无效'});
    try{handle(req,res,body);}catch(error){console.error('trial request failed:',error.message);reply(res,500,{error:'云端存档暂时不可用'});}
  });
};
