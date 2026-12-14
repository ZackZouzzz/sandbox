'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const year=365*86400;
const failures=new Map();
const ownerFile=k=>/^[a-f0-9]{64}\.json$/.test(k);
const read=file=>fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;
const roleId=file=>hash('role:'+path.basename(file)).slice(0,16);
function privateFile(folder,type,key){
  const dir=path.join(folder,type);
  fs.mkdirSync(dir,{recursive:true,mode:0o700});return path.join(dir,key+'.json');
}
function session(folder,token){
  if(!token)return null;
  const name=hash(token)+'.json',legacy=path.join(folder,name);
  if(fs.existsSync(legacy))return {file:legacy,legacy:true};
  const link=path.join(folder,'sessions',name),entry=read(link);
  return entry&&ownerFile(entry.owner)?{file:path.join(folder,entry.owner),link,entry}:null;
}
function cookie(req,token,age=year){
  if(req.pagesClient)return {'Set-Cookie':'__Host-sanguo_pages='+token+'; Path=/; Secure; HttpOnly; SameSite=None; Partitioned; Max-Age='+age};
  const secure=req.headers['x-forwarded-proto']==='https'||req.socket.encrypted;
  return {'Set-Cookie':'sanguo_trial='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+age+(secure?'; Secure':'')};
}
function handle(ctx){
  const {body,req,folder,file,record,session:active,store,respond,present}=ctx;
  const op=body.op;
  if(!['roleLogin','roleBind','roleRotate','roleLogout'].includes(op))return false;
  function fail(status,error){respond(status,{error});return true;}
  const key=typeof body.key==='string'?body.key.replace(/[-\s]/g,'').toLowerCase():'';
  if(op!=='roleLogout'&&!/^[a-f0-9]{32}$/.test(key))return fail(400,'请填写完整的 32 位角色找回码');
  const digest=hash('sanguo-recovery-v1:'+key),index=path.join(folder,'bindings',digest+'.json');
  if(op==='roleLogin'){
    const ip=req.headers['cf-connecting-ip']||req.socket.remoteAddress,now=Date.now();
    for(const [id,limit] of failures)if(limit.end<=now)failures.delete(id);
    const limit=failures.get(ip)||{n:0,end:now+600000};
    if(limit.n>=20)return fail(429,'尝试次数过多，请稍后再试');
    const entry=read(index),target=entry&&ownerFile(entry.owner)&&path.join(folder,entry.owner),saved=target&&read(target);
    if(!saved||saved.binding!==digest){limit.n++;failures.set(ip,limit);return fail(403,'找回码无效，请核对后重试');}
    if(body.expectedRole!==undefined&&body.expectedRole!==roleId(target))return fail(409,'卡片角色编号不匹配，请重新选择找回卡');
    const token=crypto.randomBytes(32).toString('hex');
    store(privateFile(folder,'sessions',hash(token)),{owner:entry.owner,expires:now+year*1000,epoch:saved.sessionEpoch||0});
    saved.roleId=roleId(target);
    respond(200,present(saved,'已登录云端角色'),cookie(req,token));return true;
  }
  if(!record)return fail(401,'请先进入当前云端角色');
  if(body.role!==record.roleId)return fail(409,'角色已切换，请重新打开存档');
  if(op==='roleLogout'){
    if(!record.binding)return fail(400,'请先绑定并保存找回码');
    if(active.legacy){record.legacyClosed=true;store(file,record);}else if(fs.existsSync(active.link))fs.unlinkSync(active.link);
    respond(200,present(record,'已退出此设备'),cookie(req,'',0));return true;
  }
  if(record.binding===digest){respond(200,present(record,'找回码已绑定'));return true;}
  if(record.revision!==body.revision||Boolean(record.binding)!==(op==='roleRotate'))return fail(409,'进度已更新，请同步后重新绑定');
  const existing=read(index),owner=path.basename(file);
  if(existing&&existing.owner!==owner)return fail(409,'请生成新的找回码');
  // Publish the lookup first. A code only authenticates after the canonical record agrees.
  store(privateFile(folder,'bindings',digest),{owner});
  const old=record.binding;
  if(old){
    record.sessionEpoch=(record.sessionEpoch||0)+1;
    if(!active.legacy){
      record.legacyClosed=true;
      store(active.link,Object.assign({},active.entry,{epoch:record.sessionEpoch}));
    }
  }
  record.binding=digest;record.revision++;store(file,record);
  if(old&&fs.existsSync(path.join(folder,'bindings',old+'.json')))fs.unlinkSync(path.join(folder,'bindings',old+'.json'));
  respond(200,present(record,'找回码已绑定'));return true;
}
module.exports={session,cookie,handle,roleId};
