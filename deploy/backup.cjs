'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),zlib=require('zlib');
const checksum=text=>crypto.createHash('sha256').update(text).digest('hex');
const safe=name=>/^(?:(?:sessions|bindings)\/)?[0-9a-f]{64}\.json$/.test(name)||/^shudao\/(?:slots|wilds|wilds-v2|pending)\.json$/.test(name);
function snapshot(folder,vault,kind=false,now=new Date()){ 
  if(!fs.existsSync(folder))return null;
  fs.mkdirSync(vault,{recursive:true,mode:0o700});
  const stamp=now.toISOString();
  const prefix=kind===true?'manual-'+now.getTime():kind==='hourly'?'hourly-'+stamp.slice(0,13):'daily-'+stamp.slice(0,10);
  const filename=prefix+'.json.gz';
  const output=path.join(vault,filename);
  if(fs.existsSync(output))return output;
  const files=[];
  for(const dir of ['','shudao','sessions','bindings']){
    const source=path.join(folder,dir);
    if(!fs.existsSync(source))continue;
    if(!fs.lstatSync(source).isDirectory())throw Error('存档目录无效');
    for(const leaf of fs.readdirSync(source).sort()){
      const name=dir?dir+'/'+leaf:leaf;
      if(!safe(name))continue;
      const file=path.join(folder,name);
      if(!fs.lstatSync(file).isFile())throw Error('存档文件无效');
      const content=fs.readFileSync(file,'utf8');JSON.parse(content);files.push({name,content});
    }
  }
  if(!files.some(f=>!f.name.includes('/')))return null;
  const body=JSON.stringify({version:1,created:now.toISOString(),files});
  const bytes=zlib.gzipSync(JSON.stringify({digest:checksum(body),body}));
  fs.writeFileSync(output+'.next',bytes,{mode:0o600});fs.renameSync(output+'.next',output);
  const entries=fs.readdirSync(vault);
  const keep=(pattern,count)=>{
    const copies=entries.filter(name=>pattern.test(name)).sort();
    for(const older of copies.slice(0,-count))fs.unlinkSync(path.join(vault,older));
  };
  keep(/^daily-\d{4}-\d{2}-\d{2}\.json\.gz$/,7);
  keep(/^hourly-\d{4}-\d{2}-\d{2}T\d{2}\.json\.gz$/,24);
  return output;
}
function restore(archive,destination){
  const target=path.resolve(destination);
  if(fs.existsSync(target))throw Error('恢复目标必须是新的目录');
  const data=JSON.parse(zlib.gunzipSync(fs.readFileSync(archive)).toString('utf8'));
  if(checksum(data.body)!==data.digest)throw Error('快照校验失败');
  const copy=JSON.parse(data.body),names=new Set();
  if(copy.version!==1||!Array.isArray(copy.files)||!copy.files.length)throw Error('快照格式无效');
  for(const f of copy.files){
    if(!safe(f.name)||names.has(f.name))throw Error('无效的快照条目');
    JSON.parse(f.content);names.add(f.name);
  }
  const staging=fs.mkdtempSync(target+'.restore-');
  for(const file of copy.files){
    const dest=path.join(staging,file.name);
    fs.mkdirSync(path.dirname(dest),{recursive:true,mode:0o700});
    fs.writeFileSync(dest,file.content,{mode:0o600,flag:'wx'});
  }
  fs.renameSync(staging,target);return copy.files.length;
}
function schedule(folder){
  const vault=path.resolve(folder)+'-backups';
  function run(manual){try{if(!manual)snapshot(folder,vault,'hourly');const out=snapshot(folder,vault,manual);if(out&&manual)console.info('已完成手动快照',path.basename(out));}
    catch(e){console.error('角色快照失败',e.message);}}
  run(false);setInterval(()=>run(false),3600000).unref();
  if(process.platform!=='win32')process.on('SIGUSR2',()=>run(true));
}
module.exports={snapshot,restore,schedule};
if(require.main===module){
  const [op,archive,target]=process.argv.slice(2);
  if(op!=='restore'||!archive||!target)throw Error('用法: node backup.cjs restore SNAPSHOT NEW_DIRECTORY');
  console.log('已校验并恢复 '+restore(archive,target)+' 个文件');
}
