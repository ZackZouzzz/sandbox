'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),http=require('http'),assert=require('assert');
const {restore}=require('./backup.cjs');

// The operator supplies a disposable role's code on stdin. It never enters the command line or the output.
function removeScratch(dir){
  for(const entry of fs.readdirSync(dir)){
    const child=path.join(dir,entry);
    if(fs.lstatSync(child).isDirectory())removeScratch(child);else fs.unlinkSync(child);
  }
  fs.rmdirSync(dir);
}
function post(port,body,cookie){
  return new Promise((resolve,reject)=>{
    const req=http.request({hostname:'127.0.0.1',port,method:'POST',path:'/api/trial',headers:{
      'Content-Type':'application/json','X-Sanguo-Trial':'1',Cookie:cookie||''
    }},res=>{
      let raw='';res.setEncoding('utf8');
      res.on('data',chunk=>{raw+=chunk;});
      res.on('end',()=>{
        if(res.statusCode!==200)return reject(Error('恢复副本 HTTP '+res.statusCode));
        try{resolve({data:JSON.parse(raw),cookie:(res.headers['set-cookie']||[''])[0].split(';')[0]});}
        catch(e){reject(e);}
      });
    });
    req.on('error',reject);req.end(JSON.stringify(body));
  });
}
async function verify(archive,input){
  const fixture=input.trim().startsWith('{')?JSON.parse(input):{key:input.trim()};
  if(!/^[a-f0-9]{32}$/i.test(String(fixture.key).replace(/[-\s]/g,'')))throw Error('请输入专用测试角色的有效找回码');
  const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'sanguo-restore-drill-'));
  let server;
  try{
    const folder=path.join(scratch,'roles'),files=restore(archive,folder);
    process.env.SANGUO_TRIAL_DIR=folder;
    server=http.createServer(require('./trial.cjs').trial);
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
    const port=server.address().port,login=await post(port,{op:'roleLogin',key:fixture.key});
    const {identity,state}=login.data;
    const progress={owned:state.owned,heroes:state.heroProgress,territory:state.territory,reports:state.reports,units:state.units};
    if(fixture.role&&fixture.role!==identity.id)throw Error('恢复的角色编号与预期不一致');
    if(fixture.expected){
      try{assert.deepStrictEqual(progress,fixture.expected);}catch(e){throw Error('武将、领地、编队或战报与校验样本不一致');}
    }
    // Change a reversible preference inside the disposable clone and read it through a separate session.
    const before=await post(port,{op:'sync'},login.cookie);
    const uuid=require('crypto').randomBytes(16).toString('hex').replace(/^(........)(....)(....)(....)(............)$/,'$1-$2-$3-$4-$5');
    const next=before.data.state.frontRegion==='east'?'central':'east';
    const changed=await post(port,{op:'frontPreference',args:[next],id:uuid,role:identity.id,revision:before.data.revision},login.cookie);
    const reread=await post(port,{op:'roleLogin',key:fixture.key});
    if(changed.data.revision<=before.data.revision||reread.data.revision!==changed.data.revision||reread.data.state.frontRegion!==next)throw Error('恢复副本无法保存操作');
    console.log(JSON.stringify({files,officers:state.owned.length,territories:Object.keys(state.territory).length,
      reports:state.reports.length,matchedSample:Boolean(fixture.expected),writable:true}));
  }finally{
    if(server&&server.listening)await new Promise(resolve=>server.close(resolve));
    removeScratch(scratch);
  }
}
if(require.main===module){
  let input='';process.stdin.setEncoding('utf8');process.stdin.on('data',chunk=>{input+=chunk;});
  process.stdin.on('end',()=>verify(path.resolve(process.argv[2]||''),input).catch(e=>{
    console.error('恢复演练失败',e.message);process.exitCode=1;
  }));
}
