'use strict';
// Single-process trial server. A redo record spans the account save and the two shared camp leases.
const fs=require('fs'),path=require('path');
const read=file=>fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;
exports.world=(folder,version)=>read(path.join(folder,'shudao',version===2?'wilds-v2.json':'wilds.json'));
exports.slots=folder=>read(path.join(folder,'shudao','slots.json'))||{};
function apply(folder,job,store){
  store(path.join(folder,job.account),job.record);
  if(job.world)store(path.join(folder,'shudao',job.world.version===2?'wilds-v2.json':'wilds.json'),job.world);
  else store(path.join(folder,'shudao','slots.json'),job.slots);
}
exports.recover=function(folder,store){
  const file=path.join(folder,'shudao','pending.json'),job=read(file);
  if(job){apply(folder,job,store);fs.unlinkSync(file);}
};
exports.commit=function(folder,file,record,slots,store,world){
  const dir=path.join(folder,'shudao');fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const pending=path.join(dir,'pending.json'),job={account:path.basename(file),record,slots,world};
  store(pending,job);apply(folder,job,store);fs.unlinkSync(pending);
};

